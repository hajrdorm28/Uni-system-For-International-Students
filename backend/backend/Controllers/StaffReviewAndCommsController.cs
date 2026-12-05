using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Controllers;

/// <summary>Review of uploaded signed papers / receipts (Student Affairs only).</summary>
[ApiController, Authorize(Policy = Policies.Staff)]
[Route("api/staff/documents")]
public class StaffReviewController(AppDbContext db, Notifier notifier, FileStore files) : ControllerBase
{
    /// <summary>Latest upload of every service/fee. status=pending (default) or all. Pending first, newest first.</summary>
    [HttpGet]
    public async Task<List<ReviewItemDto>> List([FromQuery] string status = "pending")
    {
        var docs = await db.Documents.Include(d => d.ServiceRecord).Include(d => d.Fee).ToListAsync();
        var latest = docs.GroupBy(d => (d.ServiceRecordId, d.FeeId)).Select(g => g.OrderByDescending(d => d.Id).First()).ToList();
        var ids = latest.Select(d => d.StudentId).Distinct().ToList();
        var students = await db.Students.Include(s => s.User).Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id);
        var defs = await db.ServiceDefinitions.AsNoTracking().ToListAsync();

        var items = latest.Select(d =>
        {
            var st = d.ServiceRecord?.Status ?? d.Fee!.Status;
            var key = d.ServiceRecord?.ServiceKey ?? ServiceKeys.Additional;
            var reason = d.ServiceRecord?.Reason ?? d.Fee?.Reason;
            var s = students[d.StudentId];
            return new ReviewItemDto(d.Id, s.Id, s.StudentNo, s.User.FullName, key, d.FeeId, Mapping.Label(key, d.Fee?.Name, defs),
                d.FileName, d.UploadedAt, st, st == ServiceStatus.Rejected ? reason : null,
                d.FeeId == null ? defs.FirstOrDefault(x => x.Key == key)?.NameAr : null);
        });
        if (!string.Equals(status, "all", StringComparison.OrdinalIgnoreCase)) items = items.Where(i => i.Status == ServiceStatus.Pending);
        return items.OrderBy(i => i.Status == ServiceStatus.Pending ? 0 : 1).ThenByDescending(i => i.DocumentId).ToList();
    }

    [HttpGet("{id:int}/file")]
    public async Task<IActionResult> DownloadFile(int id) => files.Serve(this, await db.Documents.FirstOrDefaultAsync(d => d.Id == id));

    /// <summary>Approve (status completed) or reject (status rejected, note required). The student is notified by in-app message + e-mail.</summary>
    [HttpPost("{id:int}/decision")]
    public async Task<IActionResult> Decide(int id, DecisionRequest req)
    {
        var d = await db.Documents.Include(x => x.ServiceRecord).Include(x => x.Fee).FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var newer = await db.Documents.AnyAsync(x => x.Id > d.Id && x.ServiceRecordId == d.ServiceRecordId && x.FeeId == d.FeeId);
        var current = d.ServiceRecord?.Status ?? d.Fee!.Status;
        if (newer || current != ServiceStatus.Pending) throw ApiException.Conflict("not_pending", "This document is not waiting for review.");
        var note = req.Note?.Trim() ?? "";
        if (!req.Approve && note.Length == 0) throw ApiException.Validation("note", "A reason is required when rejecting.");

        var status = req.Approve ? ServiceStatus.Completed : ServiceStatus.Rejected;
        var reason = req.Approve ? "" : note;
        if (d.ServiceRecord != null) { d.ServiceRecord.Status = status; d.ServiceRecord.Reason = reason; d.ServiceRecord.UpdatedAt = DateTime.UtcNow; }
        else { d.Fee!.Status = status; d.Fee.Reason = reason; d.Fee.UpdatedAt = DateTime.UtcNow; }

        var student = await db.Students.Include(s => s.User).FirstAsync(s => s.Id == d.StudentId);
        var defs = await db.ServiceDefinitions.AsNoTracking().ToListAsync();
        var key = d.ServiceRecord?.ServiceKey ?? ServiceKeys.Additional;
        var label = Mapping.Label(key, d.Fee?.Name, defs);
        if (req.Approve)
        {
            // Payments ledger: remember what was paid (price at this moment) and when it was approved.
            var amount = d.ServiceRecord != null ? Mapping.ServiceAmount(student, key, defs) : d.Fee!.Amount;
            if (amount > 0)
                db.Payments.Add(new Payment { StudentId = student.Id, ServiceKey = key, FeeId = d.FeeId, Label = label, Amount = amount, PaidAt = DateTime.UtcNow, DocumentId = d.Id, ApprovedByUserId = User.UserId() });
        }
        await notifier.NotifyAsync(new[] { student }, $"Your document was {(req.Approve ? "approved" : "rejected")}: {label}", note, "document");
        return NoContent();
    }
}

