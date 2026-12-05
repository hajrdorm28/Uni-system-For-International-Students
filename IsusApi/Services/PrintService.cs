using System.Globalization;
using System.Security.Cryptography;
using System.Text.Encodings.Web;
using IsusApi.Data;
using IsusApi.Models;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Services;

/// <summary>Fills a print_templates.body_html using its fields mapping and writes a print_logs row.</summary>
public class PrintService(AppDbContext db)
{
    public async Task<(string Ref, int Version, string Html)> RenderAsync(string code, int studentId, int userId)
    {
        var t = await db.PrintTemplates.Include(x => x.Fields).FirstOrDefaultAsync(x => x.Code == code && x.IsActive)
                ?? throw ApiException.NotFound("Template not found.");
        var s = await db.Students.Include(x => x.User).FirstAsync(x => x.Id == studentId);
        var log = new PrintLog
        {
            ReferenceNo = $"PRN-{DateTime.UtcNow:yyyyMMdd}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}",
            StudentId = s.Id,
            TemplateId = t.Id,
            TemplateVersion = t.Version,
            RequestedByUserId = userId
        };

        var html = t.BodyHtml;
        foreach (var f in t.Fields)
        {
            var raw = Resolve(s, f);
            if (string.IsNullOrEmpty(raw)) raw = f.DefaultValue;
            if (string.IsNullOrEmpty(raw) && f.IsRequired)
            {
                log.Status = "failed"; log.ErrorMessage = $"Missing value for {f.PlaceholderKey}";
                db.PrintLogs.Add(log); await db.SaveChangesAsync();
                throw new ApiException(422, "template_missing_value", "The document could not be generated because some data is missing.");
            }
            html = html.Replace(f.PlaceholderKey, HtmlEncoder.Default.Encode(raw ?? ""));   // values are HTML-encoded
        }
        db.PrintLogs.Add(log);
        await db.SaveChangesAsync();
        return (log.ReferenceNo, t.Version, html);
    }

    static string? Resolve(Student s, TemplateField f)
    {
        object? v = (f.SourceEntity.ToUpperInvariant(), f.SourceColumn.ToLowerInvariant()) switch
        {
            ("STUDENT", "full_name") or ("USER", "full_name") => s.User.FullName,
            ("USER", "email") => s.User.Email,
            ("STUDENT", "program") => s.Program,
            ("STUDENT", "faculty") => s.Faculty,
            ("STUDENT", "nationality") => s.Nationality,
            ("STUDENT", "passport_number") => s.Passport,
            ("STUDENT", "date_of_birth") => s.Dob,
            ("STUDENT", "student_no") => s.StudentNo,
            _ => null
        };
        return v is IFormattable fmt && f.FormatString != null ? fmt.ToString(f.FormatString, CultureInfo.InvariantCulture) : v?.ToString();
    }
}
