using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LSCode.Core;
using LSCode.Shell.Services;
using Microsoft.Data.SqlClient;

namespace LSCode.Infrastructure;

public sealed record ProgramLoginPreparation(
    string Mode,
    string Username,
    bool AccountExists,
    bool HasSavedPassword,
    bool AutoLoginSupported,
    bool AdminDefault,
    string ExtensionPath);

public sealed record ProgramLaunchResult(bool AutoLogin, string Username, bool AccountCreated);

internal sealed record ProgramLoginTicket(string LoginUrl, string Username, string Password);

public sealed class ProgramCredentialStore
{
    private sealed record Credential(string Username, string Password);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly string path;

    public ProgramCredentialStore(string? path = null) =>
        this.path = path ?? Path.Combine(SettingsStore.Root, "program-credentials.dat");

    private static string Key(string projectId, string mode) => projectId + "|" + mode.ToLowerInvariant();

    public (string Username, string Password)? Load(string projectId, string mode)
    {
        try
        {
            if (!File.Exists(path)) return null;
            var plaintext = ProtectedData.Unprotect(File.ReadAllBytes(path), null, DataProtectionScope.CurrentUser);
            var values = JsonSerializer.Deserialize<Dictionary<string, Credential>>(plaintext, Json) ?? [];
            return values.TryGetValue(Key(projectId, mode), out var value) ? (value.Username, value.Password) : null;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException or JsonException)
        {
            Trace.TraceWarning("Không đọc được tài khoản mở chương trình: " + ex.Message);
            return null;
        }
    }

    public void Save(string projectId, string mode, string username, string password)
    {
        Dictionary<string, Credential> values = [];
        try
        {
            if (File.Exists(path))
            {
                var plaintext = ProtectedData.Unprotect(File.ReadAllBytes(path), null, DataProtectionScope.CurrentUser);
                values = JsonSerializer.Deserialize<Dictionary<string, Credential>>(plaintext, Json) ?? [];
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException or JsonException)
        {
            Trace.TraceWarning("Tạo lại kho tài khoản mở chương trình: " + ex.Message);
        }

        values[Key(projectId, mode)] = new(username, password);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var encrypted = ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(values, Json), null, DataProtectionScope.CurrentUser);
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(temporary, encrypted);
            File.Move(temporary, path, true);
        }
        finally
        {
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }
}

public sealed class ProgramLoginTicketServer : IDisposable
{
    private sealed record Ticket(ProgramLoginTicket Value, DateTimeOffset ExpiresAt);
    private readonly ConcurrentDictionary<string, Ticket> tickets = new(StringComparer.Ordinal);
    private readonly CancellationTokenSource stopped = new();
    private readonly TcpListener listener = new(IPAddress.Loopback, 0);
    private readonly Task acceptLoop;
    private readonly JsonSerializerOptions json = new(JsonSerializerDefaults.Web);

    public ProgramLoginTicketServer()
    {
        listener.Start();
        acceptLoop = AcceptLoopAsync();
    }

