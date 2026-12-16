using System.Text.Json;
using LSCode.Shell.Services;

namespace LSCode.Infrastructure;

internal sealed class RecoverySnapshot : IDisposable
{
    private readonly object gate = new();
    private FileStream? lease;
    private string? path;
    private string? lastSaved;
    private bool disposed;

    public object Load(CancellationToken cancellationToken)
    {
        lock (gate)
        {
            ObjectDisposedException.ThrowIf(disposed, this);
            cancellationToken.ThrowIfCancellationRequested();
            if (path is not null)
                return ReadSnapshot(path) ?? (object)Array.Empty<object>();

            var root = SettingsStore.Root;
            if (!Directory.Exists(root)) return Array.Empty<object>();

            var candidates = new DirectoryInfo(root).EnumerateFiles("webview-recovery*.json")
                .Where(file => IsSnapshotName(file.Name))
                .OrderByDescending(file => file.LastWriteTimeUtc);
            Exception? unreadableSnapshot = null;
            foreach (var candidate in candidates)
            {
                cancellationToken.ThrowIfCancellationRequested();
                FileStream? candidateLease = null;
                try
                {
                    candidateLease = TryAcquire(candidate.FullName);
                    if (candidateLease is null) continue;
                    if (ReadSnapshot(candidate.FullName) is not { } snapshot || snapshot.GetArrayLength() == 0)
                        continue;

                    // Keep the orphan's existing file. A second crash before first save leaves it recoverable.
                    path = candidate.FullName;
                    lastSaved = snapshot.GetRawText();
                    lease = candidateLease;
                    return snapshot;
                }
                catch (JsonException)
                {
                    // Leave a damaged snapshot available for manual inspection and try the next one.
                }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                {
                    unreadableSnapshot ??= error;
                }
                finally
                {
                    if (!ReferenceEquals(lease, candidateLease)) candidateLease?.Dispose();
                }
            }
            if (unreadableSnapshot is not null)
                throw new IOException("Không thể đọc dữ liệu phục hồi.", unreadableSnapshot);
            return Array.Empty<object>();
        }
    }

    public void Save(JsonElement documents, CancellationToken cancellationToken)
    {
        lock (gate)
        {
            ObjectDisposedException.ThrowIf(disposed, this);
            cancellationToken.ThrowIfCancellationRequested();
            if (documents.GetArrayLength() == 0)
            {
                if (path is not null && lastSaved is not null) File.Delete(path);
                lastSaved = null;
                return;
            }

            var contents = documents.GetRawText();
            if (contents == lastSaved) return;

            if (path is null)
            {
                var root = SettingsStore.Root;
                Directory.CreateDirectory(root);
                var newPath = Path.Combine(root, $"webview-recovery-{Guid.NewGuid():N}.json");
                lease = Acquire(newPath);
                path = newPath;
            }

            var temp = path + $".{Guid.NewGuid():N}.tmp";
            try
            {
                File.WriteAllText(temp, contents);
                cancellationToken.ThrowIfCancellationRequested();
                File.Move(temp, path, overwrite: true);
                lastSaved = contents;
            }
            finally
            {
                File.Delete(temp);
            }
        }
    }

    private static bool IsSnapshotName(string name) => name == "webview-recovery.json" ||
        (name.StartsWith("webview-recovery-", StringComparison.Ordinal) &&
         Guid.TryParseExact(Path.GetFileNameWithoutExtension(name)["webview-recovery-".Length..], "N", out _));

    private static JsonElement? ReadSnapshot(string snapshotPath)
    {
        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(snapshotPath));
            return document.RootElement.ValueKind == JsonValueKind.Array ? document.RootElement.Clone() : null;
        }
        catch (FileNotFoundException)
        {
            return null;
        }
    }

    private static FileStream Acquire(string snapshotPath) =>
        new(snapshotPath + ".lock", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None, 1, FileOptions.DeleteOnClose);

    private static FileStream? TryAcquire(string snapshotPath)
    {
        try { return Acquire(snapshotPath); }
        catch (IOException error) when ((error.HResult & 0xFFFF) is 32 or 33) { return null; }
    }

    public void Dispose()
    {
        lock (gate)
        {
            disposed = true;
            lease?.Dispose();
        }
    }
}
