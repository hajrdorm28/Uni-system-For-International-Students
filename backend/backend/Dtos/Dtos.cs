using System.ComponentModel.DataAnnotations;
using IsusApi.Models;

namespace IsusApi.Dtos;

// ---------- Auth ----------
public class LoginRequest
{
    /// <summary>Student: passport number (or student number / username). Staff: username.</summary>
    [Required, StringLength(64)] public string Identifier { get; set; } = "";
    [Required, StringLength(128)] public string Password { get; set; } = "";
}

public class ForgotPasswordRequest
{
    [Required, StringLength(64)] public string Identifier { get; set; } = "";
    [Required, EmailAddress, StringLength(254)] public string Email { get; set; } = "";
}

public class ResetTokenRequest
{
    [Required, StringLength(200)] public string Token { get; set; } = "";
}

public class ResetPasswordRequest
{
    [Required, StringLength(200)] public string Token { get; set; } = "";
    [Required, StringLength(128, MinimumLength = 8)] public string NewPassword { get; set; } = "";
    [Required, Compare(nameof(NewPassword))] public string ConfirmPassword { get; set; } = "";
}

public class ChangePasswordRequest
{
    [Required, StringLength(128)] public string CurrentPassword { get; set; } = "";
    [Required, StringLength(128, MinimumLength = 8)] public string NewPassword { get; set; } = "";
    [Required, Compare(nameof(NewPassword))] public string ConfirmPassword { get; set; } = "";
}

public record LoginResponse(string Token, DateTime ExpiresAt, string TokenType, UserSummary User);
public record UserSummary(int Id, string Role, string FullName);
public record MessageResponse(string Message);

// ---------- Profile ----------
public record StudentDto(int Id, string StudentNo, string FullName, string Email, string? Phone, string Nationality,
    string Passport, DateOnly Dob, string Faculty, string Program, decimal EnrollmentFee, decimal BookFee, decimal ResidencyFee);

public record StaffDto(int Id, string StaffNo, string FullName, string Email, string? Phone, string Department);

// ---------- Services ----------
public record UploadDto(int Id, string FileName, string ContentType, long Size, DateTime Date);

public record ServiceRowDto(string Key, int? FeeId, string? Label, decimal Amount, ServiceStatus Status,
    string? Reason, DateOnly? Due, UploadDto? Upload, string? LabelAr = null, string? Description = null, string? DescriptionAr = null, bool HasTemplate = false);

public record ProgressDto(int Done, int Total, int Pct);
public record FeeTotalsDto(decimal Total, decimal Paid, decimal Unpaid);

public record StudentServicesResponse(List<ServiceRowDto> Services, ProgressDto Progress, FeeTotalsDto Fees);

// ---------- Notifications ----------
public record NotificationDto(int Id, string Subject, string Body, DateTime Time, bool IsRead);
public record NotificationsResponse(int Unread, List<NotificationDto> Items);

// ---------- Staff: students ----------
public class StudentUpsertRequest
{
    [Required, StringLength(120)] public string FullName { get; set; } = "";
    [Required, EmailAddress, StringLength(254)] public string Email { get; set; } = "";
    [StringLength(32)] public string? Phone { get; set; }
    [StringLength(64)] public string? Nationality { get; set; }
    [Required, StringLength(20, MinimumLength = 5)] public string Passport { get; set; } = "";
    [Required] public DateOnly? Dob { get; set; }
    [StringLength(120)] public string? Faculty { get; set; }
    [StringLength(120)] public string? Program { get; set; }
    [Range(0, 1_000_000)] public decimal? EnrollmentFee { get; set; }
    [Range(0, 1_000_000)] public decimal? BookFee { get; set; }
    [Range(0, 1_000_000)] public decimal? ResidencyFee { get; set; }
}

public record StudentListItemDto(StudentDto Student, ProgressDto Progress, int PendingCount, FeeTotalsDto Fees,
    DateTime RegisteredAt = default, DateTime? LastPaymentAt = null);
public record StudentDetailsDto(StudentDto Student, List<ServiceRowDto> Services, ProgressDto Progress, FeeTotalsDto Fees);
public record CreatedStudentDto(StudentDto Student, string FirstLoginPasscode);
public record BulkResultDto(int Created, int Skipped, List<CreatedStudentDto> Students);

public class AddFeeRequest
{
    [Required, StringLength(120)] public string Name { get; set; } = "";
    [Range(0.01, 1_000_000)] public decimal Amount { get; set; }
    public DateOnly? Due { get; set; }
}

