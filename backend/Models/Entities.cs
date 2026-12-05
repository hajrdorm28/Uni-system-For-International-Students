namespace IsusApi.Models;

public enum Role { Student, Staff }

/// <summary>Serialised as not_started / pending / completed / rejected (see Program.cs).</summary>
public enum ServiceStatus { NotStarted, Pending, Completed, Rejected }

public static class ServiceKeys
{
    public const string Medical = "medical", Enrollment = "enrollment", Book = "book", Residency = "residency", Additional = "additional";
    /// <summary>The four fixed services every student has (matches students.services in the database).</summary>
    public static readonly string[] Base = { Medical, Enrollment, Book, Residency };
    public static bool IsValid(string? k) => k != null && (k == Additional || Base.Contains(k));
}

/// <summary>users collection: login account for both Student and Staff.</summary>
public class User
{
    public int Id { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string? Phone { get; set; }
    public Role Role { get; set; }
    public int FailedLogins { get; set; }
    public DateTime? LockoutEnd { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Student? Student { get; set; }
    public Staff? Staff { get; set; }
}

/// <summary>students collection (1:1 with User, same primary key).</summary>
public class Student
{
    public int Id { get; set; }                 // = User.Id
    public string StudentNo { get; set; } = ""; // students.id in the database, e.g. "2026001"
    public string Passport { get; set; } = "";  // normalised: no spaces, upper case
    public string Nationality { get; set; } = "";
    public DateOnly Dob { get; set; }
    public string Faculty { get; set; } = "";   // used by the dashboard for group audiences
    public string Program { get; set; } = "";
    public decimal EnrollmentFee { get; set; }  // students.fees.enrollment
    public decimal BookFee { get; set; }        // students.fees.book
    public decimal ResidencyFee { get; set; }   // students.fees.residency

    public User User { get; set; } = null!;
    public List<ServiceRecord> Services { get; set; } = new();
    public List<Fee> Fees { get; set; } = new();
    public List<Payment> Payments { get; set; } = new();
}

public class Staff
{
    public int Id { get; set; }                 // = User.Id
    public string StaffNo { get; set; } = "";
    public string Department { get; set; } = "Student Affairs";
    public User User { get; set; } = null!;
}

/// <summary>students.services.{medical|enrollment|book|residency}: status, reason, updatedAt.</summary>
public class ServiceRecord
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string ServiceKey { get; set; } = "";
    public ServiceStatus Status { get; set; } = ServiceStatus.NotStarted;
    public string Reason { get; set; } = "";
    public DateTime? UpdatedAt { get; set; }

    public Student Student { get; set; } = null!;
    public List<Document> Documents { get; set; } = new();
}

/// <summary>
/// services collection: the catalogue staff manage from the dashboard. The four built-in services (IsSystem) keep their keys;
/// staff can rename, re-price, switch off and add more. DefaultAmount 0 = no fee. For enrollment/book/residency the amount
/// actually charged is still stored per student (Student.EnrollmentFee ...); DefaultAmount is what new students start with.
/// </summary>
public class ServiceDefinition
{
    public int Id { get; set; }
    public string Key { get; set; } = "";          // medical | enrollment | book | residency | custom-...
    public string Name { get; set; } = "";
    public string NameAr { get; set; } = "";
    public string Description { get; set; } = "";
    public string DescriptionAr { get; set; } = "";
    public decimal DefaultAmount { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsSystem { get; set; }
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// payments ledger: one row each time staff approve a paid service / fee. The amount is a snapshot, so changing a
/// service's price later never rewrites what a student has already paid.
/// </summary>
public class Payment
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string ServiceKey { get; set; } = "";
    public int? FeeId { get; set; }                 // set for additional fees
    public string Label { get; set; } = "";         // service / fee name at the time of payment
    public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
    public int? DocumentId { get; set; }            // the approved receipt
    public int? ApprovedByUserId { get; set; }
    public Student Student { get; set; } = null!;
}

/// <summary>fees collection: additional fees added by staff (same status workflow as a service).</summary>
public class Fee
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string Name { get; set; } = "";
    public decimal Amount { get; set; }
    public DateOnly? Due { get; set; }
    public ServiceStatus Status { get; set; } = ServiceStatus.NotStarted;
    public string Reason { get; set; } = "";
    public DateTime? UpdatedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Student Student { get; set; } = null!;
    public List<Document> Documents { get; set; } = new();
}

/// <summary>An uploaded signed paper / receipt (the "doc" object in the database). Belongs to a ServiceRecord OR a Fee.</summary>
public class Document
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int? ServiceRecordId { get; set; }
    public int? FeeId { get; set; }
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long Size { get; set; }
    public string? StoredName { get; set; }     // file name on disk; null for seeded rows that have no file
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public Student? Student { get; set; }
    public ServiceRecord? ServiceRecord { get; set; }
    public Fee? Fee { get; set; }
}

