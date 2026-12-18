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
            new Post { Kind = PostKind.News, Title = "Unterrichtskreis: neuer Termin", Body = "Der Unterrichtskreis trifft sich ab Januar donnerstags.", Visibility = Visibility.Members, Category = "Unterricht", PublishedAt = now.AddDays(-1) },
            new Post { Kind = PostKind.News, Title = "Buchempfehlung und Vortrag zum Nachschauen", Body = "Zwei Bücher und ein Video für die Wintermonate.", Visibility = Visibility.Public, Category = "Empfehlung", PublishedAt = now.AddHours(-1),
                Details = "## Buchempfehlung für den Winter\n\nIn den langen Abenden lohnt sich ein gutes Buch. Diese Woche empfehlen wir:\n\n- **Das Leben des Propheten ﷺ**: eine verständliche Einführung für die ganze Familie\n- **Vierzig Hadithe**: kurz, klar und gut zum Auswendiglernen\n\n> Der Beste unter euch ist, wer den Koran lernt und lehrt.\n\n### Videotipp\n\nUnten: „Finding Solace Through Patience and Wisdom“ von Dr. Omar Suleiman (Yaqeen Institute, Englisch, rund 14 Minuten) über Geduld und Weisheit in schweren Zeiten.",
                LinksJson = "[{\"title\":\"Vortrag beim Yaqeen Institute (mit Abschrift)\",\"url\":\"https://yaqeeninstitute.org/watch/lecture/finding-solace-through-patience-and-wisdom-dr-omar-suleiman\"}]", YoutubeId = "cEcONxUVC14" });
        db.Campaigns.AddRange(
            new Campaign { Title = "Neue Gemeindeküche", Description = "Für Gemeindefeste und Kochabende.", GoalCents = 2_000_000, EndsAt = now.AddDays(26),
                Details = "## Wofür wir spenden\n\nUnsere Gemeinde wächst, aber die Küche ist für Feste und Kochabende längst zu klein. Mit der neuen Küche möchten wir:\n\n- gemeinsam kochen und Gäste bewirten,\n- Kinder und Jugendliche in Kochkursen einbinden,\n- bei Festen und im Ramadan für viele Menschen kochen.\n\n## Wie weit sind wir?\n\nDer Balken zeigt den aktuellen Stand. Jede Spende hilft, auch kleine Beträge.\n\n> Wer für Allahs Sache spendet, gleicht einem Korn, das sieben Ähren wachsen lässt. (2:261)\n\n## Fragen?\n\nSprechen Sie uns nach dem Gebet an oder schreiben Sie uns über die Webseite.",
                LinksJson = "[{\"title\":\"Mehr zur Gemeinde\",\"url\":\"https://www.dmzberlin.de/\"}]",
                ReportedRaisedCents = 1_245_000, ReportedDonorCount = 37, ReportedAt = now.AddDays(-4) },
            new Campaign { Title = "Eigene Räumlichkeiten", Description = "Langfristiger Fonds.", GoalCents = 15_000_000,
                ReportedRaisedCents = 4_830_000, ReportedDonorCount = 112, ReportedAt = now.AddDays(-9) });
        // Stand wie von der Redaktion im Formular eingetragen; Einzelspenden bleiben für einen späteren Import.
        await db.SaveChangesAsync();
    }
}
