using System.Globalization;

namespace DMZ.Community.Api.Services;

/// <summary>
/// Gebetszeiten nach dem Verfahren von praytimes.org (Muslim World League: Fadschr 18°, Ischa 17°,
/// Asr einfacher Schatten) für Berlin. Im Sommer, wenn es nachts nicht dunkel genug wird, gilt die
/// winkelbasierte Regel für hohe Breiten. Die Zeiten sind berechnet, nicht amtlich: die Gemeinde
/// sollte sie mit ihrem Plan abgleichen (README, Abschnitt 9).
/// </summary>
public static class PrayerTimes
{
    /// <summary>Standard: Berlin-Mitte. Die App kann einen Bezirk wählen; erlaubt ist nur der Raum Berlin.</summary>
    public const double Latitude = 52.5200, Longitude = 13.4050;
    public static bool IsInBerlinArea(double lat, double lon) => lat is >= 52.3 and <= 52.7 && lon is >= 13.0 and <= 13.8;
    const double FajrAngle = 18, IshaAngle = 17;

    public sealed record Day(string Date, string Hijri, PrayerTime[] Times);
    public sealed record PrayerTime(string Id, string Name, string Arabic, string Time, DateTimeOffset At);

    static readonly TimeZoneInfo Berlin = TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin");

    static readonly string[] HijriMonths =
        ["Muharram", "Safar", "Rabi I", "Rabi II", "Dschumada I", "Dschumada II", "Radschab", "Schaban", "Ramadan", "Schawwal", "Dhu l-Qada", "Dhu l-Hiddscha"];

    public static Day For(DateOnly date, double lat = Latitude, double lon = Longitude)
    {
        var offset = Berlin.GetUtcOffset(date.ToDateTime(new TimeOnly(12, 0))).TotalHours;
        var t = Compute(date, offset, lat, lon);
        PrayerTime P(string id, string name, string ar, double hours)
        {
            var local = date.ToDateTime(TimeOnly.MinValue).AddHours(hours);
            local = new DateTime(local.Year, local.Month, local.Day, local.Hour, local.Minute, 0).AddMinutes(local.Second >= 30 ? 1 : 0);
            var at = new DateTimeOffset(local, TimeSpan.FromHours(offset));
            return new PrayerTime(id, name, ar, local.ToString("HH:mm", CultureInfo.InvariantCulture), at);
        }
        return new Day(date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), Hijri(date), [
            P("fajr", "Fadschr", "الفجر", t.Fajr),
            P("sunrise", "Sonnenaufgang", "الشروق", t.Sunrise),
            P("dhuhr", "Zuhr", "الظهر", t.Dhuhr),
            P("asr", "Asr", "العصر", t.Asr),
            P("maghrib", "Maghrib", "المغرب", t.Maghrib),
            P("isha", "Ischa", "العشاء", t.Isha),
        ]);
    }

    public static string Hijri(DateOnly date)
    {
        var cal = new UmAlQuraCalendar();
        var d = date.ToDateTime(TimeOnly.MinValue);
        return $"{cal.GetDayOfMonth(d)}. {HijriMonths[cal.GetMonth(d) - 1]} {cal.GetYear(d)}";
    }

    public readonly record struct Raw(double Fajr, double Sunrise, double Dhuhr, double Asr, double Maghrib, double Isha);

    // --- Astronomie (praytimes.org) ---
    static double Rad(double d) => d * Math.PI / 180;
    static double Deg(double r) => r * 180 / Math.PI;
    static double Fix(double a, double b) { a -= b * Math.Floor(a / b); return a < 0 ? a + b : a; }

    static double JulianDate(int y, int m, int d)
    {
        if (m <= 2) { y -= 1; m += 12; }
        var a = Math.Floor(y / 100.0);
        var b = 2 - a + Math.Floor(a / 4);
        return Math.Floor(365.25 * (y + 4716)) + Math.Floor(30.6001 * (m + 1)) + d + b - 1524.5;
    }

    static (double decl, double eqt) Sun(double jd)
    {
        var d = jd - 2451545.0;
        var g = Fix(357.529 + 0.98560028 * d, 360);
        var q = Fix(280.459 + 0.98564736 * d, 360);
        var l = Fix(q + 1.915 * Math.Sin(Rad(g)) + 0.020 * Math.Sin(Rad(2 * g)), 360);
        var e = 23.439 - 0.00000036 * d;
        var ra = Deg(Math.Atan2(Math.Cos(Rad(e)) * Math.Sin(Rad(l)), Math.Cos(Rad(l)))) / 15;
        var eqt = q / 15 - Fix(ra, 24);
        var decl = Deg(Math.Asin(Math.Sin(Rad(e)) * Math.Sin(Rad(l))));
        return (decl, eqt);
    }

    static double AngleTime(double angle, double noon, double decl, bool ccw, double lat)
    {
        var cosH = (-Math.Sin(Rad(angle)) - Math.Sin(Rad(decl)) * Math.Sin(Rad(lat))) / (Math.Cos(Rad(decl)) * Math.Cos(Rad(lat)));
        if (cosH is > 1 or < -1) return double.NaN;
        return noon + Deg(Math.Acos(cosH)) / 15 * (ccw ? -1 : 1);
    }

    static double AsrTime(double factor, double noon, double decl, double lat)
    {
        var angle = -Deg(Math.Atan(1 / (factor + Math.Tan(Rad(Math.Abs(lat - decl))))));
        return AngleTime(angle, noon, decl, false, lat);
    }

    public static Raw Compute(DateOnly date, double tz, double lat = Latitude, double lon = Longitude)
    {
        var jd = JulianDate(date.Year, date.Month, date.Day) - lon / (15 * 24);
        double fajr = 5, sunrise = 6, dhuhr = 12, asr = 13, sunset = 18, isha = 18;
        for (var i = 0; i < 2; i++)
        {
            double Tm(double h) => jd + h / 24;
            var (decl, eqt) = Sun(Tm(dhuhr));
            var noon = Fix(12 - eqt, 24);
            dhuhr = noon;
            fajr = AngleTime(FajrAngle, noon, Sun(Tm(fajr)).decl, true, lat);
            sunrise = AngleTime(0.833, noon, Sun(Tm(sunrise)).decl, true, lat);
            asr = AsrTime(1, noon, Sun(Tm(asr)).decl, lat);
            sunset = AngleTime(0.833, noon, Sun(Tm(sunset)).decl, false, lat);
            isha = AngleTime(IshaAngle, noon, Sun(Tm(isha)).decl, false, lat);
        }
        var shift = tz - lon / 15;
        double Shift(double h) => h + shift;
        fajr = Shift(fajr); sunrise = Shift(sunrise); dhuhr = Shift(dhuhr) + 1 / 60.0; asr = Shift(asr); sunset = Shift(sunset); isha = Shift(isha);

        // Hohe Breiten: winkelbasierte Regel, wenn Fadschr/Ischa fehlen oder zu weit von Sonnenauf-/untergang liegen.
        var night = Fix(sunrise - sunset, 24);
        double Portion(double angle) => angle / 60 * night;
        if (double.IsNaN(fajr) || Fix(sunrise - fajr, 24) > Portion(FajrAngle)) fajr = sunrise - Portion(FajrAngle);
        if (double.IsNaN(isha) || Fix(isha - sunset, 24) > Portion(IshaAngle)) isha = sunset + Portion(IshaAngle);
        return new Raw(fajr, sunrise, dhuhr, asr, sunset, isha);
    }
}