/// <summary>notifications collection (what the student sees, and what was e-mailed).</summary>
public class Notification
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string Subject { get; set; } = "";
    public string Body { get; set; } = "";
    public string Kind { get; set; } = "info";  // info | meeting | announcement | fee | document
    public bool EmailSent { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public Student Student { get; set; } = null!;
}

/// <summary>meetings collection. Audience: "student" | "all" | "faculty:{name}". Group meetings have StudentId = null.</summary>
public class Meeting
{
    public int Id { get; set; }
    public int? StudentId { get; set; }
    public string Audience { get; set; } = "student";
    public int Recipients { get; set; }
    public DateOnly Date { get; set; }
    public string Time { get; set; } = "";      // HH:mm
    public string Place { get; set; } = "";
    public string Note { get; set; } = "";
    public int CreatedByUserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public Student? Student { get; set; }
}

public class Announcement
{
    public int Id { get; set; }
    public string Subject { get; set; } = "";
    public string Body { get; set; } = "";
    public string Audience { get; set; } = "all";
    public int Count { get; set; }
    public string CreatedByName { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Single-use password reset token. Only the SHA-256 hash is stored.</summary>
public class PasswordReset
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public User User { get; set; } = null!;
}

/// <summary>Home page contact form.</summary>
public class ContactMessage
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string Subject { get; set; } = "";
    public string Message { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>print_templates collection.</summary>
public class PrintTemplate
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string PaymentPurpose { get; set; } = "";
    public string BodyHtml { get; set; } = "";
    public int Version { get; set; } = 1;
    public bool IsActive { get; set; } = true;
    public List<TemplateField> Fields { get; set; } = new();
}

/// <summary>print_templates.fields[]: maps a {{placeholder}} to a column.</summary>
public class TemplateField
{
    public int Id { get; set; }
    public int TemplateId { get; set; }
    public string PlaceholderKey { get; set; } = "";
    public string SourceEntity { get; set; } = "";
    public string SourceColumn { get; set; } = "";
    public string? FormatString { get; set; }
    public string? DefaultValue { get; set; }
    public bool IsRequired { get; set; }
}

/// <summary>print_logs collection.</summary>
public class PrintLog
{
    public long Id { get; set; }
    public string ReferenceNo { get; set; } = "";
    public int StudentId { get; set; }
    public int TemplateId { get; set; }
    public int TemplateVersion { get; set; }
    public int RequestedByUserId { get; set; }
    public string Status { get; set; } = "success";   // success | failed
    public string? ErrorMessage { get; set; }
    public DateTime PrintedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// A Word (.docx) print format that staff uploaded for one service. When a student prints that service the file is
/// filled with the student's name, the service amount, etc. ({{student_name}}, {{amount}} ...). One row per service key.
/// </summary>
public class ServiceTemplate
{
    public int Id { get; set; }
    public string ServiceKey { get; set; } = "";
    public string FileName { get; set; } = "";      // the name staff uploaded, shown in the dashboard
    public string StoredName { get; set; } = "";    // server-generated name on disk
    public long Size { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
    public int? UploadedByUserId { get; set; }
}
