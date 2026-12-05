using System.Text.RegularExpressions;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Data;

/// <summary>
/// The database is created with EnsureCreated, which never adds tables to a database that already exists.
/// This runs after it and (1) creates the new ServiceDefinitions / Payments / ServiceTemplates tables if they are missing,
/// (2) fills the service catalogue with the four built-in services, (3) writes ledger rows for fees that were
/// approved before the ledger existed. Every step is safe to run again.
/// </summary>
public static class SchemaUpgrader
{
    static readonly string[] NewTables = { "ServiceDefinitions", "Payments", "ServiceTemplates" };

    public static async Task CreateMissingTablesAsync(AppDbContext db)
    {
        var missing = new HashSet<string>();
        foreach (var t in NewTables)
            if (!await Exists(db, t)) missing.Add(t);
        if (missing.Count == 0) return;

        // Take only the statements for the missing tables out of EF's own create script (works for SQLite and PostgreSQL).
        var script = db.Database.GenerateCreateScript();
        var head = new Regex("^CREATE\\s+(UNIQUE\\s+)?(TABLE|INDEX)\\s+(IF NOT EXISTS\\s+)?\"([^\"]+)\"(\\s+ON\\s+\"([^\"]+)\")?", RegexOptions.IgnoreCase);
        foreach (var part in Regex.Split(script, ";\\s*\\r?\\n"))
        {
            var stmt = part.Trim();
            var m = head.Match(stmt);
            if (!m.Success) continue;
            var target = m.Groups[2].Value.Equals("TABLE", StringComparison.OrdinalIgnoreCase) ? m.Groups[4].Value : m.Groups[6].Value;
            if (missing.Contains(target)) await db.Database.ExecuteSqlRawAsync(stmt);
        }
    }

    static async Task<bool> Exists(AppDbContext db, string table)
    {
        try { await db.Database.ExecuteSqlRawAsync("SELECT 1 FROM \"" + table + "\" WHERE 1 = 0"); return true; }
        catch { return false; }
    }

    public static async Task SeedCatalogAndLedgerAsync(AppDbContext db)
    {
        if (!await db.ServiceDefinitions.AnyAsync())
        {
            db.ServiceDefinitions.AddRange(
                Builtin(ServiceKeys.Medical, "Medical Examination", "الكشف الطبي", 0m, 1),
                Builtin(ServiceKeys.Enrollment, "Enrollment Fees", "رسوم القيد", 1200m, 2),
                Builtin(ServiceKeys.Book, "Book Fees", "رسوم الكتب", 350m, 3),
                Builtin(ServiceKeys.Residency, "Residency Fees", "رسوم الإقامة", 600m, 4));
            await db.SaveChangesAsync();
        }
        await BackfillPaymentsAsync(db);
    }

    static ServiceDefinition Builtin(string key, string name, string nameAr, decimal amount, int order) =>
        new() { Key = key, Name = name, NameAr = nameAr, DefaultAmount = amount, IsSystem = true, IsActive = true, SortOrder = order };

    static async Task BackfillPaymentsAsync(AppDbContext db)
    {
        var defs = await db.ServiceDefinitions.AsNoTracking().ToListAsync();
        var students = await db.Students.Include(s => s.Services).Include(s => s.Fees).Include(s => s.Payments).AsSplitQuery().ToListAsync();
        var added = false;
        foreach (var s in students)
        {
            foreach (var r in s.Services.Where(x => x.Status == ServiceStatus.Completed))
            {
                if (s.Payments.Any(p => p.FeeId == null && p.ServiceKey == r.ServiceKey)) continue;
                var amount = Mapping.ServiceAmount(s, r.ServiceKey, defs);
                if (amount <= 0) continue;
                db.Payments.Add(new Payment { StudentId = s.Id, ServiceKey = r.ServiceKey, Label = Mapping.Label(r.ServiceKey, null, defs), Amount = amount, PaidAt = r.UpdatedAt ?? DateTime.UtcNow });
                added = true;
            }
            foreach (var f in s.Fees.Where(x => x.Status == ServiceStatus.Completed))
            {
                if (s.Payments.Any(p => p.FeeId == f.Id)) continue;
                if (f.Amount <= 0) continue;
                db.Payments.Add(new Payment { StudentId = s.Id, ServiceKey = ServiceKeys.Additional, FeeId = f.Id, Label = f.Name, Amount = f.Amount, PaidAt = f.UpdatedAt ?? DateTime.UtcNow });
                added = true;
            }
        }
        if (added) await db.SaveChangesAsync();
    }
}
