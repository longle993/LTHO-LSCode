using System.Data;
using LSCode.Core;
using Microsoft.Data.SqlClient;
using Microsoft.SqlServer.TransactSql.ScriptDom;

namespace LSCode.Shell.Services;

public sealed record QueryResult(List<DataTable> Tables, List<string> Messages, TimeSpan Duration, bool Truncated);
public sealed record SqlTarget(string Server, string Database, string ConnectionString);
public sealed record SqlExecutionError(string Message, int Line, string Procedure, int BatchStartLine, int Number);
public sealed class SqlExecutionException(IReadOnlyList<SqlExecutionError> errors, Exception inner, IReadOnlyList<string>? messages = null) : Exception(inner.Message, inner)
{
    public IReadOnlyList<SqlExecutionError> Errors { get; } = errors;
    public IReadOnlyList<string> Messages { get; } = messages ?? [];
}
public static class SqlRunner
{
    public static string AffectedRowsMessage(int count) => $"Thực hiện lệnh thành công, đã thay đổi {count} dòng.";

    public static string ConnectionString(StudioSettings s, string password) => new SqlConnectionStringBuilder
    {
        DataSource = s.Server, InitialCatalog = s.Database, IntegratedSecurity = s.IntegratedSecurity,
        UserID = s.IntegratedSecurity ? "" : s.SqlUser, Password = s.IntegratedSecurity ? "" : password,
        TrustServerCertificate = s.TrustCertificate, Encrypt = true, ConnectTimeout = 15,
        ApplicationName = "LS Code"
    }.ConnectionString;

    public static async Task<QueryResult> ExecuteAsync(string connectionString, string sql, CancellationToken ct, bool readUncommitted = false, bool runBeforeSyntaxError = false, bool validateBeforeExecution = false)
    {
        var watch = System.Diagnostics.Stopwatch.StartNew();
        var tables = new List<DataTable>(); var messages = new List<string>(); var truncated = false;
        var batches = SqlBatches.Split(sql);
        if (validateBeforeExecution)
        {
            var parser = new TSql180Parser(true);
            foreach (var batch in batches)
            {
                ct.ThrowIfCancellationRequested();
                parser.Parse(new StringReader(batch.Text), out var errors);
                if (errors.MinBy(error => error.Offset) is { } error)
                    throw SyntaxFailure(batch, error, messages);
            }
        }
        await using var connection = new SqlConnection(connectionString);
        connection.InfoMessage += (_, e) => messages.Add(e.Message);
        await connection.OpenAsync(ct);
        if (readUncommitted)
        {
            await using var isolation = new SqlCommand("SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;", connection);
            await isolation.ExecuteNonQueryAsync(ct);
        }
        // One connection for all batches in this run: temp tables/transactions survive GO.
        foreach (var batch in batches)
        {
            var (text, syntaxError) = runBeforeSyntaxError ? ValidPrefix(batch.Text) : (batch.Text, null);
            if (string.IsNullOrWhiteSpace(text) && syntaxError is not null)
                throw SyntaxFailure(batch, syntaxError, messages);
            await using var command = new SqlCommand(text, connection) { CommandTimeout = 0 };
            using var registration = ct.Register(() => { try { command.Cancel(); } catch (InvalidOperationException) { } });
            try
            {
                await using var reader = await command.ExecuteReaderAsync(ct);
                do
                {
                    if (reader.FieldCount == 0) continue;
                    if (tables.Count >= 30) { truncated = true; break; }
                    var table = new DataTable($"Result {tables.Count + 1}");
                    for (var i = 0; i < reader.FieldCount; i++)
                    {
                        var name = string.IsNullOrEmpty(reader.GetName(i)) ? $"Column{i + 1}" : reader.GetName(i);
                        var unique = name; var suffix = 2;
                        while (table.Columns.Contains(unique)) unique = name + "_" + suffix++;
                        table.Columns.Add(unique, typeof(string)).ExtendedProperties["OriginalName"] = reader.GetName(i);
                    }
                    var rows = 0;
                    while (await reader.ReadAsync(ct))
                    {
                        if (rows++ >= 5000) { truncated = true; break; }
                        var values = new object[reader.FieldCount];
                        for (var i = 0; i < values.Length; i++)
                            values[i] = reader.IsDBNull(i) ? DBNull.Value : reader.GetValue(i) is byte[] bytes ? Convert.ToHexString(bytes.AsSpan(0, Math.Min(bytes.Length, 4096))) : Convert.ToString(reader.GetValue(i), System.Globalization.CultureInfo.InvariantCulture) ?? "";
                        table.Rows.Add(values);
                    }
                    tables.Add(table);
                } while (await reader.NextResultAsync(ct));
                await reader.CloseAsync();
                if (reader.RecordsAffected >= 0)
                    messages.Add(AffectedRowsMessage(reader.RecordsAffected));
                if (syntaxError is not null) throw SyntaxFailure(batch, syntaxError, messages);
            }
            catch (SqlException ex)
            {
                throw new SqlExecutionException(ex.Errors.Cast<SqlError>().Select(error => new SqlExecutionError(
                    error.Message, string.IsNullOrEmpty(error.Procedure) ? SqlBatches.ErrorLocation(batch.StartLine, error.LineNumber).Line : error.LineNumber,
                    error.Procedure, batch.StartLine, error.Number)).ToArray(), ex, messages.ToArray());
            }
        }
        return new(tables, messages, watch.Elapsed, truncated);
    }
    private static SqlExecutionException SyntaxFailure(LSCode.Core.SqlBatch batch, ParseError error, List<string> messages) =>
        new([new(error.Message, batch.StartLine + error.Line - 1, "", batch.StartLine, error.Number)],
            new InvalidOperationException(error.Message), messages.ToArray());

    private static (string Text, ParseError? Error) ValidPrefix(string text)
    {
        var parser = new TSql180Parser(true);
        var script = parser.Parse(new StringReader(text), out var errors);
        var error = errors.MinBy(item => item.Offset);
        if (error is null) return (text, null);

        // Find an independent statement boundary before the parse error. Never cut a module body.
        var tokens = script.ScriptTokenStream;
        if (tokens is null) return ("", error);
        foreach (var token in tokens.Where(item => item.Offset > 0 && item.Offset <= error.Offset &&
            item.Text?.ToUpperInvariant() is "PRINT" or "SELECT" or "INSERT" or "UPDATE" or "DELETE" or
                "EXEC" or "EXECUTE" or "CREATE" or "ALTER" or "DROP" or "DECLARE" or "SET" or "WITH")
            .Reverse().Take(64))
        {
            var prefix = text[..token.Offset];
            var trimmed = prefix.TrimEnd();
            if (trimmed.Length == 0 || (trimmed[^1] != ';' && !prefix[trimmed.Length..].Contains('\n'))) continue;
            if (parser.Parse(new StringReader(prefix), out var prefixErrors) is not TSqlScript valid ||
                prefixErrors.Count != 0) continue;
            var statements = valid.Batches.SelectMany(batch => batch.Statements).ToArray();
            if (statements.Length == 0 || statements.Any(statement =>
                statement is ProcedureStatementBody or FunctionStatementBody or TriggerStatementBody or ViewStatementBody)) continue;
            return (prefix, error);
        }
        return ("", error);
    }

}

