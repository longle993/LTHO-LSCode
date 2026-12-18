using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DynamicTemplateStudio.Core.Interfaces;
using DynamicTemplateStudio.Core.Models;
using DynamicTemplateStudio.Core.Services;
using DynamicTemplateStudio.Core.Validation;

namespace DynamicTemplateStudio.Infrastructure.ProjectPersistence;

public sealed class ProjectRepository(ITemplateSerializer serializer)
{
    public Action<string>? AfterCommitFile { get; set; }
    private readonly SemaphoreSlim writes = new(1);
    private readonly Dictionary<string, string> fingerprints = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Guid> templateIds = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<string> skippedTemplates = [];
    private readonly HashSet<string> discoveredTemplates = new(StringComparer.OrdinalIgnoreCase);
    public IReadOnlyList<string> SkippedTemplates => skippedTemplates;

    private static string TemplateDirectory(string kind) => kind == "get" ? "templates/get" : "templates";
    private static string TemplatePath(string kind, string code) => TemplateDirectory(kind) + "/" + code + ".json";
    private static string SamplePath(TemplateDefinition template)
        => (template.Kind == "get" ? "samples/get/" : "samples/") + template.TemplateCode + ".sample.json";
    private static bool SameTemplate(TemplateDefinition a, TemplateDefinition b)
        => a.Kind == b.Kind && a.TemplateCode.Equals(b.TemplateCode, StringComparison.OrdinalIgnoreCase);
    private static IEnumerable<(string Kind, string Code)> ManifestTemplates(JsonObject manifest)
        => manifest["templates"]!.AsArray().Select(item => ("set", item!.GetValue<string>()))
            .Concat((manifest["getTemplates"]?.AsArray() ?? []).Select(item => ("get", item!.GetValue<string>())));

