using System.Text.Json;
using IsusApi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Data;

/// <summary>Loads the provided database export (SeedData/*.json) into an empty database. Development only (Seed:Enabled).</summary>
public static class Seeder
{
    // students.json has no faculty column; the dashboard groups by faculty, so map the known programs.
    static readonly Dictionary<string, string> FacultyOf = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Computer Science"] = "Faculty of Computers & Information",
        ["Engineering"] = "Faculty of Engineering",
        ["Architecture"] = "Faculty of Engineering",
        ["Medicine"] = "Faculty of Medicine",
        ["Pharmacy"] = "Faculty of Pharmacy",
        ["Dentistry"] = "Faculty of Dentistry",
        ["Business Administration"] = "Faculty of Commerce",
    };

    static List<JsonElement> Read(string name)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "SeedData", name);
        return File.Exists(path) ? JsonSerializer.Deserialize<List<JsonElement>>(File.ReadAllText(path)) ?? new() : new();
    }
    static string? Str(JsonElement e, string p) => e.TryGetProperty(p, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    static decimal Num(JsonElement e, string p) => e.TryGetProperty(p, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDecimal() : 0;
    static DateTime Date(JsonElement e, string p) => DateTime.TryParse(Str(e, p), null, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d) ? d : DateTime.UtcNow;
    static ServiceStatus Status(string? s) => s switch
    {
        "pending" => ServiceStatus.Pending,
        "approved" or "completed" => ServiceStatus.Completed,
        "rejected" => ServiceStatus.Rejected,
        _ => ServiceStatus.NotStarted
    };

    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var hasher = new PasswordHasher<User>();

        // users.json: entries without a "role" are not accounts (the file contains one stray fee record) and are skipped.
        var n = 0;
        foreach (var u in Read("users.json").Where(x => Str(x, "role") == "STAFF"))
        {
            var user = new User { Username = Str(u, "username")!.ToLower(), FullName = Str(u, "fullName")!, Email = Str(u, "email")!, Role = Role.Staff };
            user.PasswordHash = hasher.HashPassword(user, Str(u, "password")!);
            db.Staff.Add(new Staff { User = user, StaffNo = $"SA-{++n:000}", Department = "Student Affairs — International Students" });
        }

        var byNo = new Dictionary<string, Student>();
        foreach (var s in Read("students.json"))
        {
            var user = new User { Username = Str(s, "username")!, FullName = Str(s, "fullName")!, Email = Str(s, "email")!, Phone = Str(s, "phone"), Role = Role.Student };
            user.PasswordHash = hasher.HashPassword(user, Str(s, "password")!);
            var program = Str(s, "program") ?? "";
            var fees = s.GetProperty("fees");
            var st = new Student
            {
                User = user,
                StudentNo = Str(s, "id")!,
                Passport = Str(s, "passportNumber")!.Replace(" ", "").ToUpperInvariant(),
                Nationality = Str(s, "nationality") ?? "",
                Dob = DateOnly.Parse(Str(s, "dob")!),
                Program = program,
                Faculty = FacultyOf.GetValueOrDefault(program, ""),
                EnrollmentFee = Num(fees, "enrollment"),
                BookFee = Num(fees, "book"),
                ResidencyFee = Num(fees, "residency")
            };
            foreach (var prop in s.GetProperty("services").EnumerateObject())
            {
                var v = prop.Value;
                var rec = new ServiceRecord { ServiceKey = prop.Name, Status = Status(Str(v, "status")), Reason = Str(v, "reason") ?? "", UpdatedAt = v.TryGetProperty("updatedAt", out var u) && u.ValueKind == JsonValueKind.String ? Date(v, "updatedAt") : null };
                if (v.TryGetProperty("doc", out var doc) && doc.ValueKind == JsonValueKind.Object)
                    rec.Documents.Add(new Document { Student = st, FileName = Str(doc, "name") ?? "file", ContentType = Str(doc, "type") ?? "application/octet-stream", Size = (long)Num(doc, "size"), UploadedAt = Date(doc, "uploadedAt") });
                st.Services.Add(rec);
            }
            db.Students.Add(st);
            byNo[st.StudentNo] = st;
        }

        foreach (var f in Read("fees.json"))
            if (byNo.TryGetValue(Str(f, "studentId") ?? "", out var st))
            {
                var fee = new Fee { Student = st, Name = Str(f, "name")!, Amount = Num(f, "amount"), Status = Status(Str(f, "status")), Reason = Str(f, "reason") ?? "", CreatedAt = Date(f, "createdAt") };
                if (f.TryGetProperty("doc", out var doc) && doc.ValueKind == JsonValueKind.Object)
                    fee.Documents.Add(new Document { Student = st, FileName = Str(doc, "name") ?? "file", ContentType = Str(doc, "type") ?? "application/octet-stream", Size = (long)Num(doc, "size"), UploadedAt = Date(doc, "uploadedAt") });
                db.Fees.Add(fee);
            }

        foreach (var x in Read("notifications.json"))
            if (byNo.TryGetValue(Str(x, "userId") ?? "", out var st))
            {
                // The database stores one "msg"; the frontend shows subject + body, so split at the first sentence.
                var msg = Str(x, "msg") ?? "";
                var cut = msg.IndexOf(". ", StringComparison.Ordinal);
                db.Notifications.Add(new Notification
                {
                    Student = st,
                    Subject = (cut > 0 ? msg[..cut] : msg).TrimEnd('.'),
                    Body = cut > 0 ? msg[(cut + 2)..] : "",
                    EmailSent = x.TryGetProperty("email", out var e) && e.ValueKind == JsonValueKind.True,
                    IsRead = x.TryGetProperty("read", out var r) && r.ValueKind == JsonValueKind.True,
                    CreatedAt = Date(x, "createdAt")
                });
            }

        foreach (var t in Read("print_templates.json"))
        {
            var tpl = new PrintTemplate
            {
                Code = Str(t, "code")!,
                Name = Str(t, "name")!,
                Description = Str(t, "description") ?? "",
                PaymentPurpose = Str(t, "payment_purpose") ?? "",
                BodyHtml = Str(t, "body_html") ?? "",
                Version = t.TryGetProperty("version", out var ver) ? ver.GetInt32() : 1,
                IsActive = !t.TryGetProperty("is_active", out var act) || act.ValueKind != JsonValueKind.False
            };
            if (t.TryGetProperty("fields", out var fields))
                foreach (var f in fields.EnumerateArray())
                    tpl.Fields.Add(new TemplateField
                    {
                        PlaceholderKey = Str(f, "placeholder_key")!,
                        SourceEntity = Str(f, "source_entity") ?? "",
                        SourceColumn = Str(f, "source_column") ?? "",
                        FormatString = Str(f, "format_string"),
                        DefaultValue = Str(f, "default_value"),
                        IsRequired = f.TryGetProperty("is_required", out var req) && req.ValueKind == JsonValueKind.True
                    });
            db.PrintTemplates.Add(tpl);
        }

        await db.SaveChangesAsync();
    }
}
