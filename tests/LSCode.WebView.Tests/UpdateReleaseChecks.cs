using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using LSCode.Infrastructure;

internal static class UpdateReleaseChecks
{
    private const string RepoPath = "https://github.com/longle993/LTHO-LSCode/releases/download/v1.1.2/";
    private const string PortableName = "LSCode-WebView-1.1.2-win-x64.zip";
    private const string SetupName = "LSCode-WebView-Setup-1.1.2-win-x64.exe";
    private static readonly byte[] Package = [0x4C, 0x53, 0x43, 0x6F, 0x64, 0x65];
    private static readonly string Digest = Convert.ToHexString(SHA256.HashData(Package)).ToLowerInvariant();
    private static readonly Version Current = new(1, 1, 1);

    public static async Task RunAsync(Action<bool, string> check)
    {
        var releases = Client(_ => Metadata(Asset(PortableName), Asset(SetupName)));
        var portable = await releases.CheckAsync(Current, installed: false);
        var setup = await releases.CheckAsync(Current, installed: true);
        check(portable?.Name == PortableName && setup?.Name == SetupName && portable.Version == new Version(1, 1, 2),
            "Updater selects the exact Windows asset for the installation type");
        check(await releases.CheckAsync(new Version(1, 1, 2), installed: false) is null &&
              await releases.CheckAsync(new Version(1, 2, 0), installed: false) is null,
            "Updater offers neither a reinstall nor a downgrade");
        var hotfix = Client(_ => Metadata(Asset(PortableName, label: "LSCode build 2"), Asset(SetupName, label: "LSCode build 2")));
        var oldBuild = new Version(1, 1, 2, 1);
        check((await hotfix.CheckAsync(oldBuild, installed: false))?.BuildNumber == 2 &&
              (await hotfix.CheckAsync(oldBuild, installed: true))?.BuildNumber == 2,
            "Updater offers a higher build of the same version for portable and installed copies");
        check(await hotfix.CheckAsync(new Version(1, 1, 2, 2), installed: false) is null &&
              await hotfix.CheckAsync(new Version(1, 1, 2, 3), installed: true) is null &&
              await releases.CheckAsync(oldBuild, installed: true) is null,
            "Updater ignores equal, older and unlabeled builds of the same version");
        check((await hotfix.CheckAsync(new Version(1, 1, 1, 99), installed: true))?.Version == new Version(1, 1, 2),
            "A higher release version takes precedence over build number");
        await Reject(() => Client(_ => Metadata(Asset(PortableName, label: "LSCode build 65535"))).CheckAsync(oldBuild, installed: false),
            check, "Updater rejects an invalid build label");
        check(await Client(_ => new(HttpStatusCode.NotFound)).CheckAsync(Current, installed: false) is null,
            "Updater handles a channel without releases");
        await Reject(() => Client(_ => Metadata(Asset(PortableName, ""))).CheckAsync(Current, installed: false),
            check, "Updater rejects missing SHA-256");
        await Reject(() => Client(_ => Metadata(Asset(PortableName), Asset(PortableName))).CheckAsync(Current, installed: false),
            check, "Updater rejects ambiguous package metadata");
        await Reject(() => Client(_ => Metadata("v1.1.3", false, Asset(PortableName))).CheckAsync(Current, installed: false),
            check, "Updater rejects a package from another tag");
        var prereleaseOffered = false;
        try { prereleaseOffered = await Client(_ => Metadata("v1.1.2", true, Asset(PortableName))).CheckAsync(Current, installed: false) is not null; }
        catch (InvalidDataException) { }
        check(!prereleaseOffered, "Updater never offers a prerelease as the stable update");

        var directory = Directory.CreateTempSubdirectory("lscode-update-fixture-");
        try
        {
            var download = Path.Combine(directory.FullName, PortableName);
            var link = new Uri("https://release-assets.githubusercontent.com/fixture/download?signature=fixture");
            var verified = Client(request => request.RequestUri == link
                ? new(HttpStatusCode.OK) { Content = new ByteArrayContent(Package) }
                : Redirect(link));
            await verified.DownloadVerifiedAsync(portable!, download);
            check((await File.ReadAllBytesAsync(download)).SequenceEqual(Package),
                "Updater follows the GitHub asset redirect and saves the verified bytes");

            var invalidPath = Path.Combine(directory.FullName, "invalid.zip");
            var corrupt = Client(_ => new(HttpStatusCode.OK) { Content = new ByteArrayContent(new byte[Package.Length]) });
            await Reject(() => corrupt.DownloadVerifiedAsync(portable!, invalidPath), check,
                "Updater refuses a package whose bytes differ from the GitHub digest");
            check(!File.Exists(invalidPath), "Updater never exposes a corrupt package at the destination");

            foreach (var url in new[]
            {
                "http://release-assets.githubusercontent.com/fixture",
                "https://release-assets.githubusercontent.com.example.test/fixture",
                "https://fixture@release-assets.githubusercontent.com/fixture"
            })
            {
                var followedUnsafeHop = false;
                var unsafeRedirect = Client(request =>
                {
                    if (request.RequestUri == link) return Redirect(new Uri(url));
                    if (request.RequestUri?.AbsoluteUri == url)
                    {
                        followedUnsafeHop = true;
                        return new(HttpStatusCode.OK) { Content = new ByteArrayContent(Package) };
                    }
                    return Redirect(link);
                });
                await Reject(() => unsafeRedirect.DownloadVerifiedAsync(portable!, invalidPath), check,
                    "Updater rejects an untrusted intermediate asset redirect");
                check(!followedUnsafeHop && !File.Exists(invalidPath),
                    "Updater contacts no untrusted host and creates no package after an untrusted redirect");
            }

            using var cancellation = new CancellationTokenSource();
            cancellation.Cancel();
            try
            {
                await verified.DownloadVerifiedAsync(portable!, invalidPath, cancellation.Token);
                check(false, "Updater honors cancellation before exposing the package");
            }
            catch (OperationCanceledException)
            {
                check(!File.Exists(invalidPath), "Updater honors cancellation before exposing the package");
            }
        }
        finally
        {
            directory.Delete(recursive: true);
        }
    }

    private static UpdateReleaseClient Client(Func<HttpRequestMessage, HttpResponseMessage> respond) =>
        new(new HttpClient(new FixtureHandler(respond)));

    private static object Asset(string name, string? digest = null, string? label = null) => new
    {
        name,
        label,
        state = "uploaded",
        size = Package.Length,
        browser_download_url = RepoPath + name,
        digest = digest ?? $"sha256:{Digest}"
    };

    private static HttpResponseMessage Metadata(params object[] assets) => Metadata("v1.1.2", false, assets);

    private static HttpResponseMessage Metadata(string tag, bool prerelease, params object[] assets) =>
        new(HttpStatusCode.OK)
        {
            Content = new StringContent(JsonSerializer.Serialize(new { tag_name = tag, draft = false, prerelease, assets }))
        };

    private static HttpResponseMessage Redirect(Uri location) => new(HttpStatusCode.Found) { Headers = { Location = location } };

    private static async Task Reject(Func<Task> action, Action<bool, string> check, string scenario)
    {
        try { await action(); }
        catch (Exception error) when (error is InvalidDataException or HttpRequestException)
        {
            check(true, scenario);
            return;
        }
        check(false, scenario);
    }

    private sealed class FixtureHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (request.RequestUri is { Host: "api.github.com" } api &&
                api.AbsolutePath != "/repos/longle993/LTHO-LSCode/releases/latest")
                throw new InvalidOperationException("The updater requested the wrong release endpoint.");
            return Task.FromResult(respond(request));
        }
    }
}
