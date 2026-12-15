using Microsoft.Data.SqlClient;

namespace LSCode.Infrastructure;

internal interface IStandardCatalogConnectionProvider
{
    Task<SqlConnection> OpenAsync(CancellationToken token);
}

internal sealed class StandardCatalogConnectionProvider : IStandardCatalogConnectionProvider
{
    public async Task<SqlConnection> OpenAsync(CancellationToken token)
    {
        var configuration = AppConnectionSettings.ReadStandardCatalog();
        configuration.ConnectTimeout = 15;
        configuration.ApplicationName = "LS Code Standard Project Sync";
        try { return await ConnectAsync(configuration.ConnectionString, token).ConfigureAwait(false); }
        catch (SqlException) when (!token.IsCancellationRequested &&
            configuration.DataSource.StartsWith(@"172.168.5.14\", StringComparison.OrdinalIgnoreCase))
        {
            configuration.DataSource = "20.20.20.14" + configuration.DataSource["172.168.5.14".Length..];
            return await ConnectAsync(configuration.ConnectionString, token).ConfigureAwait(false);
        }
    }

    private static async Task<SqlConnection> ConnectAsync(string connectionString, CancellationToken token)
    {
        var connection = new SqlConnection(connectionString);
        try
        {
            await connection.OpenAsync(token).ConfigureAwait(false);
            return connection;
        }
        catch
        {
            await connection.DisposeAsync().ConfigureAwait(false);
            throw;
        }
    }

}