    public string Issue(string loginUrl, string username, string password)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        tickets[token] = new(new(loginUrl, username, password), DateTimeOffset.UtcNow.AddSeconds(90));
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        return $"http://127.0.0.1:{port}/lscode-login/{token}";
    }

    private async Task AcceptLoopAsync()
    {
        while (!stopped.IsCancellationRequested)
        {
            try
            {
                var client = await listener.AcceptTcpClientAsync(stopped.Token).ConfigureAwait(false);
                _ = HandleAsync(client);
            }
            catch (OperationCanceledException) when (stopped.IsCancellationRequested) { break; }
            catch (ObjectDisposedException) when (stopped.IsCancellationRequested) { break; }
            catch (SocketException) when (stopped.IsCancellationRequested) { break; }
        }
    }

    private async Task HandleAsync(TcpClient client)
    {
        using (client)
        {
            try
            {
                using var stream = client.GetStream();
                using var reader = new StreamReader(stream, Encoding.ASCII, false, 1024, leaveOpen: true);
                var request = await reader.ReadLineAsync(stopped.Token).ConfigureAwait(false) ?? "";
                string? line;
                do { line = await reader.ReadLineAsync(stopped.Token).ConfigureAwait(false); }
                while (!string.IsNullOrEmpty(line));

                var parts = request.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length < 2 || parts[0] is not ("GET" or "OPTIONS"))
                {
                    await ReplyAsync(stream, 405, "text/plain; charset=utf-8", "Method not allowed").ConfigureAwait(false);
                    return;
                }
                if (parts[0] == "OPTIONS")
                {
                    await ReplyAsync(stream, 204, "text/plain", "").ConfigureAwait(false);
                    return;
                }

                var token = parts[1].Split('?', 2)[0].Trim('/').Split('/').LastOrDefault() ?? "";
                foreach (var expired in tickets.Where(pair => pair.Value.ExpiresAt <= DateTimeOffset.UtcNow).Select(pair => pair.Key))
                    tickets.TryRemove(expired, out _);
                if (!tickets.TryRemove(token, out var ticket) || ticket.ExpiresAt <= DateTimeOffset.UtcNow)
                {
                    await ReplyAsync(stream, 404, "application/json; charset=utf-8", "{\"error\":\"Vé đăng nhập không còn hiệu lực.\"}").ConfigureAwait(false);
                    return;
                }
                await ReplyAsync(stream, 200, "application/json; charset=utf-8", JsonSerializer.Serialize(ticket.Value, json)).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is IOException or OperationCanceledException or SocketException)
            {
                Trace.TraceWarning("Không trả được vé đăng nhập: " + ex.Message);
            }
        }
    }

    private static async Task ReplyAsync(NetworkStream stream, int status, string contentType, string body)
    {
        var bytes = Encoding.UTF8.GetBytes(body);
        var reason = status switch { 200 => "OK", 204 => "No Content", 404 => "Not Found", 405 => "Method Not Allowed", _ => "Error" };
        var headers = Encoding.ASCII.GetBytes(
            $"HTTP/1.1 {status} {reason}\r\nContent-Type: {contentType}\r\nContent-Length: {bytes.Length}\r\n" +
            "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, OPTIONS\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        await stream.WriteAsync(headers).ConfigureAwait(false);
        if (bytes.Length > 0) await stream.WriteAsync(bytes).ConfigureAwait(false);
    }

    public void Dispose()
    {
        stopped.Cancel();
        listener.Stop();
        try { acceptLoop.GetAwaiter().GetResult(); } catch (OperationCanceledException) { }
        stopped.Dispose();
    }
}

public sealed class ProgramLoginManager : IDisposable
{
    private readonly ProgramCredentialStore credentials;
    private readonly ProgramLoginTicketServer tickets;

    public ProgramLoginManager(ProgramCredentialStore? credentials = null, ProgramLoginTicketServer? tickets = null)
    {
        this.credentials = credentials ?? new();
        this.tickets = tickets ?? new();
    }

    public (string Username, bool HasPassword) CredentialInfo(LegacyProject project, string mode)
    {
        mode = Mode(mode);
        var saved = credentials.Load(project.Id, mode);
        var username = saved?.Username.Trim() is { Length: > 0 } stored
            ? stored
            : project.Field("DefaultUser").Trim();
        return (username, saved is { Password.Length: > 0 });
    }

    public void SaveCredential(LegacyProject project, string mode, string username, string password)
    {
        mode = Mode(mode);
        username = username.Trim();
        ValidateUsername(username);
        if (password.Length == 0) throw new ArgumentException("Nhập mật khẩu đăng nhập chương trình.");
        if (password.Length > 256) throw new ArgumentException("Mật khẩu tối đa 256 ký tự.");
        credentials.Save(project.Id, mode, username, password);
    }

    public async Task<ProgramLoginPreparation> PrepareAsync(LegacyProject project, string mode, StudioSettings settings, CancellationToken token)
    {
        mode = Mode(mode);
        var program = ResolveProgram(project);
        var saved = credentials.Load(project.Id, mode);
        var username = mode == "sync"
            ? settings.StandardCatalogUser.Trim()
            : saved?.Username.Trim() is { Length: > 0 } stored ? stored : project.Field("DefaultUser").Trim();
        if (mode == "sync" && username.Length == 0)
            throw new InvalidOperationException("Chưa có người dùng đồng bộ. Hãy đồng bộ dự án bằng tài khoản người dùng trước.");

        var autoLogin = program.IsAbsoluteUri && program.Scheme is "http" or "https";
        var exists = false;
        if (autoLogin && username.Length > 0)
            exists = await AccountExistsAsync(await SysTargetAsync(project, token), username, token).ConfigureAwait(false);
        var savedMatches = saved is { } value && value.Username.Equals(username, StringComparison.OrdinalIgnoreCase) && value.Password.Length > 0;
        return new(mode, username, exists, savedMatches, autoLogin, settings.ProgramUserAdminDefault, ExtensionPath());
    }

