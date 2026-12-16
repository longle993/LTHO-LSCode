using System.Windows;
using System.Diagnostics;
namespace LSCode.Desktop;
public partial class App : System.Windows.Application
{
    internal static ProcessStartInfo? PendingUpdate { get; set; }
    internal static bool RestartAfterUpdate { get; set; }
    protected override void OnExit(ExitEventArgs e)
    {
        if (PendingUpdate is { } start && e.ApplicationExitCode == 0)
        {
            try
            {
                start.ArgumentList.Add(RestartAfterUpdate ? "--restart" : "--after-exit");
                start.ArgumentList.Add(Environment.ProcessId.ToString());
                Process.Start(start)?.Dispose();
            }
            catch (Exception ex) { MessageBox.Show("Không thể chạy bộ cập nhật. " + ex.Message, "LSCode"); }
        }
        base.OnExit(e);
    }
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        try
        {
            var startup = DesktopUpdate.CheckStartup(e.Args);
            if (startup != DesktopUpdate.StartupResult.Allowed)
            {
                if (startup == DesktopUpdate.StartupResult.RecoveryNeeded)
                    MessageBox.Show(DesktopUpdate.GetRecoveryMessage(), "LSCode");
                Shutdown(1);
                return;
            }
        }
        catch (Exception ex)
        {
            if (!e.Args.Contains("--update-ready"))
                MessageBox.Show("Không thể kiểm tra trạng thái cập nhật. " + ex.Message, "LSCode");
            Shutdown(1);
            return;
        }
        var smoke=e.Args.Contains("--smoke");
        if(smoke)
        {
            var data=Environment.GetEnvironmentVariable("LSCODE_DATA_HOME");
            if(string.IsNullOrEmpty(data)||!System.IO.File.Exists(System.IO.Path.Combine(data,"webview-smoke.marker")))
            {
                data=System.IO.Path.Combine(System.IO.Path.GetTempPath(),"LSCode-WebView-smoke-"+Guid.NewGuid().ToString("N"));
                var workspace=System.IO.Path.Combine(data,"workspace");System.IO.Directory.CreateDirectory(workspace);
                System.IO.File.WriteAllText(System.IO.Path.Combine(workspace,"fixture.xml"),"<root>Fixture</root>",new System.Text.UnicodeEncoding(false,true,true));
                System.IO.File.WriteAllText(System.IO.Path.Combine(data,"settings.json"),System.Text.Json.JsonSerializer.Serialize(new{Theme="Dark",Workspace=workspace}));
                Environment.SetEnvironmentVariable("LSCODE_DATA_HOME",data);
            }
        }
        var window = new StudioWindow(smoke);
        window.Show();
        if (!smoke && DesktopUpdate.TakeUpdateError() is { Length: > 0 } error)
            MessageBox.Show(window, "Cập nhật LSCode chưa hoàn tất.\n\n" + error, "LSCode");
    }
}