/// <summary>Meetings, announcements and the e-mail log (Student Affairs only).</summary>
[ApiController, Authorize(Policy = Policies.Staff)]
[Route("api/staff")]
public class StaffCommsController(AppDbContext db, Notifier notifier) : ControllerBase
{
    async Task<List<Student>> Recipients(string audience, int? studentId)
    {
        var q = db.Students.Include(s => s.User);
        if (audience == "student")
        {
            if (studentId == null) throw ApiException.Validation("studentId", "studentId is required for a single student.");
            var one = await q.FirstOrDefaultAsync(s => s.Id == studentId) ?? throw ApiException.Validation("studentId", "Student not found.");
            return new List<Student> { one };
        }
        var list = audience == "all" ? await q.ToListAsync() : await q.Where(s => s.Faculty == audience.Substring(8)).ToListAsync();
        if (list.Count == 0) throw ApiException.Validation("audience", "No students match this audience.");
        return list;
    }

    // ---------- meetings ----------
    [HttpGet("meetings")]
    public async Task<List<MeetingDto>> Meetings()
    {
        var list = await db.Meetings.Include(m => m.Student).ThenInclude(s => s!.User).ToListAsync();
        return list.OrderByDescending(m => m.Date).ThenByDescending(m => m.Time)
            .Select(m => new MeetingDto(m.Id, m.StudentId, m.Student?.User.FullName, m.Audience, m.Recipients, m.Date, m.Time, m.Place, m.Note)).ToList();
    }

    /// <summary>Schedules a meeting for one student, everyone, or a faculty, and e-mails every recipient.</summary>
    [HttpPost("meetings")]
    public async Task<ActionResult<MeetingDto>> ScheduleMeeting(MeetingRequest req)
    {
        var to = await Recipients(req.Audience, req.StudentId);
        var m = new Meeting
        {
            StudentId = req.Audience == "student" ? to[0].Id : null,
            Audience = req.Audience,
            Recipients = to.Count,
            Date = req.Date!.Value,
            Time = req.Time,
            Place = req.Place.Trim(),
            Note = req.Note?.Trim() ?? "",
            CreatedByUserId = User.UserId()
        };
        db.Meetings.Add(m);
        var text = $"{m.Date:yyyy-MM-dd} at {m.Time} — {m.Place}" + (m.Note.Length > 0 ? ". " + m.Note : "");
        await notifier.NotifyAsync(to, "Meeting scheduled with Student Affairs", text, "meeting");
        return StatusCode(201, new MeetingDto(m.Id, m.StudentId, req.Audience == "student" ? to[0].User.FullName : null, m.Audience, m.Recipients, m.Date, m.Time, m.Place, m.Note));
    }

    // ---------- announcements ----------
    [HttpGet("announcements")]
    public async Task<List<AnnouncementDto>> Announcements() =>
        await db.Announcements.OrderByDescending(a => a.Id).Select(a => new AnnouncementDto(a.Id, a.Subject, a.Body, a.Audience, a.Count, a.CreatedAt, a.CreatedByName)).ToListAsync();

    [HttpPost("announcements")]
    public async Task<ActionResult<AnnouncementDto>> Announce(AnnouncementRequest req)
    {
        var to = await Recipients(req.Audience, req.StudentId);
        var a = new Announcement
        {
            Subject = req.Subject.Trim(),
            Body = req.Body.Trim(),
            Audience = req.Audience,
            Count = to.Count,
            CreatedByName = User.FindFirst("name")?.Value ?? "Student Affairs"
        };
        db.Announcements.Add(a);
        await notifier.NotifyAsync(to, a.Subject, a.Body, "announcement");
        return StatusCode(201, new AnnouncementDto(a.Id, a.Subject, a.Body, a.Audience, a.Count, a.CreatedAt, a.CreatedByName));
    }

    /// <summary>Most recent e-mails sent to students (dashboard "email log").</summary>
    [HttpGet("notifications/log")]
    public async Task<List<EmailLogDto>> Log([FromQuery] int limit = 8)
    {
        limit = Math.Clamp(limit, 1, 100);
        return await db.Notifications.OrderByDescending(n => n.Id).Take(limit)
            .Select(n => new EmailLogDto(n.Id, n.Subject, n.Student.User.Email, n.CreatedAt, n.Kind, n.EmailSent)).ToListAsync();
    }
}
