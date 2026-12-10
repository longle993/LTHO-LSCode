using System.Security.Cryptography;
using System.Text.Json;

namespace LSCode.Infrastructure;

internal static class SourceCollection
{
    internal sealed record Match(string Root, string RelativePath, bool Checked);
    internal sealed record SearchResult(List<Match> Files, bool Truncated, List<string> Errors);
    internal sealed record CopyResult(int Copied, int Skipped, List<string> Errors);
    internal sealed record ContentResult(List<int> Indices, int Skipped);
    internal sealed record CopyFile(string Path, string? FileName, string? OverwriteToken);
    internal sealed record CopyRow(string Path, string RelativePath, string TargetPath, string Status,
        string? OverwriteToken = null, string? Error = null);
    private static readonly SemaphoreSlim ControllerCopyGate = new(1);
    private static readonly byte[] ConfirmationKey = RandomNumberGenerator.GetBytes(32);
    private static readonly StringComparer PathComparer = StringComparer.OrdinalIgnoreCase;
    private static readonly HashSet<string> ErpTextExtensions = new(StringComparer.OrdinalIgnoreCase)
        { ".f", ".ent", ".aspx", ".ascx" };

    internal static async Task<ContentResult> FindContentAsync(Match[] files, string query, CancellationToken ct)
    {
        var hits = new List<int>();
        var skipped = 0;
        if (string.IsNullOrWhiteSpace(query)) return new(hits, skipped);
        for (var index = 0; index < files.Length; index++)
        {
            ct.ThrowIfCancellationRequested();
            var file = files[index];
            try
            {
                var path = ChildPath(file.Root, file.RelativePath);
                var extension = Path.GetExtension(path);
                if (!LSCode.Core.WorkspaceSearch.TextExtensions.Contains(extension) &&
                    !ErpTextExtensions.Contains(extension)) continue;
                CheckLinks(path);
                if (new FileInfo(path).Length > 4 * 1024 * 1024)
                {
                    skipped++;
                    continue;
                }
                var snapshot = await LSCode.Core.DocumentStore.OpenAsync(path, ct);
                if (snapshot.Text.Contains(query, StringComparison.OrdinalIgnoreCase)) hits.Add(index);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
            {
                skipped++;
            }
        }
        return new(hits, skipped);
    }

    internal static SearchResult Find(string[] roots, string[] samples, CancellationToken ct)
    {
        var comparison = StringComparer.OrdinalIgnoreCase;
        var names = samples.ToLookup(Stem, ParentName, comparison);
        var files = new List<Match>();
        var errors = new List<string>();
        var seen = new HashSet<string>(comparison);
        var options = new EnumerationOptions
        {
            RecurseSubdirectories = true,
            IgnoreInaccessible = false,
            AttributesToSkip = FileAttributes.ReparsePoint
        };
        foreach (var root in roots.Select(FullPath).Distinct(comparison))
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                CheckLinks(root);
                foreach (var file in Directory.EnumerateFiles(root, "*", options))
                {
                    ct.ThrowIfCancellationRequested();
                    var name = Stem(file);
                    if (!names.Contains(name) || !seen.Add(file)) continue;
                    if (files.Count == 500) return Result(true);
                    files.Add(new(root, Path.GetRelativePath(root, file), names[name].Contains(ParentName(file), comparison)));
                }
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                errors.Add($"{root} — {ex.Message}");
            }
        }
        return Result(false);

