using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Teammy.Infrastructure.Persistence;

namespace Teammy.Tests;

internal sealed class LocalDbFactAttribute : FactAttribute
{
    public LocalDbFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("TEAMMY_TEST_LOCALDB_INSTANCE")))
            Skip = "Set TEAMMY_TEST_LOCALDB_INSTANCE to an isolated LocalDB instance name.";
    }
}

internal static class LocalDbTestDatabase
{
    public static AppDbContext CreateContext(string testName)
    {
        var instance = Environment.GetEnvironmentVariable("TEAMMY_TEST_LOCALDB_INSTANCE");
        var connection = new SqlConnectionStringBuilder
        {
            DataSource = $@"(localdb)\{instance}",
            InitialCatalog = $"Teammy_{testName}_{Guid.NewGuid():N}",
            IntegratedSecurity = true,
            TrustServerCertificate = true
        };
        return new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connection.ConnectionString).Options);
    }
}
