using IsusApi.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace IsusApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Staff> Staff => Set<Staff>();
    public DbSet<ServiceRecord> ServiceRecords => Set<ServiceRecord>();
    public DbSet<Fee> Fees => Set<Fee>();
    public DbSet<ServiceDefinition> ServiceDefinitions => Set<ServiceDefinition>();
    public DbSet<ServiceTemplate> ServiceTemplates => Set<ServiceTemplate>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Document> Documents => Set<Document>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<Meeting> Meetings => Set<Meeting>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<PasswordReset> PasswordResets => Set<PasswordReset>();
    public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
    public DbSet<PrintTemplate> PrintTemplates => Set<PrintTemplate>();
    public DbSet<TemplateField> TemplateFields => Set<TemplateField>();
    public DbSet<PrintLog> PrintLogs => Set<PrintLog>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.Email);
            e.Property(x => x.Username).HasMaxLength(64);
            e.Property(x => x.Email).HasMaxLength(254);
            e.Property(x => x.Role).HasConversion<string>().HasMaxLength(16);
            e.HasOne(x => x.Student).WithOne(x => x.User).HasForeignKey<Student>(x => x.Id);
            e.HasOne(x => x.Staff).WithOne(x => x.User).HasForeignKey<Staff>(x => x.Id);
        });

        b.Entity<Student>(e =>
        {
            e.HasIndex(x => x.StudentNo).IsUnique();
            e.HasIndex(x => x.Passport).IsUnique();
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.EnrollmentFee).HasPrecision(12, 2);
            e.Property(x => x.BookFee).HasPrecision(12, 2);
            e.Property(x => x.ResidencyFee).HasPrecision(12, 2);
        });
        b.Entity<Staff>().Property(x => x.Id).ValueGeneratedNever();

        b.Entity<ServiceRecord>(e =>
        {
            e.HasIndex(x => new { x.StudentId, x.ServiceKey }).IsUnique();
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
            e.HasOne(x => x.Student).WithMany(x => x.Services).HasForeignKey(x => x.StudentId);
        });

        b.Entity<ServiceDefinition>(e =>
        {
            e.HasIndex(x => x.Key).IsUnique();
            e.Property(x => x.Key).HasMaxLength(64);
            e.Property(x => x.DefaultAmount).HasPrecision(12, 2);
        });

        b.Entity<Payment>(e =>
        {
            e.Property(x => x.Amount).HasPrecision(12, 2);
            e.HasIndex(x => new { x.StudentId, x.PaidAt });
            e.HasOne(x => x.Student).WithMany(x => x.Payments).HasForeignKey(x => x.StudentId);
        });

        b.Entity<Fee>(e =>
        {
            e.Property(x => x.Amount).HasPrecision(12, 2);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
            e.HasOne(x => x.Student).WithMany(x => x.Fees).HasForeignKey(x => x.StudentId);
        });

        b.Entity<Document>(e =>
        {
            e.HasOne(x => x.ServiceRecord).WithMany(x => x.Documents).HasForeignKey(x => x.ServiceRecordId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Fee).WithMany(x => x.Documents).HasForeignKey(x => x.FeeId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Notification>(e =>
        {
            e.HasIndex(x => new { x.StudentId, x.CreatedAt });
            e.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId);
        });

        b.Entity<Meeting>(e => e.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.SetNull));

        b.Entity<PasswordReset>(e =>
        {
            e.HasIndex(x => x.TokenHash).IsUnique();
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId);
        });

        b.Entity<ServiceTemplate>(e =>
        {
            e.HasIndex(x => x.ServiceKey).IsUnique();
            e.Property(x => x.ServiceKey).HasMaxLength(64);
            e.Property(x => x.FileName).HasMaxLength(200);
        });

        b.Entity<PrintTemplate>(e =>
        {
            e.HasIndex(x => x.Code).IsUnique();
            e.HasMany(x => x.Fields).WithOne().HasForeignKey(x => x.TemplateId);
        });

        b.Entity<PrintLog>(e => e.HasIndex(x => x.ReferenceNo).IsUnique());

        // Every DateTime in this app is UTC. PostgreSQL (timestamptz) rejects other kinds, and SQLite hands back "Unspecified",
        // so normalise both directions once, here.
        var utc = new ValueConverter<DateTime, DateTime>(
            v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
            v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        var utcOrNull = new ValueConverter<DateTime?, DateTime?>(
            v => v.HasValue && v.Value.Kind != DateTimeKind.Utc ? v.Value.ToUniversalTime() : v,
            v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);
        foreach (var entity in b.Model.GetEntityTypes())
            foreach (var prop in entity.GetProperties())
            {
                if (prop.ClrType == typeof(DateTime)) prop.SetValueConverter(utc);
                else if (prop.ClrType == typeof(DateTime?)) prop.SetValueConverter(utcOrNull);
            }
    }
}
