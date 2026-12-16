using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using LSCode.Core;

namespace LSCode.Shell.Services;

public static class ProjectStore
{
    private static string FilePath => Path.Combine(SettingsStore.Root, "projects.dat");
    private static readonly byte[] Entropy = "LSCode.ProjectCatalog.v1"u8.ToArray();
    public static List<LegacyProject> Load()
    {
        using var input = ProfileFile.OpenRead(FilePath);
        if (input is null) return [];
        using var bytes = new MemoryStream();
        input.CopyTo(bytes);
        var data = ProtectedData.Unprotect(bytes.ToArray(), Entropy, DataProtectionScope.CurrentUser);
        return JsonSerializer.Deserialize<List<LegacyProject>>(data) ?? [];
    }

    public static void Save(IEnumerable<LegacyProject> projects)
    {
        using var lease = AcquireWriteLease(default);
        SaveLocked(projects);
    }

    public static TResult Update<TResult>(Func<List<LegacyProject>, (IEnumerable<LegacyProject>? Projects, TResult Result)> update,
        CancellationToken cancellationToken = default)
    {
        using var lease = AcquireWriteLease(cancellationToken);
        var (projects, result) = update(Load());
        cancellationToken.ThrowIfCancellationRequested();
        if (projects is not null) SaveLocked(projects);
        return result;
    }

    private static FileStream AcquireWriteLease(CancellationToken cancellationToken) =>
        ProfileFile.AcquireWriteLease(FilePath, "Danh mục dự án đang được một phiên khác cập nhật.", cancellationToken);

    private static void SaveLocked(IEnumerable<LegacyProject> projects)
    {
        var data = JsonSerializer.SerializeToUtf8Bytes(projects);
        var encrypted = ProtectedData.Protect(data, Entropy, DataProtectionScope.CurrentUser);
        var temporary = FilePath + $".{Guid.NewGuid():N}.tmp";
        try
        {
            File.WriteAllBytes(temporary, encrypted);
            if (File.Exists(FilePath)) File.Replace(temporary, FilePath, FilePath + ".bak", true);
            else File.Move(temporary, FilePath);
        }
        finally { File.Delete(temporary); }
    }
}
