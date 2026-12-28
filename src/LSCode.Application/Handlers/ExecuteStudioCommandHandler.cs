using System.Text.Json;
using LSCode.Application.Commands;
using LSCode.Domain;
using MediatR;

namespace LSCode.Application.Handlers;

internal sealed class ExecuteStudioCommandHandler(
    IDocumentWorkspace documents,
    IDeveloperTools tools,
    IDesktopDialogs dialogs) : IRequestHandler<ExecuteStudioCommand, object?>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<object?> Handle(ExecuteStudioCommand request, CancellationToken cancellationToken)
    {
        var method = request.Method;
        var payload = request.Payload;
        string Text(string key, string fallback = "") =>
            payload.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String
                ? value.GetString()!
                : fallback;
        bool Flag(string key) => payload.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.True;

        switch (method)
        {
            case "document.open":
                var open = Text("path");
                if (open.Length == 0)
                    open = dialogs.OpenFile(Flag("sqlOnly") ? "Tệp SQL (*.sql)|*.sql" : null) ?? "";
                return open.Length == 0 ? null : await Task.Run(() => documents.OpenAsync(open, cancellationToken), cancellationToken);
            case "document.openMany":
                var opened = new List<DocumentInfo>();
                foreach (var file in dialogs.OpenFiles())
                    opened.Add(await Task.Run(() => documents.OpenAsync(file, cancellationToken), cancellationToken));
                return opened;
            case "file.pick":
                return await dialogs.PickFileAsync();
            case "project.import.choose":
                return dialogs.OpenFile("LSCode Project Catalog (*.xml)|*.xml|Tất cả file|*.*");
            case "project.export.choose":
                return dialogs.SaveFile(Text("name", "projects.xml"), "LSCode Project Catalog (*.xml)|*.xml");
            case "document.save":
                var path = Text("path");
                if (Flag("saveAs") || path.Length == 0)
                {
                    var fileName = Text("name", path);
                    var sqlFilter = Path.GetExtension(fileName).Equals(".sql", StringComparison.OrdinalIgnoreCase)
                        ? "Tệp SQL (*.sql)|*.sql|Tất cả file (*.*)|*.*"
                        : null;
                    path = dialogs.SaveFile(fileName, sqlFilter);
                }
                if (string.IsNullOrEmpty(path)) return null;
                var newPath = Flag("saveAs") || Text("path").Length == 0;
                var saved = await Task.Run(() => documents.SaveAsync(Text("id"), path, Text("text"),
                    payload.GetProperty("version").GetInt64(), cancellationToken, Flag("overwriteReadOnly")), cancellationToken);
                if (newPath) tools.InvalidateControllerIndex(path);
                return saved;
            case "requestTracking.exportTemplate":
                var templateData = Text("base64");
                if (templateData.Length > 256_000) throw new ArgumentException("Tệp mẫu vượt giới hạn kích thước.");
                var templateBytes = Convert.FromBase64String(templateData);
                var templatePath = dialogs.SaveFile("mau-nhan-vien-qlyc.xlsx", "Excel (*.xlsx)|*.xlsx");
                if (templatePath is null) return false;
                await File.WriteAllBytesAsync(templatePath, templateBytes, cancellationToken);
                return true;
            case "csv.export":
                var csvFiles = payload.GetProperty("files").Deserialize<Dictionary<string, string>>()
                    ?? throw new ArgumentException("Thiếu nội dung CSV.");
                if (csvFiles.Count == 0 || csvFiles.Keys.Any(name =>
                    name.Length == 0 || name != Path.GetFileName(name) || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                    !name.EndsWith(".csv", StringComparison.OrdinalIgnoreCase)) ||
                    csvFiles.Keys.Distinct(StringComparer.OrdinalIgnoreCase).Count() != csvFiles.Count)
                    throw new ArgumentException("Tên các file CSV phải hợp lệ và khác nhau.");
                if (Text("mode") == "zip")
                {
                    var zipPath = dialogs.SaveFile("results.zip", "ZIP (*.zip)|*.zip");
                    if (zipPath is null) return null;
                    await using var output = File.Create(zipPath);
                    using var zip = new System.IO.Compression.ZipArchive(output, System.IO.Compression.ZipArchiveMode.Create, leaveOpen: true);
                    foreach (var (name, content) in csvFiles)
                    {
                        await using var writer = new StreamWriter(zip.CreateEntry(name).Open(), new System.Text.UTF8Encoding(true));
                        await writer.WriteAsync(content.AsMemory(), cancellationToken);
                    }
                    return zipPath;
                }
                var directory = dialogs.OpenFolder();
                if (directory is null) return null;
                var existingCsvFiles = csvFiles.Keys
                    .Where(name => File.Exists(Path.Combine(directory, name)))
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);
                if (existingCsvFiles.Count > 0 && !dialogs.ConfirmOverwrite(
                    $"Thư mục đã có {existingCsvFiles.Count} file CSV trùng tên. Nhấn OK để ghi đè các file này."))
                    return null;
                foreach (var (name, content) in csvFiles)
                {
                    var temporaryCsv = Path.Combine(directory, $".lscode-{Guid.NewGuid():N}.tmp");
                    try
                    {
                        await using (var writer = new StreamWriter(new FileStream(temporaryCsv, FileMode.CreateNew), new System.Text.UTF8Encoding(true)))
                            await writer.WriteAsync(content.AsMemory(), cancellationToken);
                        cancellationToken.ThrowIfCancellationRequested();
                        File.Move(temporaryCsv, Path.Combine(directory, name), overwrite: existingCsvFiles.Contains(name));
                    }
                    finally { File.Delete(temporaryCsv); }
                }
                return directory;
            case "text.export":
                var exportPath = dialogs.SaveFile(Text("name", "export.txt"));
                if (exportPath == null) return null;
                var exportId = Guid.NewGuid().ToString("N");
                try
                {
                    await Task.Run(() => documents.SaveAsync(exportId, exportPath, Text("text"), 1, cancellationToken), cancellationToken);
                    return exportPath;
                }
                finally
                {
                    documents.Release(exportId);
                }
            case "document.changed":
                return await Task.Run(() => documents.ChangedAsync(Text("id"), cancellationToken), cancellationToken);
            case "document.close":
                documents.Release(Text("id"));
                return true;
            case "document.restore":
                return documents.Restore(payload.Deserialize<DocumentInfo>(Json)
                    ?? throw new ArgumentException("Recovery không hợp lệ."));
            case "workspace.folder":
                return dialogs.OpenFolder();
            case "workspace.rename":
                var renamed = await Task.Run(
                    () => documents.RenameAsync(Text("path"), Text("name"), cancellationToken),
                    cancellationToken);
                tools.InvalidateControllerIndex(Text("path"));
                return renamed;
            case "workspace.list":
                return await documents.ListAsync(Text("path"), cancellationToken);
            case "workspace.files":
                return await documents.FilesAsync(Text("path"), cancellationToken);
            case "workspace.search":
                var buffers = payload.TryGetProperty("buffers", out var bufferElement)
                    ? bufferElement.Deserialize<Dictionary<string, string>>(Json) ?? []
                    : [];
                return await documents.SearchAsync(Text("path"), Text("query"), Flag("regex"), Flag("matchCase"), buffers,
                    cancellationToken, Flag("firstPerFile"), Text("fileName"), request.Progress, Flag("hideF"));
            case "recovery.load":
                return await documents.RecoverAsync(cancellationToken);
            case "recovery.save":
                await documents.StoreRecoveryAsync(payload.GetProperty("documents"), cancellationToken);
                return true;
            default:
                return await Task.Run(
                    () => tools.ExecuteAsync(method, payload, cancellationToken, request.Progress),
                    cancellationToken);
        }
    }
}
