using System.Text.Json.Serialization;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Endpoints;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(System.Text.Json.JsonNamingPolicy.CamelCase)));
builder.Services.Configure<InfoOptions>(builder.Configuration.GetSection("Info"));
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ErrorLogHandler>();
builder.Services.AddHostedService<RepeatService>();
builder.Services.AddSingleton(TimeProvider.System);
builder.AddCommunityAuth();

// Datenbank: mit ConnectionStrings:Sql (Azure SQL) SQL Server, sonst eine lokale SQLite-Datei für Entwicklung und Tests.
var sql = builder.Configuration.GetConnectionString("Sql");
builder.Services.AddDbContext<AppDb>(o =>
{
    if (!string.IsNullOrWhiteSpace(sql)) o.UseSqlServer(sql);
    else o.UseSqlite(builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=dmz-community.db");
});
// /health prüft auch die Datenbank, damit der App Service eine Instanz ohne Datenbankverbindung als ungesund erkennt.
builder.Services.AddHealthChecks().AddDbContextCheck<AppDb>();
builder.Services.AddHttpClient<IPushSender, ExpoPushSender>(c => c.Timeout = TimeSpan.FromSeconds(30));

// Die App läuft nativ (kein Browser-Ursprung); CORS nur für die Web-Vorschau, wenn Origins eingetragen sind.
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
if (origins.Length > 0)
    builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    if (db.Database.IsSqlServer()) await db.Database.MigrateAsync(); else await db.Database.EnsureCreatedAsync();
}
await app.EnsureBootstrapAdminAsync();
if (app.Configuration.GetValue<bool>("Seed:Demo")) await DemoData.SeedAsync(app.Services);

app.UseExceptionHandler();
if (origins.Length > 0) app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapAuthEndpoints();
app.MapContentEndpoints();
app.MapAdminEndpoints();
app.MapMediaEndpoints();
app.MapPollEndpoints();
app.MapChallengeEndpoints();
app.MapUsageEndpoints();
app.MapSupportEndpoints();
if (app.Environment.IsEnvironment("Testing")) app.MapGet("/api/_test/boom", () => { throw new InvalidOperationException("Testfehler"); });
app.Run();

public partial class Program;
