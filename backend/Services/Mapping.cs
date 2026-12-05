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

    /// <summary>Student must be loaded with Services(.Documents) and Fees(.Documents) when uploads are needed.</summary>
    public static List<ServiceRowDto> Rows(Student s)
    {
        var rows = new List<ServiceRowDto>();
        foreach (var key in ServiceKeys.Base)
        {
            var rec = s.Services.FirstOrDefault(x => x.ServiceKey == key);
            var amount = key switch { ServiceKeys.Enrollment => s.EnrollmentFee, ServiceKeys.Book => s.BookFee, ServiceKeys.Residency => s.ResidencyFee, _ => 0m };
            rows.Add(new ServiceRowDto(key, null, null, amount, rec?.Status ?? ServiceStatus.NotStarted,
                rec is { Status: ServiceStatus.Rejected } ? rec.Reason : null, null, rec == null ? null : Latest(rec.Documents)));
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

    public static FeeTotalsDto Totals(List<ServiceRowDto> rows)
    {
        var total = rows.Sum(r => r.Amount);
        var paid = rows.Where(r => r.Status == ServiceStatus.Completed).Sum(r => r.Amount);
        return new FeeTotalsDto(total, paid, total - paid);
    }

    public static string Label(string key, string? name) => key == ServiceKeys.Additional ? name ?? "Additional fee" : key switch
    {
        ServiceKeys.Medical => "Medical Examination",
        ServiceKeys.Enrollment => "Enrollment Fees",
        ServiceKeys.Book => "Book Fees",
        ServiceKeys.Residency => "Residency Fees",
        _ => key
    };

    public static string Normalize(string? v) => new string((v ?? "").Where(c => !char.IsWhiteSpace(c)).ToArray()).ToUpperInvariant();
    public static string Digits(DateOnly d) => d.ToString("yyyyMMdd");
}

