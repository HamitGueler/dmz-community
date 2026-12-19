using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<Reaction> Reactions => Set<Reaction>();
    public DbSet<Donation> Donations => Set<Donation>();
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<PushDevice> Devices => Set<PushDevice>();
    public DbSet<StoredImage> Images => Set<StoredImage>();
    public DbSet<ErrorEntry> Errors => Set<ErrorEntry>();
    public DbSet<UsageCount> Usage => Set<UsageCount>();
    public DbSet<SupportPledge> SupportPledges => Set<SupportPledge>();
    public DbSet<Poll> Polls => Set<Poll>();
    public DbSet<PollOption> PollOptions => Set<PollOption>();
    public DbSet<PollVote> PollVotes => Set<PollVote>();
    public DbSet<Challenge> Challenges => Set<Challenge>();
    public DbSet<ChallengeEntry> ChallengeEntries => Set<ChallengeEntry>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // Version ist Konflikt-Token (README, Abschnitt 12): Zwei gleichzeitige Änderungen derselben Fassung
        // können nicht beide gespeichert werden; die zweite endet als 409 (ErrorLogHandler).
        b.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Email).HasMaxLength(256);
            e.Property(u => u.DisplayName).HasMaxLength(120);
            e.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
            e.Property(u => u.Status).HasConversion<string>().HasMaxLength(20);
        });
        b.Entity<Post>(e =>
        {
            e.Property(p => p.Title).HasMaxLength(200);
            e.Property(p => p.Body).HasMaxLength(4000);
            e.Property(p => p.Details).HasMaxLength(8000);
            e.Property(p => p.LinksJson).HasMaxLength(4000);
            e.Property(p => p.YoutubeId).HasMaxLength(11);
            e.Property(p => p.Place).HasMaxLength(200);
            e.Property(p => p.Category).HasMaxLength(60);
            e.Property(p => p.Kind).HasConversion<string>().HasMaxLength(20);
            e.Property(p => p.Visibility).HasConversion<string>().HasMaxLength(20);
            e.Property(p => p.Version).IsConcurrencyToken();
            e.HasIndex(p => p.PublishedAt);
            e.HasIndex(p => p.StartsAt);
        });
        b.Entity<Reaction>(e =>
        {
            e.Property(r => r.Actor).HasMaxLength(80);
            e.HasKey(r => new { r.PostId, r.Actor });
            e.HasOne<Post>().WithMany().HasForeignKey(r => r.PostId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Donation>(e =>
        {
            e.Property(d => d.Note).HasMaxLength(200);
            e.HasIndex(d => d.CampaignId);
            e.HasOne<Campaign>().WithMany().HasForeignKey(d => d.CampaignId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Campaign>(e =>
        {
            e.Property(c => c.Title).HasMaxLength(200);
            e.Property(c => c.Description).HasMaxLength(2000);
            e.Property(c => c.Details).HasMaxLength(8000);
            e.Property(c => c.LinksJson).HasMaxLength(4000);
            e.Property(c => c.YoutubeId).HasMaxLength(11);
            e.Property(c => c.Version).IsConcurrencyToken();
            e.HasIndex(c => c.PublishedAt);
        });
        b.Entity<Poll>(e =>
        {
            e.Property(x => x.Question).HasMaxLength(200);
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.Visibility).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Version).IsConcurrencyToken();
            e.HasIndex(x => x.PublishedAt);
            e.HasMany(x => x.Options).WithOne().HasForeignKey(o => o.PollId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<PollOption>(e => e.Property(o => o.Text).HasMaxLength(120));
        b.Entity<PollVote>(e =>
        {
            e.HasKey(v => new { v.OptionId, v.UserId });
            e.HasIndex(v => new { v.PollId, v.UserId });
            // Nur ein Löschpfad (über die Antwort), sonst lehnt SQL Server mehrere Cascade-Pfade ab.
            e.HasOne<PollOption>().WithMany().HasForeignKey(v => v.OptionId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Challenge>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(120);
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.Unit).HasMaxLength(30);
            e.Property(x => x.Visibility).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Version).IsConcurrencyToken();
            e.HasIndex(x => x.PublishedAt);
        });
        b.Entity<ChallengeEntry>(e =>
        {
            e.HasIndex(x => new { x.ChallengeId, x.UserId });
            e.HasOne<Challenge>().WithMany().HasForeignKey(x => x.ChallengeId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<StoredImage>(e => e.Property(i => i.ContentType).HasMaxLength(40));
        b.Entity<ErrorEntry>(e =>
        {
            e.Property(x => x.Source).HasMaxLength(10);
            e.Property(x => x.Message).HasMaxLength(500);
            e.Property(x => x.Detail).HasMaxLength(4000);
            e.Property(x => x.Where).HasMaxLength(200);
            e.HasIndex(x => x.At);
        });
        b.Entity<UsageCount>(e =>
        {
            e.ToTable("UsageCounts");
            e.HasKey(x => new { x.Day, x.Name, x.Ref });
            e.Property(x => x.Name).HasMaxLength(30);
        });
        b.Entity<SupportPledge>(e =>
        {
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.Source).HasMaxLength(10);
            e.Property(x => x.Via).HasMaxLength(20);
            e.Property(x => x.Label).HasMaxLength(80);
            e.HasIndex(x => x.EndedOn);
            e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.SetNull);
        });
        b.Entity<PushDevice>(e =>
        {
            e.HasIndex(d => d.Token).IsUnique();
            e.Property(d => d.Token).HasMaxLength(200);
        });

        // SQLite (Entwicklung und Tests) kann DateTimeOffset nicht sortieren; dort als Ticks speichern.
        if (Database.IsSqlite())
        {
            var toBinary = new Microsoft.EntityFrameworkCore.Storage.ValueConversion.DateTimeOffsetToBinaryConverter();
            foreach (var prop in b.Model.GetEntityTypes().SelectMany(t => t.GetProperties())
                         .Where(p => p.ClrType == typeof(DateTimeOffset) || p.ClrType == typeof(DateTimeOffset?)))
                prop.SetValueConverter(toBinary);
        }
    }
}
