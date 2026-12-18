using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using LSCode.Infrastructure;

namespace LSCode.Desktop;

internal sealed class DesktopUpdate : IDisposable
{
    private static readonly string Install = Path.TrimEndingDirectorySeparator(Path.GetFullPath(AppContext.BaseDirectory));
    private static readonly string InstallKey = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Install.ToUpperInvariant()))).ToLowerInvariant();
    private static readonly string State = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "LSCode", "Updates", InstallKey);
    private static readonly string Journal = Path.Combine(State, "update-journal.json");
    private static readonly string RecoveryScript = Path.Combine(State, "Recover-LSCode.cmd");
    private static readonly string ErrorFile = Path.Combine(State, "update-error.txt");
    private static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = false });
    private static readonly UpdateReleaseClient Releases = new(Http);
    private static string? readyMarker;

    private UpdateReleaseAsset? offer;
    private CancellationTokenSource? checking, preparing;
    private TaskCompletionSource? operationFinished;
    private PreparedUpdate? prepared;
    private static readonly Version Current = Assembly.GetExecutingAssembly().GetName().Version ?? new Version(1, 0, 0);
    private sealed record PreparedUpdate(string Token, string Work, string Request, string Helper);

    public static string CurrentVersion => $"{Current.Major}.{Current.Minor}.{Math.Max(0, Current.Build)}";
    public static int CurrentBuild => Math.Max(0, Current.Revision);
    internal enum StartupResult { Allowed, UpdateRunning, RecoveryNeeded }

    public async Task<object> CheckAsync()
    {
        if (checking != null || preparing != null) throw new InvalidOperationException("Đang xử lý cập nhật.");
        using var timeLimit = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        checking = timeLimit;
        operationFinished = new(TaskCreationOptions.RunContinuationsAsynchronously);
        try
        {
            DisposePrepared();
            offer = null;
            var release = await Releases.CheckAsync(Current, IsInstalled(), timeLimit.Token);
            timeLimit.Token.ThrowIfCancellationRequested();
            offer = release;
            return new { currentVersion = CurrentVersion, currentBuild = CurrentBuild,
                availableVersion = offer?.Version.ToString(), availableBuild = offer?.BuildNumber };
        }
        finally
        {
            checking = null;
            FinishOperation();
        }
    }

    public async Task<object> PrepareAsync()
    {
        if (checking != null || preparing != null || offer is null) throw new InvalidOperationException("Cần kiểm tra bản cập nhật trước.");
        if (System.Windows.Application.Current.Windows.OfType<StudioWindow>().Count() > 1)
            throw new InvalidOperationException("Đóng các cửa sổ LSCode khác trước khi cập nhật.");
        DisposePrepared();
        var asset = offer;
        var installed = IsInstalled();
        if (installed != asset.Name.EndsWith(".exe", StringComparison.Ordinal))
            throw new InvalidOperationException("Kiểu cài đặt đã thay đổi. Hãy kiểm tra lại.");
        var token = Guid.NewGuid().ToString("N");
        var work = Path.Combine(State, token);
        using var cancellation = new CancellationTokenSource(TimeSpan.FromMinutes(15));
        preparing = cancellation;
        operationFinished = new(TaskCreationOptions.RunContinuationsAsynchronously);
        try
        {
            EnsureExternalState();
            if (File.Exists(Journal)) throw new InvalidOperationException("LSCode còn một giao dịch cập nhật chưa hoàn tất.");
            Directory.CreateDirectory(work);
            var package = Path.Combine(work, asset.Name);
            await Releases.DownloadVerifiedAsync(asset, package, cancellation.Token);
            var preparedPath = installed ? package : Path.Combine(work, "payload");
            if (!installed)
            {
                await Task.Run(() => ExtractPortable(package, preparedPath, asset, cancellation.Token), cancellation.Token);
                File.Delete(package);
            }
            else VerifyBuild(package, asset);
            cancellation.Token.ThrowIfCancellationRequested();
            var helper = Path.Combine(work, "Update-LSCode.ps1");
            File.Copy(Path.Combine(Install, Path.GetFileName(helper)), helper);
            var request = Path.Combine(work, "request.json");
            File.WriteAllText(request, JsonSerializer.Serialize(new
            {
                mode = installed ? "inno" : "portable",
                installDirectory = Install,
                preparedPath,
                stateDirectory = State,
                appPid = Environment.ProcessId,
                timeoutSeconds = 60,
                version = asset.Version.ToString(),
                buildNumber = asset.BuildNumber,
                applicationLaunched = true
            }));
            prepared = new(token, work, request, helper);
            return new { token };
        }
        catch
        {
            TryDelete(work);
            throw;
        }
        finally
        {
            preparing = null;
            FinishOperation();
        }
    }

    public void StartPrepared(string token)
    {
        var update = prepared;
        if (update is null || update.Token != token) throw new InvalidOperationException("Gói cập nhật chưa được xác minh.");
        if (System.Windows.Application.Current.Windows.OfType<StudioWindow>().Count() > 1)
            throw new InvalidOperationException("Đóng các cửa sổ LSCode khác trước khi cập nhật.");
        var powerShell = Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe");
        var start = new ProcessStartInfo(powerShell) { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = update.Work };
        foreach (var argument in new[] { "-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File",
            update.Helper, "-RequestPath", update.Request })
            start.ArgumentList.Add(argument);
        using var process = Process.Start(start) ?? throw new InvalidOperationException("Không thể mở trình cập nhật.");
        prepared = null;
    }

    public void Dispose()
    {
        checking?.Cancel();
        preparing?.Cancel();
        DisposePrepared();
    }

    public async Task CancelAsync()
    {
        var finished = operationFinished?.Task;
        Dispose();
        if (finished != null) await finished;
    }

    private void FinishOperation()
    {
        var finished = operationFinished;
        operationFinished = null;
        finished?.TrySetResult();
    }

    private void DisposePrepared()
    {
        if (prepared is { } update) TryDelete(update.Work);
        prepared = null;
    }

    private static void TryDelete(string path)
    {
        try { Directory.Delete(path, recursive: true); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    public static StartupResult CheckStartup(string[] args)
    {
        var argument = Array.IndexOf(args, "--update-ready");
        using var gate = new Mutex(false, @"Global\LSCode.Update." + InstallKey);
        bool acquired;
        try { acquired = gate.WaitOne(0); }
        catch (AbandonedMutexException) { acquired = true; }
        if (acquired)
        {
            try
            {
                if (argument >= 0) return StartupResult.UpdateRunning;
                return File.Exists(Journal) ? StartupResult.RecoveryNeeded : StartupResult.Allowed;
            }
            finally { gate.ReleaseMutex(); }
        }
        if (argument < 0 || argument + 1 >= args.Length || !Path.IsPathFullyQualified(args[argument + 1]))
            return StartupResult.UpdateRunning;
        EnsureExternalState();
        var marker = Path.GetFullPath(args[argument + 1]);
        if (!string.Equals(Path.GetDirectoryName(marker), State, StringComparison.OrdinalIgnoreCase) ||
            !Regex.IsMatch(Path.GetFileName(marker), @"\Aready-[a-fA-F0-9]{32}\.json\z") || File.Exists(marker) ||
            !File.Exists(Journal) || (File.GetAttributes(Journal) & FileAttributes.ReparsePoint) != 0)
            return StartupResult.UpdateRunning;
        using var journal = JsonDocument.Parse(File.ReadAllBytes(Journal));
        if (!string.Equals(journal.RootElement.GetProperty("installDirectory").GetString(), Install, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(journal.RootElement.GetProperty("markerPath").GetString(), marker, StringComparison.OrdinalIgnoreCase))
            return StartupResult.UpdateRunning;
        readyMarker = marker;
        return StartupResult.Allowed;
    }

    public static string GetRecoveryMessage()
    {
        EnsureExternalState();
        return IsRegularFile(RecoveryScript)
            ? $"Cập nhật LSCode bị gián đoạn. Đóng thông báo này, chạy tệp sau để khôi phục, rồi mở lại LSCode.\n\n{RecoveryScript}"
            : $"Cập nhật LSCode bị gián đoạn và thiếu tệp chạy khôi phục. Trạng thái cập nhật nằm tại:\n\n{State}";
    }

    public static string? TakeUpdateError()
    {
        if (readyMarker != null || !File.Exists(ErrorFile)) return null;
        var claimed = Path.Combine(State, $"error-{Guid.NewGuid():N}.txt");
        var moved = false;
        try
        {
            EnsureExternalState();
            if (!IsRegularFile(ErrorFile) || new FileInfo(ErrorFile).Length > 16384) return null;
            File.Move(ErrorFile, claimed);
            moved = true;
            if (!IsRegularFile(claimed)) return null;
            return File.ReadAllText(claimed).Trim();
        }
        catch (IOException) { return null; }
        catch (UnauthorizedAccessException) { return null; }
        finally
        {
            try { if (moved) File.Delete(claimed); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }

    private static bool IsRegularFile(string path) => File.Exists(path) &&
        (File.GetAttributes(path) & (FileAttributes.ReparsePoint | FileAttributes.Directory)) == 0;

    public static void SignalReady()
    {
        if (readyMarker is not { } marker) return;
        EnsureExternalState();
        var temporary = marker + "." + Environment.ProcessId + ".tmp";
        using (var file = new FileStream(temporary, FileMode.CreateNew))
            JsonSerializer.Serialize(file, new { pid = Environment.ProcessId });
        File.Move(temporary, marker);
        readyMarker = null;
    }

    private static bool IsInstalled()
    {
        if (File.Exists(Path.Combine(Install, "lscode-installed.marker"))) return true;
        foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
        {
            foreach (var prefix in new[] { @"SOFTWARE\Microsoft", @"SOFTWARE\WOW6432Node\Microsoft" })
            {
                using var key = hive.OpenSubKey(prefix + @"\Windows\CurrentVersion\Uninstall\LSCode.WebView_is1");
                if (key?.GetValue("InstallLocation") is string location &&
                    string.Equals(Path.TrimEndingDirectorySeparator(location), Install, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
        }
        return false;
    }

    private static void EnsureExternalState()
    {
        var relative = Path.GetRelativePath(Install, State);
        if (!Path.IsPathRooted(relative) && relative != ".." && !relative.StartsWith("..\\", StringComparison.Ordinal))
            throw new InvalidOperationException("Thư mục chuẩn bị phải nằm ngoài thư mục LSCode.");
        for (var folder = new DirectoryInfo(State); folder != null; folder = folder.Parent)
            if (folder.Exists && (folder.Attributes & FileAttributes.ReparsePoint) != 0)
                throw new InvalidDataException("Đường dẫn cập nhật chứa điểm nối hoặc liên kết.");
    }

    private const string Manifest = "lscode-portable.json";
    private const string Settings = "appsettings.json";

    private static void VerifyBuild(string executable, UpdateReleaseAsset asset)
    {
        if (asset.BuildNumber == 0) return;
        var info = FileVersionInfo.GetVersionInfo(executable);
        if (info.FileMajorPart != asset.Version.Major || info.FileMinorPart != asset.Version.Minor ||
            info.FileBuildPart != asset.Version.Build || info.FilePrivatePart != asset.BuildNumber)
            throw new InvalidDataException("Số phiên bản hoặc số bản dựng của gói không khớp metadata phát hành.");
    }

    private static void ExtractPortable(string zip, string target, UpdateReleaseAsset asset, CancellationToken token)
    {
        using var archive = ZipFile.OpenRead(zip);
        var archiveFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var directories = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var explicitDirectories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var files = new List<(ZipArchiveEntry Entry, string Name)>();
        long size = 0;
        if (archive.Entries.Count > 20000) throw new InvalidDataException("Gói có quá nhiều tệp.");
        foreach (var entry in archive.Entries)
        {
            token.ThrowIfCancellationRequested();
            var name = entry.FullName.Replace('\\', '/');
            var directory = name.EndsWith('/');
            var kind = (entry.ExternalAttributes >> 16) & 0xf000;
            if ((entry.ExternalAttributes & (int)FileAttributes.ReparsePoint) != 0 ||
                (kind != 0 && kind != (directory ? 0x4000 : 0x8000)))
                throw new InvalidDataException("Gói chứa liên kết hoặc loại tệp không hỗ trợ.");
            name = ValidatePackagePath(directory ? name[..^1] : name);
            var parents = name.Split('/');
            var prefix = "";
            for (var i = 0; i < (directory ? parents.Length : parents.Length - 1); i++)
            {
                prefix += (i == 0 ? "" : "/") + parents[i];
                if (archiveFiles.Contains(prefix) ||
                    (directories.TryGetValue(prefix, out var spelling) && spelling != prefix))
                    throw new InvalidDataException("Gói chứa tên thư mục xung đột.");
                directories[prefix] = prefix;
            }
            if (directory)
            {
                if (!explicitDirectories.Add(name)) throw new InvalidDataException("Gói chứa thư mục trùng.");
                continue;
            }
            if (directories.ContainsKey(name) || !archiveFiles.Add(name))
                throw new InvalidDataException("Gói chứa đường dẫn đích trùng.");
            size += entry.Length;
            if (size > 2L * 1024 * 1024 * 1024 || entry.Length < 0)
                throw new InvalidDataException("Gói giải nén vượt giới hạn kích thước.");
            files.Add((entry, name));
        }

        var manifest = files.SingleOrDefault(file => file.Name == Manifest).Entry;
        if (manifest is null || manifest.Length > 2 * 1024 * 1024)
            throw new InvalidDataException("Thiếu danh sách tệp cập nhật hợp lệ.");
        using var input = manifest.Open();
        using var json = JsonDocument.Parse(input);
        var expected = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var entries = json.RootElement.GetProperty("files");
        foreach (var file in entries.EnumerateArray())
        {
            var name = ValidatePackagePath(file.GetString() ?? "");
            if (name.Equals(Settings, StringComparison.OrdinalIgnoreCase) || !expected.Add(name))
                throw new InvalidDataException("Danh sách tệp cập nhật chứa tên trùng hoặc tệp cấu hình.");
        }
        archiveFiles.Remove(Settings);
        var buildNumber = json.RootElement.TryGetProperty("buildNumber", out var build) ? build.GetInt32() : 0;
        if (json.RootElement.GetProperty("version").GetString() != asset.Version.ToString() ||
            buildNumber != asset.BuildNumber ||
            !archiveFiles.SetEquals(expected) ||
            !files.Any(file => file.Name == "LSCode.WebView.exe"))
            throw new InvalidDataException("Danh sách tệp cập nhật không khớp gói tải xuống.");

        Directory.CreateDirectory(target);
        var buffer = new byte[128 * 1024];
        foreach (var (entry, name) in files)
        {
            token.ThrowIfCancellationRequested();
            if (name.Equals(Settings, StringComparison.OrdinalIgnoreCase)) continue;
            var path = Path.Combine(target, name.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            using var source = entry.Open();
            using var destination = new FileStream(path, FileMode.CreateNew);
            long length = 0;
            int count;
            while ((count = source.Read(buffer)) != 0)
            {
                token.ThrowIfCancellationRequested();
                length += count;
                if (length > entry.Length) throw new InvalidDataException("Kích thước dữ liệu giải nén không hợp lệ.");
                destination.Write(buffer, 0, count);
            }
            if (length != entry.Length) throw new InvalidDataException("Tệp trong gói bị thiếu dữ liệu.");
        }
        VerifyBuild(Path.Combine(target, "LSCode.WebView.exe"), asset);
    }

    private static string ValidatePackagePath(string name)
    {
        foreach (var segment in name.Split('/'))
        {
            if (segment.Length is 0 or > 255 || segment.EndsWith('.') || segment.EndsWith(' ') ||
                segment.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || segment.Contains('~') ||
                Regex.IsMatch(segment.Split('.')[0].TrimEnd(), @"\A(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[0-9¹²³])\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
                throw new InvalidDataException("Gói chứa đường dẫn không hợp lệ.");
        }
        return name;
    }
}
