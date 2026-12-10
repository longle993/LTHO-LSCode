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
    public static StudioSettings Load()
    {
        StudioSettings settings;
        try { settings = File.Exists(FilePath) ? JsonSerializer.Deserialize<StudioSettings>(File.ReadAllText(FilePath)) ?? new() : new(); }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException) { settings = new(); }
        try
        {
            if (File.Exists(ShortcutFilePath))
            {
                var plaintext = ProtectedData.Unprotect(File.ReadAllBytes(ShortcutFilePath), null, DataProtectionScope.CurrentUser);
                settings.Shortcuts = JsonSerializer.Deserialize<Dictionary<string, string[]>>(plaintext) ?? settings.Shortcuts;
            }
        }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException or CryptographicException)
        {
            System.Diagnostics.Trace.TraceWarning("Không đọc được cấu hình phím tắt: " + ex.Message);
        }
        return settings;
    }
    public static void Save(StudioSettings settings)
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
        Directory.CreateDirectory(Root);
        var json = JsonSerializer.SerializeToNode(settings)!.AsObject();
        json.Remove(nameof(StudioSettings.Shortcuts));
        var encrypted = ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(settings.Shortcuts), null, DataProtectionScope.CurrentUser);
        WriteAtomic(ShortcutFilePath, encrypted);
        WriteAtomic(FilePath, JsonSerializer.SerializeToUtf8Bytes(json, new JsonSerializerOptions { WriteIndented = true }));
    }

    private static void WriteAtomic(string path, byte[] bytes)
    {
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(temp, bytes);
            File.Move(temp, path, true);
        }
        finally
        {
            if (File.Exists(temp)) File.Delete(temp);
        }
    }
}
