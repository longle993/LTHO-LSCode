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

internal sealed record ProgramLoginTicket(string LoginUrl, string Username, string Password, string? AlternateLoginUrl);

public sealed class ProgramCredentialStore
{
    private sealed record Credential(string Username, string Password, string Browser = "default");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly string path;

    public ProgramCredentialStore(string? path = null) =>
        this.path = path ?? Path.Combine(SettingsStore.Root, "program-credentials.dat");

    private static string Key(string projectId, string mode) => projectId + "|" + mode.ToLowerInvariant();

    public (string Username, string Password, string Browser)? Load(string projectId, string mode)
    {
        try
        {
            if (!File.Exists(path)) return null;
            var plaintext = ProtectedData.Unprotect(File.ReadAllBytes(path), null, DataProtectionScope.CurrentUser);
            var values = JsonSerializer.Deserialize<Dictionary<string, Credential>>(plaintext, Json) ?? [];
            return values.TryGetValue(Key(projectId, mode), out var value) ? (value.Username, value.Password, value.Browser) : null;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException or JsonException)
        {
            Trace.TraceWarning("Không đọc được tài khoản mở chương trình: " + ex.Message);
            return null;
        }
    }

    public void Save(string projectId, string mode, string username, string password, string? browser = null)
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

        var key = Key(projectId, mode);
        values[key] = new(username, password, browser ?? values.GetValueOrDefault(key)?.Browser ?? "default");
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

