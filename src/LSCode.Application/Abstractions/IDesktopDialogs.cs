namespace LSCode.Application;

public interface IDesktopDialogs
{
    string? OpenFile(string? filter = null);
    Task<string?> PickFileAsync();
    string[] OpenFiles();
    string? OpenFolder();
    bool ConfirmOverwrite(string message);
    string? SaveFile(string? name, string? filter = null);
}
