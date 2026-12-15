using System.Globalization;

namespace DMZ.Community.Api.Services;

/// <summary>
/// Besondere Tage des islamischen Jahres, berechnet nach dem Umm-al-Qura-Kalender (derselbe wie das Hijri-Datum der Gebetszeiten).
/// Der tatsächliche Beginn kann je nach Mondsichtung um einen Tag abweichen; die Gemeinde gibt das maßgebliche Datum bekannt.
/// Aufgenommen sind nur Tage mit klarer Überlieferung. Umstrittene Nächte (z. B. 15. Schaban, Mawlid) fehlen bewusst.
/// </summary>
public static class SpecialDays
{
    public sealed record Day(string Date, string Id, string Title, string Hint, string Kind, string? Verse);

    static readonly UmAlQuraCalendar Cal = new();

    /// <summary>Alle besonderen Tage von <paramref name="from"/> bis einschließlich <paramref name="to"/>, nach Datum sortiert.</summary>
    public static IReadOnlyList<Day> Between(DateOnly from, DateOnly to)
    {
        var list = new List<Day>();
        for (var d = from; d <= to; d = d.AddDays(1))
        {
            var dt = d.ToDateTime(TimeOnly.MinValue);
            if (dt < Cal.MinSupportedDateTime || dt > Cal.MaxSupportedDateTime) continue;
            int day = Cal.GetDayOfMonth(dt), month = Cal.GetMonth(dt);
            string date = d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            void Add(string id, string title, string hint, string kind, string? verse = null) => list.Add(new Day(date, id, title, hint, kind, verse));

            // Wiederkehrend
            if (d.DayOfWeek is DayOfWeek.Monday or DayOfWeek.Thursday && !IsNoFastDay(month, day))
                Add("mon-thu", d.DayOfWeek == DayOfWeek.Monday ? "Montag: empfohlener Fastentag" : "Donnerstag: empfohlener Fastentag",
                    "Der Prophet ﷺ pflegte montags und donnerstags zu fasten.", "fasten");
            if (d.DayOfWeek == DayOfWeek.Friday)
                Add("friday", "Freitag (Dschumua)", "Freitagsgebet; Sure al-Kahf lesen ist empfohlen.", "info", "18:1");
            if (day is 13 or 14 or 15 && month != 9 && !IsNoFastDay(month, day))
                Add("white-days", $"Weiße Tage ({day}. {Month(month)})", "Der 13., 14. und 15. jedes Monats: empfohlene Fastentage (Ayyam al-Bid).", "fasten", "2:183");

            // Jahresverlauf
            if (month == 1 && day == 1) Add("new-year", "Islamisches Neujahr", "Beginn des neuen Hijri-Jahres.", "info");
            if (month == 1 && day == 10) Add("ashura", "Aschura", "Empfohlen: am 10. Muharram fasten, am besten auch am 9. oder 11.", "fasten");
            if (month == 9 && day == 1) Add("ramadan", "Beginn des Ramadan", "Der Fastenmonat beginnt.", "fest", "2:185");
            if (month == 9 && day >= 21) Add("last-ten", day == 27 ? "Nacht des 27. Ramadan" : "Letzte zehn Nächte des Ramadan",
                day % 2 == 1 ? "Eine der ungeraden Nächte: die Nacht der Bestimmung (Lailat al-Qadr) wird hier gesucht." : "Die letzten zehn Nächte: viel beten, Koran lesen und Bittgebete sprechen.", "nacht", "97:1");
            if (month == 10 && day == 1) Add("eid-fitr", "Zuckerfest (Eid al-Fitr)", "Festgebet am Morgen. Das Fasten ist an diesem Tag verboten.", "fest", "2:185");
            if (month == 10 && day is >= 2 and <= 7) Add("shawwal-six", "Sechs Tage Schawwal", "Sechs Tage im Schawwal fasten, nach dem Ramadan, ist empfohlen.", "fasten");
            if (month == 12 && day is >= 1 and <= 9) Add("dhul-hijjah", "Die ersten Tage von Dhu l-Hiddscha", "Die besten Tage des Jahres: viel Gutes tun, Dhikr und Fasten.", "info", "89:2");
            if (month == 12 && day == 9) Add("arafah", "Tag von Arafat", "Für alle, die nicht auf der Pilgerfahrt sind, ist das Fasten empfohlen.", "fasten", "5:3");
            if (month == 12 && day == 10) Add("eid-adha", "Opferfest (Eid al-Adha)", "Festgebet am Morgen. Das Fasten ist an diesem Tag verboten.", "fest", "108:2");
            if (month == 12 && day is >= 11 and <= 13) Add("tashriq", "Tage des Taschrik", "Tage des Essens und Gedenkens Allahs. Fasten ist nicht erlaubt.", "info");
        }
        return list;
    }

    /// <summary>An Festtagen und an den Tagen des Taschrik ist Fasten verboten; dort entfallen die Fastenempfehlungen.</summary>
    static bool IsNoFastDay(int month, int day) => (month == 10 && day == 1) || (month == 12 && day is >= 10 and <= 13);

    static readonly string[] Months =
        ["Muharram", "Safar", "Rabi I", "Rabi II", "Dschumada I", "Dschumada II", "Radschab", "Schaban", "Ramadan", "Schawwal", "Dhu l-Qada", "Dhu l-Hiddscha"];
    static string Month(int m) => Months[m - 1];
}
