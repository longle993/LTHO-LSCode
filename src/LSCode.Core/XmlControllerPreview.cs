using System.Text.RegularExpressions;
using System.Xml.Linq;

namespace LSCode.Core;

public sealed record GridPreviewColumn(string Name, string Label, int Width, bool Numeric = false);
public sealed record DirPreviewDetail(string Controller, GridPreviewColumn[] Columns, string? Error);
public sealed record DirPreviewControl(string Kind, bool Required, bool ReadOnly, int Rows, string? Option);
public sealed record DirPreviewTracks(int[] Widths, int Anchor);
public sealed record DirPreviewCell(string Name, string Label, bool IsLabel, int Column, int Span,
    string? Description = null, DirPreviewDetail? Detail = null, DirPreviewControl? Control = null, bool FullWidth = false,
    bool IsBreak = false, bool IsColumnCaption = false);
public sealed record DirPreviewCategory(string Label, int[] Widths, IReadOnlyList<DirPreviewCell[]> Rows,
    IReadOnlyList<DirPreviewTracks> RowTracks);
public sealed record DirPreviewLayout(int[] Widths, IReadOnlyList<DirPreviewCell[]> Rows,
    IReadOnlyList<DirPreviewCategory> Categories, IReadOnlyList<DirPreviewTracks> RowTracks, DirPreviewCategory? Bottom = null);
