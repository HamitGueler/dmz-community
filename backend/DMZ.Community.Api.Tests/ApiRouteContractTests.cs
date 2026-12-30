using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace DMZ.Community.Api.Tests;

/// <summary>
/// Vertrag mit der App: Jede Route, die die App aufruft (mobile/src/__tests__/api-routes.json, erzeugt vom Mobile-Test
/// apiRoutes.test.ts aus der HttpApi), muss es im Backend mit derselben Methode geben.
/// </summary>
public partial class ApiRouteContractTests
{
    [GeneratedRegex(@"\{[^}]+\}")]
    private static partial Regex RouteParameter();

    static string RoutesFile()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "mobile", "src", "__tests__", "api-routes.json"))) dir = dir.Parent;
        return dir is null ? throw new FileNotFoundException("api-routes.json nicht gefunden") : Path.Combine(dir.FullName, "mobile", "src", "__tests__", "api-routes.json");
    }

    [Fact]
    public void Every_route_the_app_calls_exists_in_the_backend()
    {
        using var app = new TestApp();
        var backend = app.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .SelectMany(e => (e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? []).Select(m =>
                $"{m} {RouteParameter().Replace("/" + e.RoutePattern.RawText!.TrimStart('/'), "{id}")}"))
            .ToHashSet();
        var appRoutes = JsonSerializer.Deserialize<string[]>(File.ReadAllText(RoutesFile()))!;
        Assert.NotEmpty(appRoutes);
        var missing = appRoutes.Where(r => !backend.Contains(r)).ToList();
        Assert.True(missing.Count == 0, "Diese Routen ruft die App auf, das Backend kennt sie nicht: " + string.Join(", ", missing));
    }
}
