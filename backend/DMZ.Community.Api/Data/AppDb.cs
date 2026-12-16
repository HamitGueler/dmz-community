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

    protected override void OnModelCreating(ModelBuilder b)
    {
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
            e.HasIndex(c => c.PublishedAt);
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