public sealed record ControllerPreviewView(string Name, IReadOnlyList<GridPreviewColumn> Columns, DirPreviewLayout? Layout = null);
public sealed record XmlControllerPreview(string Kind, string Title, string Subtitle, IReadOnlyList<string?> Toolbar,
    IReadOnlyList<ControllerPreviewView> Views, IReadOnlyList<string>? ToolbarCommands = null)
{
    private static readonly StringComparer Names = StringComparer.OrdinalIgnoreCase;
    private static readonly Regex BareField = new(@"^[\p{L}_][\p{L}\p{N}_.$]*(?:%l)?$", RegexOptions.IgnoreCase);
    private static readonly Regex DirReference = new(@"^\[(?<name>[^\]\r\n]+)\](?:\s*\.(?<part>Label|Description|Footer))?$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    public static XmlControllerPreview Read(string text, string? path = null, IReadOnlyDictionary<string, string>? buffers = null)
        => Read(text, path, buffers, true);

    private static XmlControllerPreview Read(string text, string? path, IReadOnlyDictionary<string, string>? buffers, bool includeDetails)
    {
        if (text.Length > 1_000_000)
            throw new ArgumentException("XML vượt quá 1 triệu ký tự.");
        var root = XmlTools.ParseEditor(text, path, buffers).Root;
        var grid = root?.DescendantsAndSelf().FirstOrDefault(node => Is(node, "grid") || Is(node, "dir"))
            ?? throw new ArgumentException("File này chưa có thẻ <grid> hoặc <dir>.");
        var isDir = Is(grid, "dir");
        var details = new Dictionary<string, DirPreviewDetail>(Names);
        DirPreviewDetail Detail(string controller)
        {
            if (!details.TryGetValue(controller, out var detail))
                details[controller] = detail = ReadDetail(controller, path, buffers);
            return detail;
        }
        var fields = Children(grid, "fields").SelectMany(section => Children(section, "field"))
            .Where(field => Attribute(field, "name").Length > 0)
            .ToLookup(field => XmlViewWidths.FieldName(Attribute(field, "name")), Names);
        var views = Children(grid, "views").SelectMany(section => Children(section, "view"))
            .Where(view => !Hidden(view))
            .Select((view, index) => new ControllerPreviewView(
                First(Attribute(view, "id"), Attribute(view, "name"), $"View {index + 1}"),
                isDir ? [] : ColumnNames(view)
                    .Select(XmlViewWidths.FieldName)
                    .Distinct(Names)
                    .Select(name => (Name: name, Field: fields[name].FirstOrDefault()))
                    .Where(entry => entry.Field is null || (!Hidden(entry.Field) && GridWidth(entry.Field) != 0))
                    .Select(entry =>
                    {
                        if (entry.Field is not { } field) return new GridPreviewColumn(entry.Name, entry.Name, 80);
                        var width = GridWidth(field);
                        return new GridPreviewColumn(entry.Name, FieldCaption(field, entry.Name), width, Numeric(field));
                    }).ToArray(),
                isDir ? DirLayout(view, fields, includeDetails ? Detail : null) : null))
            .Where(view => view.Columns.Count > 0 || view.Layout?.Rows.Count > 0 || view.Layout?.Categories.Count > 0
                || view.Layout?.Bottom?.Rows.Count > 0).ToArray();
        var toolbar = Children(grid, "toolbar").SelectMany(section => section.Elements())
            .Concat(grid.Elements().Where(Break))
            .Where(item => !Hidden(item))
            .Select(item =>
            {
                var command = Break(item) ? "break" : First(Attribute(item, "command"), Attribute(item, "id"), Attribute(item, "name"));
                if (Is(item, "separator") || Attribute(item, "id") == "-" || Break(item) || Names.Equals(command, "Separate"))
                    return (Command: command, Label: (string?)null);
                var caption = First(Caption(Child(item, "title")), Caption(Child(item, "text")), Caption(Child(item, "label")),
                    Caption(item), Attribute(item, "label"), Attribute(item, "text"));
                var labelKey = First(caption, command);
                var translated = labelKey.ToLowerInvariant() switch
                {
                    "toolbar.new" => "Mới",
                    "toolbar.edit" => "Sửa",
                    "toolbar.delete" => "Xoá",
                    "toolbar.search" => "Tìm",
                    "toolbar.view" => "xem",
                    "toolbar.copy" => "Chép dữ liệu",
                    _ => ""
                };
                return (Command: command, Label: First(translated, caption, Attribute(item, "id"),
                    Attribute(item, "command"), Attribute(item, "name"), Attribute(item, "value")));
            })
            .Where(item => item.Label != "" || item.Command != "").ToArray();
        return new(isDir ? "dir" : "grid", Caption(Child(grid, "title")), Caption(Child(grid, "subtitle")),
            toolbar.Select(item => item.Label).ToArray(), views, toolbar.Select(item => item.Command).ToArray());
    }

    private static DirPreviewDetail ReadDetail(string controller, string? path, IReadOnlyDictionary<string, string>? buffers)
    {
        if (path is not null && Path.IsPathFullyQualified(path) && BareField.IsMatch(controller) && !controller.Contains('%'))
        {
            var directory = new DirectoryInfo(Path.GetDirectoryName(path)!);
            var parent = directory;
            while (parent is not null && !Names.Equals(parent.Name, "Dir")) parent = parent.Parent;
            if (parent?.Parent is { } controllers)
                foreach (var extension in new[] { ".f", ".xml" })
                {
                    var file = Path.Combine(controllers.FullName, "Grid", controller + extension);
                    var buffered = buffers?.TryGetValue(file, out var buffer) == true ? buffer : null;
                    if (buffered is null && !File.Exists(file)) continue;
                    try
                    {
                        var preview = Read(buffered ?? File.ReadAllText(file), file, buffers, false);
                        if (preview.Kind != "grid") continue;
                        var grid = preview.Views.FirstOrDefault(view => Names.Equals(view.Name, "Grid")) ?? preview.Views.FirstOrDefault();
                        return new(controller, grid?.Columns.ToArray() ?? [], null);
                    }
                    catch (Exception error) when (error is IOException or UnauthorizedAccessException or System.Xml.XmlException or ArgumentException)
                    {
                        return new(controller, [], $"Không đọc được Grid: {error.Message}");
                    }
                }
        }
        return new(controller, [], $"Không tìm thấy Grid cho {controller}.");
    }

    private static int[] ReadWidths(string value)
    {
        var parts = value.Split(',');
        return parts.All(part => int.TryParse(part, out var pixels) && pixels >= 0) ? parts.Select(int.Parse).ToArray() : [];
    }

    private static DirPreviewLayout DirLayout(XElement view, ILookup<string, XElement> fields,
        Func<string, DirPreviewDetail>? detailFor)
    {
        var currentWidths = Array.Empty<int>();
        var categories = Children(view, "categories").SelectMany(section => Children(section, "category"))
            .Where(category => Attribute(category, "index").Length > 0).ToArray();
        var categoryTracks = categories.ToLookup(category => Attribute(category, "index"), Names);
        var rows = new Dictionary<string, List<DirPreviewCell[]>>(Names) { [""] = [] };
        var tracks = new Dictionary<string, List<DirPreviewTracks>>(Names) { [""] = [] };
        foreach (var item in view.Elements().Where(item => (Is(item, "item") || Break(item)) && !Hidden(item)))
        {
            var value = Attribute(item, "value");
            if (Break(item) || item.Elements().Any(Break) || BreakMarkup(value))
            {
                rows[""].Add([new DirPreviewCell("", "", false, 1, 1, FullWidth: true, IsBreak: true)]);
                tracks[""].Add(new(currentWidths, -1));
                continue;
            }
            var mask = XmlViewWidths.LayoutMask.Match(value);
            if (!mask.Success)
            {
                var widths = ReadWidths(value);
                if (widths.Length > 0) currentWidths = widths;
                continue;
            }
            var slots = mask.Groups["slots"].Value;
            var references = value[mask.Length..].Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
            var index = references.Take(slots.Count(slot => slot == '1')).Select(token => DirReference.Match(token))
                .Where(reference => reference.Success)
                .Select(reference => fields[XmlViewWidths.FieldName(reference.Groups["name"].Value)].FirstOrDefault())
                .OfType<XElement>().Select(field => Attribute(field, "categoryIndex"))
                .FirstOrDefault() ?? "";
            var category = index == "-1" || categoryTracks.Contains(index) ? index : "";
            var cells = XmlViewWidths.Spans(slots).Zip(references, (span, token) => (span, token))
                .Select(entry =>
                {
                    var reference = DirReference.Match(entry.token);
                    if (BreakMarkup(entry.token))
                        return new DirPreviewCell("", "", false, entry.span.Start + 1, entry.span.Length, IsBreak: true);
                    if (!reference.Success)
                        return new DirPreviewCell(entry.token, entry.token, false, entry.span.Start + 1, entry.span.Length, entry.token);
                    var name = XmlViewWidths.FieldName(reference.Groups["name"].Value);
                    var field = fields[name].FirstOrDefault();
                    var part = reference.Groups["part"].Value;
                    var isLabel = Names.Equals(part, "Label");
                    if (field is null)
                        return new DirPreviewCell(name, name, isLabel, entry.span.Start + 1, entry.span.Length,
                            part.Length > 0 && !isLabel ? name : null);
                    if (Hidden(field)) return null;
                    var items = Children(field, "items").FirstOrDefault(node => Names.Equals(Attribute(node, "style"), "Grid"));
                    var controller = items is null ? "" : Attribute(items, "controller");
                    var detail = part.Length == 0 && items is not null ? detailFor?.Invoke(controller) : null;
                    var category = categoryTracks[Attribute(field, "categoryIndex")].FirstOrDefault();
                    var categoryWidthCount = category is null ? 0 : ReadWidths(Attribute(category, "columns")).Length;
                    var span = detail is not null && items is not null && int.TryParse(Attribute(items, "row"), out var row) && row > 0
                        ? Math.Min(row, Math.Max(1, Math.Max(categoryWidthCount, slots.Length) - entry.span.Start)) : entry.span.Length;
                    var label = DirLabel(field, name);
                    var description = part.Length > 0 && !isLabel ? First(Caption(Child(field, "footer")), label) : null;
                    if (description is not null && BreakMarkup(description))
                        return new DirPreviewCell(name, "", false, entry.span.Start + 1, entry.span.Length, IsBreak: true);
                    var columnCaption = description is null ? null : DirColumnCaption(description);
                    return new DirPreviewCell(name, label, isLabel, entry.span.Start + 1, span,
                        columnCaption ?? description,
                        detail, part.Length == 0 && detail is null ? Control(field) : null,
                        FullWidth: detail is not null && references.Length == 1, IsColumnCaption: columnCaption is not null);
                }).OfType<DirPreviewCell>().ToArray();
            if (!rows.TryGetValue(category, out var group))
            {
                rows[category] = group = [];
                tracks[category] = [];
            }
            group.Add(cells);
            var categoryNode = categoryTracks[category].FirstOrDefault();
            var configured = categoryNode is null ? currentWidths : ReadWidths(Attribute(categoryNode, "columns"));
            tracks[category].Add(Tracks(configured, slots.Length, cells, categoryNode ?? view));
        }
        DirPreviewCategory Group(string index, XElement? category)
        {
            var configured = category is null ? currentWidths : ReadWidths(Attribute(category, "columns"));
            var label = category is null || index == "-1" ? "" : First(Caption(Child(category, "header")), index);
            if (rows.TryGetValue(index, out var group))
                return new DirPreviewCategory(label, tracks[index][0].Widths, group, tracks[index]);
            var fallback = fields.SelectMany(field => field).Where(field => !Hidden(field) &&
                !Flag(field, "external") && Names.Equals(Attribute(field, "categoryIndex"), index))
                .Select(field =>
                {
                    var name = XmlViewWidths.FieldName(Attribute(field, "name"));
                    var caption = DirLabel(field, name);
                    return new[] { new DirPreviewCell(name, caption, true, 1, 1),
                        new DirPreviewCell(name, caption, false, 2, 1, Control: Control(field)) };
                }).ToArray();
            int[] fallbackWidths = configured.Length >= 2 ? configured : [120, 160];
            var fallbackTracks = fallback.Select(row => Tracks(fallbackWidths, 2, row, category ?? view)).ToArray();
            return new DirPreviewCategory(label, fallbackWidths, fallback, fallbackTracks);
        }
        var bottom = rows.ContainsKey("-1") || categoryTracks.Contains("-1") ? Group("-1", categoryTracks["-1"].FirstOrDefault()) : null;
        return new(tracks[""].FirstOrDefault()?.Widths ?? currentWidths, rows[""],
            categories.Where(category => Attribute(category, "index") != "-1")
                .Select(category => Group(Attribute(category, "index"), category)).ToArray(),
            tracks[""], bottom?.Rows.Count > 0 ? bottom : null);
    }

    private static bool Break(XElement node) => Is(node, "div") &&
        Attribute(node, "class").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Contains("Break", Names);

    private static bool BreakMarkup(string value) =>
        Regex.IsMatch(value, """^\s*<div\b[^>]*\bclass\s*=\s*(['"])[^'"]*\bBreak\b[^'"]*\1[^>]*(?:/>|>\s*</div>)\s*$""",
            RegexOptions.IgnoreCase, TimeSpan.FromMilliseconds(100));

    private static string? DirColumnCaption(string value)
    {
        var match = Regex.Match(value,
            """^\s*<div\b[^>]*\sclass\s*=\s*(['"])[^'"]*\bLabelDescription\b[^'"]*\1[^>]*>(?<text>[^<]*)</div>\s*$""",
            RegexOptions.IgnoreCase, TimeSpan.FromMilliseconds(100));
        return match.Success ? System.Net.WebUtility.HtmlDecode(match.Groups["text"].Value).Trim() : null;
    }

    private static DirPreviewTracks Tracks(int[] configured, int slots, DirPreviewCell[] cells, XElement source)
    {
        var count = Math.Max(slots, Math.Max(configured.Length,
            cells.Select(cell => cell.Column + cell.Span - 1).DefaultIfEmpty().Max()));
        var widths = Enumerable.Range(0, count).Select(index => index < configured.Length ? configured[index] : 80).ToArray();
        var anchor = int.TryParse(Attribute(source, "anchor"), out var value) && value >= 0 && value < count ? value : -1;
        if (anchor >= 0)
        {
            var next = Array.FindIndex(widths, anchor, width => width > 0);
            if (next >= 0) anchor = next;
        }
        return new(widths, anchor);
    }

    private static DirPreviewControl? Control(XElement field)
    {
        var items = Child(field, "items");
        var style = items is null ? "" : Attribute(items, "style");
        var type = Attribute(field, "type");
        var rows = int.TryParse(Attribute(field, "rows"), out var height) ? Math.Clamp(height, 1, 30) : 1;
        var kind = Names.Equals(type, "Boolean") ? "boolean" : rows > 1 ? "multiline" :
            Names.Equals(style, "DropDownList") ? "select" : Names.Equals(type, "DateTime") ? "date" :
            Names.Equals(style, "AutoComplete") ? "lookup" : Numeric(field) ? "number" : "text";
        var required = Names.Equals(Attribute(field, "allowNulls"), "false");
        var readOnly = Flag(field, "readOnly") || Flag(field, "inactivate") || Flag(field, "external");
        var option = kind == "select" && items is not null ? Children(items, "item").Select(item =>
            First(Attribute(item, "value"), Caption(item), item.Value.Trim())).FirstOrDefault() : null;
        return kind != "text" || required || readOnly ? new(kind, required, readOnly, rows, option) : null;
    }

    private static bool Numeric(XElement field)
        => Names.Equals(Attribute(field, "type"), "Decimal") || Child(field, "items") is { } items &&
            Names.Equals(Attribute(items, "style"), "Numeric");
    private static int GridWidth(XElement field)
        => int.TryParse(Attribute(field, "width"), out var value) && value >= 0
            ? (value == 0 ? 0 : Math.Max(30, value)) : 80;

    private static IEnumerable<string> ColumnNames(XElement view)
    {
        foreach (var item in view.Descendants().Where(item => Is(item, "item") || Is(item, "field") || Is(item, "column")))
        {
            if (item.Ancestors().TakeWhile(parent => parent != view).Any(Hidden) || Hidden(item)) continue;
            var name = First(Attribute(item, "field"), Attribute(item, "name"));
            if (name.Length > 0)
            {
                yield return name;
                continue;
            }
            var value = First(Attribute(item, "value"), item.HasElements ? "" : item.Value);
            var mask = XmlViewWidths.LayoutMask.Match(value);
            if (mask.Success) value = value[mask.Length..];
            foreach (var part in value.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
            {
                var reference = XmlViewWidths.LayoutFields.Match(part);
                if (reference.Success && XmlViewWidths.IsField(reference))
                    yield return reference.Groups["name"].Value;
                else if (!reference.Success && BareField.IsMatch(part)) yield return part;
            }
        }
    }

    private static bool Is(XElement node, string name) => Names.Equals(node.Name.LocalName, name);
    private static IEnumerable<XElement> Children(XElement node, string name) => node.Elements().Where(child => Is(child, name));
    private static XElement? Child(XElement node, string name) => Children(node, name).FirstOrDefault();
    private static string Attribute(XElement node, string name) =>
        node.Attributes().FirstOrDefault(attribute => Names.Equals(attribute.Name.LocalName, name))?.Value.Trim() ?? "";
    private static bool Flag(XElement node, string name) => Names.Equals(Attribute(node, name), "true");
    private static bool Hidden(XElement node) => Flag(node, "hidden");
    private static string DirLabel(XElement field, string name) => First(Caption(Child(field, "label")), FieldCaption(field, name));
    private static string FieldCaption(XElement field, string name) =>
        First(Caption(Child(field, "header")), Caption(Child(field, "label")), Caption(Child(field, "title")),
            Attribute(field, "label"), Caption(field), name);
    private static string Caption(XElement? node) => node is null ? "" :
        First(Attribute(node, "v"), Attribute(node, "e"), node.HasElements ? "" : node.Value.Trim());
    private static string First(params string[] values) => values.FirstOrDefault(value => value.Length > 0) ?? "";
}
