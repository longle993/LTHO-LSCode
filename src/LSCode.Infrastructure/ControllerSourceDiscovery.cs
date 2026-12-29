using System.Collections.Concurrent;
using System.Net;
using System.Text.RegularExpressions;
using LSCode.Core;

namespace LSCode.Infrastructure;

internal sealed record ControllerSourceResult(string File, string[] Files, string[] Stores);

internal sealed class ControllerSourceDiscovery
{
    private const int MaxSourceReads = 8;
    private static readonly string[] PrimaryFolders = ["Dir", "Filter", "Grid", "Lookup", "Report"];
    private static readonly string[] EntityControllerFolders = ["Filter", "Grid", "Lookup"];
    private static readonly StringComparer Paths = StringComparer.OrdinalIgnoreCase;
    private static readonly Regex FormTags = new(
        """<!--[\s\S]*?-->|<form\b(?<form>(?:[^>"']|"[^"]*"|'[^']*')*)>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex FormAttributes = new(
        """(?<key>[\w:-]+)\s*=\s*(?<quote>['"])(?<value>.*?)\k<quote>""",
        RegexOptions.Singleline | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex UploadTransferId = new(
        """<!ENTITY\s+TransferID\s+(?<quote>['"])(?<name>[\w.-]+)\k<quote>\s*>""",
        RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex RelativeController = new(
        """<!ENTITY\s+CheckRelativeParameter\s+(?<quote>['"])[^'"]*'[^']*'\s*,\s*'[^']*'\s*,\s*'(?<name>[\w.*-]+)'[^'"]*\k<quote>\s*>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex ParentController = new(
        """<!ENTITY\s+ParentController\s+(?<quote>['"])(?<name>[\w.-]+)\k<quote>\s*>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex ControllerIdentity = new(
        """<!ENTITY\s+(?:%\s*)?[\w.:-]*Identity\s+(?<quote>['"])(?<name>[\w.-]+)\k<quote>\s*>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));
    private static readonly Regex SourceToken = new(
        """(?<=[.&])(?<name>[A-Za-z_][\w-]*)(?![\w-])""",
        RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(300));

    private sealed record ControllerRelations(ILookup<string, string> ReferencedBy);

    private sealed class PrimarySourcePreview : IDisposable
    {
        private static readonly TimeSpan Interval = TimeSpan.FromMilliseconds(350);
        private readonly object gate = new();
        private readonly List<string> files = [];
        private readonly HashSet<string> known = new(Paths);
        private readonly Timer timer;
        private readonly string? main;
        private readonly bool mobile;
        private readonly IProgress<object> progress;
        private readonly CancellationToken ct;
        private int reported;
        private bool disposed;

        public PrimarySourcePreview(string? main, bool mobile, IProgress<object> progress, CancellationToken ct)
        {
            this.main = main;
            this.mobile = mobile;
            this.progress = progress;
            this.ct = ct;
            if (main is not null) Add([main]);
            timer = new Timer(_ => Flush(), null, Interval, Interval);
        }

        public void Add(IEnumerable<string> paths)
        {
            lock (gate)
                foreach (var path in paths)
                    if (known.Add(path)) files.Add(path);
        }

        public void Flush()
        {
            lock (gate)
            {
                if (disposed || ct.IsCancellationRequested || files.Count == reported) return;
                reported = files.Count;
                progress.Report(new ControllerSourceResult(main ?? (mobile && reported == 1 ? files[0] : ""), [.. files], []));
            }
        }

        public void Dispose()
        {
            lock (gate) disposed = true;
            timer.Dispose();
        }
    }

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
        CancellationToken ct, bool primaryOnly, bool mobile, string workspaceRoot = "")
    {
        root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root));
        var menuLink = Uri.UnescapeDataString(link.Split('?', '#')[0]);
        var file = !mobile || HasExtension(menuLink, ".aspx") ? ProjectConventions.ResolveMenuFile(root, link) : null;
        using var preview = primaryOnly && progress is not null ? new PrimarySourcePreview(file, mobile, progress, ct) : null;
        preview?.Flush();
        ct.ThrowIfCancellationRequested();
        var read = CachedReader(ct);
        var includeExistence = new ConcurrentDictionary<string, Lazy<bool>>(Paths);
        var main = file is not null && HasExtension(file, ".aspx") ? read(file) : "";
        var names = ProjectConventions.Controllers(main);
        var metadata = ProjectConventions.ControllerFromPageMetadata(root, sysId, link, allowWithMain: mobile);
        if (mobile && metadata is null && Path.IsPathFullyQualified(workspaceRoot) && !Paths.Equals(root, workspaceRoot))
            metadata = ProjectConventions.ControllerFromPageMetadata(workspaceRoot, sysId, link, allowWithMain: true);
        if (!string.IsNullOrWhiteSpace(metadata)) names = [metadata];
        if (mobile && metadata is not null && !string.IsNullOrWhiteSpace(sysId)) names = [metadata, sysId];
        if (names.Count == 0 && !string.IsNullOrWhiteSpace(sysId)) names = [sysId];
        var stem = Path.GetFileNameWithoutExtension(file ?? menuLink);
        var related = new HashSet<string>(names.Count == 0 ? [stem] : names, Paths);
        related.UnionWith(ProjectConventions.FormControllers(main));
        var relationSeeds = related.ToArray();

        var dataRoots = new[] { Path.Combine(root, "App_Data"), Path.Combine(root, "AppData") }
            .Where(Directory.Exists).ToArray();
        var scanRoots = dataRoots.Length == 0 ? [root] : dataRoots;
        var controllerRoots = scanRoots.SelectMany(folder =>
            new[] { Path.Combine(folder, "Controllers"), Path.Combine(folder, "Controller"), folder })
            .Where(Directory.Exists).ToArray();
        var directFilesFound = new List<string>();
        foreach (var path in PrimaryFiles(controllerRoots, related, PrimaryFolders, ct).Distinct(Paths))
        {
            directFilesFound.Add(path);
            preview?.Add([path]);
        }
        preview?.Flush();
        ct.ThrowIfCancellationRequested();
        var direct = directFilesFound.ToArray();
        var details = direct.Where(path => Paths.Equals(Path.GetFileName(Path.GetDirectoryName(path)), "Dir"))
            .SelectMany(path => ProjectConventions.GridControllers(ReadPrimaryDefinition(path))).Distinct(Paths).ToArray();
        var uploadNames = new HashSet<string>(Paths);
        foreach (var grid in direct.Where(path => Paths.Equals(Path.GetFileName(Path.GetDirectoryName(path)), "Grid")))
        {
            var source = ReadPrimaryDefinition(grid);
            if (!source.Contains("ExportImportTemplate.UploadController", StringComparison.Ordinal)) continue;
            uploadNames.Add(Path.GetFileNameWithoutExtension(grid));
            foreach (Match transfer in UploadTransferId.Matches(source)) uploadNames.Add(transfer.Groups["name"].Value);
        }
        var uploads = PrimaryFiles(controllerRoots, uploadNames, [Path.Combine("Templates", "Upload")], ct).ToArray();
        preview?.Add(uploads);
        var importForms = uploads.Select(upload => Path.GetFileNameWithoutExtension(upload) + "Import").Distinct(Paths).ToArray();
        var sourceFiles = ControllerFiles(controllerRoots, ct).Distinct(Paths).ToArray();
        var sourceByPath = sourceFiles.ToDictionary(path => path, path => path, Paths);
        var sourceIndex = sourceFiles.ToLookup(path => Path.GetFileNameWithoutExtension(path)!, Paths);
        direct = direct.Concat(PrimaryFiles(controllerRoots, details, ["Grid", "Dir"], ct, sourceByPath))
            .Concat(PrimaryFiles(controllerRoots, importForms, ["Filter"], ct, sourceByPath)).Concat(uploads).Distinct(Paths).ToArray();
        preview?.Add(direct);
        var dependencyForms = new ConcurrentDictionary<string, string[]>(Paths);
        Action<string, string>? showDependency = preview is null ? null : (path, text) =>
        {
            IEnumerable<string> controllers = FormsOfDependency(path, text);
            if (EntityController(path) is { } controller) controllers = controllers.Prepend(controller);
            preview.Add(PrimaryFiles(controllerRoots, controllers.SelectMany(ControllerFamily), EntityControllerFolders, ct, sourceByPath));
        };
        var entityDependencies = direct.AsParallel().AsOrdered().WithDegreeOfParallelism(MaxSourceReads).WithCancellation(ct)
            .SelectMany(definition => XmlIncludes.Dependencies(definition, ReadPrimaryDefinition(definition), root, read, IncludeExists, ct, showDependency))
            .Distinct(Paths)
            .ToArray();
        var entityControllers = entityDependencies
            .Select(EntityController).OfType<string>()
            .Concat(entityDependencies.SelectMany(path => FormsOfDependency(path, ReadPrimaryDefinition(path))))
            .SelectMany(ControllerFamily)
            .Distinct(Paths)
            .ToArray();
        direct = direct.Concat(PrimaryFiles(controllerRoots, entityControllers, EntityControllerFolders, ct, sourceByPath))
            .Distinct(Paths).ToArray();
        preview?.Flush();
        related.UnionWith(direct.Select(path => Path.GetFileNameWithoutExtension(path)));
        var primaryRelations = BuildRelations(sourceIndex, relationSeeds, read, ct);
        var wildcardRelations = relationSeeds.Any(name => name.EndsWith("Tran", StringComparison.OrdinalIgnoreCase))
            ? primaryRelations.ReferencedBy["*"] : [];
        var primaryPending = new Queue<string>(related);
        while (primaryPending.TryDequeue(out var name))
        {
            preview?.Add(sourceIndex[name]);
            foreach (var child in primaryRelations.ReferencedBy[name].Concat(wildcardRelations)
                         .Concat(ControllerFamily(name)).Distinct(Paths))
                if (related.Add(child)) primaryPending.Enqueue(child);
            foreach (var definition in sourceIndex[name])
                foreach (var child in ProjectConventions.GridControllers(ReadPrimaryDefinition(definition))
                             .Concat(ProjectConventions.FormControllers(ReadPrimaryDefinition(definition)))
                             .SelectMany(ControllerFamily))
                    if (related.Add(child)) primaryPending.Enqueue(child);
        }
        direct = direct.Concat(PrimaryFiles(controllerRoots, related, PrimaryFolders, ct, sourceByPath))
            .Distinct(Paths).ToArray();
        preview?.Add(direct);
        preview?.Flush();
        var primaryTemplates = direct.SelectMany(definition => ReportTemplatesRoot(definition, root) is { } templatesRoot
            ? FindTemplates(ReadPrimaryDefinition(definition), templatesRoot, ct)
            : []);
        var primary = direct.Concat(primaryTemplates);
        var directFiles = (file is null ? primary : primary.Prepend(file)).Distinct(Paths).ToArray();
        ct.ThrowIfCancellationRequested();
        if (primaryOnly) return new(file ?? (mobile && direct.Length == 1 ? direct[0] : ""), directFiles, []);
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
                foreach (var dependency in XmlIncludes.Dependencies(definition, source, root, read, IncludeExists, ct))
                {
                    entityFiles.Add(dependency);
                    Observe(dependency, read(dependency), definition);
                }
            }
        }

        var otherFiles = related.SelectMany(name => byName[name])
            .Where(path => !IsController(path) && !IsPrintTemplate(path) && File.Exists(path));
        var matches = directFiles.Concat(checkedPaths).Concat(otherFiles).Concat(entityFiles).Concat(templates).Distinct(Paths).ToArray();
        var entry = file ?? matches.FirstOrDefault() ?? throw new FileNotFoundException("Không tìm thấy file controller.");
        return new(entry, matches.Prepend(entry).Distinct(Paths).ToArray(), procedures.Order(Paths).ToArray());

        bool IncludeExists(string path) => includeExistence.GetOrAdd(path,
            static candidate => new Lazy<bool>(() => File.Exists(candidate))).Value;

        string[] FormsOfDependency(string path, string text) => dependencyForms.GetOrAdd(path,
            static (_, source) => ProjectConventions.FormControllers(source).ToArray(), text);

        static string? EntityController(string path) =>
            IsController(path) && EntityControllerFolders.Contains(Path.GetFileName(Path.GetDirectoryName(path)), Paths)
                ? Path.GetFileNameWithoutExtension(path) : null;

        string ReadPrimaryDefinition(string path)
        {
            try { return read(path); }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException) { return ""; }
        }

        void Observe(string path, string text, string definition)
        {
            if (checkedPaths.Add(path))
            {
                procedures.UnionWith(ControllerSourceInfo.Read(text, definition).Procedures);
                foreach (var child in ProjectConventions.GridControllers(text).Concat(ProjectConventions.FormControllers(text))
                             .SelectMany(ControllerFamily))
                    if (related.Add(child)) pending.Enqueue(child);
            }
            if (ReportTemplatesRoot(definition, root) is { } templatesRoot)
                foreach (var template in FindTemplates(text, templatesRoot, ct, byName)) templates.Add(template);
        }
    }

    internal static Func<string, string> CachedReader(CancellationToken ct)
    {
        var files = new ConcurrentDictionary<string, Lazy<string>>(Paths);
        return path =>
        {
            ct.ThrowIfCancellationRequested();
            var read = files.GetOrAdd(path, static candidate => new Lazy<string>(() => File.ReadAllText(candidate)));
            try { return read.Value; }
            catch
            {
                files.TryRemove(new KeyValuePair<string, Lazy<string>>(path, read));
                throw;
            }
        };
    }

    private static IEnumerable<string> PrimaryFiles(IEnumerable<string> controllerRoots, IEnumerable<string> names,
        IEnumerable<string> folders, CancellationToken ct, IReadOnlyDictionary<string, string>? index = null)
    {
        var stems = names.Where(name => name.Length > 0 && Path.GetFileName(name) == name &&
            name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0).ToArray();
        foreach (var folder in folders)
            foreach (var controllerRoot in controllerRoots)
                foreach (var name in stems)
                    foreach (var extension in new[] { ".f", ".xml" })
                    {
                        ct.ThrowIfCancellationRequested();
                        var candidate = Path.Combine(controllerRoot, folder, name + extension);
                        if (index is not null)
                        {
                            if (index.TryGetValue(candidate, out var actual)) yield return actual;
                        }
                        else if (File.Exists(candidate)) yield return candidate;
                    }
    }

    private static IEnumerable<string> ControllerFamily(string name)
    {
        yield return name;
        if (!name.EndsWith("Filter", StringComparison.OrdinalIgnoreCase)) yield break;
        var prefix = name[..^"Filter".Length];
        yield return prefix + "Form";
        yield return prefix + "MultiForm";
        yield return prefix + "Grid";
        yield return prefix + "MultiGrid";
        yield return prefix + "Lookup";
    }

    private static IEnumerable<string> ControllerFiles(IEnumerable<string> controllerRoots, CancellationToken ct)
    {
        foreach (var root in controllerRoots)
            foreach (var folder in PrimaryFolders)
            {
                var path = Path.Combine(root, folder);
                if (!Directory.Exists(path)) continue;
                foreach (var file in Directory.EnumerateFiles(path, "*", SearchOption.TopDirectoryOnly))
                {
                    ct.ThrowIfCancellationRequested();
                    if (IsController(file)) yield return file;
                }
            }
    }

    private static ControllerRelations BuildRelations(ILookup<string, string> byName, IReadOnlyCollection<string> seeds,
        Func<string, string> read, CancellationToken ct)
    {
        var names = byName.Select(group => group.Key).ToHashSet(Paths);
        var references = new List<(string Key, string Controller)>();
        var prefixes = seeds.Select(ControllerPrefix).Where(prefix => prefix.Length > 0).Distinct(Paths).ToArray();
        var candidates = byName.Where(group => prefixes.Any(prefix => group.Key.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) ||
                group.Key.StartsWith("View", StringComparison.OrdinalIgnoreCase))
            .SelectMany(group => group).Where(IsSourceController).Distinct(Paths).ToArray();
        var contents = ReadCandidates(candidates).ToDictionary(item => item.Path, item => item.Text, Paths);
        var supplemental = contents.Values.SelectMany(text => ControllerIdentity.Matches(text).Cast<Match>())
            .SelectMany(match => byName["DP" + match.Groups["name"].Value + "ViewForm"])
            .Where(IsSourceController).Where(path => !contents.ContainsKey(path)).Distinct(Paths).ToArray();
        foreach (var (path, text) in ReadCandidates(supplemental)) contents[path] = text;
        foreach (var (path, text) in contents)
        {
            ct.ThrowIfCancellationRequested();
            var controller = Path.GetFileNameWithoutExtension(path);
            foreach (Match match in RelativeController.Matches(text).Concat(ParentController.Matches(text)))
                references.Add((match.Groups["name"].Value, controller));
            foreach (Match match in SourceToken.Matches(text))
            {
                var reference = match.Groups["name"].Value;
                if (!Paths.Equals(reference, controller) && names.Contains(reference))
                    references.Add((reference, controller));
            }
            foreach (Match match in ControllerIdentity.Matches(text))
                foreach (var form in byName["DP" + match.Groups["name"].Value + "ViewForm"].Where(IsSourceController))
                    references.Add((controller, Path.GetFileNameWithoutExtension(form)));
        }
        return new(references.Distinct().ToLookup(item => item.Key, item => item.Controller, Paths));

        IEnumerable<(string Path, string Text)> ReadCandidates(string[] paths)
        {
            var texts = new string?[paths.Length];
            // Limit concurrent reads on the shared source folder, retaining deterministic result order.
            Parallel.For(0, paths.Length, new ParallelOptions { MaxDegreeOfParallelism = MaxSourceReads, CancellationToken = ct }, i =>
            {
                try { texts[i] = read(paths[i]); }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException) { }
            });
            for (var i = 0; i < paths.Length; i++)
                if (texts[i] is { } text) yield return (paths[i], text);
        }
    }

    private static string ControllerPrefix(string name)
    {
        if (name.Length < 2) return name;
        if (char.IsLower(name[0]))
        {
            var firstUpper = Enumerable.Range(1, name.Length - 1).FirstOrDefault(index => char.IsUpper(name[index]));
            return firstUpper > 0 ? name[..firstUpper] : name;
        }
        var firstLower = Enumerable.Range(1, name.Length - 1).FirstOrDefault(index => char.IsLower(name[index]));
        if (firstLower > 1) return name[..(firstLower - 1)];
        var nextUpper = Enumerable.Range(2, Math.Max(0, name.Length - 2)).FirstOrDefault(index => char.IsUpper(name[index]));
        return nextUpper > 0 ? name[..nextUpper] : name;
    }

    private static string? ReportTemplatesRoot(string definition, string root)
    {
        for (var folder = Path.GetDirectoryName(definition); folder is not null && !Paths.Equals(folder, root);
             folder = Path.GetDirectoryName(folder))
            if (Paths.Equals(Path.GetFileName(folder), "Report"))
                return Path.Combine(Path.GetDirectoryName(folder)!, "Templates");
        return null;
    }

    private static IEnumerable<string> FindTemplates(string text, string root, CancellationToken ct,
        ILookup<string, string>? index = null)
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
                        reference.StartsWith('/') || reference.Split('/').Any(part => part is ".." or "." or "" ||
                            part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)) continue;
                    var fileName = Path.GetFileName(reference);
                    var hasExtension = IsPrintTemplate(fileName);
                    if (!hasExtension) reference += extension;
                    var preferredFolder = Path.GetExtension(reference).ToLowerInvariant() switch
                    {
                        ".xlsx" => "Excel",
                        ".rpt" => "Rpt",
                        ".frx" => "Frx",
                        _ => folder
                    };
                    if (!reference.Contains('/'))
                    {
                        var preferred = Path.Combine(root, preferredFolder, reference);
                        if (File.Exists(preferred)) { yield return preferred; continue; }
                        var exact = Path.Combine(root, reference);
                        if (File.Exists(exact)) { yield return exact; continue; }
                        if (index is null) continue;
                        var candidates = index[Path.GetFileNameWithoutExtension(reference)]
                            .Where(path => Paths.Equals(Path.GetFileName(path), reference) &&
                                path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(path))
                            .Take(2).ToArray();
                        if (candidates.Length == 1) yield return candidates[0];
                    }
                    else
                    {
                        var relative = reference.Replace('/', Path.DirectorySeparatorChar);
                        var resolved = Path.Combine(root, relative);
                        if (!File.Exists(resolved)) resolved = Path.Combine(root, preferredFolder, relative);
                        if (File.Exists(resolved)) yield return resolved;
                    }
                }
        }
    }

    internal static bool IsPrintTemplate(string path) => HasExtension(path, ".xlsx") || HasExtension(path, ".rpt") || HasExtension(path, ".frx");
    private static bool IsSourceController(string path) => IsController(path) &&
        PrimaryFolders.Contains(Path.GetFileName(Path.GetDirectoryName(path)), Paths);
    private static bool IsController(string path) => HasExtension(path, ".f") || HasExtension(path, ".xml");
    private static bool HasExtension(string path, string extension) => Paths.Equals(Path.GetExtension(path), extension);
}
