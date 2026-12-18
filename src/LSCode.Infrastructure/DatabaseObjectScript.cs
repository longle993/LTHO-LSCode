using LSCode.Shell.Services;
using Microsoft.Data.SqlClient;
using System.Data;

namespace LSCode.Infrastructure;

internal static class DatabaseObjectScript
{
    internal sealed record DefinitionResult(string Name, string? Schema, string? ObjectName,
        string? Type, string Status, string? Definition);

    internal static async Task<DefinitionResult[]> ReadDefinitionsAsync(SqlTarget target, string input, CancellationToken ct)
    {
        var names = input.Split([',', '\r', '\n'], StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Distinct(StringComparer.Ordinal).ToArray();
        if (names.Length == 0) throw new ArgumentException("Nhập ít nhất một tên đối tượng SQL.");
        if (names.Length > 100 || names.Any(name => name.Length > 517))
            throw new ArgumentException("Mỗi lần tra cứu tối đa 100 tên đối tượng hợp lệ.");

        var parameters = names.Select((name, index) => new SqlParameter("@name" + index, SqlDbType.NVarChar, 517)
        {
            Value = name
        }).ToArray();
        var values = string.Join(", ", parameters.Select((parameter, index) => $"({index}, {parameter.ParameterName})"));
        var table = await ProjectDatabase.ReadAsync(target, $"""
            SELECT input.name, s.name, o.name, o.type,
                CASE WHEN n.objectName IS NULL OR n.databaseName IS NOT NULL OR n.serverName IS NOT NULL THEN 'invalid'
                     WHEN o.object_id IS NULL THEN 'missing'
                     WHEN o.type NOT IN ('P', 'V', 'FN', 'IF', 'TF', 'TR') THEN 'unsupported'
                     WHEN d.definition IS NOT NULL THEN 'readable'
                     WHEN OBJECTPROPERTY(o.object_id, 'IsEncrypted') = 1 THEN 'encrypted'
                     ELSE 'unavailable' END AS status,
                CASE WHEN o.type IN ('P', 'V', 'FN', 'IF', 'TF', 'TR') THEN d.definition END AS definition
            FROM (VALUES {values}) AS input(ordinal, name)
            CROSS APPLY (VALUES (PARSENAME(input.name, 1), PARSENAME(input.name, 2),
                PARSENAME(input.name, 3), PARSENAME(input.name, 4))) AS n(objectName, schemaName, databaseName, serverName)
            LEFT JOIN sys.objects o ON o.object_id = CASE WHEN n.databaseName IS NULL AND n.serverName IS NULL
                THEN OBJECT_ID(COALESCE(QUOTENAME(n.schemaName) + '.', '') + QUOTENAME(n.objectName)) END
            LEFT JOIN sys.schemas s ON s.schema_id = o.schema_id
            OUTER APPLY (VALUES (OBJECT_DEFINITION(o.object_id))) AS d(definition)
            ORDER BY input.ordinal
            """, ct, parameters);
        return table.Rows.Cast<DataRow>().Select(row => new DefinitionResult((string)row[0],
            row[1] as string, row[2] as string, (row[3] as string)?.TrimEnd(),
            (string)row[4], row[5] as string)).ToArray();
    }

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
        var body = type == "U" ? script : TableDefinition.AsCreate(script).TrimEnd() + "\nGO";
        return $"IF EXISTS (SELECT 1 FROM sysobjects WHERE id = OBJECT_ID(N'{nameLiteral}') AND OBJECTPROPERTY(id, 'IsEncrypted') = 0) " +
            $"DROP {kind} {qualified}\nGO\n\n--SET QUOTED_IDENTIFIER OFF\n--GO\n{body}\n\n";
    }

}