    public string Issue(string loginUrl, string username, string password, string? alternateLoginUrl = null)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        tickets[token] = new(new(loginUrl, username, password, alternateLoginUrl), DateTimeOffset.UtcNow.AddSeconds(90));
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
            "Cache-Control: no-store\r\nConnection: close\r\n\r\n");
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

    public (string Username, bool HasPassword, string Browser) CredentialInfo(LegacyProject project, string mode)
    {
        mode = Mode(mode);
        var saved = credentials.Load(project.Id, mode);
        var username = saved?.Username.Trim() is { Length: > 0 } stored
            ? stored
            : project.Field("DefaultUser").Trim();
        return (username, saved is { Password.Length: > 0 }, saved?.Browser ?? "default");
    }

    public void SaveCredential(LegacyProject project, string mode, string username, string password, string browser = "default")
    {
        mode = Mode(mode);
        username = username.Trim();
        ValidateUsername(username);
        BrowserExecutable(browser);
        if (password.Length == 0 && credentials.Load(project.Id, mode) is { } saved &&
            saved.Username.Equals(username, StringComparison.OrdinalIgnoreCase))
            password = saved.Password;
        if (password.Length == 0) throw new ArgumentException("Nhập mật khẩu đăng nhập chương trình.");
        if (password.Length > 256) throw new ArgumentException("Mật khẩu tối đa 256 ký tự.");
        credentials.Save(project.Id, mode, username, password, browser);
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
        var alternate = Uri.TryCreate(project.Field("WebHost1").Trim(), UriKind.Absolute, out var host1) && host1.Scheme is "http" or "https"
            ? LoginUrl(host1) : null;
        var endpoint = tickets.Issue(loginUrl, username, password, alternate);
        var launch = new UriBuilder(loginUrl) { Fragment = "lscode-login=" + Uri.EscapeDataString(endpoint) }.Uri.AbsoluteUri;
        OpenBrowser(saved?.Browser ?? "default", launch);
        return new(true, username, !exists);
    }

    public static string ExtensionPath() => Path.Combine(AppContext.BaseDirectory, "BrowserExtension");

    public static void OpenExtensionFolder()
    {
        var path = ExtensionPath();
        if (!Directory.Exists(path)) throw new DirectoryNotFoundException("Không tìm thấy gói LS - Tiện ích trong bản ứng dụng.");
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }

    private static string? BrowserExecutable(string browser) => browser switch
    {
        "default" => null,
        "chrome" => "chrome.exe",
        "edge" => "msedge.exe",
        "firefox" => "firefox.exe",
        "brave" => "brave.exe",
        "opera" => "opera.exe",
        "coccoc" => "browser.exe",
        _ => throw new ArgumentException("Trình duyệt không hợp lệ.")
    };

    private static void OpenBrowser(string browser, string url)
    {
        var executable = BrowserExecutable(browser);
        if (executable is not null)
        {
            var appKey = @"\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + executable;
            var registered = new[] { "HKEY_CURRENT_USER", "HKEY_LOCAL_MACHINE" }
                .Select(hive => (Microsoft.Win32.Registry.GetValue(hive + appKey, "", null) as string)?.Trim('"'));
            var folders = new[] { Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolder.ProgramFiles,
                Environment.SpecialFolder.ProgramFilesX86 };
            var relative = browser switch
            {
                "chrome" => @"Google\Chrome\Application\chrome.exe",
                "edge" => @"Microsoft\Edge\Application\msedge.exe",
                "firefox" => @"Mozilla Firefox\firefox.exe",
                "brave" => @"BraveSoftware\Brave-Browser\Application\brave.exe",
                "opera" => @"Opera\launcher.exe",
                "coccoc" => @"CocCoc\Browser\Application\browser.exe",
                _ => throw new ArgumentException("Trình duyệt không hợp lệ.")
            };
            executable = registered.Concat(folders.Select(folder => Path.Combine(Environment.GetFolderPath(folder), relative)))
                .FirstOrDefault(path => path is not null && Path.IsPathFullyQualified(path) && File.Exists(path) &&
                    (browser != "coccoc" || path.Contains(@"\CocCoc\", StringComparison.OrdinalIgnoreCase)))
                ?? throw new FileNotFoundException("Không tìm thấy trình duyệt đã chọn. Hãy chọn lại mục Mở trên.");
        }
        var start = new ProcessStartInfo(executable ?? url) { UseShellExecute = true };
        if (executable is not null) start.ArgumentList.Add(url);
        try
        {
            Process.Start(start);
        }
        catch (System.ComponentModel.Win32Exception ex)
        {
            throw new InvalidOperationException("Không mở được trình duyệt đã chọn. Kiểm tra cài đặt trình duyệt hoặc chọn lại mục Mở trên.", ex);
        }
    }

    public static void OpenExtensionInstall(string browser = "default")
    {
        if (browser == "default")
        {
            var handler = Microsoft.Win32.Registry.GetValue(
                @"HKEY_CURRENT_USER\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice",
                "ProgId", null) as string;
            browser = handler?.ToLowerInvariant() switch
            {
                string id when id.StartsWith("firefox") => "firefox",
                string id when id.StartsWith("msedge") => "edge",
                string id when id.StartsWith("brave") => "brave",
                string id when id.StartsWith("opera") => "opera",
                string id when id.StartsWith("coccoc") => "coccoc",
                _ => "chrome"
            };
        }
        var path = Path.Combine(ExtensionPath(), browser == "firefox" ? "Firefox" : "Chromium");
        if (!Directory.Exists(path)) throw new DirectoryNotFoundException("Không tìm thấy gói tiện ích LSCode.");
        OpenBrowser(browser, browser switch
        {
            "firefox" => "about:debugging#/runtime/this-firefox",
            "edge" => "edge://extensions/",
            "brave" => "brave://extensions/",
            "opera" => "opera://extensions/",
            _ => "chrome://extensions/"
        });
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }

    public void OpenProgramHost(LegacyProject project)
    {
        var host = project.Field("WebHost2").Trim();
        if (host.Length == 0) throw new InvalidOperationException("Profile chưa khai báo Web Host 2.");
        if (!Uri.TryCreate(host, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
            throw new InvalidOperationException("Web Host 2 phải là một đường dẫn HTTP(S) hợp lệ.");
        OpenBrowser(credentials.Load(project.Id, "default")?.Browser ?? "default", uri.AbsoluteUri);
    }

    internal static string LoginUrl(Uri program)
    {
        var path = program.AbsolutePath;
        var main = path.EndsWith("/Main", StringComparison.OrdinalIgnoreCase) ? path.Length - 5
            : path.IndexOf("/Main/", StringComparison.OrdinalIgnoreCase);
        var route = main >= 0 ? path[(main + 5)..].Trim('/') : "";
        var modern = route.Length > 0 && !route.Contains('/') && !route.Contains('.');
        path = main >= 0 ? path[..(main + 1)] : path.TrimEnd('/') + "/";
        return new UriBuilder(program) { Path = path + (modern ? "Main/login" : "Main/Login.aspx"), Query = "", Fragment = "" }.Uri.AbsoluteUri;
    }

    private static Uri ResolveProgram(LegacyProject project)
    {
        var path = project.Field("WebHost2").Trim();
        if (path.Length == 0) throw new InvalidOperationException("Khai báo Web Host 2 trong chi tiết dự án.");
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