// ---------- Staff: documents ----------
public record ReviewItemDto(int DocumentId, int StudentId, string StudentNo, string StudentName, string ServiceKey, int? FeeId,
    string Label, string FileName, DateTime Date, ServiceStatus Status, string? Note, string? LabelAr = null);

public class DecisionRequest
{
    public bool Approve { get; set; }
    [StringLength(500)] public string? Note { get; set; }
}

// ---------- Staff: meetings / announcements ----------
public class MeetingRequest
{
    /// <summary>"student", "all" or "faculty:{name}".</summary>
    [Required, RegularExpression(@"^(student|all|faculty:.+)$")] public string Audience { get; set; } = "student";
    public int? StudentId { get; set; }
    [Required] public DateOnly? Date { get; set; }
    [Required, RegularExpression(@"^([01]\d|2[0-3]):[0-5]\d$")] public string Time { get; set; } = "";
    [Required, StringLength(200)] public string Place { get; set; } = "";
    [StringLength(500)] public string? Note { get; set; }
}

public record MeetingDto(int Id, int? StudentId, string? StudentName, string Audience, int Recipients, DateOnly Date, string Time, string Place, string Note);

public class AnnouncementRequest
{
    [Required, RegularExpression(@"^(student|all|faculty:.+)$")] public string Audience { get; set; } = "all";
    public int? StudentId { get; set; }
    [Required, StringLength(120)] public string Subject { get; set; } = "";
    [Required, StringLength(1000)] public string Body { get; set; } = "";
}

public record AnnouncementDto(int Id, string Subject, string Body, string Audience, int Count, DateTime Time, string By);
public record EmailLogDto(int Id, string Subject, string To, DateTime Time, string Kind, bool EmailSent);

// ---------- Staff: reports ----------
public record FeeReportRowDto(int StudentId, string StudentNo, string FullName, decimal Total, decimal Paid, decimal Unpaid,
    DateTime RegisteredAt = default, int PaymentsCount = 0, DateTime? LastPaymentAt = null);

// ---------- Staff: payments history ----------
public record PaymentDto(int Id, string ServiceKey, string Label, decimal Amount, DateTime PaidAt, int? DocumentId);
/// <summary>Everything one student has paid since being registered at the faculty, plus what is still owed.</summary>
public record StudentPaymentsDto(StudentDto Student, DateTime RegisteredAt, FeeTotalsDto Totals, List<PaymentDto> Payments, List<ServiceRowDto> Outstanding);

// ---------- Staff: service catalogue ----------
public record ServiceDefinitionDto(int Id, string Key, string Name, string NameAr, string Description, string DescriptionAr,
    decimal Amount, bool IsActive, bool IsSystem, int SortOrder, int StudentsStarted,
    string? TemplateFileName = null, DateTime? TemplateUploadedAt = null);

/// <summary>Result of uploading a Word format: the service plus which {{placeholders}} the file uses.</summary>
public record TemplateUploadResultDto(ServiceDefinitionDto Service, List<string> Found, List<string> Unknown);

public class ServiceSaveRequest
{
    [Required, StringLength(120)] public string Name { get; set; } = "";
    [StringLength(120)] public string? NameAr { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    [StringLength(1000)] public string? DescriptionAr { get; set; }
    [Range(0, 1_000_000)] public decimal Amount { get; set; }
    public bool IsActive { get; set; } = true;
    /// <summary>Enrollment / book / residency only: also set this amount on every existing student.</summary>
    public bool ApplyToAll { get; set; }
}
public record FeeReportDto(List<FeeReportRowDto> Items, FeeTotalsDto Totals);

// ---------- Public ----------
public class ContactRequest
{
    [Required, StringLength(120)] public string Name { get; set; } = "";
    [Required, EmailAddress, StringLength(254)] public string Email { get; set; } = "";
    [Required, StringLength(150)] public string Subject { get; set; } = "";
    [Required, StringLength(2000)] public string Message { get; set; } = "";
}

// ---------- Upload ----------
public class UploadRequest
{
    [Required] public string ServiceKey { get; set; } = "";
    public int? FeeId { get; set; }
    [Required] public IFormFile File { get; set; } = null!;
}

// ---------- Print ----------
public record PrintTemplateDto(string Code, string Name, string Description, string PaymentPurpose);
public record PrintResultDto(string ReferenceNo, string TemplateCode, int Version, string Html);
