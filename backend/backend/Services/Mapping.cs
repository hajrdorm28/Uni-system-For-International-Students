using IsusApi.Dtos;
using IsusApi.Models;

namespace IsusApi.Services;

/// <summary>Builds the service rows / totals the frontend shows (same rules as the old mock serviceRows/progressOf/feeTotals).</summary>
public static class Mapping
{
    public static StudentDto ToDto(this Student s) => new(s.Id, s.StudentNo, s.User.FullName, s.User.Email, s.User.Phone, s.Nationality,
        s.Passport, s.Dob, s.Faculty, s.Program, s.EnrollmentFee, s.BookFee, s.ResidencyFee);

    public static StaffDto ToDto(this Staff s) => new(s.Id, s.StaffNo, s.User.FullName, s.User.Email, s.User.Phone, s.Department);

    static UploadDto? Latest(IEnumerable<Document> docs)
    {
        var d = docs.OrderByDescending(x => x.Id).FirstOrDefault();
        return d == null ? null : new UploadDto(d.Id, d.FileName, d.ContentType, d.Size, d.UploadedAt);
    }

    /// <summary>What this student is charged for a service: per-student for enrollment/book/residency, the catalogue amount otherwise.</summary>
    public static decimal ServiceAmount(Student s, string key, IReadOnlyList<ServiceDefinition> defs) => key switch
    {
        ServiceKeys.Enrollment => s.EnrollmentFee,
        ServiceKeys.Book => s.BookFee,
        ServiceKeys.Residency => s.ResidencyFee,
        _ => defs.FirstOrDefault(d => d.Key == key)?.DefaultAmount ?? 0m
    };

    /// <summary>
    /// Student must be loaded with Services(.Documents) and Fees(.Documents) when uploads are needed.
    /// A service that staff switched off is hidden, unless the student already started it.
    /// </summary>
    public static List<ServiceRowDto> Rows(Student s, IReadOnlyList<ServiceDefinition> defs, ISet<string>? templateKeys = null)
    {
        var rows = new List<ServiceRowDto>();
        foreach (var d in defs.OrderBy(x => x.SortOrder).ThenBy(x => x.Id))
        {
            var rec = s.Services.FirstOrDefault(x => x.ServiceKey == d.Key);
            var status = rec?.Status ?? ServiceStatus.NotStarted;
            if (!d.IsActive && status == ServiceStatus.NotStarted) continue;
            rows.Add(new ServiceRowDto(d.Key, null, d.Name, ServiceAmount(s, d.Key, defs), status,
                rec is { Status: ServiceStatus.Rejected } ? rec.Reason : null, null, rec == null ? null : Latest(rec.Documents),
                d.NameAr, d.Description, d.DescriptionAr, templateKeys?.Contains(d.Key) == true));
        }
        foreach (var f in s.Fees.OrderBy(x => x.Id))
            rows.Add(new ServiceRowDto(ServiceKeys.Additional, f.Id, f.Name, f.Amount, f.Status,
                f.Status == ServiceStatus.Rejected ? f.Reason : null, f.Due, Latest(f.Documents)));
        return rows;
    }

    public static ProgressDto Progress(List<ServiceRowDto> rows)
    {
        var done = rows.Count(r => r.Status == ServiceStatus.Completed);
        return new ProgressDto(done, rows.Count, rows.Count == 0 ? 0 : (int)Math.Round(done * 100.0 / rows.Count, MidpointRounding.AwayFromZero));
    }

    /// <summary>Paid = what the student actually paid (the payments ledger). Unpaid = current price of everything not completed yet.</summary>
    public static FeeTotalsDto Totals(List<ServiceRowDto> rows, IEnumerable<Payment> payments)
    {
        var paid = payments.Sum(p => p.Amount);
        var unpaid = rows.Where(r => r.Status != ServiceStatus.Completed).Sum(r => r.Amount);
        return new FeeTotalsDto(paid + unpaid, paid, unpaid);
    }

    public static string Label(string key, string? feeName, IReadOnlyList<ServiceDefinition> defs) =>
        key == ServiceKeys.Additional ? feeName ?? "Additional fee" : defs.FirstOrDefault(d => d.Key == key)?.Name ?? key;

    public static string Normalize(string? v) => new string((v ?? "").Where(c => !char.IsWhiteSpace(c)).ToArray()).ToUpperInvariant();
    public static string Digits(DateOnly d) => d.ToString("yyyyMMdd");
}