    public async Task<ProgramLaunchResult> LaunchAsync(LegacyProject project, string mode, string username, string password,
        bool admin, StudioSettings settings, CancellationToken token)
    {
        mode = Mode(mode);
        var program = ResolveProgram(project);
        if (!program.IsAbsoluteUri || program.Scheme is not ("http" or "https"))
        {
            Process.Start(new ProcessStartInfo(program.OriginalString) { UseShellExecute = true });
            return new(false, "", false);
        }

        var saved = credentials.Load(project.Id, mode);
        username = mode == "sync" ? settings.StandardCatalogUser.Trim() : username.Trim();
        if (username.Length == 0 && saved is { } fallback) username = fallback.Username.Trim();
        ValidateUsername(username);
        if (password.Length == 0 && saved is { } stored && stored.Username.Equals(username, StringComparison.OrdinalIgnoreCase))
            password = stored.Password;
        if (password.Length == 0) throw new ArgumentException("Nhập mật khẩu đăng nhập chương trình.");
        if (password.Length > 256) throw new ArgumentException("Mật khẩu tối đa 256 ký tự.");

        var sys = await SysTargetAsync(project, token).ConfigureAwait(false);
        var exists = await AccountExistsAsync(sys, username, token).ConfigureAwait(false);
        if (!exists) await CreateAccountAsync(sys, username, password, admin, token).ConfigureAwait(false);
        credentials.Save(project.Id, mode, username, password);

        var loginUrl = LoginUrl(program);
        var endpoint = tickets.Issue(loginUrl, username, password);
        var launch = new UriBuilder(program) { Fragment = "lscode-login=" + Uri.EscapeDataString(endpoint) }.Uri.AbsoluteUri;
        Process.Start(new ProcessStartInfo(launch) { UseShellExecute = true });
        return new(true, username, !exists);
    }

    public static string ExtensionPath() => Path.Combine(AppContext.BaseDirectory, "BrowserExtension");

    public static void OpenExtensionFolder()
    {
        var path = ExtensionPath();
        if (!Directory.Exists(path)) throw new DirectoryNotFoundException("Không tìm thấy gói LS - Tiện ích trong bản ứng dụng.");
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }

    public static void OpenExtensionInstall()
    {
        var path = Path.Combine(ExtensionPath(), "Chromium");
        if (!Directory.Exists(path)) throw new DirectoryNotFoundException("Không tìm thấy gói Chromium của LS - Tiện ích.");
        try
        {
            Process.Start(new ProcessStartInfo("chrome.exe", "--new-window chrome://extensions/") { UseShellExecute = true });
        }
        catch
        {
            Process.Start(new ProcessStartInfo("chrome://extensions/") { UseShellExecute = true });
        }
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }

