using System.Collections.Concurrent;
using System.Net;
using System.Text.RegularExpressions;
using LSCode.Core;

namespace LSCode.Infrastructure;

internal sealed record ControllerSourceResult(string File, string[] Files, string[] Stores);

internal sealed class ControllerSourceDiscovery
{
    private static readonly string[] PrimaryFolders = ["Filter", "Grid", "Dir", "Lookup", "Report"];
    private static readonly StringComparer Paths = StringComparer.OrdinalIgnoreCase;
    private static readonly Regex FormTags = new(
        """<!--[\s\S]*?-->|<form\b(?<form>(?:[^>"']|"[^"]*"|'[^']*')*)>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex FormAttributes = new(
        """(?<key>[\w:-]+)\s*=\s*(?<quote>['"])(?<value>.*?)\k<quote>""",
        RegexOptions.Singleline | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));

    private sealed class IndexSlot
    {
        public ILookup<string, string>? ByName;
    }

    private readonly ConcurrentDictionary<string, IndexSlot> indexes = new(Paths);

    public void Invalidate(string root)
    {
        if (Path.IsPathFullyQualified(root))
            indexes.TryRemove(Path.TrimEndingDirectorySeparator(Path.GetFullPath(root)), out _);
    }

    public void InvalidateContaining(string path)
    {
        if (!Path.IsPathFullyQualified(path)) return;
        path = Path.GetFullPath(path);
        foreach (var root in indexes.Keys)
            if (Paths.Equals(root, path) || path.StartsWith(Path.EndsInDirectorySeparator(root) ? root : root + Path.DirectorySeparatorChar,
                StringComparison.OrdinalIgnoreCase)) indexes.TryRemove(root, out _);
    }

    public ControllerSourceResult Find(string root, string link, string sysId, IProgress<object>? progress,
        CancellationToken ct, bool primaryOnly = false)
    {
        root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root));
        var file = ProjectConventions.ResolveMenuFile(root, link);
        var read = CachedReader(ct);
        var main = file is not null && HasExtension(file, ".aspx") ? read(file) : "";
        var names = ProjectConventions.Controllers(main);
        var metadata = ProjectConventions.ControllerFromPageMetadata(root, sysId, link);
        if (!string.IsNullOrWhiteSpace(metadata)) names = [metadata];
        if (names.Count == 0 && !string.IsNullOrWhiteSpace(sysId)) names = [sysId];
        var stem = Path.GetFileNameWithoutExtension(file ?? Uri.UnescapeDataString(link.Split('?', '#')[0]));
        var related = new HashSet<string>(names.Count == 0 ? [stem] : names, Paths);
        related.UnionWith(ProjectConventions.FormControllers(main));

        var dataRoots = new[] { Path.Combine(root, "App_Data"), Path.Combine(root, "AppData") }
            .Where(Directory.Exists).ToArray();
        var scanRoots = dataRoots.Length == 0 ? [root] : dataRoots;
        var direct = PrimaryFiles(scanRoots, related, ct).ToArray();
        var directFiles = (file is null ? direct : direct.Prepend(file)).Distinct(Paths).ToArray();
        if (primaryOnly) return new(file ?? "", directFiles, []);
        if (directFiles.Length > 0)
            progress?.Report(new ControllerSourceResult(file ?? directFiles[0], directFiles, []));

        if (indexes.Count >= 8 && !indexes.ContainsKey(root)) indexes.Clear();
        var slot = indexes.GetOrAdd(root, _ => new IndexSlot());
        var byName = Volatile.Read(ref slot.ByName);
        if (byName is null)
        {
            var files = scanRoots.SelectMany(folder => WorkspaceFileIndex.Files(folder, ct, false)).Take(100001).ToArray();
            if (files.Length > 100000) throw new IOException("Project vượt 100000 file; cần thu hẹp thư mục.");
            ct.ThrowIfCancellationRequested();
            byName = files.ToLookup(path => Path.GetFileNameWithoutExtension(path), Paths);
            Volatile.Write(ref slot.ByName, byName);
        }

        var procedures = new HashSet<string>(ControllerSourceInfo.Read(main, file).Procedures, Paths);
        var pending = new Queue<string>(related);
        var checkedPaths = new HashSet<string>(Paths);
        var entityFiles = new HashSet<string>(Paths);
        var templates = new HashSet<string>(Paths);
        var controllerFiles = direct.ToLookup(Path.GetFileNameWithoutExtension, Paths);
        while (pending.TryDequeue(out var name))
        {
            ct.ThrowIfCancellationRequested();
            foreach (var definition in byName[name].Concat(controllerFiles[name]).Where(IsController).Distinct(Paths))
            {
                ct.ThrowIfCancellationRequested();
                if (!File.Exists(definition)) continue;
                var source = read(definition);
                Observe(definition, source, definition);
                foreach (var dependency in XmlIncludes.Dependencies(definition, source, root, read, ct))
                {
                    entityFiles.Add(dependency);
                    Observe(dependency, read(dependency), definition);
                }
            }
        }