    public async Task<ProjectDefinition> OpenForTemplateSaveAsync(string folder, TemplateDefinition template, CancellationToken cancellation)
    {
        var directory = SafePath(folder, TemplateDirectory(template.Kind));
        var path = templateIds.Keys.FirstOrDefault(file => templateIds[file] == template.Id && fingerprints.ContainsKey(file) &&
            directory.Equals(Path.GetDirectoryName(file), StringComparison.OrdinalIgnoreCase))
            ?? SafePath(folder, TemplatePath(template.Kind, template.TemplateCode));
        var originalFingerprints = new Dictionary<string, string>(fingerprints, StringComparer.OrdinalIgnoreCase);
        try
        {
            var project = await OpenAsync(folder, cancellation);
            var exists = File.Exists(path);
            if (originalFingerprints.TryGetValue(path, out var expected)
                ? !exists || Hash(await File.ReadAllTextAsync(path, cancellation)) != expected : exists)
                throw new IOException($"File changed outside Studio: {path}. Reopen or export a copy.");
            return project;
        }
        finally
        {
            // Re-reading the project for a partial save must not mark unseen edits as part of the editing session.
            fingerprints.Clear();
            foreach (var (file, fingerprint) in originalFingerprints) fingerprints[file] = fingerprint;
        }
    }
    public static string SafePath(string root, string relative)
    {
        root = Path.GetFullPath(root);
        var path = Path.GetFullPath(Path.Combine(root, relative));
        if (!path.StartsWith(root.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new IOException("Path is outside the project folder.");
        for (var p = Path.GetDirectoryName(path); p is not null && p.Length >= root.Length; p = Path.GetDirectoryName(p))
            if (Directory.Exists(p) && File.GetAttributes(p).HasFlag(FileAttributes.ReparsePoint)) throw new IOException("Linked project directories are not supported for writing.");
        if (File.Exists(path) && File.GetAttributes(path).HasFlag(FileAttributes.ReparsePoint)) throw new IOException("Linked project files are not supported.");
        return path;
    }
    public async Task<ProjectDefinition> OpenAsync(string folder, CancellationToken cancellation = default)
    {
        if (File.Exists(SafePath(folder, ".studio/transaction.json"))) throw new IOException("An interrupted save was detected. Use Recover interrupted save before opening this folder.");
        var manifestPath = SafePath(folder, "project.json");
        var manifestText = await File.ReadAllTextAsync(manifestPath, cancellation);
        var manifest = JsonNode.Parse(manifestText)!.AsObject();
        if (manifest["schemaVersion"]?.GetValue<int>() != 1) throw new IOException("Unsupported project schema version.");
        var project = new ProjectDefinition { ProjectName = manifest["projectName"]!.GetValue<string>(), Description = manifest["description"]?.GetValue<string>() ?? "", Extra = manifest.Where(p => !new[] { "projectName", "description", "schemaVersion", "templates", "getTemplates" }.Contains(p.Key)).ToDictionary(p => p.Key, p => JsonSerializer.SerializeToElement(p.Value)) };
        var pathsSeen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var templatesWithSampleFile = new HashSet<TemplateDefinition>();
        skippedTemplates.Clear();
        discoveredTemplates.Clear();
        foreach (var (kind, code) in ManifestTemplates(manifest))
        {
            if (!TemplateValidator.SafeCode(code) || !pathsSeen.Add(TemplatePath(kind, code))) throw new IOException("Invalid or duplicate template code in manifest.");
            await LoadTemplateAsync(kind, code);
        }

        foreach (var kind in new[] { "set", "get" })
        {
            var templateDirectory = SafePath(folder, TemplateDirectory(kind));
            if (!Directory.Exists(templateDirectory)) continue;
            var paths = Directory.EnumerateFiles(templateDirectory, "*.json")
                .OrderBy(path => path, StringComparer.OrdinalIgnoreCase);
            foreach (var path in paths)
            {
                cancellation.ThrowIfCancellationRequested();
                var code = Path.GetFileNameWithoutExtension(path);
                var relative = TemplatePath(kind, code);
                if (pathsSeen.Contains(relative)) continue;
                try
                {
                    if (!TemplateValidator.SafeCode(code)) throw new IOException("Invalid template filename.");
                    await LoadTemplateAsync(kind, code);
                    pathsSeen.Add(relative);
                    discoveredTemplates.Add(relative);
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    skippedTemplates.Add(kind == "set" ? Path.GetFileName(path) : "get/" + Path.GetFileName(path));
                }
            }
        }

        async Task LoadTemplateAsync(string kind, string code)
        {
            var path = SafePath(folder, TemplatePath(kind, code));
            try
            {
                var text = await File.ReadAllTextAsync(path, cancellation);
                var template = serializer.Deserialize(text);
                if (template.TemplateCode != code) throw new IOException("Manifest code and template code differ.");
                template.Kind = kind;
                if (templateIds.TryGetValue(path, out var id)) template.Id = id;
                var sample = SafePath(folder, SamplePath(template));
                if (File.Exists(sample))
                {
                    template.SampleJson = await File.ReadAllTextAsync(sample, cancellation);
                    templatesWithSampleFile.Add(template);
                }
                project.Templates.Add(template); fingerprints[path] = Hash(text);
            }
            catch (Exception e) when (e is IOException or JsonException or InvalidOperationException) { throw new IOException($"Cannot open {path}: {e.Message}. Original files were not changed.", e); }
        }
        var metadata = SafePath(folder, ".studio/metadata.json");
        if (File.Exists(metadata))
        {
            var metadataText = await File.ReadAllTextAsync(metadata, cancellation); fingerprints[metadata] = Hash(metadataText);
            var saved = DocumentState.Restore(metadataText);
            foreach (var t in project.Templates)
            {
                var m = saved.Templates.FirstOrDefault(x => SameTemplate(x, t));
                if (m is null) continue;
                if (!templatesWithSampleFile.Contains(t)) t.SampleJson = m.SampleJson;
                t.Id = m.Id; t.DisplayName = m.DisplayName; t.Description = m.Description; t.TransactionEnabled = m.TransactionEnabled; t.CreatedAt = m.CreatedAt; t.ModifiedAt = m.ModifiedAt;
                foreach (var table in t.Tables)
                    foreach (var c in table.Columns)
                        c.Description = m.Tables.FirstOrDefault(x => x.Name == table.Name)?.Columns.FirstOrDefault(x => x.Name == c.Name)?.Description ?? "";
            }
        }
        foreach (var template in project.Templates)
            templateIds[SafePath(folder, TemplatePath(template.Kind, template.TemplateCode))] = template.Id;
        fingerprints[manifestPath] = Hash(manifestText);
        return project;
    }

    public async Task<ProjectDefinition> CreateAsync(string folder, CancellationToken cancellation)
    {
        if (File.Exists(SafePath(folder, ".studio/transaction.json")))
            throw new IOException("Khôi phục lượt lưu bị gián đoạn trước khi mở project.");
        var manifestPath = SafePath(folder, "project.json");
        var manifest = JsonSerializer.Serialize(new { projectName = new DirectoryInfo(folder).Name, schemaVersion = 1, templates = Array.Empty<string>() });
        await AtomicWriteAsync(manifestPath, manifest, cancellation, replaceExisting: false);
        return await OpenAsync(folder, cancellation);
    }

    public async Task<ProjectDefinition?> ReadDraftAsync(string folder, ProjectDefinition project, CancellationToken cancellation)
    {
        var path = SafePath(folder, ".studio/draft.json");
        if (!File.Exists(path)) return null;
        var text = await File.ReadAllTextAsync(path, cancellation);
        var draft = DocumentState.Restore(text);
        var omitted = JsonNode.Parse(text)?["OmittedDiscoveredTemplates"]?.Deserialize<string[]>() ?? [];
        foreach (var template in project.Templates)
        {
            var item = draft.Templates.FirstOrDefault(candidate => candidate.Kind == template.Kind &&
                (candidate.Id == template.Id || SameTemplate(candidate, template)));
            if (item is not null)
            {
                if (item.SampleJson == "{}") item.SampleJson = template.SampleJson;
                continue;
            }
            var relative = TemplatePath(template.Kind, template.TemplateCode);
            if (discoveredTemplates.Contains(relative) && !omitted.Contains(relative, StringComparer.OrdinalIgnoreCase))
                draft.Templates.Add(template);
        }
        return draft;
    }
    public async Task<bool> SaveAsync(ProjectDefinition project, string folder, CancellationToken cancellation = default)
        => (await SaveWithDiagnosticsAsync(project, folder, cancellation)).Count == 0;

    public Task<IReadOnlyList<(int TemplateIndex, Diagnostic Issue)>> SaveWithDiagnosticsAsync(
        ProjectDefinition project, string folder, CancellationToken cancellation = default)
        => SaveWithDiagnosticsAsync(project, folder, null, cancellation);

    public Task<IReadOnlyList<(int TemplateIndex, Diagnostic Issue)>> SaveTemplateWithDiagnosticsAsync(
        ProjectDefinition project, string folder, int templateIndex, CancellationToken cancellation = default)
        => SaveWithDiagnosticsAsync(project, folder, templateIndex, cancellation);

    private async Task<IReadOnlyList<(int TemplateIndex, Diagnostic Issue)>> SaveWithDiagnosticsAsync(
        ProjectDefinition project, string folder, int? templateIndex, CancellationToken cancellation)
    {
        await writes.WaitAsync(cancellation);
        try
        {
            Directory.CreateDirectory(folder);
            ValidateProject(project);
            if (File.Exists(SafePath(folder, ".studio/transaction.json"))) throw new IOException("Recover the interrupted save first.");
            var templatesToSave = project.Templates.Select((template, index) => (Template: template, Index: index))
                .Where(entry => templateIndex is null || entry.Index == templateIndex).ToArray();
            var errors = templatesToSave.SelectMany(entry => TemplateValidator.Validate(entry.Template, true)
                .Select(issue => (TemplateIndex: entry.Index, Issue: issue))).ToList();
            if (errors.Count > 0)
            {
                var retainedPaths = project.Templates.Select(t => TemplatePath(t.Kind, t.TemplateCode)).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var omitted = discoveredTemplates.Where(path => !retainedPaths.Contains(path)).ToArray();
                var draftText = DocumentState.CaptureForStorage(project);
                if (omitted.Length > 0)
                {
                    var document = JsonNode.Parse(draftText)!.AsObject();
                    document["OmittedDiscoveredTemplates"] = JsonSerializer.SerializeToNode(omitted);
                    draftText = document.ToJsonString(new() { WriteIndented = true });
                }
                await AtomicWriteAsync(SafePath(folder, ".studio/draft.json"), draftText, cancellation);
                var initialManifest = SafePath(folder, "project.json");
                if (!File.Exists(initialManifest))
                {
                    var text = JsonSerializer.Serialize(new { projectName = project.ProjectName, description = project.Description, schemaVersion = 1, templates = Array.Empty<string>() });
                    await AtomicWriteAsync(initialManifest, text, cancellation); fingerprints[initialManifest] = Hash(text);
                }
                return errors;
            }
            var files = new Dictionary<string, string?>();
            foreach (var (template, _) in templatesToSave)
                files[TemplatePath(template.Kind, template.TemplateCode)] = serializer.Serialize(template);
            files[".studio/metadata.json"] = DocumentState.CaptureForStorage(project);
            var manifest = JsonNode.Parse(JsonSerializer.Serialize(project.Extra))!.AsObject();
            manifest["projectName"] = project.ProjectName; manifest["description"] = project.Description; manifest["schemaVersion"] = 1;
            manifest["templates"] = TemplateCodes("set");
            var getTemplates = TemplateCodes("get");
            if (getTemplates.Count > 0) manifest["getTemplates"] = getTemplates;
            else manifest.Remove("getTemplates");
            JsonArray TemplateCodes(string kind) => new(project.Templates.Where(t => t.Kind == kind)
                .Select(t => (JsonNode?)JsonValue.Create(t.TemplateCode)).ToArray());
            var manifestText = manifest.ToJsonString(new() { WriteIndented = true });
            var manifestPath = SafePath(folder, "project.json");
            if (File.Exists(manifestPath))
            {
                var previous = JsonNode.Parse(await File.ReadAllTextAsync(manifestPath, cancellation))!.AsObject();
                var retained = project.Templates.Select(t => TemplatePath(t.Kind, t.TemplateCode)).ToHashSet(StringComparer.OrdinalIgnoreCase);
                foreach (var kind in new[] { "set", "get" })
                {
                    var directory = SafePath(folder, TemplateDirectory(kind));
                    var loaded = fingerprints.Keys.Where(path => Path.GetDirectoryName(path)?.Equals(directory, StringComparison.OrdinalIgnoreCase) == true)
                        .Select(Path.GetFileNameWithoutExtension);
                    foreach (var code in ManifestTemplates(previous).Where(item => item.Kind == kind).Select(item => item.Code)
                        .Concat(loaded).Distinct(StringComparer.OrdinalIgnoreCase))
                    {
                        if (code is null || !TemplateValidator.SafeCode(code)) throw new IOException("Unsafe code in original manifest.");
                        var relative = TemplatePath(kind, code);
                        if (!retained.Contains(relative)) files[relative] = null;
                    }
                }
            }
            files["project.json"] = manifestText; // Manifest is committed last.
            foreach (var (relative, _) in files)
            {
                var path = SafePath(folder, relative);
                if (fingerprints.TryGetValue(path, out var expected) && (!File.Exists(path) || Hash(await File.ReadAllTextAsync(path, cancellation)) != expected)) throw new IOException($"File changed outside Studio: {path}. Reopen or export a copy.");
                if (relative.StartsWith("templates/", StringComparison.Ordinal) && File.Exists(path) && !fingerprints.ContainsKey(path)) throw new IOException($"An untracked template file already exists: {path}. It will not be overwritten.");
            }
            var journal = SafePath(folder, ".studio/transaction.json");
            var backups = new Dictionary<string, string?>();
            foreach (var relative in files.Keys)
            {
                var path = SafePath(folder, relative);
                backups[relative] = File.Exists(path) ? await File.ReadAllTextAsync(path, cancellation) : null;
            }
            await AtomicWriteAsync(journal, JsonSerializer.Serialize(backups), cancellation);
            foreach (var (relative, text) in files)
            {
                var path = SafePath(folder, relative);
                if (text is null) { if (File.Exists(path)) File.Delete(path); fingerprints.Remove(path); }
                else { await AtomicWriteAsync(path, text, cancellation); fingerprints[path] = Hash(text); }
                AfterCommitFile?.Invoke(relative);
            }
            File.Delete(journal);
            var draft = SafePath(folder, ".studio/draft.json"); if (File.Exists(draft)) File.Delete(draft);
            return [];
        }
        finally { writes.Release(); }
    }
    public async Task RecoverAsync(string folder)
    {
        await writes.WaitAsync();
        try
        {
            var path = SafePath(folder, ".studio/transaction.json");
            var backups = JsonSerializer.Deserialize<Dictionary<string, string?>>(await File.ReadAllTextAsync(path))!;
            foreach (var (relative, text) in backups)
            {
                var target = SafePath(folder, relative);
                if (text is null) { if (File.Exists(target)) File.Delete(target); }
                else await AtomicWriteAsync(target, text);
            }
            File.Delete(path); fingerprints.Clear();
        }
        finally { writes.Release(); }
    }
    public async Task ExportAsync(ProjectDefinition project, string destination)
    {
        ValidateProject(project);
        var errors = project.Templates.SelectMany(t => TemplateValidator.Validate(t, true)).ToArray();
        if (errors.Length > 0) throw new InvalidOperationException(errors[0].ToString());
        if (Directory.Exists(destination) && Directory.EnumerateFileSystemEntries(destination).Any()) throw new IOException("Choose a new or empty export folder; existing files will not be overwritten.");
        await SaveAsync(project, destination);
    }
    private static void ValidateProject(ProjectDefinition project)
    {
        if (string.IsNullOrWhiteSpace(project.ProjectName)) throw new InvalidOperationException("Project name is required.");
        if (project.Templates.Any(t => t.Kind is not ("get" or "set") || !TemplateValidator.SafeCode(t.TemplateCode)) ||
            project.Templates.Select(t => TemplatePath(t.Kind, t.TemplateCode)).Distinct(StringComparer.OrdinalIgnoreCase).Count() != project.Templates.Count)
            throw new InvalidOperationException("Template codes must be unique safe filenames within each type.");
    }
    public static async Task AtomicWriteAsync(string path, string text, CancellationToken cancellation = default, bool replaceExisting = true)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            await using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            {
                var bytes = Encoding.UTF8.GetBytes(text); await stream.WriteAsync(bytes, cancellation); stream.Flush(true);
            }
            if (replaceExisting && File.Exists(path)) File.Replace(temp, path, null); else File.Move(temp, path);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
    private static string Hash(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
}
