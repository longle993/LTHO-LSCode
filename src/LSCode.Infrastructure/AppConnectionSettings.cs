using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace LSCode.Infrastructure;

internal static class AppConnectionSettings
{
    public static SqlConnectionStringBuilder ReadStandardCatalog() => Read("ConnectStr", "đồng bộ dự án", "PhuocND");

    public static SqlConnectionStringBuilder ReadQlyc() => Read("QLYC", "QLYC", "QLcv");

    private static SqlConnectionStringBuilder Read(string key, string label, string legacyPassphrase)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
        var encryptedKey = key + "Encrypted";
        var fields = $"ConnectionStrings.{key} hoặc ConnectionStrings.{encryptedKey}";
        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(path));
            if (document.RootElement.ValueKind == JsonValueKind.Object &&
                document.RootElement.TryGetProperty("ConnectionStrings", out var connections) &&
                connections.ValueKind == JsonValueKind.Object)
            {
                var encrypted = connections.TryGetProperty(encryptedKey, out var encryptedValue)
                    ? encryptedValue.GetString()?.Trim() : null;
                var raw = !string.IsNullOrEmpty(encrypted)
                    ? DecryptLegacyConnection(encrypted, legacyPassphrase)
                    : connections.TryGetProperty(key, out var value) ? value.GetString() ?? "" : "";
                var builder = new SqlConnectionStringBuilder(raw);
                if (!string.IsNullOrWhiteSpace(builder.DataSource) && !string.IsNullOrWhiteSpace(builder.InitialCatalog))
                {
                    if (!new System.Data.Common.DbConnectionStringBuilder { ConnectionString = raw }.ContainsKey("Encrypt"))
                        builder.Encrypt = SqlConnectionEncryptOption.Optional;
                    return builder;
                }
            }
        }
        catch (Exception error) when (error is FileNotFoundException or DirectoryNotFoundException)
        {
            throw new InvalidOperationException($"Chưa có cấu hình {label}. Tạo tệp {path} và điền {fields}.");
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException or ArgumentException
            or FormatException or CryptographicException or InvalidOperationException)
        {
            throw new InvalidOperationException($"Không đọc được cấu hình {label}: {path}. Kiểm tra {fields}.");
        }
        throw new InvalidOperationException($"Điền {fields} trong {path}.");
    }

    private static string DecryptLegacyConnection(string encoded, string legacyPassphrase)
    {
        // FCode uses the same derivation for ConnectStr and Qlcv with different passphrases.
#pragma warning disable SYSLIB0041
        using var derive = new PasswordDeriveBytes(legacyPassphrase, new byte[33]);
#pragma warning restore SYSLIB0041
        using var algorithm = Aes.Create();
        algorithm.Key = derive.GetBytes(32);
        algorithm.IV = derive.GetBytes(16);
        using var decryptor = algorithm.CreateDecryptor();
        var encrypted = Convert.FromBase64String(encoded);
        return Encoding.Unicode.GetString(decryptor.TransformFinalBlock(encrypted, 0, encrypted.Length));
    }
}
