using LSCode.Application;
using Microsoft.Win32;
namespace LSCode.Desktop;
internal sealed class DesktopDialogs(System.Windows.Window owner) : IDesktopDialogs
{
    public Task<string?> PickFileAsync()
    {
        var completion = new TaskCompletionSource<string?>(TaskCreationOptions.RunContinuationsAsynchronously);
        // Keep the shell dialog and its COM cleanup off the WebView dispatcher.
        var picker = new Thread(() =>
        {
            try
            {
                var dialog = new OpenFileDialog
                {
                    Filter = "Tất cả file|*.*",
                    RestoreDirectory = true,
                    AddToRecent = false
                };
                completion.TrySetResult(dialog.ShowDialog() == true ? dialog.FileName : null);
            }
            catch (Exception error)
            {
                completion.TrySetException(error);
            }
            finally
            {
                System.Windows.Threading.Dispatcher.CurrentDispatcher.InvokeShutdown();
            }
        }) { IsBackground = true, Name = "LSCode file picker" };
        picker.SetApartmentState(ApartmentState.STA);
        picker.Start();
        return completion.Task;
    }

    public string? OpenFile(string? filter = null) { var d = new OpenFileDialog { Filter = filter ?? "Tất cả file|*.*" }; return d.ShowDialog(owner) == true ? d.FileName : null; }
    public string[] OpenFiles() { var d = new OpenFileDialog { Filter = "Tất cả file|*.*", Multiselect = true }; return d.ShowDialog(owner) == true ? d.FileNames : []; }
    public string? OpenFolder() { var d = new OpenFolderDialog(); return d.ShowDialog(owner) == true ? d.FolderName : null; }
    public bool ConfirmOverwrite(string message) =>
        System.Windows.MessageBox.Show(owner, message, "Xuất CSV",
            System.Windows.MessageBoxButton.OKCancel, System.Windows.MessageBoxImage.Warning,
            System.Windows.MessageBoxResult.Cancel) == System.Windows.MessageBoxResult.OK;

    public string? SaveFile(string? name, string? filter = null)
    {
        var extension = filter?.Contains("*.sql", StringComparison.OrdinalIgnoreCase) == true ? ".sql"
            : filter?.Contains("*.xml", StringComparison.OrdinalIgnoreCase) == true ? ".xml" : "";
        var d = new SaveFileDialog
        {
            FileName = System.IO.Path.GetFileName(name ?? "Untitled.sql"),
            Filter = filter ?? "Tất cả file|*.*",
            AddExtension = extension.Length > 0,
            DefaultExt = extension
        };
        return d.ShowDialog(owner) == true ? d.FileName : null;
    }
}
