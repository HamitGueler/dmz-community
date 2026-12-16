using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Data;

/// <summary>Beispielinhalte für Entwicklung und Vorführung (Seed:Demo=true). Nie in Produktion einschalten.</summary>
public static class DemoData
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        if (await db.Posts.AnyAsync() || await db.Campaigns.AnyAsync()) return;
        var now = DateTimeOffset.UtcNow;
        var sat = now.Date.AddDays(((int)DayOfWeek.Saturday - (int)now.DayOfWeek + 7) % 7 + 0).AddHours(12);
        db.Posts.AddRange(
            new Post { Kind = PostKind.Event, Title = "Winter-Basar für die neue Küche", Body = "13–18 Uhr im Gemeindesaal. Selbstgemachtes Essen, Kinderecke und Tee.", Visibility = Visibility.Public, StartsAt = sat, EndsAt = sat.AddHours(5), Place = "Gemeindesaal", Category = "Gemeinde", PublishedAt = now.AddHours(-2) },
            new Post { Kind = PostKind.Event, Title = "Gemeindereise 2027: Infoabend", Body = "Alle Infos zur Reise für aktive Mitglieder.", Visibility = Visibility.Members, StartsAt = sat.AddDays(9).AddHours(6), EndsAt = sat.AddDays(9).AddHours(8), Place = "Gemeindesaal", Category = "Gemeindereise", PublishedAt = now.AddHours(-5) },
            new Post { Kind = PostKind.Family, Title = "Wir gratulieren Yusuf & Elif zur Hochzeit", Body = "Möge Allah ihre Ehe segnen und mit Liebe und Barmherzigkeit erfüllen.", Visibility = Visibility.Public, Category = "Hochzeit", PublishedAt = now.AddHours(-8) },
            new Post { Kind = PostKind.Family, Title = "Willkommen, kleine Meryem!", Body = "Familie Kaya freut sich über die Geburt ihrer Tochter.", Visibility = Visibility.Public, Category = "Geburt", PublishedAt = now.AddHours(-20) },
            new Post { Kind = PostKind.News, Title = "Unterrichtskreis: neuer Termin", Body = "Der Unterrichtskreis trifft sich ab Januar donnerstags.", Visibility = Visibility.Members, Category = "Unterricht", PublishedAt = now.AddDays(-1) });
        db.Campaigns.AddRange(
            new Campaign { Title = "Neue Gemeindeküche", Description = "Für Gemeindefeste und Kochabende.", GoalCents = 2_000_000, EndsAt = now.AddDays(26) },
            new Campaign { Title = "Eigene Räumlichkeiten", Description = "Langfristiger Fonds.", GoalCents = 15_000_000 });
        await db.SaveChangesAsync();
        var kitchen = await db.Campaigns.FirstAsync(c => c.Title == "Neue Gemeindeküche");
        var rooms = await db.Campaigns.FirstAsync(c => c.Title == "Eigene Räumlichkeiten");
        db.Donations.AddRange(
            new Donation { CampaignId = kitchen.Id, AmountCents = 500_000, DonatedAt = now.AddDays(-12), Note = "Sammlung Freitagsgebet" },
            new Donation { CampaignId = kitchen.Id, AmountCents = 745_000, DonatedAt = now.AddDays(-4), Note = "Daueraufträge" },
            new Donation { CampaignId = rooms.Id, AmountCents = 1_500_000, DonatedAt = now.AddDays(-30) },
            new Donation { CampaignId = rooms.Id, AmountCents = 3_330_000, DonatedAt = now.AddDays(-9) });
        await db.SaveChangesAsync();
    }
}
