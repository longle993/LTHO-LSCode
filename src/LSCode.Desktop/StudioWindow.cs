using System.Collections.Concurrent;
using System.ComponentModel;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using LSCode.Application;
using LSCode.Application.Commands;
using LSCode.Contracts;
using LSCode.Infrastructure;
using LSCode.Shell.Services;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace LSCode.Desktop;

public sealed class StudioWindow : Window
{
    private const string Origin = "https://lscode.local";
    private readonly WebView2 view = new();
    private readonly Grid splash;
    private Window? startupOverlay;
    private readonly DispatcherTimer startupTimeout = new() { Interval = TimeSpan.FromSeconds(45) };
    private readonly ServiceProvider services;
    private readonly ISender _sender;
    private readonly ConcurrentDictionary<string, CancellationTokenSource> operations = new();
    private readonly HashSet<CoreWebView2ProcessFailedKind> reportedWebViewFailures = new();
    private readonly DesktopUpdate update = new();
    private bool closeAllowed, shuttingDown, closing, bridgeReady;
    private bool webViewFailed, checkingRendererOnClose;
    private readonly bool smoke;
    public StudioWindow(bool smoke)
    {
        this.smoke = smoke;
        view.AllowExternalDrop = true;
        Title = "LS Code · WebView"; Width = 1440; Height = 920; MinWidth = 480; MinHeight = 480;
        Icon = BitmapFrame.Create(new Uri("pack://application:,,,/Assets/logo.ico"));
        WindowStyle = WindowStyle.None;
        System.Windows.Shell.WindowChrome.SetWindowChrome(this, new System.Windows.Shell.WindowChrome { CaptionHeight = 0, ResizeBorderThickness = new Thickness(6), GlassFrameThickness = new Thickness(0), CornerRadius = new CornerRadius(0) });
        WindowWorkArea.Attach(this);
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        var serviceCollection = new ServiceCollection();
        serviceCollection.AddLogging();
        serviceCollection.AddLSCodeApplication();
        serviceCollection.AddLSCodeInfrastructure();
        serviceCollection.AddSingleton<IDesktopDialogs>(new DesktopDialogs(this));
        services = serviceCollection.BuildServiceProvider(new ServiceProviderOptions
        {
            ValidateOnBuild = true,
            ValidateScopes = true
        });
        _sender = services.GetRequiredService<ISender>();
        var splashBackground = new SolidColorBrush(Color.FromRgb(4, 36, 49));
        Background = splashBackground;
        var brand = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        var logo = new IconBitmapDecoder(new Uri("pack://application:,,,/Assets/logo.ico"), BitmapCreateOptions.None, BitmapCacheOption.OnLoad)
            .Frames.OrderByDescending(frame => frame.PixelWidth).First();
        var splashLogo = new Image { Source = logo, Width = 108, Height = 108 };
        RenderOptions.SetBitmapScalingMode(splashLogo, BitmapScalingMode.HighQuality);
        brand.Children.Add(splashLogo);
        brand.Children.Add(new TextBlock { Text = "Studio Code", Foreground = Brushes.White, FontSize = 36, FontWeight = FontWeights.SemiBold, HorizontalAlignment = HorizontalAlignment.Center });
        brand.Children.Add(new TextBlock { Text = "Đang khởi động…", Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 10, 0, 12) });
        brand.Children.Add(new ProgressBar { Width = 220, Height = 4, IsIndeterminate = SystemParameters.ClientAreaAnimation, Value = 35, Foreground = new SolidColorBrush(Color.FromRgb(0, 172, 174)) });
        splash = new Grid { Background = splashBackground };
        var artwork = new Canvas { Width = 1280, Height = 720, IsHitTestVisible = false };
        artwork.Children.Add(new System.Windows.Shapes.Path
        {
            Data = Geometry.Parse("M0,0 H764 C620,149 245,275 0,310 Z"),
            Fill = new LinearGradientBrush(Color.FromRgb(6, 80, 105), Color.FromRgb(0, 172, 174), 15)
        });
        artwork.Children.Add(new System.Windows.Shapes.Path
        {
            Data = Geometry.Parse("M764,0 H1280 V565 C1000,470 960,273 764,0 Z"),
            Fill = new LinearGradientBrush(Color.FromRgb(113, 225, 223), Color.FromRgb(0, 172, 174), 65)
        });
        splash.Children.Add(new Viewbox { Child = artwork, Stretch = Stretch.Fill });
        if (SettingsStore.Load().ParticleEffectsEnabled)
        {
            var startupFlow = new StartupFlow();
            splash.Children.Add(startupFlow);
            splash.MouseMove += (_, e) => startupFlow.Follow(e.GetPosition(startupFlow));
        }
        splash.Children.Add(brand);
        Content = splash;
        startupTimeout.Tick += (_, _) => ShowStartupError("WebView2 chưa sẵn sàng sau 45 giây. Đóng và mở lại ứng dụng.");
        Loaded += async (_, _) =>
        {
            startupTimeout.Start();
            await Dispatcher.Yield(DispatcherPriority.Background);
            if (closing || shuttingDown) return;
            await InitializeAsync();
        };
        Closing += OnClosing;
        Activated += OnWindowActivityChanged;
        Deactivated += OnWindowActivityChanged;
        StateChanged += OnWindowActivityChanged;
    }
    private void ShowStartupOverlay()
    {
        // A regular WebView2 is an HWND and would paint above a WPF sibling.
        // Cover it with an owned window until the web UI has painted.
        Content = null;
        startupOverlay = new Window
        {
            Owner = this,
            ShowActivated = false,
            ShowInTaskbar = false,
            WindowStyle = WindowStyle.None,
            ResizeMode = ResizeMode.NoResize,
            Background = Background,
            Content = splash
        };
        PositionStartupOverlay();
        LocationChanged += PositionStartupOverlay;
        SizeChanged += PositionStartupOverlay;
        startupOverlay.Show();
        Content = view;
    }
    private void PositionStartupOverlay(object? sender = null, EventArgs? e = null)
    {
        if (startupOverlay is not { } overlay) return;
        overlay.Left = Left;
        overlay.Top = Top;
        overlay.Width = ActualWidth;
        overlay.Height = ActualHeight;
    }
    private void EndStartup()
    {
        startupTimeout.Stop();
        LocationChanged -= PositionStartupOverlay;
        SizeChanged -= PositionStartupOverlay;
        startupOverlay?.Close();
        startupOverlay = null;
    }
    private void ShowStartupError(string message)
    {
        EndStartup();
        closeAllowed = true;
        Content = new TextBox { Text = message, IsReadOnly = true, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(24) };
    }
    private async Task InitializeAsync()
    {
        try
        {
            ShowStartupOverlay();
            var assets = Path.Combine(AppContext.BaseDirectory, "wwwroot");
            if (!File.Exists(Path.Combine(assets, "index.html"))) throw new FileNotFoundException("Thiếu giao diện web. Chạy build-webview.ps1 trước khi mở ứng dụng.");
            var data = SettingsStore.Root;
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(data, "WebView2"));
            await view.EnsureCoreWebView2Async(environment);
            var core = view.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("lscode.local", assets, CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = System.Diagnostics.Debugger.IsAttached;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsNonClientRegionSupportEnabled = true;
            core.Settings.IsWebMessageEnabled = true;
            core.NavigationStarting += (_, e) => { if (!Trusted(e.Uri)) e.Cancel = true; };
            core.FrameNavigationStarting += (_, e) => e.Cancel = true;
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            core.DownloadStarting += (_, e) => e.Cancel = true;
            core.ProcessFailed += OnWebViewProcessFailed;
            core.WebMessageReceived += Receive;
            if(smoke)await core.AddScriptToExecuteOnDocumentCreatedAsync("window.__LSCODE_SMOKE__ = true;");
            core.NavigationCompleted += async (_, e) =>
            {
                if (webViewFailed) return;
                if (!e.IsSuccess)
                {
                    if (startupOverlay != null) ShowStartupError("Không tải được giao diện Studio Code: " + e.WebErrorStatus);
                    return;
                }
                if (smoke && e.IsSuccess) await SmokeAsync(data);
            };
            core.Navigate(Origin + "/index.html");
        }
        catch (Exception ex)
        {
            if (closing || shuttingDown) return;
            if (smoke) { File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "webview-smoke-error.txt"), ex.ToString()); closeAllowed = true; Close(); }
            else ShowStartupError("Không khởi động được WebView2. Kiểm tra WebView2 Runtime và bản đóng gói.\n\n" + ex.Message);
        }
    }
    private void OnWebViewProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
    {
        if (shuttingDown) return;
        var kind = e.ProcessFailedKind;
        if (reportedWebViewFailures.Add(kind))
        {
            var record = $"{DateTimeOffset.Now:O} PID={Environment.ProcessId} {kind} reason={e.Reason} exit={e.ExitCode} active={IsActive} state={WindowState}";
            _ = Task.Run(() =>
            {
                try
                {
                    var directory = Path.Combine(SettingsStore.Root, "diagnostics");
                    Directory.CreateDirectory(directory);
                    File.WriteAllText(Path.Combine(directory, $"webview-{kind}.log"), record);
                }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                {
                    System.Diagnostics.Trace.TraceWarning("Không ghi được chẩn đoán WebView2 ({0}).", error.GetType().Name);
                }
            });
        }

        if (webViewFailed || kind is not (CoreWebView2ProcessFailedKind.BrowserProcessExited or CoreWebView2ProcessFailedKind.RenderProcessExited)) return;
        webViewFailed = true;
        // Leave the WebView callback before replacing its visual tree.
        _ = Dispatcher.InvokeAsync(() =>
        {
            if (closing || shuttingDown) return;
            EndStartup();
            var panel = new StackPanel { Margin = new Thickness(24) };
            panel.Children.Add(new TextBlock
            {
                Text = "WebView2 đã dừng. Hãy đóng cửa sổ rồi mở lại LSCode. LSCode sẽ khôi phục bản nháp đã được lưu tự động.",
                Foreground = Brushes.White,
                TextWrapping = TextWrapping.Wrap
            });
            var close = new Button { Content = "Đóng LSCode", Margin = new Thickness(0, 16, 0, 0), HorizontalAlignment = HorizontalAlignment.Left, Padding = new Thickness(12, 4, 12, 4) };
            close.Click += (_, _) => Close();
            panel.Children.Add(close);
            Content = panel;
            close.Focus();
        });
    }
    private void OnWindowActivityChanged(object? sender, EventArgs e) => NotifyWindowActivity();

    private void NotifyWindowActivity()
    {
        if (!bridgeReady || closing || shuttingDown || webViewFailed) return;
        try
        {
            view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "window.activity",
                active = IsActive && WindowState != WindowState.Minimized,
                maximized = WindowState == WindowState.Maximized
            }, Protocol.Json));
        }
        catch (Exception error) when (error is InvalidOperationException or System.Runtime.InteropServices.COMException)
        {
            System.Diagnostics.Trace.TraceWarning("Không gửi được trạng thái cửa sổ WebView2 ({0}).", error.GetType().Name);
        }
    }
    private static bool Trusted(string source) => Uri.TryCreate(source, UriKind.Absolute, out var uri) && uri.Scheme == "https" && uri.Host == "lscode.local" && uri.IsDefaultPort;
    private async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!Trusted(e.Source) || closing || webViewFailed) return;
        Request? request = null;
        try
        {
            var raw = e.WebMessageAsJson;
            if (raw.Length > Protocol.MaximumMessageLength) throw new ArgumentException("Yêu cầu vượt giới hạn kích thước.");
            using (var message = JsonDocument.Parse(raw))
            {
                if (message.RootElement.TryGetProperty("type", out var type) && type.GetString() == "files.drop")
                {
                    var paths = e.AdditionalObjects.OfType<CoreWebView2File>()
                        .Select(file => file.Path)
                        .Where(File.Exists)
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .Take(100)
                        .ToArray();
                    if (paths.Length > 0)
                        view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "files.dropped", paths }, Protocol.Json));
                    return;
                }
            }
            request = JsonSerializer.Deserialize<Request>(raw, Protocol.Json) ?? throw new ArgumentException("Yêu cầu rỗng.");
            if (request.ProtocolVersion != Protocol.Version) throw new ArgumentException("Phiên bản giao thức không tương thích.");
            if(request.Method=="studio.bootstrap")bridgeReady=true;
            if (string.IsNullOrWhiteSpace(request.RequestId) || request.RequestId.Length > 100) throw new ArgumentException("Request ID không hợp lệ.");
            if (request.Method == "window.ready")
            {
                EndStartup();
                DesktopUpdate.SignalReady();
                NotifyWindowActivity();
                Reply(new(1, request.RequestId, true)); return;
            }
            if (request.Method == "operation.cancel")
            {
                if (operations.TryGetValue(request.Payload.GetProperty("requestId").GetString() ?? "", out var running)) await running.CancelAsync();
                Reply(new(1, request.RequestId, true)); return;
            }
            if (request.Method == "window.update" && IsStaging)
            {
                var install = Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory);
                const string updater = "LSCode-Update-Main-x64.exe";
                var source = Path.Combine(install, updater);
                if (!File.Exists(source)) throw new FileNotFoundException("Thiếu bộ cập nhật LSCode.", source);
                // Run outside the installation so the updater can swap directories after exit.
                var cache = Directory.CreateDirectory(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LSCode", "Updater"));
                var target = Path.Combine(cache.FullName, updater);
                File.Copy(source, target, true);
                var choice = await Dispatcher.InvokeAsync(AskUpdate, DispatcherPriority.Background);
                if (choice.HasValue)
                {
                    var start = new System.Diagnostics.ProcessStartInfo(target)
                    {
                        WorkingDirectory = cache.FullName, UseShellExecute = true, ArgumentList = { install }
                    };
                    if (choice.Value) restartUpdate = start;
                    else { App.PendingUpdate = start; App.RestartAfterUpdate = false; }
                }
                Reply(new(1, request.RequestId, choice == true ? "now" : choice == false ? "later" : "cancel")); return;
            }
            if (request.Method == "window.minimize") { WindowState = WindowState.Minimized; Reply(new(1, request.RequestId, true)); return; }
            if (request.Method == "window.maximize") { WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized; Reply(new(1, request.RequestId, true)); return; }
            if (request.Method == "update.info")
            {
                Reply(new(1, request.RequestId, new { currentVersion = DesktopUpdate.CurrentVersion,
                    currentBuild = DesktopUpdate.CurrentBuild, staging = IsStaging }));
                return;
            }
            if (request.Method == "update.check")
            {
                Reply(new(1, request.RequestId, await update.CheckAsync()));
                return;
            }
            if (request.Method == "update.prepare")
            {
                Reply(new(1, request.RequestId, await update.PrepareAsync()));
                return;
            }
            if (request.Method == "update.cancel")
            {
                await update.CancelAsync();
                Reply(new(1, request.RequestId, true));
                return;
            }
            if (request.Method == "window.close")
            {
                if (request.Payload.ValueKind == JsonValueKind.Object &&
                    request.Payload.TryGetProperty("updateToken", out var token))
                {
                    update.StartPrepared(token.GetString() ?? "");
                    App.PendingUpdate = null;
                }
                else if (restartUpdate != null && request.Payload.ValueKind == JsonValueKind.Object &&
                    request.Payload.TryGetProperty("restartForUpdate", out var restart) && restart.ValueKind == JsonValueKind.True)
                {
                    App.PendingUpdate = restartUpdate;
                    App.RestartAfterUpdate = true;
                }
                Reply(new(1, request.RequestId, true));
                closeAllowed = true;
                Close();
                return;
            }
            if(request.Method is "clipboard.read" or "clipboard.write")
            {
                var text=request.Method=="clipboard.read"?(Clipboard.ContainsText()?Clipboard.GetText(TextDataFormat.UnicodeText):""):request.Payload.GetProperty("text").GetString()??"";
                if(System.Text.Encoding.UTF8.GetByteCount(text)>5*1024*1024)throw new ArgumentException("Clipboard vượt giới hạn 5 MB.");
                if(request.Method=="clipboard.write") {if(text.Length==0)Clipboard.Clear();else Clipboard.SetText(text,TextDataFormat.UnicodeText);}
                Reply(new(1,request.RequestId,request.Method=="clipboard.read"?text:true));return;
            }
            if (request.Method == "window.new")
            {
                new StudioWindow(false).Show();
                Reply(new(1, request.RequestId, true)); return;
            }
            using var cts = new CancellationTokenSource();
            if (!operations.TryAdd(request.RequestId, cts)) throw new ArgumentException("Request ID bị trùng.");
            try
            {
                // IO-bound services retain the UI context for native pickers, while CPU/UNC scans use Task.Run in their adapters.
                var command = new ExecuteStudioCommand(request.Method, request.Payload);
                if ((request.Method is "workspace.search" or "project.controller") &&
                    request.Payload.TryGetProperty("stream", out var stream) &&
                    stream.ValueKind == JsonValueKind.True)
                {
                    var requestId = request.RequestId;
                    command = command with { Progress = new Progress<object>(value =>
                    {
                        if (shuttingDown || webViewFailed || cts.IsCancellationRequested) return;
                        object message = request.Method == "workspace.search"
                            ? new { type = "workspace.search.progress", requestId, hits = value }
                            : new { type = "project.controller.progress", requestId, source = value };
                        view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message, Protocol.Json));
                    }) };
                }
                var result = await _sender.Send(command, cts.Token);
                Reply(new(1, request.RequestId, result));
            }
            finally { operations.TryRemove(request.RequestId, out _); }
        }
        catch (Exception ex)
        {
            var code = ex switch { OperationCanceledException => "cancelled", LSCode.Core.FileConflictException => "file_conflict", DocumentReadOnlyException => "file_readonly", NotSupportedException => "unsupported", _ => "failed" };
            var details = ex is LSCode.Shell.Services.SqlExecutionException sqlError ? new { errors = sqlError.Errors, messages = sqlError.Messages } : null;
            if (request != null) Reply(new(1, request.RequestId, null, new(code, ex.Message, details)));
        }
    }
    private void Reply(Response response)
    {
        if (!shuttingDown && !webViewFailed) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(response, Protocol.Json));
    }
    private static bool IsStaging => string.Equals(new DirectoryInfo(AppContext.BaseDirectory).Name,
        "publish-webview-staging", StringComparison.OrdinalIgnoreCase);
    private System.Diagnostics.ProcessStartInfo? restartUpdate;
    private bool? AskUpdate()
    {
        var dialog = new Window { Owner = this, Title = "Cập nhật LSCode", SizeToContent = SizeToContent.WidthAndHeight,
            ResizeMode = ResizeMode.NoResize, WindowStartupLocation = WindowStartupLocation.CenterOwner, ShowInTaskbar = false };
        var panel = new StackPanel { Margin = new Thickness(24) };
        panel.Children.Add(new TextBlock { Text = "Chương trình cần khởi động lại để cập nhật, bạn muốn cập nhật ngay?", FontSize = 14 });
        var actions = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0,22,0,0) };
        bool? result = null;
        foreach (var now in new[] { true, false })
        {
            var button = new Button { Content = now ? "Đồng ý" : "Để sau", MinWidth = 96, Height = 32, Margin = new Thickness(8,0,0,0) };
            button.Click += (_, _) => { result = now; dialog.Close(); };
            actions.Children.Add(button);
        }
        panel.Children.Add(actions);
        dialog.Content = panel;
        dialog.ShowDialog();
        return result;
    }
    private async void OnClosing(object? sender, CancelEventArgs e)
    {
        if (shuttingDown) return;
        e.Cancel = true;
        if (closing || checkingRendererOnClose) return;
        if (!closeAllowed && !webViewFailed && reportedWebViewFailures.Contains(CoreWebView2ProcessFailedKind.RenderProcessUnresponsive))
        {
            checkingRendererOnClose = true;
            try
            {
                await view.ExecuteScriptAsync("true").WaitAsync(TimeSpan.FromSeconds(3));
            }
            catch (Exception error) when (error is TimeoutException or InvalidOperationException or System.Runtime.InteropServices.COMException)
            {
                if (!webViewFailed && MessageBox.Show(this,
                    "Giao diện LSCode đang không phản hồi. Đóng ngay có thể mất những chỉnh sửa chưa kịp lưu tự động. Bạn muốn đóng cửa sổ?",
                    "LSCode", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes) return;
                closeAllowed = true;
            }
            finally { checkingRendererOnClose = false; }
        }
        if (!closeAllowed && !webViewFailed && bridgeReady && view.CoreWebView2 != null)
        {
            view.CoreWebView2.PostWebMessageAsJson("{\"type\":\"window.closing\"}"); return;
        }
        try
        {
            closing=true;
            update.Dispose();
            foreach (var op in operations.Values) await op.CancelAsync();
            // DI disposal stops Profiler best-effort; an expired server trace must not block app shutdown.
            await services.DisposeAsync();
            EndStartup();
            shuttingDown = true; view.Dispose();
            // Finish the cancelled Closing event before requesting the final close.
            await Dispatcher.InvokeAsync(Close, System.Windows.Threading.DispatcherPriority.Background);
        }
        catch (Exception ex) { closing=false;closeAllowed = false; MessageBox.Show(this, "Chưa đóng được Profiler: " + ex.Message, "LS Code"); }
    }
    private async Task SmokeAsync(string data)
    {
        Directory.CreateDirectory(data);
        try
        {
            var treeFixture = Path.Combine(data, "controller-source-fixture");
            var mainFolder = Directory.CreateDirectory(Path.Combine(treeFixture, "Main")).FullName;
            var dirFolder = Directory.CreateDirectory(Path.Combine(treeFixture, "App_Data", "Controllers", "Dir")).FullName;
            var gridFolder = Directory.CreateDirectory(Path.Combine(treeFixture, "App_Data", "Controllers", "Grid")).FullName;
            File.WriteAllText(Path.Combine(mainFolder, "Voucher.aspx"), "<FastBusiness:QueryExtender Controller='Voucher'/>");
            File.WriteAllText(Path.Combine(dirFolder, "Voucher.xml"), "<dir><items style='Grid' controller='VoucherDetail'/></dir>");
            File.WriteAllText(Path.Combine(gridFolder, "VoucherDetail.xml"), "<grid/>");
            string check = "false";
            for (var i = 0; i < 80; i++)
            {
                check = await view.ExecuteScriptAsync("Boolean(document.querySelector('[data-ready=\"true\"]'))");
                if (check == "true") break;
                await Task.Delay(250);
            }
            if (check != "true") throw new InvalidOperationException("React không hoàn thành bootstrap qua native bridge.");
            for (var i = 0; i < 20 && startupOverlay != null; i++) await Task.Delay(50);
            if (startupOverlay != null) throw new InvalidOperationException("Màn khởi động chưa nhường chỗ cho giao diện.");
            var result = await view.ExecuteScriptAsync($"window.lscodeSmoke?.({JsonSerializer.Serialize(treeFixture)})");
            // ExecuteScriptAsync does not await JS promises: the smoke function writes its result to DOM.
            for (var i = 0; i < 100; i++)
            {
                result = await view.ExecuteScriptAsync("document.documentElement.dataset.smoke || ''");
                if (result != "\"\"") break;
                await Task.Delay(250);
            }
            foreach (var layoutState in new[] { WindowState.Maximized, WindowState.Normal }) {
                WindowState = layoutState; await Task.Delay(250);
                if (!WindowWorkArea.FitsMonitor(this)) throw new InvalidOperationException($"Cửa sổ vượt vùng làm việc ở trạng thái {layoutState}.");
                var fits = await view.ExecuteScriptAsync("(()=>{const f=document.querySelector('.statusbar').getBoundingClientRect(),w=document.querySelector('.workbench').getBoundingClientRect();return f.bottom<=innerHeight+1&&f.height>=27&&w.bottom<=f.top+1;})()");
                if(fits!="true")throw new InvalidOperationException("Workbench tràn đáy ở trạng thái "+layoutState);
            }
            await using (var png = File.Create(Path.Combine(data, "webview.png"))) await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, png);
            File.WriteAllText(Path.Combine(data, "webview-smoke.json"), result);
        }
        catch (Exception ex) { File.WriteAllText(Path.Combine(data, "webview-smoke.json"), JsonSerializer.Serialize(new { error = ex.ToString() })); }
        closeAllowed = true; Close();
    }
}
