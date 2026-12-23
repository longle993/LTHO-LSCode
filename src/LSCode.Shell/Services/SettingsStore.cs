using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace LSCode.Shell.Services;

public sealed class StudioSettings
{
    public string Theme { get; set; } = "Dark";
    public bool ParticleEffectsEnabled { get; set; } = true;
    public string? AccentColor { get; set; }
    public Dictionary<string, Dictionary<string, Dictionary<string, string>>>? ButtonColors { get; set; }
    public int ExplorerFontSize { get; set; } = 12;
    public int EditorFontSize { get; set; } = 14;
    public bool SortDocumentTabs { get; set; }
    public bool SqlTabsOnRight { get; set; }
    private double editorMouseWheelScrollSensitivity = 1;
    public double EditorMouseWheelScrollSensitivity
    {
        get => editorMouseWheelScrollSensitivity;
        set => editorMouseWheelScrollSensitivity = value is 0.5 or 1 or 1.5 or 2 or 3 ? value : 1;
    }
    public int ExplorerWidth { get; set; } = 264;
    public List<string>? ActivityCommands { get; set; }
    public Dictionary<string, string[]> Shortcuts { get; set; } = [];
    public string? Workspace { get; set; }
    public string? ActiveProjectId { get; set; }
    public Dictionary<string, DateTimeOffset> ProjectLastAccess { get; set; } = [];
    public List<string> RecentFiles { get; set; } = [];
    public string Server { get; set; } = ".";
    public string Database { get; set; } = "master";
    public bool IntegratedSecurity { get; set; } = true;
    public bool TrustCertificate { get; set; }
    public string SqlUser { get; set; } = "";
    public string CrystalPath { get; set; } = "";
    public string Profiler18Path { get; set; } = "";
    public bool? ProfilerDebugPreference { get; set; }
    public bool SqlValidateBeforeExecution { get; set; } = true;
    public bool SqlReadUncommitted { get; set; }
    public string StandardCatalogUser { get; set; } = "";
    public bool ProgramUserAdminDefault { get; set; }
    public string SourceCollectionVersion { get; set; } = "";
}
public static class SettingsStore
{
    public static string Root => Environment.GetEnvironmentVariable("LSCODE_DATA_HOME") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LSCode");
    public static string FilePath => Path.Combine(Root, "settings.json");
    public static string ShortcutFilePath => Path.Combine(Root, "shortcuts.dat");
    public static StudioSettings Load() => LoadCore(strictSettings: false, strictShortcuts: false);

    private static StudioSettings LoadCore(bool strictSettings, bool strictShortcuts)
    {
        StudioSettings settings;
        try
        {
            using var file = ProfileFile.OpenRead(FilePath);
            using var reader = file is null ? null : new StreamReader(file);
            settings = reader is null ? new() : JsonSerializer.Deserialize<StudioSettings>(reader.ReadToEnd())
                ?? throw new JsonException("Cài đặt không hợp lệ.");
        }
        catch (Exception ex) when (!strictSettings && ex is (IOException or JsonException or UnauthorizedAccessException)) { settings = new(); }
        try
        {
            using var file = ProfileFile.OpenRead(ShortcutFilePath);
            if (file is not null)
            {
                using var bytes = new MemoryStream();
                file.CopyTo(bytes);
                var plaintext = ProtectedData.Unprotect(bytes.ToArray(), null, DataProtectionScope.CurrentUser);
                settings.Shortcuts = JsonSerializer.Deserialize<Dictionary<string, string[]>>(plaintext)
                    ?? throw new JsonException("Cấu hình phím tắt không hợp lệ.");
            }
        }
        catch (Exception ex) when (!strictShortcuts && ex is (IOException or JsonException or UnauthorizedAccessException or CryptographicException))
        {
            System.Diagnostics.Trace.TraceWarning("Không đọc được cấu hình phím tắt: " + ex.Message);
        }
        return settings;
    }
    public static void Save(StudioSettings settings)
    {
        using var lease = AcquireWriteLease(default);
        SaveLocked(settings, saveShortcuts: true);
    }

    public static void Update(Action<StudioSettings> update, CancellationToken cancellationToken)
    {
        Update(settings =>
        {
            update(settings);
            return settings;
        }, saveShortcuts: false, cancellationToken);
    }

    public static void Update(Func<StudioSettings, StudioSettings> update, bool saveShortcuts, CancellationToken cancellationToken)
    {
        using var lease = AcquireWriteLease(cancellationToken);
        var settings = update(LoadCore(strictSettings: true, strictShortcuts: saveShortcuts));
        cancellationToken.ThrowIfCancellationRequested();
        SaveLocked(settings, saveShortcuts);
    }

    private static FileStream AcquireWriteLease(CancellationToken cancellationToken) =>
        ProfileFile.AcquireWriteLease(FilePath, "Cài đặt đang được một phiên khác cập nhật.", cancellationToken);

    private static void SaveLocked(StudioSettings settings, bool saveShortcuts)
    {
        if (settings.ButtonColors is { } themes)
            foreach (var (theme, roles) in themes)
            {
                if (theme is not ("Light" or "Dark" or "High Contrast" or "Christmas") || roles is null)
                    throw new ArgumentException("Theme màu nút không hợp lệ.");
                foreach (var (role, colors) in roles)
                {
                    if (role is not ("primary" or "secondary" or "ghost" or "destructive" or "icon") || colors is null)
                        throw new ArgumentException("Loại nút không hợp lệ.");
                    foreach (var (part, color) in colors)
                        if (part is not ("background" or "foreground" or "border") ||
                            color is not { Length: 7 } || color[0] != '#' || !color.Skip(1).All(Uri.IsHexDigit))
                            throw new ArgumentException("Màu nút phải có dạng #RRGGBB.");
                }
            }
        var json = JsonSerializer.SerializeToNode(settings)!.AsObject();
        json.Remove(nameof(StudioSettings.Shortcuts));
        if (saveShortcuts || (!File.Exists(ShortcutFilePath) && settings.Shortcuts is { Count: > 0 }))
        {
            var encrypted = ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(settings.Shortcuts), null, DataProtectionScope.CurrentUser);
            WriteAtomic(ShortcutFilePath, encrypted);
        }
        WriteAtomic(FilePath, JsonSerializer.SerializeToUtf8Bytes(json, new JsonSerializerOptions { WriteIndented = true }));
    }

    private static void WriteAtomic(string path, byte[] bytes)
    {
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(temp, bytes);
            if (File.Exists(path)) File.Replace(temp, path, destinationBackupFileName: null);
            else File.Move(temp, path);
        }
        finally
        {
            if (File.Exists(temp)) File.Delete(temp);
        }
    }
}

internal static class ProfileFile
{
    public static FileStream? OpenRead(string path)
    {
        try { return new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete); }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
    }

    public static FileStream AcquireWriteLease(string path, string contentionMessage, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var lockPath = path + ".lock";
        var elapsed = System.Diagnostics.Stopwatch.StartNew();
        while (true)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try { return new FileStream(lockPath, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException error) when ((error.HResult & 0xFFFF) is 32 or 33)
            {
                if (elapsed.Elapsed >= TimeSpan.FromSeconds(10)) throw new IOException(contentionMessage, error);
                _ = cancellationToken.WaitHandle.WaitOne(TimeSpan.FromMilliseconds(50));
            }
        }
    }
}
