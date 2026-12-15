using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace DMZ.Community.Api.Data;

/// <summary>Nur für „dotnet ef migrations“: erzeugt Migrationen für Azure SQL, ohne Verbindung zur Datenbank.</summary>
public sealed class DesignTimeFactory : IDesignTimeDbContextFactory<AppDb>
{
    public AppDb CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDb>().UseSqlServer("Server=(local);Database=DmzCommunity;Trusted_Connection=True;").Options);
}