        SearchResult Result(bool truncated) => new(files.OrderByDescending(file => file.Checked)
            .ThenBy(file => file.RelativePath, comparison).ThenBy(file => file.Root, comparison).ToList(), truncated, errors);
    }

    internal static async Task<CopyResult> CopyAsync(string destination, Match[] files, CancellationToken ct)
    {
        var root = FullPath(destination);
        if (!Directory.Exists(root)) throw new DirectoryNotFoundException("Không tìm thấy thư mục đích.");
        var copied = 0;
        var skipped = 0;
        var errors = new List<string>();
        foreach (var file in files)
        {
            ct.ThrowIfCancellationRequested();
            string? temp = null;
            try
            {
                var source = ChildPath(file.Root, file.RelativePath);
                var target = ChildPath(root, file.RelativePath);
                if (File.Exists(target) || Directory.Exists(target))
                {
                    skipped++;
                    continue;
                }
                CheckLinks(source);
                CheckLinks(target);
                var parent = Path.GetDirectoryName(target)!;
                Directory.CreateDirectory(parent);
                CheckLinks(parent);
                await using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true))
                {
                    var pending = Path.Combine(parent, $".lscode-{Guid.NewGuid():N}.tmp");
                    await using var output = new FileStream(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true);
                    temp = pending;
                    await input.CopyToAsync(output, ct);
                }
                ct.ThrowIfCancellationRequested();
                try { File.Move(temp, target, overwrite: false); }
                catch (IOException) when (File.Exists(target) || Directory.Exists(target))
                {
                    skipped++;
                    continue;
                }
                temp = null;
                copied++;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
            {
                errors.Add($"{file.RelativePath} — {ex.Message}");
            }
            finally
            {
                if (temp is not null)
                {
                    try { File.Delete(temp); }
                    catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
                    {
                        errors.Add($"{temp} — {ex.Message}");
                    }
                }
            }
        }
        return new(copied, skipped, errors);
    }

    internal static async Task<CopyRow[]> CopyControllerAsync(string sourceRoot, string destination,
        CopyFile[] files, bool execute, CancellationToken ct)
    {
        var rows = new CopyRow[files.Length];
        var sourcePaths = new string?[files.Length];
        var targets = new Dictionary<string, int>(PathComparer);
        var sources = new HashSet<string>(PathComparer);
        for (var i = 0; i < files.Length; i++)
        {
            ct.ThrowIfCancellationRequested();
            var file = files[i];
            var relative = "";
            var target = "";
            try
            {
                if (file is null) throw new ArgumentException("Thiếu đường dẫn file nguồn.");
                var root = CopyRoot(sourceRoot);
                var source = CopyRoot(file.Path);
                relative = Path.GetRelativePath(root, source);
                source = ChildPath(root, relative);
                foreach (var part in relative.Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar))
                    CheckFileName(part);
                sourcePaths[i] = source;
                sources.Add(source);

                var name = file.FileName ?? Path.GetFileName(source);
                CheckFileName(name);
                target = ChildPath(CopyRoot(destination), Path.Combine(Path.GetDirectoryName(relative) ?? "", name));
                targets[target] = targets.GetValueOrDefault(target) + 1;
                rows[i] = new(file.Path, relative, target, "ready");
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
            {
                rows[i] = new(file?.Path ?? "", relative, target, "error", Error: ex.Message);
            }
        }

        if (execute) await ControllerCopyGate.WaitAsync(ct);
        try
        {
            for (var i = 0; i < rows.Length; i++)
            {
                ct.ThrowIfCancellationRequested();
                var row = rows[i];
                if (row.Status == "error") continue;
                try
                {
                    if (targets[row.TargetPath] > 1) throw new IOException("Nhiều dòng dùng chung đường dẫn đích.");
                    if (sources.Contains(row.TargetPath)) throw new IOException("Đường dẫn đích trùng với file nguồn.");
                    var source = sourcePaths[i]!;
                    CheckLinks(source);
                    if (!File.Exists(source)) throw new FileNotFoundException("Không tìm thấy file nguồn.");
                    var destinationRoot = CopyRoot(destination);
                    if (!Directory.Exists(destinationRoot)) throw new DirectoryNotFoundException("Không tìm thấy thư mục đích.");
                    var confirmation = files[i].OverwriteToken;
                    var token = await TargetTokenAsync(source, row.TargetPath, !execute || confirmation is not null, ct);
                    if (!execute)
                        rows[i] = token is null ? row : row with { Status = "conflict", OverwriteToken = token };
                    else if (token != confirmation || token == "")
                        rows[i] = ChangedTarget(row);
                    else
                        rows[i] = await WriteControllerCopyAsync(source, row, token, ct);
                }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
                {
                    rows[i] = row with { Status = "error", Error = ex.Message };
                }
            }
            return rows;
        }
        finally
        {
            if (execute) ControllerCopyGate.Release();
        }
    }

    private static async Task<CopyRow> WriteControllerCopyAsync(string source, CopyRow row, string? expected, CancellationToken ct)
    {
        var parent = Path.GetDirectoryName(row.TargetPath)!;
        CheckLinks(parent);
        Directory.CreateDirectory(parent);
        CheckLinks(parent);
        string? temp = null;
        try
        {
            CheckLinks(source);
            await using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true))
            {
                var pending = Path.Combine(parent, $".lscode-{Guid.NewGuid():N}.tmp");
                await using var output = new FileStream(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true);
                temp = pending;
                await input.CopyToAsync(output, ct);
            }
            if (await TargetTokenAsync(source, row.TargetPath, expected is not null, ct) != expected)
                return ChangedTarget(row);
            ct.ThrowIfCancellationRequested();
            try { File.Move(temp, row.TargetPath, overwrite: expected is not null); }
            catch (IOException) when (expected is null && (File.Exists(row.TargetPath) || Directory.Exists(row.TargetPath)))
            {
                return ChangedTarget(row);
            }
            temp = null;
            return row with { Status = "copied" };
        }
        finally
        {
            if (temp is not null)
            {
                CheckLinks(temp);
                File.Delete(temp);
            }
        }
    }

    private static CopyRow ChangedTarget(CopyRow row) => row with
    {
        Status = "skipped", Error = "File đích đã tồn tại hoặc thay đổi. Hãy xem trước để xác nhận lại."
    };

    private static async Task<string?> TargetTokenAsync(string source, string target, bool fingerprint, CancellationToken ct)
    {
        CheckLinks(target);
        FileAttributes attributes;
        try { attributes = File.GetAttributes(target); }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
        if ((attributes & FileAttributes.Directory) != 0) throw new IOException("Đường dẫn đích là thư mục.");
        if (!fingerprint) return "";
        await using var stream = new FileStream(target, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true);
        var content = await SHA256.HashDataAsync(stream, ct);
        var snapshot = JsonSerializer.SerializeToUtf8Bytes(new
        {
            source, target, content,
            created = File.GetCreationTimeUtc(stream.SafeFileHandle),
            updated = File.GetLastWriteTimeUtc(stream.SafeFileHandle)
        });
        return Convert.ToHexString(HMACSHA256.HashData(ConfirmationKey, snapshot));
    }

    private static string CopyRoot(string? path)
    {
        if (string.IsNullOrEmpty(path)) throw new ArgumentException("Chọn đường dẫn đầy đủ.");
        path = path.Replace(Path.AltDirectorySeparatorChar, Path.DirectorySeparatorChar);
        if (path.StartsWith(@"\\?\", StringComparison.Ordinal) || path.StartsWith(@"\\.\", StringComparison.Ordinal))
            throw new ArgumentException("Đường dẫn file hoặc thư mục không hợp lệ.");
        var root = Path.GetPathRoot(path) ?? "";
        foreach (var part in path[root.Length..].Split(Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries))
            CheckFileName(part);
        return FullPath(path);
    }

    private static void CheckFileName(string name)
    {
        var stem = name.Split('.')[0].TrimEnd().ToUpperInvariant();
        if (name.Length is 0 or > 255 || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            name.Contains('\\') || name.Contains('/') || name.Contains(':') || name.EndsWith('.') || name.EndsWith(' ') ||
            stem is "CON" or "PRN" or "AUX" or "NUL" or "CONIN$" or "CONOUT$" ||
            stem.Length == 4 && stem[..3] is "COM" or "LPT" && "0123456789¹²³".Contains(stem[3]))
            throw new ArgumentException("Tên file hoặc thư mục không hợp lệ.");
    }

    private static string Stem(string path) => Path.GetFileName(path).Split('.')[0];
    private static string ParentName(string path) => Path.GetFileName(Path.GetDirectoryName(path)) ?? "";

    private static string FullPath(string path) => Path.IsPathFullyQualified(path)
        ? Path.TrimEndingDirectorySeparator(Path.GetFullPath(path))
        : throw new ArgumentException("Chọn đường dẫn thư mục đầy đủ.");

    private static string ChildPath(string root, string relativePath)
    {
        root = FullPath(root);
        if (string.IsNullOrWhiteSpace(relativePath) || Path.IsPathRooted(relativePath) || relativePath.Contains(':'))
            throw new ArgumentException("Đường dẫn file không hợp lệ.");
        var path = Path.GetFullPath(relativePath, root);
        var prefix = Path.EndsInDirectorySeparator(root) ? root : root + Path.DirectorySeparatorChar;
        if (path.Equals(root, StringComparison.OrdinalIgnoreCase) || !path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Đường dẫn file nằm ngoài thư mục đã chọn.");
        return path;
    }

    private static void CheckLinks(string path)
    {
        var parent = Path.GetDirectoryName(path);
        if (parent is null) return;
        CheckLinks(parent);
        try
        {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Không sao chép qua liên kết file hoặc thư mục.");
        }
        catch (FileNotFoundException) { }
        catch (DirectoryNotFoundException) { }
    }
}
