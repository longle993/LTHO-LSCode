using LSCode.Shell.Services;
using Microsoft.Data.SqlClient;
using Microsoft.SqlServer.TransactSql.ScriptDom;

namespace LSCode.Infrastructure;

internal static class DatabaseObjectScript
{
    internal static async Task<string> ReadAsync(SqlTarget target, string name, CancellationToken ct)
    {
        var definition = await ProjectDatabase.ReadAsync(target, """
            SELECT OBJECT_DEFINITION(o.object_id), o.type, s.name, o.name
            FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
            WHERE o.object_id = OBJECT_ID(@object)
            """, ct, new SqlParameter("@object", name));
        if (definition.Rows.Count == 0)
            throw new InvalidOperationException("Không tìm thấy table, view, store hoặc function: " + name);
        var row = definition.Rows[0];
        var type = ((string)row[1]).TrimEnd();
        var schema = (string)row[2];
        var objectName = (string)row[3];
        var script = type == "U"
            ? await LSCode.Shell.Services.TableDefinition.ReadAsync(target, name, ct)
            : row[0] as string ?? throw new InvalidOperationException(
                "Không đọc được định nghĩa object; kiểm tra quyền VIEW DEFINITION: " + name);
        return BuildDropCreate(type, schema, objectName, script);
    }

    internal static Task<string> ReadDropCreateAsync(SqlTarget target, string name, CancellationToken ct) =>
        ReadAsync(target, name, ct);

    internal static string BuildDropCreate(string type, string schema, string objectName, string script)
    {
        type = type.TrimEnd();
        var qualified = ProjectDatabase.Quote(schema) + "." + ProjectDatabase.Quote(objectName);
        var kind = type switch
        {
            "U" => "TABLE",
            "V" => "VIEW",
            "P" or "PC" => "PROCEDURE",
            "FN" or "IF" or "TF" or "FS" or "FT" => "FUNCTION",
            _ => throw new NotSupportedException("SQL Object chỉ hỗ trợ table, view, store và function: " + qualified),
        };
        var nameLiteral = qualified.Replace("'", "''", StringComparison.Ordinal);
        script = script.ReplaceLineEndings("\n").TrimEnd();
        var body = type == "U" ? script : AsCreate(script).TrimEnd() + "\nGO";
        return $"IF EXISTS (SELECT 1 FROM sysobjects WHERE id = OBJECT_ID(N'{nameLiteral}') AND OBJECTPROPERTY(id, 'IsEncrypted') = 0) " +
            $"DROP {kind} {qualified}\nGO\n\n--SET QUOTED_IDENTIFIER OFF\n--GO\n{body}\n\n";
    }

    private static string AsCreate(string script)
    {
        var tokens = new TSql150Parser(true).GetTokenStream(new StringReader(script), out _)
            .Where(token => token.TokenType is not (TSqlTokenType.WhiteSpace or TSqlTokenType.SingleLineComment or TSqlTokenType.MultilineComment))
            .Take(3).ToArray();
        if (tokens.Length == 0 || tokens[0].TokenType is not (TSqlTokenType.Create or TSqlTokenType.Alter))
            throw new InvalidDataException("Định nghĩa SQL không bắt đầu bằng CREATE hoặc ALTER.");
        var last = tokens[0];
        if (tokens.Length == 3 && tokens[0].TokenType == TSqlTokenType.Create &&
            tokens[1].TokenType == TSqlTokenType.Or && tokens[2].TokenType == TSqlTokenType.Alter)
            last = tokens[2];
        return script[..tokens[0].Offset] + "CREATE" + script[(last.Offset + last.Text.Length)..];
    }
}
