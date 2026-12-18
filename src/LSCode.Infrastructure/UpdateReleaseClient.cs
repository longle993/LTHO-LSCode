using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LSCode.Infrastructure;

public sealed class UpdateReleaseClient(HttpClient http)
{
    private const string Repository = "longle993/LTHO-LSCode";
    private static readonly Uri Latest = new($"https://api.github.com/repos/{Repository}/releases/latest");
    private const long MaxPackageBytes = 1024L * 1024 * 1024;

    public async Task<UpdateReleaseAsset?> CheckAsync(Version currentVersion, bool installed, CancellationToken token = default)
    {
        using var request = NewRequest(Latest);
        using var response = await http.SendAsync(request, token);
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        response.EnsureSuccessStatusCode();
        using var metadata = JsonDocument.Parse(await response.Content.ReadAsStringAsync(token));
        try
        {
            var release = metadata.RootElement;
            if (release.GetProperty("draft").GetBoolean() || release.GetProperty("prerelease").GetBoolean()) return null;
            var tag = release.GetProperty("tag_name").GetString() ?? "";
            if (!Regex.IsMatch(tag, @"\Av(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\z") ||
                !Version.TryParse(tag[1..], out var version))
                throw new InvalidDataException("Tag phát hành không hợp lệ.");
            var current = new Version(currentVersion.Major, currentVersion.Minor, Math.Max(0, currentVersion.Build));
            if (version < current) return null;

            var name = installed ? $"LSCode-WebView-Setup-{version}-win-x64.exe" : $"LSCode-WebView-{version}-win-x64.zip";
            var matches = release.GetProperty("assets").EnumerateArray()
                .Where(asset => asset.GetProperty("name").GetString() == name).ToArray();
            if (matches.Length != 1) throw new InvalidDataException("Bản phát hành thiếu gói tương thích hoặc có gói trùng.");
            var package = matches[0];
            var buildNumber = 0;
            var label = package.TryGetProperty("label", out var labelValue) ? labelValue.GetString() : null;
            const string buildPrefix = "LSCode build ";
            if (label?.StartsWith(buildPrefix, StringComparison.Ordinal) == true &&
                (!int.TryParse(label.AsSpan(buildPrefix.Length), System.Globalization.NumberStyles.None,
                    System.Globalization.CultureInfo.InvariantCulture, out buildNumber) || buildNumber is < 1 or > 65534))
                throw new InvalidDataException("Số bản dựng của gói cập nhật không hợp lệ.");
            if (version == current && buildNumber <= Math.Max(0, currentVersion.Revision)) return null;
            var expectedUrl = $"https://github.com/{Repository}/releases/download/{tag}/{name}";
            var digest = package.GetProperty("digest").GetString() ?? "";
            var size = package.GetProperty("size").GetInt64();
            if (package.GetProperty("state").GetString() != "uploaded" || size is <= 0 or > MaxPackageBytes ||
                package.GetProperty("browser_download_url").GetString() != expectedUrl ||
                !Regex.IsMatch(digest, @"\Asha256:[a-fA-F0-9]{64}\z"))
                throw new InvalidDataException("Thông tin tải xuống hoặc SHA-256 không hợp lệ.");
            return new UpdateReleaseAsset(name, version, buildNumber, new Uri(expectedUrl), digest[7..], size);
        }
        catch (Exception ex) when (ex is InvalidOperationException or KeyNotFoundException or FormatException)
        {
            throw new InvalidDataException("Metadata phát hành không hợp lệ.", ex);
        }
    }

    public async Task DownloadVerifiedAsync(UpdateReleaseAsset asset, string destination, CancellationToken token = default)
    {
        var temporary = destination + "." + Guid.NewGuid().ToString("N") + ".part";
        try
        {
            using var response = await GetPackageAsync(asset.DownloadUri, token);
            response.EnsureSuccessStatusCode();
            await using var source = await response.Content.ReadAsStreamAsync(token);
            using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            var buffer = new byte[128 * 1024];
            long total = 0;
            await using (var target = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, buffer.Length, useAsync: true))
            {
                int count;
                while ((count = await source.ReadAsync(buffer, token)) > 0)
                {
                    total += count;
                    if (total > asset.Size) throw new InvalidDataException("Gói tải xuống vượt kích thước dự kiến.");
                    hash.AppendData(buffer, 0, count);
                    await target.WriteAsync(buffer.AsMemory(0, count), token);
                }
            }
            if (total != asset.Size || !Convert.ToHexString(hash.GetHashAndReset()).Equals(asset.Digest, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Gói tải xuống sai kích thước hoặc SHA-256.");
            token.ThrowIfCancellationRequested();
            File.Move(temporary, destination);
        }
        finally { File.Delete(temporary); }
    }

    private async Task<HttpResponseMessage> GetPackageAsync(Uri uri, CancellationToken token)
    {
        for (var hop = 0; hop <= 5; hop++)
        {
            if (uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort || uri.UserInfo.Length != 0 || uri.Fragment.Length != 0 ||
                uri.Host is not ("github.com" or "release-assets.githubusercontent.com" or "objects.githubusercontent.com"))
                throw new InvalidDataException("Máy chủ tải xuống không được phép.");
            using var request = NewRequest(uri);
            var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token);
            if ((int)response.StatusCode is not (301 or 302 or 303 or 307 or 308)) return response;
            using (response)
            {
                if (response.Headers.Location is not { } location || !Uri.TryCreate(uri, location, out var next))
                    throw new InvalidDataException("Địa chỉ chuyển hướng tải xuống không hợp lệ.");
                uri = next;
            }
        }
        throw new InvalidDataException("Tải xuống chuyển hướng quá nhiều lần.");
    }

    private static HttpRequestMessage NewRequest(Uri uri)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, uri);
        request.Headers.UserAgent.ParseAdd("LSCode-WebView");
        return request;
    }
}

public sealed class UpdateReleaseAsset
{
    internal UpdateReleaseAsset(string name, Version version, int buildNumber, Uri downloadUri, string digest, long size)
    {
        Name = name;
        Version = version;
        BuildNumber = buildNumber;
        DownloadUri = downloadUri;
        Digest = digest;
        Size = size;
    }

    public string Name { get; }
    public Version Version { get; }
    public int BuildNumber { get; }
    internal Uri DownloadUri { get; }
    internal string Digest { get; }
    internal long Size { get; }
}
