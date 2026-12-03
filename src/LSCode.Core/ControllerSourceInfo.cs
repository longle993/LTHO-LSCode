using System.Text.RegularExpressions;

namespace LSCode.Core;

public sealed record ControllerSourceInfo(string Kind, string Type, string Table, string Key, string Order,
    IReadOnlyList<string> Procedures)
{
    private static readonly Regex ControllerFolder = new(@"(?:^|[\\/])(?<kind>Dir|Filter|Grid)(?:[\\/])",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
    private static readonly Regex RootTag = new(@"<(?<kind>dir|grid)\b(?<attributes>[^>]*)>",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex Attribute = new(
        """(?<name>table|code|order|type)\s*=\s*(?<quote>[\"'])(?<value>[\s\S]*?)\k<quote>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex Execute = new(
        @"(?im)(?<![\w$])exec(?:ute)?\s+(?:@\w+\s*=\s*)?(?<name>(?:\[[^\]\r\n]+\]|[\p{L}\p{N}_$#]+)(?:\s*\.\s*(?:\[[^\]\r\n]+\]|[\p{L}\p{N}_$#]+))?)",
        RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(500));

    public static ControllerSourceInfo Read(string text, string? path = null)
    {
        if (text.Length > 4_000_000) throw new ArgumentException("File vượt quá 4 triệu ký tự.");
        var root = RootTag.Match(text);
        var values = root.Success
            ? Attribute.Matches(root.Groups["attributes"].Value).Cast<Match>()
                .GroupBy(match => match.Groups["name"].Value, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(group => group.Key, group => group.First().Groups["value"].Value.Trim(), StringComparer.OrdinalIgnoreCase)
            : new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var folder = path is null ? Match.Empty : ControllerFolder.Match(path);
        var kind = folder.Success ? folder.Groups["kind"].Value : root.Groups["kind"].Value;
        var procedures = Execute.Matches(text).Cast<Match>()
            .Select(match => NormalizeProcedure(match.Groups["name"].Value))
            .Where(name => name.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        return new(kind, values.GetValueOrDefault("type", ""), values.GetValueOrDefault("table", ""),
            values.GetValueOrDefault("code", ""), values.GetValueOrDefault("order", ""), procedures);
    }

    private static string NormalizeProcedure(string value)
    {
        var name = Regex.Replace(value.Trim(), @"\s+", "", RegexOptions.CultureInvariant,
            TimeSpan.FromMilliseconds(100));
        return name.Length == 0 || name.Contains('.') ? name : "dbo." + name;
    }
}
