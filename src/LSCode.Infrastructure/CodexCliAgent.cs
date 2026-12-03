using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace LSCode.Infrastructure;

public sealed record CodexStatus(bool Available, bool LoggedIn, string Detail, string? Executable);
public sealed record CodexReply(string ThreadId, string Message);

public sealed class CodexCliAgent
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<CodexStatus> StatusAsync(CancellationToken cancellationToken)
    {
        var executable = FindExecutable();
        if (executable is null)
            return new(false, false, "Chưa tìm thấy Codex CLI trên máy.", null);

        try
        {
            var result = await RunSimpleAsync(executable, ["login", "status"], cancellationToken);
            var detail = FirstUsefulLine(result.Output) ?? FirstUsefulLine(result.Error) ?? "Chưa đăng nhập ChatGPT.";
            return new(true, result.ExitCode == 0 && detail.Contains("logged in", StringComparison.OrdinalIgnoreCase),
                detail.Contains("ChatGPT", StringComparison.OrdinalIgnoreCase) ? "Đã đăng nhập bằng ChatGPT." : detail,
                executable);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return new(true, false, ex.Message, executable);
        }
    }

    public async Task<CodexStatus> LoginAsync(CancellationToken cancellationToken)
    {
        var executable = FindExecutable()
            ?? throw new InvalidOperationException("Chưa tìm thấy Codex CLI. Hãy cài hoặc mở ứng dụng Codex trước.");
        var result = await RunSimpleAsync(executable, ["login"], cancellationToken, TimeSpan.FromMinutes(10));
        if (result.ExitCode != 0)
            throw new InvalidOperationException(FirstUsefulLine(result.Error) ?? "Đăng nhập ChatGPT không thành công.");
        return await StatusAsync(cancellationToken);
    }

    public async Task<CodexReply> ChatAsync(string workspace, string prompt, string? threadId,
        string? activePath, string? activeText, CancellationToken cancellationToken)
    {
        var executable = FindExecutable()
            ?? throw new InvalidOperationException("Chưa tìm thấy Codex CLI. Hãy cài hoặc mở ứng dụng Codex trước.");
        if (string.IsNullOrWhiteSpace(prompt)) throw new ArgumentException("Nhập nội dung cần hỏi Codex.");
        if (string.IsNullOrWhiteSpace(workspace) || !Directory.Exists(workspace))
            throw new DirectoryNotFoundException("Hãy mở thư mục dự án trước khi dùng Codex.");

        var request = BuildPrompt(prompt, activePath, activeText);
        var arguments = new List<string> { "-c", "approval_policy='never'", "-c", "sandbox_mode='read-only'", "exec" };
        if (!string.IsNullOrWhiteSpace(threadId))
        {
            arguments.Add("resume");
            arguments.Add("--json");
            arguments.Add("--skip-git-repo-check");
            arguments.Add(threadId);
            arguments.Add("-");
        }
        else
        {
            arguments.Add("--json");
            arguments.Add("--sandbox");
            arguments.Add("read-only");
            arguments.Add("--skip-git-repo-check");
            arguments.Add("-C");
            arguments.Add(Path.GetFullPath(workspace));
            arguments.Add("-");
        }

        var start = CreateStartInfo(executable, arguments);
        using var process = new Process { StartInfo = start };
        if (!process.Start()) throw new InvalidOperationException("Không khởi động được Codex CLI.");
        await process.StandardInput.WriteAsync(request.AsMemory(), cancellationToken);
        process.StandardInput.Close();

        var errorTask = process.StandardError.ReadToEndAsync(cancellationToken);
        var resolvedThread = threadId ?? "";
        var answer = "";
        try
        {
            while (await process.StandardOutput.ReadLineAsync(cancellationToken) is { } line)
            {
                var item = ParseLine(line);
                if (item.ThreadId is { Length: > 0 }) resolvedThread = item.ThreadId;
                if (item.Message is { Length: > 0 }) answer = item.Message;
                if (item.Error is { Length: > 0 }) throw new InvalidOperationException(item.Error);
            }
            await process.WaitForExitAsync(cancellationToken);
        }
        catch (OperationCanceledException)
        {
            TryKill(process);
            throw;
        }

        var error = await errorTask;
        if (process.ExitCode != 0)
            throw new InvalidOperationException(FirstUsefulLine(error) ?? "Codex không thể hoàn tất yêu cầu.");
        if (answer.Length == 0)
            throw new InvalidOperationException("Codex không trả về nội dung.");
        return new(resolvedThread, answer);
    }

    public static (string? ThreadId, string? Message, string? Error) ParseLine(string line)
    {
        if (string.IsNullOrWhiteSpace(line) || line[0] != '{') return default;
        try
        {
            using var document = JsonDocument.Parse(line);
            var root = document.RootElement;
            var type = root.TryGetProperty("type", out var typeNode) ? typeNode.GetString() : null;
            if (type == "thread.started" && root.TryGetProperty("thread_id", out var threadNode))
                return (threadNode.GetString(), null, null);
            if (type == "item.completed" && root.TryGetProperty("item", out var item) &&
                item.TryGetProperty("type", out var itemType) && itemType.GetString() == "agent_message" &&
                item.TryGetProperty("text", out var text))
                return (null, text.GetString(), null);
            if (type is "turn.failed" or "error")
            {
                var message = root.TryGetProperty("message", out var direct) ? direct.GetString() : null;
                if (message is null && root.TryGetProperty("error", out var nested))
                    message = nested.ValueKind == JsonValueKind.String ? nested.GetString() :
                        nested.TryGetProperty("message", out var nestedMessage) ? nestedMessage.GetString() : null;
                return (null, null, message ?? "Codex gặp lỗi khi xử lý yêu cầu.");
            }
        }
        catch (JsonException)
        {
            // Codex can emit diagnostic lines on stderr/stdout. They are not protocol events.
        }
        return default;
    }

    private static string BuildPrompt(string prompt, string? activePath, string? activeText)
    {
        var result = new StringBuilder()
            .AppendLine("Bạn đang được tích hợp trong LSCode, IDE bảo trì FAST ERP.")
            .AppendLine("Hãy trả lời bằng tiếng Việt. Chỉ phân tích và đề xuất; không sửa file hoặc chạy lệnh làm thay đổi dữ liệu.");
        if (!string.IsNullOrWhiteSpace(activePath))
            result.Append("File đang mở: ").AppendLine(activePath);
        if (!string.IsNullOrWhiteSpace(activeText))
        {
            var text = activeText.Length > 24_000 ? activeText[..24_000] + "\n[Đã rút gọn ngữ cảnh]" : activeText;
            result.AppendLine("Nội dung/đoạn đang chọn trong editor:")
                .AppendLine("```text").AppendLine(text).AppendLine("```");
        }
        return result.AppendLine("Yêu cầu của người dùng:").AppendLine(prompt.Trim()).ToString();
    }

    private static string? FindExecutable()
    {
        var configured = Environment.GetEnvironmentVariable("LSCODE_CODEX_PATH");
        if (!string.IsNullOrWhiteSpace(configured) && File.Exists(configured)) return configured;
        var path = Environment.GetEnvironmentVariable("PATH") ?? "";
        foreach (var folder in path.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            try
            {
                var candidate = Path.Combine(folder.Trim('"'), "codex.exe");
                if (File.Exists(candidate)) return candidate;
            }
            catch (ArgumentException) { }
        }
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var bin = Path.Combine(local, "OpenAI", "Codex", "bin");
        if (!Directory.Exists(bin)) return null;
        return Directory.EnumerateFiles(bin, "codex.exe", SearchOption.AllDirectories)
            .OrderByDescending(File.GetLastWriteTimeUtc)
            .FirstOrDefault();
    }

    private static ProcessStartInfo CreateStartInfo(string executable, IEnumerable<string> arguments)
    {
        var start = new ProcessStartInfo(executable)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = Encoding.UTF8,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        return start;
    }

    private static async Task<(int ExitCode, string Output, string Error)> RunSimpleAsync(string executable,
        IEnumerable<string> arguments, CancellationToken cancellationToken, TimeSpan? timeout = null)
    {
        using var process = new Process { StartInfo = CreateStartInfo(executable, arguments) };
        if (!process.Start()) throw new InvalidOperationException("Không khởi động được Codex CLI.");
        process.StandardInput.Close();
        using var timeoutSource = timeout is null ? null : new CancellationTokenSource(timeout.Value);
        using var linked = timeoutSource is null ? null : CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, timeoutSource.Token);
        var token = linked?.Token ?? cancellationToken;
        var outputTask = process.StandardOutput.ReadToEndAsync(token);
        var errorTask = process.StandardError.ReadToEndAsync(token);
        try { await process.WaitForExitAsync(token); }
        catch (OperationCanceledException) { TryKill(process); throw; }
        return (process.ExitCode, await outputTask, await errorTask);
    }

    private static string? FirstUsefulLine(string text) => text.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries)
        .Select(line => line.Trim())
        .FirstOrDefault(line => line.Length > 0 && !line.Contains(" WARN ", StringComparison.Ordinal));

    private static void TryKill(Process process)
    {
        try { if (!process.HasExited) process.Kill(true); }
        catch (InvalidOperationException) { }
    }
}