    public static void OpenProgramHost(LegacyProject project)
    {
        var host = new[] { project.Field("WebHost2"), project.Field("WebHost1") }
            .Select(value => value.Trim())
            .FirstOrDefault(value => value.Length > 0) ?? "";
        if (host.Length == 0) throw new InvalidOperationException("Profile chưa khai báo Web Host 1 hoặc Web Host 2.");
        if (!Uri.TryCreate(host, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
            throw new InvalidOperationException("Web Host 1/2 phải là một đường dẫn HTTP(S) hợp lệ.");
        Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
    }

    internal static string LoginUrl(Uri program)
    {
        var path = program.AbsolutePath;
        var main = path.IndexOf("/Main/", StringComparison.OrdinalIgnoreCase);
        path = main >= 0 ? path[..(main + 1)] : path.TrimEnd('/') + "/";
        return new UriBuilder(program) { Path = path + "Main/Login.aspx", Query = "", Fragment = "" }.Uri.AbsoluteUri;
    }

    private static Uri ResolveProgram(LegacyProject project)
    {
        var path = project.Field("ProgramPath").Trim();
        if (path.Length == 0)
            path = new[] { project.Field("WebHost1"), project.Field("WebHost2") }
                .Select(value => value.Trim())
                .FirstOrDefault(value => value.Length > 0) ?? "";
        if (path.Length == 0) throw new InvalidOperationException("Khai báo đường dẫn chương trình trong chi tiết dự án.");
        if (Uri.TryCreate(path, UriKind.Absolute, out var uri) && !uri.IsFile)
        {
            if (uri.Scheme is not ("http" or "https")) throw new InvalidOperationException("Chỉ hỗ trợ đường dẫn file, thư mục hoặc HTTP(S).");
            return uri;
        }
        path = Path.GetFullPath(path, Path.IsPathFullyQualified(project.SourcePath) ? project.SourcePath : Environment.CurrentDirectory);
        if (!File.Exists(path) && !Directory.Exists(path)) throw new FileNotFoundException("Không tìm thấy chương trình.", path);
        return new Uri(path);
    }

    private static async Task<SqlTarget> SysTargetAsync(LegacyProject project, CancellationToken token)
    {
        var targets = await ProjectDatabase.ConfiguredTargetsAsync(project).WaitAsync(TimeSpan.FromSeconds(30), token).ConfigureAwait(false);
        if (targets.Count < 2) throw new InvalidOperationException("Không xác định được SYS DB của dự án.");
        return targets[1];
    }

    private static async Task<bool> AccountExistsAsync(SqlTarget target, string username, CancellationToken token)
    {
        ValidateUsername(username);
        const string sql = """
            SELECT
                CASE WHEN EXISTS (SELECT 1 FROM dbo.userinfo WHERE LTRIM(RTRIM(name)) = @name) THEN 1 ELSE 0 END AS userinfo_exists,
                CASE WHEN EXISTS (SELECT 1 FROM dbo.userinfo2 WHERE LTRIM(RTRIM(name)) = @name) THEN 1 ELSE 0 END AS userinfo2_exists
            """;
        var table = await ProjectDatabase.ReadAsync(target, sql, token, new SqlParameter("@name", username)).ConfigureAwait(false);
        var first = Convert.ToInt32(table.Rows[0][0]) == 1;
        var second = Convert.ToInt32(table.Rows[0][1]) == 1;
        if (first != second)
            throw new InvalidOperationException($"Tài khoản {username} đang không đồng bộ giữa userinfo và userinfo2. Hãy kiểm tra SYS DB trước khi đăng nhập.");
        return first;
    }

    private static async Task CreateAccountAsync(SqlTarget target, string username, string password, bool admin, CancellationToken token)
    {
        await using var connection = new SqlConnection(target.ConnectionString);
        await connection.OpenAsync(token).ConfigureAwait(false);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(token).ConfigureAwait(false);
        try
        {
            const string sql = """
                DECLARE @creator numeric(5, 0)
                SELECT TOP 1 @creator = id FROM dbo.userinfo2 WHERE admin = 1 ORDER BY id
                IF @creator IS NULL RAISERROR(N'SYS DB chưa có tài khoản admin để làm người tạo.', 16, 1)

                EXEC dbo.[FastBusiness$System$CreateUser]
                    @UserName=@name, @FullName=@full_name, @Mobile='', @Email='', @Language='V',
                    @DataAnalysis=0, @UserList='', @PwdType=0, @PwdDayChange=0, @PwdNextChange=0,
                    @PwdDuplicate=0, @GroupRole=0, @Status=1, @CreatorID=@creator
                EXEC dbo.[FastBusiness$System$UpdatePassword]
                    @UpdaterID=@creator, @UserName=@name, @Hash=@hash

                UPDATE dbo.userinfo SET admin=@admin, status=1 WHERE LTRIM(RTRIM(name))=@name
                UPDATE dbo.userinfo2 SET admin=@admin, status=1, pwd_nextlogin_yn=0 WHERE LTRIM(RTRIM(name))=@name
                IF @@ROWCOUNT <> 1 RAISERROR(N'Không cập nhật được userinfo2 sau khi tạo tài khoản.', 16, 1)
                """;
            await using var command = new SqlCommand(sql, connection, transaction) { CommandTimeout = 60 };
            command.Parameters.Add("@name", System.Data.SqlDbType.VarChar, 30).Value = username;
            command.Parameters.Add("@full_name", System.Data.SqlDbType.NVarChar, 128).Value = username;
            command.Parameters.Add("@hash", System.Data.SqlDbType.VarChar, 64).Value = Md5(password);
            command.Parameters.Add("@admin", System.Data.SqlDbType.TinyInt).Value = admin ? 1 : 0;
            await command.ExecuteNonQueryAsync(token).ConfigureAwait(false);
            await transaction.CommitAsync(token).ConfigureAwait(false);
        }
        catch
        {
            try { await transaction.RollbackAsync(token).ConfigureAwait(false); } catch { }
            throw;
        }
    }

    internal static string Md5(string value) => Convert.ToHexString(MD5.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();

    private static void ValidateUsername(string username)
    {
        if (username.Length is < 1 or > 30 || username.Any(char.IsControl))
            throw new ArgumentException("Tên đăng nhập phải có từ 1 đến 30 ký tự và không chứa ký tự điều khiển.");
    }

    private static string Mode(string mode) => mode.ToLowerInvariant() switch
    {
        "default" => "default",
        "sync" => "sync",
        _ => throw new ArgumentException("Loại tài khoản mở chương trình không hợp lệ.")
    };

    public void Dispose() => tickets.Dispose();
}
