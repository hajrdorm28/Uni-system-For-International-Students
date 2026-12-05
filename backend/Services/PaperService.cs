using System.Globalization;
using IsusApi.Data;
using IsusApi.Models;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Services;

/// <summary>
/// Builds the printable page of a service from the .docx format staff uploaded for it:
/// every {{placeholder}} is replaced by this student's data and the service's amount.
/// </summary>
public class PaperService(AppDbContext db, FileStore files)
{
    public const string DocxType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    /// <summary>The placeholders staff can type in the Word file (case-insensitive), e.g. {{student_name}} and {{amount}}.</summary>
    public static readonly string[] KnownKeys =
    {
        "student_name", "student_no", "passport", "nationality", "faculty", "program", "email", "date_of_birth",
        "service_name", "service_name_ar", "amount", "amount_words_ar", "currency", "date", "academic_year"
    };
    public static readonly ISet<string> KnownSet = new HashSet<string>(KnownKeys, StringComparer.OrdinalIgnoreCase);

    public static Dictionary<string, string> Values(Student s, ServiceDefinition def, decimal amount) => new(StringComparer.OrdinalIgnoreCase)
    {
        ["student_name"] = s.User.FullName,
        ["student_no"] = s.StudentNo,
        ["passport"] = s.Passport,
        ["nationality"] = s.Nationality,
        ["faculty"] = s.Faculty,
        ["program"] = s.Program,
        ["email"] = s.User.Email,
        ["date_of_birth"] = s.Dob.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
        ["service_name"] = def.Name,
        ["service_name_ar"] = string.IsNullOrWhiteSpace(def.NameAr) ? def.Name : def.NameAr,
        ["amount"] = amount.ToString("N2", CultureInfo.InvariantCulture),
        ["amount_words_ar"] = ArabicNumber.Amount(amount),
        ["currency"] = "USD",
        ["date"] = DateTime.UtcNow.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
        ["academic_year"] = AcademicYear(DateTime.UtcNow)
    };

    /// <summary>Academic year starting in September: Dec 2026 => 2026/2027, May 2027 => 2026/2027.</summary>
    static string AcademicYear(DateTime d)
    {
        var start = d.Month >= 9 ? d.Year : d.Year - 1;
        return $"{start}/{start + 1}";
    }

    /// <summary>The page for one student. 404 "no_template" when staff have not uploaded a Word file for this service.</summary>
    public async Task<(byte[] Bytes, string FileName)> RenderAsync(string serviceKey, int studentId)
    {
        var defs = await db.ServiceDefinitions.AsNoTracking().ToListAsync();
        var def = defs.FirstOrDefault(d => d.Key == serviceKey) ?? throw ApiException.NotFound("Unknown service.");
        var tpl = await db.ServiceTemplates.AsNoTracking().FirstOrDefaultAsync(t => t.ServiceKey == serviceKey);
        if (tpl == null) throw new ApiException(404, "no_template", "No Word format has been uploaded for this service.");
        var s = await db.Students.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == studentId) ?? throw ApiException.NotFound();

        var template = await files.ReadAsync(tpl.StoredName);
        var filled = DocxTemplate.Fill(template, Values(s, def, Mapping.ServiceAmount(s, serviceKey, defs)));
        return (filled, $"{serviceKey}-{s.StudentNo}.docx");
    }

    /// <summary>Staff preview: the same file filled with made-up student data and the service's current amount.</summary>
    public async Task<(byte[] Bytes, string FileName)> RenderSampleAsync(ServiceDefinition def)
    {
        var tpl = await db.ServiceTemplates.AsNoTracking().FirstOrDefaultAsync(t => t.ServiceKey == def.Key);
        if (tpl == null) throw new ApiException(404, "no_template", "No Word format has been uploaded for this service.");
        var s = new Student
        {
            StudentNo = "2026001", Passport = "A1234567", Nationality = "Sample", Faculty = Catalog.Faculty,
            Program = Catalog.Departments[0], Dob = new DateOnly(2002, 1, 1),
            User = new User { FullName = "Sample Student", Email = "student@example.com" }
        };
        var template = await files.ReadAsync(tpl.StoredName);
        return (DocxTemplate.Fill(template, Values(s, def, def.DefaultAmount)), $"{def.Key}-sample.docx");
    }
}
