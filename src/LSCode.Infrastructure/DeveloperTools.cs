using System.Collections.Concurrent;
using System.Data;
using System.Diagnostics;
using System.Text.Json;
using System.Xml;
using System.Xml.Linq;
using System.Xml.XPath;
using LSCode.Application;
using LSCode.Core;
using LSCode.Domain;
using LSCode.Shell.Services;
using Microsoft.Data.SqlClient;

namespace LSCode.Infrastructure;

public sealed class DeveloperTools : IDeveloperTools, IAsyncDisposable
{
    private readonly TemplateStudioTool templateStudio = new();
    private readonly ControllerSourceDiscovery controllerSources = new();
    private readonly ConcurrentDictionary<string, (SqlTarget Connection, bool IsProjectSys)> targets = new();
    private readonly HttpClient http = new() { Timeout = TimeSpan.FromSeconds(25) };
    private TranslationClient? translator;
    private SqlTraceSession? trace;
    private SqlTraceStream? traceStream;
    private ProfilerSession? extendedTrace;
    private long lastExtendedSequence;
    private readonly SemaphoreSlim traceGate = new(1);
    private static readonly SemaphoreSlim persistenceGate = new(1);
    private readonly CatalogWorkspace catalog = new();
    private readonly CodexCliAgent codex = new();
    private readonly ProgramLoginManager programLogin = new();
    private sealed record TableSnapshot(string Id, SqlTarget Target, string Qualified, DataTable Data);
    private sealed record ControllerProblem(string Path, string Message, int Line, int Column, string Severity);
    private readonly ConcurrentDictionary<string, TableSnapshot> tableSnapshots = new();
    public DeveloperTools() => http.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "Mozilla/5.0");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private sealed record SourceVersion(string Group, string Version, string[] Roots);
    private static string SourceVersionGroup(string root)
    {
        var parts = root.Split([Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar], StringSplitOptions.RemoveEmptyEntries);
        var collection = Array.FindIndex(parts, part => part.Equals("SourceCollection", StringComparison.OrdinalIgnoreCase));
        return collection >= 0 && collection + 1 < parts.Length ? parts[collection + 1] : "";
    }
    private static SourceVersion[] SourceVersions() => ProjectStore.Load()
        .Select(project => new { Group = SourceVersionGroup(project.SourcePath), Version = project.Field("ProjectVersion").Trim(), Root = project.SourcePath.Trim() })
        .Where(item => item.Version.Length != 0 && Path.IsPathFullyQualified(item.Root))
        .Concat(SourceVersionCatalog.Load().Select(item => new { item.Group, item.Version, item.Root }))
        .GroupBy(item => item.Version, StringComparer.OrdinalIgnoreCase)
        .Select(group => new SourceVersion(
            group.Select(item => item.Group).FirstOrDefault(value => value.Length > 0) ?? "Khác",
            group.Key,
            group.Select(item => item.Root).Distinct(StringComparer.OrdinalIgnoreCase).ToArray()))
        .OrderBy(item => item.Group.Equals("Khác", StringComparison.OrdinalIgnoreCase) ? 1 : 0)
        .ThenBy(item => item.Group, StringComparer.OrdinalIgnoreCase)
        .ThenByDescending(item => item.Version, StringComparer.OrdinalIgnoreCase)
        .ToArray();
    private (SqlTarget Connection, bool IsProjectSys) RegisteredTarget(JsonElement p) =>
        targets.TryGetValue(p.GetProperty("targetId").GetString() ?? "", out var t)
            ? t : throw new InvalidOperationException("Chọn kết nối cho tab hiện tại.");
    private SqlTarget Target(JsonElement p) => RegisteredTarget(p).Connection;
    private TargetInfo Register(SqlTarget t, bool isProjectSys = false)
    {
        var id = Guid.NewGuid().ToString("N");
        targets[id] = (t, isProjectSys);
        return new(id, t.Server, t.Database);
    }
    private static ProjectInfo Project(LegacyProject p)
    {
        var root = XmlTools.Parse(p.RawXml).Root!;
        string Field(string name) => root.Elements().FirstOrDefault(element =>
            element.Name.LocalName.Equals(name, StringComparison.OrdinalIgnoreCase))?.Value ?? "";
        var code = Field("StandardProjectCode").Trim() is { Length: > 0 } savedCode ? savedCode : p.Name;
        var title = Field("StandardProjectTitle").Trim() is { Length: > 0 } savedTitle ? savedTitle : code;
        var programPath = new[] { Field("WebProgramPath"), Field("WinProgramPath"), Field("ProgramPath"), Field("SourcePath") }
            .FirstOrDefault(value => !string.IsNullOrWhiteSpace(value))?.Trim() ?? "";
        return new(p.Id, p.Name, Field("servername"), Field("df_Database"), Field("SourcePath"),
            code, title, programPath, Field("IsActive") is not ("0" or "false" or "False"))
        { MobilePath = Field("MobilePath").Trim() };
    }
    private static string Identifier(string name) =>
        string.IsNullOrWhiteSpace(name) || name.Length > 128 || name.Contains('\0')
            ? throw new ArgumentException("Tên schema, bảng hoặc cột không hợp lệ.")
            : name;
    private static string[] RequiredColumns(string[] names) => names.Length == 0
        ? throw new ArgumentException("Chọn ít nhất một cột.") : names;
    private static ResultSet Table(DataTable t) => new(t.Columns.Cast<DataColumn>().Select(c => c.ColumnName).ToArray(),
        t.Rows.Cast<DataRow>().Select(r => r.ItemArray.Select(x => x is null or DBNull ? null : Convert.ToString(x, System.Globalization.CultureInfo.InvariantCulture)).ToArray()).ToArray());
    public void InvalidateControllerIndex(string path) => controllerSources.InvalidateContaining(path);

    public async Task<object?> ExecuteAsync(string method, JsonElement p, CancellationToken ct, IProgress<object>? progress = null)
    {
        if (method == "mail.sendTest")
            return await CheckMail.SendAsync(p.Deserialize<LSCode.Contracts.CheckMailRequest>(Json)
                ?? throw new ArgumentException("Cấu hình SMTP không hợp lệ."), ct);
        if (method == "templateStudio.save")
            return await Task.Run(() => templateStudio.ExecuteAsync(method, p, ct), ct);
        if (method.StartsWith("templateStudio.", StringComparison.Ordinal))
            return await templateStudio.ExecuteAsync(method, p, ct);
        if (method.StartsWith("catalog.", StringComparison.Ordinal)) return await catalog.ExecuteAsync(method, p, Target(p), ct);
        string S(string key, string fallback = "") => p.TryGetProperty(key, out var x) && x.ValueKind == JsonValueKind.String ? x.GetString()! : fallback;
        bool B(string key) => p.TryGetProperty(key, out var x) && x.ValueKind == JsonValueKind.True;
        Dictionary<string, string> OpenBuffers() => new(
            p.TryGetProperty("buffers", out var buffers) ? buffers.Deserialize<Dictionary<string, string>>(Json) ?? [] : [],
            StringComparer.OrdinalIgnoreCase);
        int I(string key, int fallback = 0) => p.TryGetProperty(key, out var x) && x.TryGetInt32(out var n) ? n : fallback;
        string QualifiedTable() => ProjectDatabase.Quote(Identifier(S("schema", "dbo"))) + "." + ProjectDatabase.Quote(Identifier(S("table")));
        string[] ColumnNames() => p.TryGetProperty("columns", out var values)
            ? (values.Deserialize<string[]>() ?? []).Select(Identifier).Distinct(StringComparer.Ordinal).ToArray() : [];
        LegacyProject ApplyProjectInput(LegacyProject seed, bool keepPassword)
        {
            var xml = XmlTools.Parse(seed.RawXml).Root!;
            void Set(string name, string value)
            {
                var field = xml.Elements().FirstOrDefault(element => element.Name.LocalName.Equals(name, StringComparison.OrdinalIgnoreCase));
                if (field is null) xml.Add(new XElement(name, value)); else field.Value = value;
            }
            var code = S("code", S("name")).Trim();
            if (code.Length == 0) throw new ArgumentException("Nhập mã dự án.");
            var title = S("title", code).Trim();
            var webSource = S("webSourcePath"); var webProgram = S("webProgramPath");
            var winSource = S("winSourcePath"); var winProgram = S("winProgramPath");
            var source = S("sourcePath", new[] { webSource, webProgram, winSource, winProgram }
                .FirstOrDefault(value => !string.IsNullOrWhiteSpace(value)) ?? "");
            var webHost1 = S("webHost1"); var webHost2 = S("webHost2");
            var active = !p.TryGetProperty("active", out var activeValue) || activeValue.ValueKind != JsonValueKind.False;
            var program = S("programPath", new[] { webHost1, webHost2, webProgram, winProgram }
                .FirstOrDefault(value => !string.IsNullOrWhiteSpace(value)) ?? "");
            foreach (var pair in new (string Xml, string Value)[] {
                ("FolderName", code), ("StandardProjectCode", code), ("StandardProjectTitle", title),
                ("ProjectVersion", S("version")), ("IsActive", active ? "1" : "0"),
                ("WinProgramPath", winProgram), ("WebProgramPath", webProgram),
                ("WinSourcePath", winSource), ("WebSourcePath", webSource),
                ("WebHost1", webHost1), ("WebHost2", webHost2), ("UpdatePath", S("updatePath")),
                ("servername", S("server")), ("Authentication", S("authentication", "sql")),
                ("User", S("user")), ("df_Database", S("database")), ("DefaultUser", S("defaultUser")),
                ("ListAllData", S("listAllData")), ("SortOrder", S("sortOrder")),
                ("HomeUpdateCode", S("homeUpdateCode")), ("Notes", S("notes")),
                ("SourcePath", source), ("ProgramPath", program),
                ("Fsd_ma_da", code), ("Fsd_ten_da", title), ("Fsd_dir_pro_app", winProgram),
                ("Fsd_dir_src_app", winSource), ("Fsd_dir_pro_web", webProgram), ("Fsd_dir_src_web", webSource),
                ("Fsd_web_host1", webHost1), ("Fsd_web_host2", webHost2), ("Fsd_dir_update", S("updatePath")),
                ("Fsd_ten_server", S("server")), ("Fsd_xuser", S("user")), ("Fsd_db_sys", S("database")),
                ("Fsd_ghi_chu", S("notes")), ("Fsd_status", active ? "1" : "0") }) Set(pair.Xml, pair.Value);
            if (p.TryGetProperty("mobilePath", out var mobilePath) && mobilePath.ValueKind == JsonValueKind.String)
                Set("MobilePath", mobilePath.GetString()!.Trim());
            var password = S("password");
            if (password.Length > 0 || !keepPassword) Set("Password", password);
            return seed with { Name = code, RawXml = xml.ToString(SaveOptions.DisableFormatting) };
        }
        switch (method)
        {
            case "codex.status":
                return await codex.StatusAsync(ct);
            case "codex.login":
                return await codex.LoginAsync(ct);
            case "codex.chat":
                return await codex.ChatAsync(S("workspace"), S("prompt"), S("threadId"),
                    S("activePath"), S("activeText"), ct);
            case "advanceNote.load":
                return await AdvanceNoteStore.LoadAsync(S("projectId"), ct);
            case "advanceNote.save":
                var advanceNotes = p.TryGetProperty("items", out var noteItems)
                    ? noteItems.Deserialize<AdvanceNoteItem[]>(Json) ?? [] : [];
                return await AdvanceNoteStore.SaveAsync(S("projectId"), advanceNotes, ct);
            case "advanceNote.generateUpdate":
                var updateItem = p.GetProperty("item").Deserialize<AdvanceNoteItem>(Json)
                    ?? throw new ArgumentException("Yêu cầu Generate Update không hợp lệ.");
                var updateProject = ProjectStore.Load().FirstOrDefault(project => project.Id == S("projectId"))
                    ?? throw new InvalidOperationException("Dự án đã bị xóa khỏi danh sách.");
                var updateTargets = new Dictionary<string, SqlTarget>(StringComparer.OrdinalIgnoreCase);
                foreach (var (database, property) in new[] { ("App", "appTargetId"), ("Sys", "sysTargetId") })
                {
                    var id = S(property);
                    if (id.Length > 0 && targets.TryGetValue(id, out var registered))
                        updateTargets[database] = registered.Connection;
                }
                if (B("group"))
                {
                    if (string.IsNullOrWhiteSpace(updateItem.GroupId)) throw new ArgumentException("Chưa chọn nhóm.");
                    var notes = await AdvanceNoteStore.LoadAsync(S("projectId"), ct);
                    var members = notes.Items.Where(note => note.GroupId == updateItem.GroupId).ToArray();
                    return await AdvanceNoteUpdateGenerator.GenerateGroupAsync(S("root"), UpdatePath(updateProject),
                        members, updateTargets, ct);
                }
                return await AdvanceNoteUpdateGenerator.GenerateAsync(S("root"), UpdatePath(updateProject), updateItem,
                    updateTargets, ct);
            case "studio.bootstrap":
                return await Task.Run(() => new
                {
                    settings = SettingsStore.Load(),
                    projects = ProjectStore.Load().Select(Project).ToArray(),
                    snippets = B("deferSnippets") ? [] : ReadSnippets(),
                    version = "0.1-webview"
                }, ct);
            case "settings.read": return SettingsStore.Load();
            case "settings.save":
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var preferences = p.GetProperty("settings").Deserialize<StudioSettings>(Json) ?? throw new ArgumentException("Settings không hợp lệ.");
                    var saveShortcuts = B("saveShortcuts");
                    SettingsStore.Update(storedPreferences =>
                    {
                        if (!saveShortcuts) preferences.Shortcuts = storedPreferences.Shortcuts;
                        preferences.SourceCollectionVersion = storedPreferences.SourceCollectionVersion;
                        preferences.StandardCatalogUser = storedPreferences.StandardCatalogUser;
                        foreach (var (id, timestamp) in storedPreferences.ProjectLastAccess)
                            if (!preferences.ProjectLastAccess.TryGetValue(id, out var previousAccess) || timestamp > previousAccess)
                                preferences.ProjectLastAccess[id] = timestamp;
                        return preferences;
                    }, saveShortcuts, ct);
                    return true;
                }
                finally { persistenceGate.Release(); }
            case "project.create":
                var created = ProjectImporter.Create(S("code", S("name")), S("server"), S("database"), S("sourcePath"));
                created = ApplyProjectInput(created, false);
                await SaveProjectAsync(created, ct); return Project(created);
            case "project.list": return ProjectStore.Load().Select(Project).ToArray();
            case "project.import.previewFile":
                return ProjectImporter.PreviewFile(ProjectStore.Load(), S("path"), B("overwrite"), ct);
            case "project.import.applyFile":
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var incoming = ProjectImporter.ReadFile(S("path"), ct);
                    var merged = ProjectStore.Update(catalog =>
                    {
                        var result = ProjectImporter.Merge(catalog, incoming, B("overwrite"));
                        return (result.Added > 0 || result.Updated > 0 ? result.Projects : null, result);
                    }, ct);
                    return new { projects = merged.Projects.Select(Project).ToArray(), merged.Added, merged.Updated, merged.Skipped };
                }
                finally { persistenceGate.Release(); }
            case "project.export.file":
                var exportPath = S("path");
                var exported = ProjectImporter.ExportFile(ProjectStore.Load(), exportPath, cancellationToken: ct);
                return new { path = exportPath, projectCount = exported, byteCount = new FileInfo(exportPath).Length };
            case "project.metadata":
                return ProjectImporter.Export([ProjectStore.Load().First(x => x.Id == S("id"))]);
            case "project.details":
                var detail = ProjectStore.Load().First(x => x.Id == S("id"));
                var detailRoot = XmlTools.Parse(detail.RawXml).Root!;
                string Detail(string name) => detailRoot.Elements().FirstOrDefault(element =>
                    element.Name.LocalName.Equals(name, StringComparison.OrdinalIgnoreCase))?.Value ?? "";
                return new { project = Project(detail), programPath = Detail("ProgramPath"), updatePath = UpdatePath(detail), profile = new {
                    code = Detail("StandardProjectCode") is { Length: > 0 } detailCode ? detailCode : detail.Name,
                    title = Detail("StandardProjectTitle"), version = Detail("ProjectVersion"),
                    active = Detail("IsActive") is not ("0" or "false" or "False"),
                    winProgramPath = Detail("WinProgramPath"), webProgramPath = Detail("WebProgramPath"),
                    mobilePath = Detail("MobilePath"),
                    winSourcePath = Detail("WinSourcePath"), webSourcePath = Detail("WebSourcePath"),
                    webHost1 = Detail("WebHost1"), webHost2 = Detail("WebHost2"), updatePath = UpdatePath(detail),
                    server = Detail("servername"), authentication = Detail("Authentication"), user = Detail("User"),
                    database = Detail("df_Database"), defaultUser = Detail("DefaultUser"),
                    listAllData = Detail("ListAllData"), sortOrder = Detail("SortOrder"),
                    homeUpdateCode = Detail("HomeUpdateCode"), notes = Detail("Notes")
                }, metadata = ProjectImporter.Export([detail]) };
            case "project.delete":
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var deleted = ProjectStore.Update(catalog =>
                    {
                        var project = catalog.FirstOrDefault(item => item.Id == S("id"))
                            ?? throw new InvalidOperationException("Profile dự án đã được xóa.");
                        catalog.Remove(project);
                        return (catalog, project);
                    }, ct);
                    SettingsStore.Update(preferences =>
                    {
                        preferences.ProjectLastAccess.Remove(deleted.Id);
                        if (preferences.ActiveProjectId == deleted.Id) preferences.ActiveProjectId = null;
                    }, ct);
                    return true;
                }
                finally { persistenceGate.Release(); }
            case "project.update":
                await persistenceGate.WaitAsync(ct);
                try {
                    var updated = ProjectStore.Update(all =>
                    {
                        var previous = all.First(x => x.Id == S("id"));
                        var project = ApplyProjectInput(previous, true) with { Id = previous.Id };
                        EnsureUniqueProject(all.Where(item => item.Id != previous.Id), project);
                        all[all.IndexOf(previous)] = project;
                        return (all, project);
                    }, ct);
                    return Project(updated);
                } finally { persistenceGate.Release(); }
            case "project.history.clear":
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var historyProjectId = S("id");
                    foreach (var historyProject in ProjectStore.Load().Where(item => historyProjectId.Length == 0 || item.Id == historyProjectId))
                        ProjectFileActions.ClearHistory(historyProject);
                    return true;
                }
                finally { persistenceGate.Release(); }
            case "project.history.list":
                await persistenceGate.WaitAsync(ct);
                try
                {
                    return ProjectStore.Load().Select(project =>
                        new { projectId = project.Id, files = ProjectFileActions.ReadHistory(project) })
                        .Where(entry => entry.files.Length > 0).ToArray();
                }
                finally { persistenceGate.Release(); }
            case "project.history":
            case "project.history.record":
            case "project.history.remove":
            case "project.history.removeMany":
            case "project.refreshConfig":
            case "project.structure.preview":
            case "project.structure.clear":
                var actionProject = ProjectStore.Load().First(x => x.Id == S("id"));
                await persistenceGate.WaitAsync(ct);
                try
                {
                    if (method == "project.history") return ProjectFileActions.ReadHistory(actionProject);
                    if (method is "project.history.remove" or "project.history.removeMany")
                    {
                        if (method == "project.history.remove") ProjectFileActions.RemoveHistory(actionProject, S("path"));
                        else ProjectFileActions.RemoveHistory(actionProject,
                            p.GetProperty("paths").Deserialize<string[]>(Json) ?? []);
                        return true;
                    }
                    if (method == "project.history.record")
                    {
                        ProjectFileActions.RecordHistory(actionProject, S("path"));
                        return true;
                    }
                    if (method == "project.refreshConfig") return await ProjectFileActions.RefreshConfigAsync(actionProject, ct, S("path"));
                    var structureFolder = ProjectFileActions.StructureFolder(actionProject);
                    if (method == "project.structure.preview")
                        return new { path = structureFolder, count = ProjectFileActions.StructureFiles(structureFolder).Count() };
                    if (!structureFolder.Equals(S("path"), StringComparison.OrdinalIgnoreCase))
                        throw new IOException("Đường dẫn Structure/App đã thay đổi. Hãy mở lại hộp xác nhận.");
                    var deletedCount = ProjectFileActions.ClearStructure(structureFolder, ct);
                    InvalidateControllerIndex(structureFolder);
                    ProjectFileActions.RemoveStructureHistory(actionProject, structureFolder);
                    return deletedCount;
                }
                finally { persistenceGate.Release(); }
            case "project.program":
            case "project.program.prepare":
            case "project.program.launch":
                var programProject = ProjectStore.Load().First(x => x.Id == S("id"));
                var programSettings = SettingsStore.Load();
                if (method == "project.program.prepare")
                    return await programLogin.PrepareAsync(programProject, S("mode"), programSettings, ct);
                return await programLogin.LaunchAsync(programProject, S("mode", "default"), S("username"), S("password"),
                    B("admin"), programSettings, ct);
            case "project.program.credentials.read":
                var credentialProject = ProjectStore.Load().First(x => x.Id == S("id"));
                var credential = programLogin.CredentialInfo(credentialProject, S("mode", "default"));
                return new { credential.Username, credential.HasPassword, credential.Browser };
            case "project.program.credentials.save":
                var saveCredentialProject = ProjectStore.Load().First(x => x.Id == S("id"));
                programLogin.SaveCredential(saveCredentialProject, S("mode", "default"), S("username"), S("password"), S("browser", "default"));
                return true;
            case "project.program.openHost":
                var hostProject = ProjectStore.Load().First(x => x.Id == S("id"));
                programLogin.OpenProgramHost(hostProject); return true;
            case "project.extension.open":
                ProgramLoginManager.OpenExtensionFolder(); return true;
            case "project.extension.install":
                var installBrowser = S("browser");
                if (installBrowser.Length == 0 && ProjectStore.Load().FirstOrDefault(x => x.Id == S("id")) is { } installProject)
                    installBrowser = programLogin.CredentialInfo(installProject, "default").Browser;
                ProgramLoginManager.OpenExtensionInstall(installBrowser.Length == 0 ? "default" : installBrowser); return true;
            case "project.open":
            case "project.targets":
                var project = ProjectStore.Load().First(x => x.Id == S("id"));
                var available = new List<TargetInfo>();
                var deferTargets = method == "project.open" && B("deferTargets");
                if (!deferTargets && (!string.IsNullOrWhiteSpace(project.Field("SysConnectionString")) || !string.IsNullOrWhiteSpace(project.Field("WebConfigPath"))))
                    available.AddRange((await ProjectDatabase.ConfiguredTargetsAsync(project, reuseSysForAppProbe: method == "project.targets", token: ct)
                        .WaitAsync(TimeSpan.FromSeconds(30), ct))
                        .Select((target, index) => Register(target, isProjectSys: index == 1)));
                else if (!deferTargets && !string.IsNullOrWhiteSpace(project.Server) && !string.IsNullOrWhiteSpace(project.Database)) {
                    var legacyConnection = new SqlConnectionStringBuilder { DataSource = project.Server, InitialCatalog = project.Database, IntegratedSecurity = string.IsNullOrWhiteSpace(project.User), UserID = project.User, Password = project.Field("Password"), Encrypt = SqlConnectionEncryptOption.Optional, ConnectTimeout = 12, ApplicationName = "LS Code" };
                    available.Add(Register(new(project.Server, project.Database, legacyConnection.ConnectionString)));
                }
                if (method == "project.targets") return available;
                var settingsSaved = true;
                await persistenceGate.WaitAsync(ct);
                try
                {
                    SettingsStore.Update(state =>
                    {
                        state.ActiveProjectId = project.Id;
                        state.ProjectLastAccess[project.Id] = DateTimeOffset.Now;
                        state.Workspace = project.SourcePath;
                    }, ct);
                }
                catch (Exception error) when (error is IOException or JsonException or UnauthorizedAccessException or ArgumentException)
                {
                    // Opening the project can continue even when its history cannot be saved.
                    settingsSaved = false;
                    Trace.TraceWarning("Không lưu được lịch sử mở dự án ({0}).", error.GetType().Name);
                }
                finally { persistenceGate.Release(); }
                return new { project = Project(project), targets = available, targetsDeferred = deferTargets, settingsSaved };
            case "workspace.reveal":
                var path = S("path");
                if (!Path.IsPathFullyQualified(path))
                    throw new ArgumentException("Đường dẫn phải là tuyệt đối.");

                var isFile = await Task.Run(() => File.Exists(path), ct);
                var isDirectory = isFile || await Task.Run(() => Directory.Exists(path), ct);
                if (!isDirectory)
                    throw new FileNotFoundException("Không tìm thấy file hoặc thư mục.", path);

                if (isFile)
                    Process.Start(new ProcessStartInfo("explorer.exe", "/select,\"" + path + "\"") { UseShellExecute = true });
                else
                    Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
                return true;
            case "workspace.duplicate":
                var duplicate = await WorkspaceFiles.DuplicateAsync(S("path"), ct);
                InvalidateControllerIndex(duplicate);
                return duplicate;
            case "workspace.deleteFile":
                var deletePath = S("path");
                if (!Path.IsPathFullyQualified(deletePath))
                    throw new ArgumentException("Đường dẫn file phải là tuyệt đối.");
                ct.ThrowIfCancellationRequested();
                if (!File.Exists(deletePath))
                    throw new FileNotFoundException("Không tìm thấy file cần xóa.", deletePath);
                File.Delete(deletePath);
                InvalidateControllerIndex(deletePath);
                return true;
            case "sourceCollection.versions":
                return SourceVersions();
            case "sourceCollection.catalog":
                return SourceVersionCatalog.Load();
            case "sourceCollection.default.read":
                return SettingsStore.Load().SourceCollectionVersion;
            case "sourceCollection.default.save":
                var requestedVersion = S("version").Trim();
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var sourceVersion = requestedVersion.Length == 0 ? "" : SourceVersions().FirstOrDefault(item =>
                        item.Version.Equals(requestedVersion, StringComparison.OrdinalIgnoreCase))?.Version
                        ?? throw new ArgumentException("Phiên bản nguồn không tồn tại.");
                    SettingsStore.Update(settings => settings.SourceCollectionVersion = sourceVersion, ct);
                    return sourceVersion;
                }
                finally { persistenceGate.Release(); }
            case "sourceCollection.sync":
                var sourceGroup = S("group");
                var discovered = SourceVersionCatalog.Discover(sourceGroup, ct);
                await persistenceGate.WaitAsync(ct);
                try { return SourceVersionCatalog.SaveGroup(sourceGroup, discovered, ct); }
                finally { persistenceGate.Release(); }
            case "sourceCollection.find":
                var sourceRoots = p.GetProperty("roots").Deserialize<string[]>(Json) ?? [];
                var sourceSamples = p.GetProperty("samples").Deserialize<string[]>(Json) ?? [];
                return await Task.Run(() => SourceCollection.Find(sourceRoots, sourceSamples, ct), ct);
            case "sourceCollection.copy":
                var sourceFiles = p.GetProperty("files").Deserialize<SourceCollection.Match[]>(Json) ?? [];
                try { return await SourceCollection.CopyAsync(S("destination"), sourceFiles, ct); }
                finally { InvalidateControllerIndex(S("destination")); }
            case "sourceCollection.content":
                var contentFiles = p.GetProperty("files").Deserialize<SourceCollection.Match[]>(Json) ?? [];
                return await SourceCollection.FindContentAsync(contentFiles, S("query"), ct);
            case "project.standard.user":
                return StandardProjectSync.FindFsdUser();
            case "project.standard.sync":
                var standardUser = S("currentUser").Trim();
                var syncRows = await StandardProjectSync.ReadAsync(standardUser, ct);
                if (syncRows.Length == 0 && B("useFsdFallback"))
                {
                    var fsdUser = StandardProjectSync.FindFsdUser();
                    if (fsdUser.Length > 0 && !fsdUser.Equals(standardUser, StringComparison.OrdinalIgnoreCase))
                    {
                        var fsdRows = await StandardProjectSync.ReadAsync(fsdUser, ct);
                        if (fsdRows.Length > 0) (standardUser, syncRows) = (fsdUser, fsdRows);
                    }
                }
                await persistenceGate.WaitAsync(ct);
                try
                {
                    var plan = ProjectStore.Update(saved =>
                    {
                        var projectId = S("projectId");
                        var selected = projectId.Length > 0
                            ? saved.Find(project => project.Id == projectId) ?? throw new InvalidOperationException("Dự án không còn trong danh sách.")
                            : null;
                        var code = selected?.Field("StandardProjectCode");
                        if (string.IsNullOrWhiteSpace(code)) code = selected?.Name;
                        var matchingRows = selected is null ? syncRows
                            : syncRows.Where(row => row.Code.Trim().Equals(code, StringComparison.OrdinalIgnoreCase)).ToArray();
                        if (selected is not null && matchingRows.Length == 0)
                            throw new InvalidOperationException("Không tìm thấy dự án này trong danh mục chuẩn của bạn.");
                        var result = selected is null
                            ? StandardProjectSync.Plan(saved, matchingRows, ct, preserveInactive: true)
                            : StandardProjectSync.Plan([selected], matchingRows, ct);
                        if (selected is not null)
                        {
                            if (result.Summary.Skipped > 0)
                                throw new InvalidOperationException(result.Summary.Projects.First(item => item.Status == "skipped").Note);
                            saved[saved.FindIndex(project => project.Id == selected.Id)] = result.Projects.Single();
                            result = result with { Projects = saved };
                        }
                        return (result.Summary.Added > 0 || result.Summary.Updated > 0 ? result.Projects : null, result);
                    }, ct);
                    if (syncRows.Length > 0)
                        SettingsStore.Update(settings => settings.StandardCatalogUser = standardUser, ct);
                    return new { currentUser = standardUser, summary = new { plan.Summary.Added, plan.Summary.Updated, plan.Summary.Unchanged, plan.Summary.Skipped },
                        projects = plan.Projects.Select(Project).ToArray() };
                }
                finally { persistenceGate.Release(); }
            case "sql.connect":
            case "sql.connectDatabases":
                var builder = new SqlConnectionStringBuilder { DataSource = S("server"), InitialCatalog = S("database"), IntegratedSecurity = B("integratedSecurity"),
                    UserID = B("integratedSecurity") ? "" : S("user"), Password = B("integratedSecurity") ? "" : S("password"), Encrypt = true,
                    TrustServerCertificate = B("trustCertificate"), ApplicationName = "LS Code", ConnectTimeout = 15 };
                await using (var connection = new SqlConnection(builder.ConnectionString)) await connection.OpenAsync(ct);
                if (method == "sql.connectDatabases")
                {
                    var login = new SqlTarget(builder.DataSource, builder.InitialCatalog, builder.ConnectionString);
                    var databases = await ProjectDatabase.ReadAsync(login,
                        "SELECT name FROM sys.databases WHERE state = 0 AND HAS_DBACCESS(name) = 1 ORDER BY name", ct);
                    return new { connection = Register(login), databases = databases.Rows.Cast<DataRow>().Select(row => (string)row[0]).ToArray() };
                }
                return Register(new(builder.DataSource, builder.InitialCatalog, builder.ConnectionString));
            case "sql.selectDatabase":
                var databaseBuilder = new SqlConnectionStringBuilder(Target(p).ConnectionString) { InitialCatalog = S("database") };
                await using (var connection = new SqlConnection(databaseBuilder.ConnectionString)) await connection.OpenAsync(ct);
                return Register(new(databaseBuilder.DataSource, databaseBuilder.InitialCatalog, databaseBuilder.ConnectionString));
            case "sql.debug.available":
                return new { available = await SqlDebugLauncher.FindAsync(ct) != null };
            case "sql.debug.open":
                return await SqlDebugLauncher.OpenAsync(Target(p), S("sql"), ct);
            case "sql.execute":
                var executionTarget = Target(p);
                QueryResult result;
                var sqlSettings = SettingsStore.Load();
                var readUncommitted = B("readUncommitted") || sqlSettings.SqlReadUncommitted;
                try { result = await SqlRunner.ExecuteAsync(executionTarget.ConnectionString, S("sql"), ct, readUncommitted, !sqlSettings.SqlValidateBeforeExecution, sqlSettings.SqlValidateBeforeExecution); }
                catch (SqlExecutionException ex) when (ct.IsCancellationRequested) { throw new OperationCanceledException("Đã dừng query.", ex, ct); }
                // An earlier batch can commit a schema change before a later batch fails or is cancelled.
                finally { SqlSchemaCompletion.Invalidate(executionTarget); }
                return new ExecutionResult(result.Tables.Select(Table).ToArray(), result.Messages.ToArray(), result.Duration.TotalMilliseconds, result.Truncated);
            case "sql.debug.execute":
                var debugTarget = Target(p);
                var debugSql = S("sql");
                var debugStartLine = I("batchStartLine", 1);
                var debugBatch = SqlBatches.Split(debugSql).FirstOrDefault(batch => batch.StartLine == debugStartLine)
                    ?? throw new ArgumentException("Không tìm thấy batch SQL cần debug.");
                try
                {
                    var debugResult = await SqlRunner.ExecuteAsync(debugTarget.ConnectionString, debugBatch.Text, ct, true);
                    return new ExecutionResult(debugResult.Tables.Select(Table).ToArray(), debugResult.Messages.ToArray(),
                        debugResult.Duration.TotalMilliseconds, debugResult.Truncated);
                }
                catch (SqlExecutionException ex) when (ct.IsCancellationRequested)
                {
                    throw new OperationCanceledException("Đã dừng debug SQL.", ex, ct);
                }
                catch (SqlExecutionException ex)
                {
                    throw new SqlExecutionException(ex.Errors.Select(error => error with
                    {
                        Line = string.IsNullOrEmpty(error.Procedure) && error.Line > 0
                            ? debugBatch.StartLine + error.Line - 1 : error.Line,
                        BatchStartLine = debugBatch.StartLine
                    }).ToArray(), ex);
                }
                finally { SqlSchemaCompletion.Invalidate(debugTarget); }
            case "sql.complete":
                if (B("inline"))
                {
                    var prefix = S("prefix");
                    return await Task.Run(() => SqlSuggestions.Get(S("beforeCaret"), [], S("text"))
                        .Where(hint => hint.InsertText.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        .Select(FastEditorCompletion.InlineSqlHint).ToArray(), ct);
                }
                IReadOnlyList<SqlSymbol> symbols = S("targetId").Length > 0 ? await SqlSchemaCompletion.LoadAsync(Target(p), S("text")).WaitAsync(ct) : [];
                var sqlSnippets = CompletionSnippets.Read(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Assets", "sqlsnippet.xml"), ct));
                return SqlSuggestions.Get(S("beforeCaret"), symbols, S("text")).Concat(CompletionSnippets.Get(sqlSnippets, S("beforeCaret"))).ToArray();
            case "javascript.complete":
                if (S("language") != "javascript" && !CompletionSnippets.IsInScript(S("text"), S("beforeCaret").Length)) return Array.Empty<SqlSuggestion>();
                var fields = S("language") == "xml" ? XmlTools.ScriptFields(S("text"), S("beforeCaret")) : [];
                if (fields.Count > 0) return fields;
                var jsSnippets = CompletionSnippets.Read(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Assets", "jssnippet.xml"), ct));
                return CompletionSnippets.Get(jsSnippets, S("beforeCaret")).ToArray();
            case "requestTracking.info":
                return new { defaultUser = SettingsStore.Load().StandardCatalogUser };
            case "requestTracking.errors":
            case "requestTracking.list":
            {
                var requestTarget = RequestTracking.Resolve();
                if (!DateTime.TryParse(S("from"), out var from) || !DateTime.TryParse(S("to"), out var to))
                    throw new ArgumentException("Khoảng ngày QLYC không hợp lệ.");
                if (from.Date > to.Date) throw new ArgumentException("Từ ngày phải trước hoặc bằng Đến ngày.");
                if (method == "requestTracking.errors")
                    return Table(await RequestTracking.ErrorsAsync(requestTarget, S("user"), S("tester"), S("project"), from, to, ct));
                return Table(await RequestTracking.ReadAsync(requestTarget, S("user"), from, to, S("statuses"), S("project"), ct));
            }
            case "requestTracking.statuses":
                return Table(await RequestTracking.StatusesAsync(ct));
            case "requestTracking.save":
            {
                var changes = p.GetProperty("changes").Deserialize<RequestTracking.Change[]>(JsonSerializerOptions.Web);
                var schedule = p.TryGetProperty("schedule", out var dates)
                    ? dates.Deserialize<RequestTracking.Schedule>(JsonSerializerOptions.Web) : null;
                await RequestTracking.SaveAsync(S("requestId"), S("original"), S("status"), changes ?? [], schedule, ct);
                return true;
            }
            case "requestTracking.categories":
            {
                var requestTarget = RequestTracking.Resolve();
                return Table(await RequestTracking.ReadCategoriesAsync(requestTarget, S("requestId"), ct));
            }
            case "requestTracking.statistics":
            {
                var requestTarget = RequestTracking.Resolve();
                var year = I("year", DateTime.Today.Year);
                if (year is < 2000 or > 9999) throw new ArgumentException("Năm thống kê không hợp lệ.");
                return Table(await RequestTracking.StatisticsAsync(requestTarget, year, ct));
            }
            case "sql.refresh": SqlSchemaCompletion.Clear(); return true;
            case "project.units":
                var unitSys = RegisteredTarget(p);
                if (!unitSys.IsProjectSys) throw new InvalidOperationException("Cần kết nối Sys của dự án để đọc entity.");
                if (!targets.TryGetValue(S("appTargetId"), out var unitApp) || unitApp.IsProjectSys)
                    throw new InvalidOperationException("Cần kết nối App của dự án.");
                var unitRows = await ProjectDatabase.ReadAllAsync(unitSys.Connection, """
                    SELECT RTRIM(code), RTRIM(cname), LTRIM(RTRIM(cdata))
                    FROM dbo.entity
                    WHERE NULLIF(RTRIM(code), '') IS NOT NULL AND NULLIF(LTRIM(RTRIM(cdata)), '') IS NOT NULL
                    ORDER BY code
                    """, ct);
                var unitConnections = new Dictionary<string, TargetInfo>(StringComparer.OrdinalIgnoreCase)
                {
                    [unitApp.Connection.Database] = new(S("appTargetId"), unitApp.Connection.Server, unitApp.Connection.Database),
                };
                return unitRows.Rows.Cast<System.Data.DataRow>()
                    .Select(row =>
                    {
                        var database = (string)row[2];
                        if (!unitConnections.TryGetValue(database, out var connection))
                        {
                            var builder = new SqlConnectionStringBuilder(unitApp.Connection.ConnectionString) { InitialCatalog = database };
                            connection = Register(ProjectDatabase.Target(builder.ConnectionString));
                            unitConnections.Add(database, connection);
                        }
                        return new { code = Convert.ToString(row[0]), name = Convert.ToString(row[1]), connection };
                    }).ToArray();
            case "schema.objects":
                var search = S("query").Trim();
                var objectOffset = Math.Max(0, I("offset"));
                var filter = search.Length == 0 ? "" : B("content")
                    ? """
                        AND ((o.type <> 'U' AND CHARINDEX(@q, OBJECT_DEFINITION(o.object_id)) > 0)
                            OR (o.type = 'U' AND EXISTS (SELECT 1 FROM sys.columns c
                                WHERE c.object_id = o.object_id AND CHARINDEX(@q,c.name) > 0)))
                        """
                    : "AND CHARINDEX(@q, s.name + '.' + o.name) > 0";
                return Table(await ProjectDatabase.ReadAsync(Target(p), """
                    WITH matching AS (
                        SELECT s.name AS [Schema], o.name AS [Name], o.type_desc AS [Type], o.object_id AS [Id],
                            CONVERT(char(16), o.modify_date, 120) AS Modified,
                            CASE WHEN o.type IN ('P','PC') THEN 'SP' WHEN o.type = 'U' THEN 'TB'
                                WHEN o.type = 'V' THEN 'VW' WHEN o.type IN ('TR','TA') THEN 'TR' ELSE 'FN' END AS Badge,
                            o.modify_date AS ModifiedAt
                        FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
                        WHERE o.is_ms_shipped = 0 AND o.type IN ('U','V','P','PC','FN','IF','TF','FS','FT','AF','TR','TA')
                    """ + "\n" + filter + """

                    ), filtered AS (
                        SELECT *, ROW_NUMBER() OVER (ORDER BY ModifiedAt DESC, [Id] DESC) AS rn FROM matching
                        WHERE @kind = 'All' OR Badge = @kind
                    )
                    SELECT TOP (200) [Schema], [Name], [Type], [Id], Modified, Badge
                    FROM filtered WHERE rn > @offset ORDER BY rn
                    """, ct, new SqlParameter("@kind", S("kind") switch { "Table" => "TB", "View" => "VW", "SP" or "FN" or "TR" => S("kind"), _ => "All" }), new SqlParameter("@q", search), new SqlParameter("@offset", objectOffset)));
            case "schema.columns":
                return Table(await ProjectDatabase.ReadAsync(Target(p), "SELECT c.name AS [Column],t.name AS [Type],c.max_length AS [Length],c.is_nullable AS [Nullable],c.is_identity AS [Identity] FROM sys.columns c JOIN sys.types t ON t.user_type_id=c.user_type_id WHERE c.object_id=OBJECT_ID(@object) ORDER BY c.column_id", ct, new SqlParameter("@object", S("object"))));
            case "table.names":
                return Table(await ProjectDatabase.ReadAsync(Target(p), """
                    SELECT TOP (30) s.name AS [Schema], t.name AS [Name]
                    FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id
                    WHERE t.is_ms_shipped=0 AND (@q='' OR CHARINDEX(@q,t.name)>0 OR CHARINDEX(@q,s.name+'.'+t.name)>0)
                    ORDER BY CASE WHEN CHARINDEX(@q,t.name)=1 THEN 0 ELSE 1 END, s.name, t.name
                    """, ct, new SqlParameter("@q", S("query").Trim())));
            case "table.catalog":
                return Table(await ProjectDatabase.ReadAllAsync(Target(p), """
                    SELECT s.name AS [Schema], t.name AS [Name]
                    FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id
                    WHERE t.is_ms_shipped=0
                    ORDER BY t.name, s.name
                    """, ct));
            case "table.structure": return await TableInspection.StructureAsync(Target(p), QualifiedTable(), ct);
            case "table.metadata": return new { columns = await TableInspection.MetadataAsync(Target(p), QualifiedTable(), ct) };
            case "table.createScript": return await TableDefinition.ReadAsync(Target(p), QualifiedTable(), ct);
            case "table.insertScript":
                if (!tableSnapshots.TryGetValue(S("scope"), out var snapshot) || snapshot.Id != S("snapshotId"))
                    throw new InvalidOperationException("Dữ liệu đã thay đổi. Hãy đọc lại bảng.");
                return await TableInspection.InsertScriptAsync(snapshot.Target, snapshot.Qualified, snapshot.Data, ct,
                    useTableDateFormats: true);
            case "table.releaseSnapshot":
                tableSnapshots.TryRemove(S("scope"), out _);
                return true;
            case "table.addScript":
            case "table.alterScript":
                var columnTarget = RegisteredTarget(p);
                return await TableInspection.ColumnScriptAsync(columnTarget.Connection, Identifier(S("schema", "dbo")),
                    Identifier(S("table")), RequiredColumns(ColumnNames()), method == "table.alterScript",
                    !columnTarget.IsProjectSys, ct);
            case "table.dropColumns":
                var dropTarget = Target(p);
                var dropTable = QualifiedTable();
                await TableInspection.DropColumnsAsync(dropTarget, dropTable, RequiredColumns(ColumnNames()), ct);
                SqlSchemaCompletion.Invalidate(dropTarget);
                foreach (var entry in tableSnapshots)
                {
                    var saved = entry.Value;
                    if (saved.Target.Server.Equals(dropTarget.Server, StringComparison.OrdinalIgnoreCase) &&
                        saved.Target.Database.Equals(dropTarget.Database, StringComparison.OrdinalIgnoreCase) &&
                        saved.Qualified.Equals(dropTable, StringComparison.Ordinal))
                        tableSnapshots.TryRemove(entry);
                }
                return true;
            case "table.script":
                var scriptTarget = RegisteredTarget(p);
                var scriptSchema = Identifier(S("schema", "dbo"));
                var scriptTable = Identifier(S("table"));
                var scriptAction = S("action").Trim().ToLowerInvariant();
                return scriptAction switch
                {
                    "add" => await TableInspection.ColumnScriptAsync(scriptTarget.Connection, scriptSchema, scriptTable,
                        RequiredColumns(ColumnNames()), false, !scriptTarget.IsProjectSys, ct),
                    "alter" => await TableInspection.ColumnScriptAsync(scriptTarget.Connection, scriptSchema, scriptTable,
                        RequiredColumns(ColumnNames()), true, !scriptTarget.IsProjectSys, ct),
                    "drop" => TableInspection.DropScript(scriptSchema, scriptTable, RequiredColumns(ColumnNames())),
                    "create" => await TableDefinition.ReadAsync(scriptTarget.Connection, ProjectDatabase.Quote(scriptSchema) + "." + ProjectDatabase.Quote(scriptTable), ct),
                    "log" => TableInspection.LogColumnScript(scriptSchema, scriptTable),
                    "addmanual" => TableInspection.ManualColumnScript(scriptSchema, scriptTable, Identifier(S("column")), S("dataType"), !p.TryGetProperty("nullable", out var addNull) || addNull.GetBoolean(), false),
                    "altermanual" => TableInspection.ManualColumnScript(scriptSchema, scriptTable, Identifier(S("column")), S("dataType"), !p.TryGetProperty("nullable", out var alterNull) || alterNull.GetBoolean(), true),
                    _ => throw new ArgumentException("Loại script không hợp lệ."),
                };
            case "table.writeBatch":
                var batchTarget = Target(p);
                var batchTable = QualifiedTable();
                var batch = p.GetProperty("rows").Deserialize<TableInspection.GridWrite[]>(Json) ?? [];
                var conflict = await TableInspection.WriteBatchAsync(batchTarget, batchTable, batch, ct);
                if (conflict is null)
                    foreach (var entry in tableSnapshots)
                        if (entry.Value.Target.Server.Equals(batchTarget.Server, StringComparison.OrdinalIgnoreCase) &&
                            entry.Value.Target.Database.Equals(batchTarget.Database, StringComparison.OrdinalIgnoreCase) &&
                            entry.Value.Qualified.Equals(batchTable, StringComparison.Ordinal))
                            tableSnapshots.TryRemove(entry);
                return new { conflict };
            case "table.write":
                var writeTarget = Target(p);
                var writeNames = ColumnNames();
                var writeValues = p.TryGetProperty("values", out var valueElement)
                    ? valueElement.Deserialize<string?[]>(Json) ?? [] : [];
                var keyNames = p.TryGetProperty("keyColumns", out var keyElement)
                    ? (keyElement.Deserialize<string[]>(Json) ?? []).Select(Identifier).ToArray() : [];
                var keyValues = p.TryGetProperty("keyValues", out var keyValueElement)
                    ? keyValueElement.Deserialize<string?[]>(Json) ?? [] : [];
                int affected;
                try
                {
                    affected = await TableInspection.WriteAsync(writeTarget, QualifiedTable(), S("mode"), writeNames,
                        writeValues, keyNames, keyValues, ct);
                }
                catch (SqlException ex) when (ex.Number is 2601 or 2627)
                {
                    throw new InvalidOperationException("Dữ liệu bị trùng khóa chính hoặc khóa UNIQUE.", ex);
                }
                if (S("mode").Equals("update", StringComparison.OrdinalIgnoreCase) && affected == 0)
                    throw new InvalidOperationException("Dòng không còn tồn tại hoặc đã thay đổi. Hãy đọc lại bảng.");
                foreach (var entry in tableSnapshots)
                {
                    var saved = entry.Value;
                    if (saved.Target.Server.Equals(writeTarget.Server, StringComparison.OrdinalIgnoreCase) &&
                        saved.Target.Database.Equals(writeTarget.Database, StringComparison.OrdinalIgnoreCase) &&
                        saved.Qualified.Equals(QualifiedTable(), StringComparison.Ordinal))
                        tableSnapshots.TryRemove(entry);
                }
                return affected;
            case "schema.definitions":
                return await DatabaseObjectScript.ReadDefinitionsAsync(Target(p), S("names"), ct);
            case "schema.routine":
                var routines = await ProjectDatabase.ReadAsync(Target(p), """
                    SELECT s.name AS [Schema], o.name AS [Name], OBJECT_DEFINITION(o.object_id) AS [Definition]
                    FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
                    WHERE o.object_id = OBJECT_ID(@object) AND o.type IN ('P','PC','FN','IF','TF','FS','FT','AF')
                    """, ct, new SqlParameter("@object", S("object")));
                if (routines.Rows.Count == 0) return null;
                var routine = routines.Rows[0];
                return new { schema = (string)routine[0], name = (string)routine[1], definition = routine[2] as string };
            case "schema.script":
                return await DatabaseObjectScript.ReadAsync(Target(p), S("object"), ct);
            case "table.read":
            case "table.view":
                // SELECT clauses are intentionally a developer SQL surface, executed with this target's permissions.
                // Object identifiers are always quoted independently of those expressions.
                var qualified = QualifiedTable();
                var columns = ColumnNames();
                var select = S("select").Trim();
                if (select.Length == 0)
                    select = columns.Length == 0 ? "*" : string.Join(",", columns.Select(ProjectDatabase.Quote));
                var readSql = "SELECT " + select + "\nFROM " + qualified
                    + (S("where").Length > 0 ? "\nWHERE " + S("where") : "") + (S("orderBy").Length > 0 ? "\nORDER BY " + S("orderBy") : "");
                var readTarget = Target(p);
                var offset = p.TryGetProperty("offset", out var offsetElement) ? offsetElement.GetInt64() : 0;
                if (offset < 0) throw new ArgumentOutOfRangeException(nameof(offset));
                var (data, hasMore) = await TableInspection.ReadPageAsync(readTarget, qualified, readSql, offset, ct).ConfigureAwait(false);
                if (method == "table.read")
                {
                    if (TableInspection.HasShortenedText(data))
                        throw new InvalidOperationException("Dữ liệu chuỗi vượt giới hạn đọc đầy đủ. Hãy thu hẹp SELECT hoặc WHERE.");
                    return Table(data);
                }
                var preview = TableInspection.Preview(data);
                ct.ThrowIfCancellationRequested();
                var snapshotId = Guid.NewGuid().ToString("N");
                tableSnapshots[S("scope")] = new(snapshotId, readTarget, qualified, data);
                return new { data = preview, snapshotId, hasMore, shortenedText = TableInspection.HasShortenedText(data) };
            case "project.commands": return await ProjectDatabase.CommandsAsync(Target(p), ct, S("appDatabase"), S("kind"), B("refresh"), S("context"));
            case "catalogDescription.preview":
            case "catalogDescription.apply":
                var design = p.GetProperty("design").Deserialize<CatalogFromDescription.Input>(Json)
                    ?? throw new ArgumentException("Thiếu thiết kế danh mục.");
                var designSys = Target(p);
                var designApp = Target(p.GetProperty("app"));
                if (method == "catalogDescription.preview")
                {
                    var prepared = await CatalogFromDescription.PreviewAsync(design, designApp, designSys, ct);
                    return new { prepared.Sql, prepared.Fingerprint,
                        files = prepared.Source.Files.Select(file => new { file.Path, file.Text }).ToArray() };
                }
                var createdFiles = await CatalogFromDescription.ApplyAsync(design, designApp, designSys, S("fingerprint"), ct);
                SqlSchemaCompletion.Clear();
                ProjectDatabase.InvalidateCommands(designSys);
                return createdFiles;
            case "catalogSource.discover":
                return await CatalogSourceGenerator.DiscoverAsync(S("root"), S("template"), ct);
            case "catalogSource.preview":
                var catalogSourceDraft = await CatalogSourceGenerator.PreviewAsync(p.Deserialize<CatalogSourceGenerator.Input>(Json)
                    ?? throw new ArgumentException("Thiếu cấu hình Tạo danh mục."), ct);
                return new { catalogSourceDraft.Fingerprint, catalogSourceDraft.HasMain,
                    files = catalogSourceDraft.Files.Select(file => new { file.Path, file.Text }).ToArray() };
            case "catalogSource.export":
                return await CatalogSourceGenerator.ExportAsync(p.Deserialize<CatalogSourceGenerator.Input>(Json)
                    ?? throw new ArgumentException("Thiếu cấu hình Tạo danh mục."), S("fingerprint"), S("folder"), ct);
            case "project.menu.details": return await MenuEditor.ReadAsync(Target(p), S("wmenuId"), ct);
            case "project.menu.new": return await MenuEditor.NewAsync(Target(p), S("selectedId"), ct);
            case "project.menu.insertScript": return await MenuEditor.InsertScriptAsync(Target(p), S("wmenuId"), ct, B("includeChildren"));
            case "project.menu.resources": return await MenuEditor.ResourcesAsync(S("root"), S("link"), S("sysId"), ct);
            case "project.menu.save":
                var menuValues = p.GetProperty("values").Deserialize<Dictionary<string, string?>>(Json) ?? [];
                var menuTarget = Target(p);
                var savedMenu = await MenuEditor.SaveAsync(menuTarget, S("mode"), S("originalId"), S("version"), menuValues, ct);
                ProjectDatabase.InvalidateCommands(menuTarget);
                return savedMenu;
            case "project.employeeTabs": return await ProjectDatabase.EmployeeFunctionTabsAsync(Target(p), ct);
            case "controller.copy.preview":
            case "controller.copy.execute":
                var copyFiles = p.GetProperty("files").Deserialize<SourceCollection.CopyFile[]>(Json) ?? [];
                return await Task.Run(() => SourceCollection.CopyControllerAsync(S("root"), S("destination"),
                    copyFiles, method == "controller.copy.execute", ct), ct);
            case "project.mobileSourceRoot":
                var configuredRoot = S("mobilePath").Trim();
                var webRoot = S("root");
                var searchRoot = Path.TrimEndingDirectorySeparator(Path.GetFullPath(configuredRoot.Length > 0 ? configuredRoot : webRoot));
                var candidates = new List<string> { searchRoot };
                if (configuredRoot.Length == 0 && Directory.GetParent(searchRoot) is { } parent)
                    candidates.AddRange(new[] { "App_Mobile", "App_Service" }.Select(name => Path.Combine(parent.FullName, name)));
                foreach (var candidate in candidates)
                {
                    foreach (var relative in new[] { Path.Combine("App_Data", "Controllers", "Mobile"),
                        Path.Combine("AppData", "Controllers", "Mobile"), Path.Combine("Controllers", "Mobile"), "Mobile" })
                    {
                        var folder = Path.Combine(candidate, relative);
                        if (Directory.Exists(folder)) return folder;
                    }
                }
                return searchRoot;
            case "project.controller":
                return controllerSources.Find(S("root"), S("link"), S("sysId"), progress, ct, B("primaryOnly"), S("kind") == "mobile", S("workspaceRoot"));
            case "project.controller.invalidate":
                controllerSources.Invalidate(S("root"));
                return true;
            case "workspace.openTemplate":
                var templatePath = S("path");
                if (!Path.IsPathFullyQualified(templatePath) || !Path.IsPathFullyQualified(S("root")) ||
                    !ControllerSourceDiscovery.IsPrintTemplate(templatePath))
                    throw new ArgumentException("Tệp mẫu không hợp lệ.");
                var templateRelative = Path.GetRelativePath(S("root"), templatePath);
                if (Path.IsPathRooted(templateRelative) || templateRelative == ".." ||
                    templateRelative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal) ||
                    !File.Exists(templatePath)) throw new FileNotFoundException("Không tìm thấy mẫu trong dự án.");
                try { Process.Start(new ProcessStartInfo(templatePath) { UseShellExecute = true }); }
                catch (System.ComponentModel.Win32Exception ex) when (ex.NativeErrorCode is 1155 or 31)
                {
                    return await ExecuteAsync("workspace.reveal", p, ct);
                }
                return true;
            case "project.controllerDiagnostics":
                var controllerDiagnosticFiles = p.TryGetProperty("files", out var diagnosticFileValues) &&
                    diagnosticFileValues.ValueKind == JsonValueKind.Array
                    ? diagnosticFileValues.Deserialize<string[]>(Json) ?? []
                    : [];
                return new
                {
                    diagnostics = await ControllerDiagnosticsAsync(S("root"), controllerDiagnosticFiles, OpenBuffers(), ct)
                };
            case "text.format":
                return S("language") switch { "sql" => SqlLanguageService.Format(S("text")), "xml" => XmlTools.Format(S("text")), "json" => JsonSerializer.Serialize(JsonDocument.Parse(S("text")).RootElement, new JsonSerializerOptions { WriteIndented = true }), _ => S("text") };
            case "xml.analyze":
                var diagnostic = XmlTools.Validate(S("text"));
                if (diagnostic != null) return new { diagnostic, outline = Array.Empty<object>() };
                return new { diagnostic, outline = XmlTools.Parse(S("text")).Descendants().Take(3000).Select(e => new { name = e.Name.ToString(), line = ((IXmlLineInfo)e).LineNumber }).ToArray() };
            case "xml.viewWidth": return XmlViewWidths.Find(S("text"), I("offset"));
            case "xml.controllerInfo":
                var sourceInfo = ControllerSourceInfo.Read(S("text"), S("path"));
                var infoProcedures = new HashSet<string>(sourceInfo.Procedures, StringComparer.OrdinalIgnoreCase);
                if (Path.IsPathFullyQualified(S("path")) && Directory.Exists(S("root")))
                {
                    var readInclude = ControllerSourceDiscovery.CachedReader(ct);
                    foreach (var dependency in XmlIncludes.Dependencies(S("path"), S("text"), S("root"), readInclude, ct))
                        foreach (var procedure in ControllerSourceInfo.Read(readInclude(dependency), dependency).Procedures)
                            infoProcedures.Add(procedure);
                }
                return sourceInfo with { Procedures = infoProcedures.Order(StringComparer.OrdinalIgnoreCase).ToArray() };
            case "xml.validate": return S("text").Length > 1000000 ? null : XmlTools.Validate(S("text"));
            case "xml.complete":
                return await Task.Run(() => FastEditorCompletion.CompleteAsync(S("text"), I("offset", -1), S("path"), OpenBuffers(),
                    S("targetId").Length == 0 ? null : () => Target(p), ct, B("inline")), ct);
            case "xml.diagnostics": return await Task.Run(() => XmlTools.InspectEditor(S("text"), S("path"), OpenBuffers()), ct);
            case "xml.controllerPreview": return await Task.Run(() => XmlControllerPreview.Read(S("text"), S("path"), OpenBuffers()), ct);
            case "xml.xpath":
                var xml = XmlTools.Parse(S("text")); var manager = new XmlNamespaceManager(new NameTable());
                if (xml.Root?.GetDefaultNamespace() is { NamespaceName.Length: > 0 } ns) manager.AddNamespace("d", ns.NamespaceName);
                var value = xml.XPathEvaluate(S("expression"), manager);
                return value is System.Collections.IEnumerable sequence and not string ? string.Join(Environment.NewLine, sequence.Cast<object>()) : Convert.ToString(value);
            case "xml.include":
                var byPath = OpenBuffers();
                return await Task.Run(() => XmlIncludes.Find(S("path"), S("text"), I("offset"),
                    path => byPath.TryGetValue(path, out var buffer) ? buffer : File.Exists(path) ? File.ReadAllText(path) : null,
                    S("contextPath"), p.TryGetProperty("contextText", out var includeContext) && includeContext.ValueKind == JsonValueKind.String
                        ? includeContext.GetString() : null), ct);
            case "snippet.list": return ReadSnippets();
            case "snippet.completions":
                var snippetFile = Path.Combine(AppContext.BaseDirectory, "Assets", S("language") == "javascript" ? "jssnippet.xml" : "sqlsnippet.xml");
                return CompletionSnippets.Read(await File.ReadAllTextAsync(snippetFile, ct));
            case "snippet.expand":
                var expanded = CompletionSnippets.Expand(S("body"), S("language") == "javascript");
                return new { expanded.Text, expanded.Offset, expanded.Length };
            case "snippet.save":
                var snippets = p.GetProperty("snippets").Deserialize<List<Snippet>>(Json) ?? [];
                await persistenceGate.WaitAsync(ct);
                try
                {
                    Directory.CreateDirectory(SettingsStore.Root);var snippetPath=Path.Combine(SettingsStore.Root,"webview-snippets.xml");
                    await File.WriteAllTextAsync(snippetPath+".tmp",SnippetImporter.Write(snippets),ct);File.Move(snippetPath+".tmp",snippetPath,true);return snippets;
                }
                finally{persistenceGate.Release();}
            case "snippet.import": return SnippetImporter.Read(S("xml"));
            case "snippet.export": return SnippetImporter.Write(ReadSnippets());
            case "diff.text": return TextDiff.Compare(S("left"), S("right"));
            case "diff.folder": return await Task.Run(() => FolderDiff.CompareAsync(S("left"), S("right"), ct), ct);
            case "translation.run": return await (translator ??= new(http)).TranslateAsync(S("text"), S("from", "en"), S("to", "vi"), ct);
            case "translation.browser": Process.Start(new ProcessStartInfo(TranslationClient.BrowserUrl(S("from", "auto"), S("to", "vi"), S("text"))) { UseShellExecute = true }); return true;
            case "profiler.defaults":
                var profilerTarget = Target(p);
                var configuredProfiler = SettingsStore.Load().Profiler18Path;
                return new
                {
                    filter = ProfilerTemplate.Default(profilerTarget.Database).DatabaseFilter,
                    profilerPath = !string.IsNullOrWhiteSpace(configuredProfiler) ? configuredProfiler
                        : File.Exists(SqlTraceSession.DefaultProfilerPath) ? SqlTraceSession.DefaultProfilerPath : "",
                    authentication = "SQL Server · profile"
                };
            case "profiler.start":
                await traceGate.WaitAsync(ct);
                try
                {
                    if (trace != null || traceStream != null || extendedTrace != null) throw new InvalidOperationException("Profiler đang chạy. Dừng phiên hiện tại trước.");
                    var t = Target(p);
                    var engine = S("engine");
                    var dedicatedLogin = engine == "auto" && UsesDedicatedProfilerLogin(t.Server);
                    if (!B("useTargetCredentials") || dedicatedLogin) {
                        var auth = new SqlConnectionStringBuilder(t.ConnectionString) { IntegratedSecurity = false, Authentication = SqlAuthenticationMethod.NotSpecified, UserID = S("user", "profile"), Password = S("password", "fsd") };
                        t = t with { ConnectionString = auth.ConnectionString };
                    }
                    if (S("profilerPath").Length > 0) {
                        SqlTraceSession.ValidateProfilerPath(S("profilerPath"));
                        SettingsStore.Update(settings => settings.Profiler18Path = S("profilerPath"), ct);
                    }
                    var template = ProfilerTemplate.Default(t.Database);
                    if (S("templatePath").Length > 0) template = template with { TraceTemplatePath = S("templatePath") };
                    if (S("filter").Length > 0) template = template with { DatabaseFilter = S("filter") };
                    if (engine == "auto")
                    {
                        var profilerAvailable = !string.IsNullOrWhiteSpace(SettingsStore.Load().Profiler18Path) ||
                            File.Exists(SqlTraceSession.DefaultProfilerPath);
                        var useTargetCredentials = B("useTargetCredentials");
                        var serverMajorVersion = profilerAvailable || dedicatedLogin || !useTargetCredentials
                            ? int.MaxValue
                            : await ServerMajorVersionAsync(t, ct);
                        engine = AutomaticProfilerEngine(profilerAvailable, dedicatedLogin, useTargetCredentials, serverMajorVersion);
                    }
                    if (engine == "sqlTrace")
                    {
                        traceStream = new(t, template.DatabaseFilter ?? t.Database);
                        try { await traceStream.StartAsync(ct); }
                        catch { await traceStream.DropAsync(); traceStream = null; throw; }
                        return new { engine };
                    }
                    if (engine == "extendedEvents")
                    {
                        var prefix = template.DatabaseFilter ?? t.Database;
                        template = template with { DatabaseFilter = prefix.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]") + "%" };
                        extendedTrace = new(t, template); lastExtendedSequence = 0;
                        try { await extendedTrace.StartAsync(ct); } catch { await extendedTrace.DropAsync(); extendedTrace = null; throw; }
                        return S("engine") == "auto" ? new { engine } : (object)true;
                    }
                    trace = new(t, template);
                    try { await trace.StartAsync(ct); } catch { await trace.DropAsync(); trace = null; throw; }
                    return S("engine") == "auto" ? new { engine } : (object)true;
                }
                finally { traceGate.Release(); }
            case "profiler.read":
                if (traceStream is not null) return await traceStream.ReadAsync();
                if (extendedTrace != null)
                {
                    var captured = await extendedTrace.ReadAsync(ct);
                    var fresh = captured.Events.Where(e => e.Sequence > lastExtendedSequence).ToArray();
                    if (fresh.Length > 0) lastExtendedSequence = fresh.Max(e => e.Sequence);
                    return captured with { Events = fresh };
                }
                return trace == null ? new ProfilerBatch([], false, 0) : await trace.ReadAsync(ct);
            case "profiler.stop": await StopTraceAsync(); return true;
            case "profiler.reset": await StopTraceAsync(ignoreCleanupErrors: true); return true;
            case "external.crystal":
                var exe = SettingsStore.Load().CrystalPath;
                if (!File.Exists(exe)) throw new FileNotFoundException("Cấu hình đường dẫn Crystal trong Cài đặt.");
                var process = new ProcessStartInfo(exe) { UseShellExecute = true }; process.ArgumentList.Add(S("path")); Process.Start(process); return true;
            default: throw new NotSupportedException("Lệnh không được hỗ trợ: " + method);
        }
    }
    private static List<Snippet> ReadSnippets()
    {
        var file = Path.Combine(SettingsStore.Root, "webview-snippets.xml");
        if (!File.Exists(file)) file = Path.Combine(SettingsStore.Root, "snippets.xml");
        if (!File.Exists(file)) file = Path.Combine(AppContext.BaseDirectory, "Assets", "snippets.xml");
        var values = File.Exists(file) ? SnippetImporter.Read(File.ReadAllText(file)) : [];
        var sqlFile = Path.Combine(AppContext.BaseDirectory, "Assets", "sqlsnippet.xml");
        if (!File.Exists(sqlFile)) return values;
        foreach (var item in CompletionSnippets.Read(File.ReadAllText(sqlFile))
            .Where(item => item.Key.StartsWith("ss", StringComparison.OrdinalIgnoreCase)))
        {
            var quickKey = "/" + item.Key;
            var legacyIndex = values.FindIndex(value => value.Key.Equals(item.Key, StringComparison.OrdinalIgnoreCase));
            if (values.Any(value => value.Key.Equals(quickKey, StringComparison.OrdinalIgnoreCase)))
            {
                if (legacyIndex >= 0) values.RemoveAt(legacyIndex);
                continue;
            }
            if (legacyIndex >= 0)
            {
                values[legacyIndex] = values[legacyIndex] with { Key = quickKey };
                continue;
            }
            var expanded = CompletionSnippets.Expand(item.Body);
            values.Add(new Snippet(quickKey, "SQL dựng sẵn", expanded.Text,
                item.Description.Length > 0 ? item.Description : "Mẫu SQL chuyển từ gợi ý ss", expanded.Offset));
        }
        return values;
    }
    private async Task SaveProjectAsync(LegacyProject project, CancellationToken ct, bool preserveProgramPath = false)
    {
        await persistenceGate.WaitAsync(ct);
        try
        {
            ProjectStore.Update(existing =>
            {
                if (preserveProgramPath)
                {
                    var previous = existing.FirstOrDefault(p => p.Id == project.Id);
                    project = WithUpdatePath(project, previous?.Field("UpdatePath") ?? "");
                    var customPath = previous?.Field("ProgramPath");
                    if (!string.IsNullOrWhiteSpace(customPath))
                    {
                        var raw = XmlTools.Parse(project.RawXml).Root!;
                        raw.SetElementValue("ProgramPath", customPath);
                        project = project with { RawXml = raw.ToString(SaveOptions.DisableFormatting) };
                    }
                }
                else EnsureUniqueProject(existing, project);
                return (ProjectImporter.Merge(existing, [project], true).Projects, true);
            }, ct);
        }
        finally { persistenceGate.Release(); }
    }
    private static string UpdatePath(LegacyProject project) =>
        project.Field("UpdatePath").Trim() is { Length: > 0 } saved ? saved :
            $@"\\172.168.5.14\CustomerUpdate\{project.Name}\update\";

    private static LegacyProject WithUpdatePath(LegacyProject project, string value)
    {
        var xml = XmlTools.Parse(project.RawXml).Root!;
        var path = xml.Elements().FirstOrDefault(field => field.Name.LocalName.Equals("UpdatePath", StringComparison.OrdinalIgnoreCase));
        var updated = string.IsNullOrWhiteSpace(value) ? UpdatePath(project) : value.Trim();
        if (path is null) xml.Add(new XElement("UpdatePath", updated));
        else path.Value = updated;
        return project with { RawXml = xml.ToString(SaveOptions.DisableFormatting) };
    }

    private static void EnsureUniqueProject(IEnumerable<LegacyProject> existing, LegacyProject candidate)
    {
        static bool Same(string left, string right) => left.Trim().Equals(right.Trim(), StringComparison.OrdinalIgnoreCase);
        var code = candidate.Field("StandardProjectCode").Trim() is { Length: > 0 } savedCode ? savedCode : candidate.Name;
        if (existing.Any(item => item.Id == candidate.Id || Same(item.Field("StandardProjectCode") is { Length: > 0 } itemCode ? itemCode : item.Name, code)))
            throw new InvalidOperationException($"Profile dự án '{candidate.Name}' đã tồn tại.");
    }

    private static async Task<ControllerProblem[]> ControllerDiagnosticsAsync(string root, IEnumerable<string> files,
        IReadOnlyDictionary<string, string> buffers, CancellationToken token)
    {
        token.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(root) || !Path.IsPathFullyQualified(root))
            throw new ArgumentException("Thư mục dự án không hợp lệ.");
        root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root));
        if (!Directory.Exists(root)) throw new DirectoryNotFoundException("Thư mục dự án không tồn tại.");

        bool IsInsideRoot(string path)
        {
            var relative = Path.GetRelativePath(root, path);
            return !Path.IsPathRooted(relative) && relative != ".." &&
                !relative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal) &&
                !relative.StartsWith(".." + Path.AltDirectorySeparatorChar, StringComparison.Ordinal);
        }

        string? Normalize(string candidate)
        {
            if (string.IsNullOrWhiteSpace(candidate)) return null;
            try
            {
                var path = Path.GetFullPath(Path.IsPathFullyQualified(candidate)
                    ? candidate
                    : Path.Combine(root, candidate));
                return IsInsideRoot(path) ? path : null;
            }
            catch (Exception ex) when (ex is ArgumentException or NotSupportedException or PathTooLongException)
            {
                return null;
            }
        }

        var openBuffers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var (candidate, text) in buffers)
        {
            token.ThrowIfCancellationRequested();
            if (Normalize(candidate) is { } path) openBuffers[path] = text;
        }

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var controllerFiles = new List<string>();
        foreach (var candidate in files)
        {
            token.ThrowIfCancellationRequested();
            if (Normalize(candidate) is not { } path ||
                Path.GetExtension(path).ToLowerInvariant() is not (".f" or ".xml") || !seen.Add(path)) continue;
            controllerFiles.Add(path);
        }

        var diagnostics = new List<ControllerProblem>();
        foreach (var path in controllerFiles)
        {
            token.ThrowIfCancellationRequested();
            try
            {
                var text = openBuffers.TryGetValue(path, out var buffer)
                    ? buffer
                    : await File.ReadAllTextAsync(path, token).ConfigureAwait(false);
                token.ThrowIfCancellationRequested();
                var inspected = XmlTools.InspectEditor(text, path, openBuffers);
                token.ThrowIfCancellationRequested();
                if (inspected.Diagnostic is { } diagnostic)
                    diagnostics.Add(new(path, diagnostic.Message, diagnostic.Line, diagnostic.Column, "error"));
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                diagnostics.Add(new(path, $"Không đọc được file XML: {ex.Message}", 1, 1, "error"));
            }
        }
        return diagnostics.ToArray();
    }

    private static bool UsesDedicatedProfilerLogin(string server) =>
        server.Equals(@"172.168.5.14\SQL2014", StringComparison.OrdinalIgnoreCase) ||
        server.Equals(@"172.168.5.14\SQL2008", StringComparison.OrdinalIgnoreCase);

    private static string AutomaticProfilerEngine(bool profilerAvailable, bool dedicatedLogin,
        bool useTargetCredentials, int serverMajorVersion) =>
        profilerAvailable ? "ssms18" : dedicatedLogin || !useTargetCredentials || serverMajorVersion < 11
            ? "sqlTrace" : "extendedEvents";

    private static async Task<int> ServerMajorVersionAsync(SqlTarget target, CancellationToken token)
    {
        var configuration = new SqlConnectionStringBuilder(target.ConnectionString)
        {
            InitialCatalog = "master",
            ApplicationName = "LSCode.Profiler",
            ConnectTimeout = 10
        };
        await using var connection = new SqlConnection(configuration.ConnectionString);
        await connection.OpenAsync(token);
        var version = connection.ServerVersion.Split('.', 2)[0];
        return int.TryParse(version, out var major) && major > 0
            ? major
            : throw new InvalidOperationException($"Không xác định được phiên bản SQL Server '{connection.ServerVersion}'.");
    }

    public async Task StopTraceAsync(bool ignoreCleanupErrors = false)
    {
        await traceGate.WaitAsync();
        try
        {
            var currentTrace = trace; trace = null;
            var currentStream = traceStream; traceStream = null;
            var currentExtended = extendedTrace; extendedTrace = null;
            Exception? failure = null;
            try { if (currentTrace != null) await currentTrace.DropAsync(); } catch (Exception ex) { failure = ex; }
            try { if (currentStream != null) await currentStream.DropAsync(); } catch (Exception ex) { failure ??= ex; }
            try { if (currentExtended != null) await currentExtended.DropAsync(); } catch (Exception ex) { failure ??= ex; }
            if (failure != null && !ignoreCleanupErrors) throw failure;
        }
        finally { traceGate.Release(); }
    }
    public async ValueTask DisposeAsync() { await StopTraceAsync(ignoreCleanupErrors: true); programLogin.Dispose(); http.Dispose(); traceGate.Dispose(); }
}