        var otherFiles = related.SelectMany(name => byName[name])
            .Where(path => !IsController(path) && !IsPrintTemplate(path) && File.Exists(path));
        var matches = checkedPaths.Concat(otherFiles).Concat(entityFiles).Concat(templates).Distinct(Paths).ToArray();
        var entry = file ?? matches.FirstOrDefault() ?? throw new FileNotFoundException("Không tìm thấy file controller.");
        return new(entry, matches.Prepend(entry).Distinct(Paths).ToArray(), procedures.Order(Paths).ToArray());

        void Observe(string path, string text, string definition)
        {
            if (checkedPaths.Add(path))
            {
                procedures.UnionWith(ControllerSourceInfo.Read(text, definition).Procedures);
                foreach (var child in ProjectConventions.GridControllers(text).Concat(ProjectConventions.FormControllers(text)))
                    if (related.Add(child)) pending.Enqueue(child);
            }
            if (ReportTemplatesRoot(definition, root) is { } templatesRoot)
                foreach (var template in FindTemplates(text, templatesRoot, byName, ct)) templates.Add(template);
        }
    }

    internal static Func<string, string> CachedReader(CancellationToken ct)
    {
        var files = new Dictionary<string, string>(Paths);
        return path =>
        {
            ct.ThrowIfCancellationRequested();
            if (!files.TryGetValue(path, out var content)) files[path] = content = File.ReadAllText(path);
            return content;
        };
    }

    private static IEnumerable<string> PrimaryFiles(IEnumerable<string> roots, IEnumerable<string> names, CancellationToken ct)
    {
        var stems = names.Where(name => name.Length > 0 && Path.GetFileName(name) == name &&
            name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0).ToArray();
        var controllerRoots = roots.SelectMany(root => new[] { Path.Combine(root, "Controllers"), Path.Combine(root, "Controller"), root })
            .Where(Directory.Exists).ToArray();
        foreach (var folder in PrimaryFolders)
            foreach (var controllerRoot in controllerRoots)
                foreach (var name in stems)
                    foreach (var extension in new[] { ".f", ".xml" })
                    {
                        ct.ThrowIfCancellationRequested();
                        var candidate = Path.Combine(controllerRoot, folder, name + extension);
                        if (File.Exists(candidate)) yield return candidate;
                    }
    }

    private static string? ReportTemplatesRoot(string definition, string root)
    {
        for (var folder = Path.GetDirectoryName(definition); folder is not null && !Paths.Equals(folder, root);
             folder = Path.GetDirectoryName(folder))
            if (Paths.Equals(Path.GetFileName(folder), "Report"))
                return Path.Combine(Path.GetDirectoryName(folder)!, "Templates");
        return null;
    }

    private static IEnumerable<string> FindTemplates(string text, string root, ILookup<string, string> index, CancellationToken ct)
    {
        foreach (Match tag in FormTags.Matches(text))
        {
            ct.ThrowIfCancellationRequested();
            if (!tag.Groups["form"].Success) continue;
            var attributes = FormAttributes.Matches(tag.Groups["form"].Value).Cast<Match>()
                .ToLookup(attr => attr.Groups["key"].Value, attr => WebUtility.HtmlDecode(attr.Groups["value"].Value).Trim(), Paths);
            var fastReport = attributes["type"].Concat(attributes["engine"])
                .Any(value => Paths.Equals(value, "frx") || Paths.Equals(value, "FastReport"));
            foreach (var (key, extension, folder) in new[]
                { ("templateFile", ".xlsx", "Excel"), ("reportFile", fastReport ? ".frx" : ".rpt", fastReport ? "Frx" : "Rpt"), ("fastReportFile", ".frx", "Frx") })
                foreach (var value in attributes[key])
                {
                    var reference = value.Replace('\\', '/').Trim();
                    if (reference.Length == 0 || reference.Contains('&') || reference.Contains(':') ||
                        reference.StartsWith('/') || reference.Split('/').Any(part => part is ".." or "." or "")) continue;
                    var fileName = Path.GetFileName(reference);
                    var hasExtension = IsPrintTemplate(fileName);
                    if (!hasExtension) reference += extension;
                    if (!reference.Contains('/'))
                    {
                        var resolvedExtension = Path.GetExtension(reference);
                        var preferredFolder = Paths.Equals(resolvedExtension, ".xlsx") ? "Excel" :
                            Paths.Equals(resolvedExtension, ".frx") ? "Frx" : folder;
                        var preferred = Path.Combine(root, preferredFolder, reference);
                        if (File.Exists(preferred)) { yield return preferred; continue; }
                        var candidates = index[Path.GetFileNameWithoutExtension(reference)]
                            .Where(path => Paths.Equals(Path.GetFileName(path), reference) &&
                                path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(path))
                            .Take(2).ToArray();
                        if (candidates.Length == 1) yield return candidates[0];
                    }
                    else
                    {
                        var resolved = Path.Combine(root, reference.Replace('/', Path.DirectorySeparatorChar));
                        if (File.Exists(resolved)) yield return resolved;
                    }
                }
        }
    }

    internal static bool IsPrintTemplate(string path) => HasExtension(path, ".xlsx") || HasExtension(path, ".rpt") || HasExtension(path, ".frx");
    private static bool IsController(string path) => HasExtension(path, ".f") || HasExtension(path, ".xml");
    private static bool HasExtension(string path, string extension) => Paths.Equals(Path.GetExtension(path), extension);
}
