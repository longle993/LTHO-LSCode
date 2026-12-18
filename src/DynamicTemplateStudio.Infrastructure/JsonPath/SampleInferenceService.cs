using System.Text.Json;
using System.Text.RegularExpressions;
using DynamicTemplateStudio.Core.Interfaces;
using DynamicTemplateStudio.Core.Models;
using DynamicTemplateStudio.Core.Services;
using DynamicTemplateStudio.Core.Validation;

namespace DynamicTemplateStudio.Infrastructure.JsonPath;

public sealed class SampleInferenceService : ISampleInferenceService
{
    public (IReadOnlyList<ColumnDefinition> Fields, int Skipped, string? From) InferFields(TableDefinition table, string sample)
    {
        sample = sample.Trim();
        using var document = JsonDocument.Parse(sample.StartsWith('"') ? "{" + sample + "}" : sample);
        var root = document.RootElement;
        string? from = null;
        if (root.ValueKind == JsonValueKind.Object)
        {
            var collections = root.EnumerateObject()
                .Where(property => property.Value.ValueKind == JsonValueKind.Array &&
                    property.Value.GetArrayLength() > 0 && property.Value.EnumerateArray().All(row => row.ValueKind == JsonValueKind.Object))
                .Select(property => (Path: PathExpression.PropertyPath(property.Name), property.Value)).ToArray();
            var currentPath = PathKey(table.From);
            var collection = collections.Length == 1 ? collections[0] : collections.FirstOrDefault(candidate =>
                currentPath == PathKey(candidate.Path) || currentPath == PathKey(candidate.Path + "[*]"));
            if (collection.Path is not null)
            {
                root = collection.Value;
                from = collection.Path + "[*]";
            }
            else if (collections.Length > 1)
                throw new InvalidOperationException("JSON có nhiều mảng bản ghi. Chọn mảng bằng ô From hoặc dán riêng mảng cần nhập.");
        }
        var records = root.ValueKind switch
        {
            JsonValueKind.Object => [root],
            JsonValueKind.Array => root.EnumerateArray().ToArray(),
            _ => Array.Empty<JsonElement>()
        };
        if (records.Length == 0 || records.Any(record => record.ValueKind != JsonValueKind.Object))
            throw new InvalidOperationException("Nhập một object JSON hoặc một mảng chứa các object.");

        var fields = new List<ColumnDefinition>();
        var names = table.Columns.Select(column => column.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        names.Add("_RowKey");
        if (table.Parent.Length > 0 && table.ParentKey.Strategy == "rowKey")
            foreach (var pair in TemplateValidator.Pairs(table))
                names.Add(pair.Column);
        var paths = table.Columns.Select(column => PathKey(column.Path)).ToHashSet(StringComparer.Ordinal);
        var skipped = 0;
        Visit(records, "$", "");
        return (fields, skipped, from);

        void Visit(IEnumerable<JsonElement> objects, string prefix, string namePrefix)
        {
            var properties = objects.SelectMany(item => item.EnumerateObject()).GroupBy(property => property.Name);
            foreach (var group in properties)
            {
                var path = prefix + PathExpression.PropertyPath(group.Key)[1..];
                var name = namePrefix + group.Key;
                var values = group.Select(property => property.Value).Where(value => value.ValueKind != JsonValueKind.Null).ToList();
                var children = values.Where(value => value.ValueKind == JsonValueKind.Object).ToArray();
                if (children.Length > 0)
                {
                    Visit(children, path, name + "_");
                    continue;
                }
                if (values.Any(value => value.ValueKind == JsonValueKind.Array)) continue;
                if (!paths.Add(PathKey(path)))
                {
                    skipped++;
                    continue;
                }
                var baseName = Regex.Replace(name, "[^A-Za-z0-9_]", "_");
                if (baseName.Length == 0 || char.IsDigit(baseName[0])) baseName = "Field_" + baseName;
                var uniqueName = baseName[..Math.Min(116, baseName.Length)];
                for (var index = 2; !names.Add(uniqueName); index++)
                {
                    var suffix = "_" + index;
                    uniqueName = baseName[..Math.Min(116 - suffix.Length, baseName.Length)] + suffix;
                }
                fields.Add(new() { Name = uniqueName, Path = path, Type = InferType(values) });
            }
        }
    }

    private static string PathKey(string path)
    {
        try { return JsonSerializer.Serialize(PathExpression.Parse(path)); }
        catch (FormatException) { return path; }
    }

    private static string InferType(IReadOnlyList<JsonElement> values)
    {
        if (values.Count == 0) return "nvarchar";
        if (values.All(value => value.ValueKind is JsonValueKind.True or JsonValueKind.False)) return "bit";
        if (!values.All(value => value.ValueKind == JsonValueKind.Number)) return "nvarchar";
        if (values.All(value => value.TryGetInt32(out _))) return "int";
        return values.All(value => value.TryGetInt64(out _)) ? "bigint" : "numeric(19,5)";
    }

    public TemplateDefinition Infer(string sample)
    {
        using var doc = JsonDocument.Parse(sample, new JsonDocumentOptions { MaxDepth = 512 });
        var result = new TemplateDefinition { TemplateCode = "sample.import", SampleJson = sample };
        var queue = new Queue<(JsonElement Element, string Name, string From, string Parent)>();
        if (doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.EnumerateObject().All(p => p.Value.ValueKind is JsonValueKind.Array or JsonValueKind.Object))
            foreach (var p in doc.RootElement.EnumerateObject()) queue.Enqueue((p.Value, p.Name, PathExpression.PropertyPath(p.Name) + (p.Value.ValueKind == JsonValueKind.Array ? "[*]" : ""), ""));
        else queue.Enqueue((doc.RootElement, "Root", "$", ""));
        while (queue.Count > 0)
        {
            var (element, name, from, parent) = queue.Dequeue();
            name = Regex.Replace(name, "[^A-Za-z0-9_]", "_"); if (name.Length == 0 || char.IsDigit(name[0])) name = "Table_" + name;
            var baseName = name; int n = 2; while (result.Tables.Any(t => t.Name == name)) name = baseName + n++;
            var table = new TableDefinition { Name = name, From = from, Parent = parent, Mode = element.ValueKind == JsonValueKind.Array ? "array" : "object" };
            result.Tables.Add(table);
            var samples = element.ValueKind == JsonValueKind.Array ? element.EnumerateArray().Take(100).ToList() : [element];
            var properties = samples.Where(x => x.ValueKind == JsonValueKind.Object).SelectMany(x => x.EnumerateObject()).GroupBy(p => p.Name);
            foreach (var group in properties)
            {
                var values = group.Select(p => p.Value).Where(v => v.ValueKind != JsonValueKind.Null).ToList();
                var first = values.FirstOrDefault();
                if (first.ValueKind is JsonValueKind.Object or JsonValueKind.Array) queue.Enqueue((first, group.Key, PathExpression.PropertyPath(group.Key) + (first.ValueKind == JsonValueKind.Array ? "[*]" : ""), name));
                else
                {
                    var fieldName = Regex.Replace(group.Key, "[^A-Za-z0-9_]", "_"); if (fieldName.Length == 0 || char.IsDigit(fieldName[0])) fieldName = "Field_" + fieldName;
                    var type = InferType(values);
                    table.Columns.Add(new() { Name = fieldName, Path = PathExpression.PropertyPath(group.Key), Type = type, Description = "Inferred from up to 100 sample records; review type and nullability." });
                }
            }
            if (table.Parent.Length > 0) table.ParentKey.Column = "_" + table.Parent + "RowKey";
        }
        return result;
    }
}
