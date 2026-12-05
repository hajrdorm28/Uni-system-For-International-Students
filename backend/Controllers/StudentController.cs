using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Controllers;

[ApiController, Authorize(Policy = Policies.Student)]
[Route("api/student")]
public class StudentController(AppDbContext db, AccountService accounts, PrintService print, FileStore files, PaperService papers) : ControllerBase
{
    const long MaxBytes = 5 * 1024 * 1024;                       // same limit as the frontend

    IQueryable<Student> Full() => db.Students.Include(s => s.User)
        .Include(s => s.Services).ThenInclude(r => r.Documents)
        .Include(s => s.Fees).ThenInclude(f => f.Documents)
        .Include(s => s.Payments);

    Task<List<ServiceDefinition>> Defs() => db.ServiceDefinitions.AsNoTracking().OrderBy(d => d.SortOrder).ThenBy(d => d.Id).ToListAsync();

    /// <summary>Services that have a Word print format uploaded by staff.</summary>
    async Task<HashSet<string>> TemplateKeys() => (await db.ServiceTemplates.AsNoTracking().Select(t => t.ServiceKey).ToListAsync()).ToHashSet();

    [HttpGet("me")]
    public async Task<StudentDto> Me()
    {
        var s = await db.Students.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == User.UserId()) ?? throw ApiException.NotFound();
        return s.ToDto();
    }

    [HttpGet("services")]
    public async Task<StudentServicesResponse> Services()
    {
        var s = await Full().AsSplitQuery().FirstOrDefaultAsync(x => x.Id == User.UserId()) ?? throw ApiException.NotFound();
        var rows = Mapping.Rows(s, await Defs(), await TemplateKeys());
        return new StudentServicesResponse(rows, Mapping.Progress(rows), Mapping.Totals(rows, s.Payments));
    }

    /// <summary>
    /// The page to print for a service: the Word file staff uploaded, filled with this student's name, the service amount, etc.
    /// 404 with code "no_template" when staff have not uploaded a format for it (the website then uses its built-in page).
    /// </summary>
    [HttpGet("services/{key}/paper")]
    public async Task<IActionResult> Paper(string key)
    {
        var (bytes, name) = await papers.RenderAsync(key, User.UserId());
        return File(bytes, PaperService.DocxType, name);
    }

    /// <summary>Upload the signed paper / payment receipt (multipart/form-data). PDF, PNG or JPEG up to 5 MB.</summary>
    [HttpPost("documents")]
    [RequestSizeLimit(MaxBytes + 64 * 1024)]
    public async Task<ServiceRowDto> Upload([FromForm] UploadRequest req)
    {
        var me = User.UserId();
        var isAdditional = req.ServiceKey == ServiceKeys.Additional;
        var def = isAdditional ? null : await db.ServiceDefinitions.AsNoTracking().FirstOrDefaultAsync(d => d.Key == req.ServiceKey);
        if (!isAdditional && def == null) throw ApiException.Validation("serviceKey", "Unknown service.");

        ServiceRecord? rec = null; Fee? fee = null;
        if (req.ServiceKey == ServiceKeys.Additional)
        {
            if (req.FeeId == null) throw ApiException.Validation("feeId", "feeId is required for additional fees.");
            fee = await db.Fees.FirstOrDefaultAsync(f => f.Id == req.FeeId && f.StudentId == me) ?? throw ApiException.NotFound();
        }
        else
        {
            if (req.FeeId != null) throw ApiException.Validation("feeId", "feeId is only for additional fees.");
            rec = await db.ServiceRecords.FirstOrDefaultAsync(r => r.StudentId == me && r.ServiceKey == req.ServiceKey);
            if (rec == null)
            {
                if (!def!.IsActive) throw ApiException.Validation("serviceKey", "This service is not available right now.");
                rec = new ServiceRecord { StudentId = me, ServiceKey = req.ServiceKey };
                db.ServiceRecords.Add(rec);
            }
        }
        var status = rec?.Status ?? fee!.Status;
        if (status is ServiceStatus.Pending or ServiceStatus.Completed)
            throw ApiException.Conflict("locked", "This item is already waiting for review or completed.");

        var file = req.File;
        if (file.Length == 0 || file.Length > MaxBytes) throw ApiException.Validation("file", "File must be between 1 byte and 5 MB.");
        var head = new byte[8];
        await using (var rs = file.OpenReadStream()) { _ = await rs.ReadAtLeastAsync(head, head.Length, throwOnEndOfStream: false); }
        var (type, ext) = Sniff(head) ?? throw ApiException.Validation("file", "Only PDF, PNG or JPEG files are accepted.");

        var stored = await files.SaveAsync(file, ext);

        var name = Path.GetFileName(file.FileName);
        if (name.Length > 150) name = name[^150..];
        db.Documents.Add(new Document { StudentId = me, ServiceRecord = rec, Fee = fee, FileName = name, ContentType = type, Size = file.Length, StoredName = stored });
        if (rec != null) { rec.Status = ServiceStatus.Pending; rec.Reason = ""; rec.UpdatedAt = DateTime.UtcNow; }
        else { fee!.Status = ServiceStatus.Pending; fee.Reason = ""; fee.UpdatedAt = DateTime.UtcNow; }
        await db.SaveChangesAsync();

        var s = await Full().AsSplitQuery().FirstAsync(x => x.Id == me);
        return Mapping.Rows(s, await Defs(), await TemplateKeys()).First(r => r.Key == req.ServiceKey && r.FeeId == req.FeeId);
    }

    /// <summary>The student's own uploaded file.</summary>
    [HttpGet("documents/{id:int}/file")]
    public async Task<IActionResult> DownloadFile(int id)
    {
        var d = await db.Documents.FirstOrDefaultAsync(x => x.Id == id && x.StudentId == User.UserId());
        return files.Serve(this, d);
    }

    static (string Type, string Ext)? Sniff(byte[] h)
    {
        if (h[0] == 0x25 && h[1] == 0x50 && h[2] == 0x44 && h[3] == 0x46) return ("application/pdf", ".pdf");
        if (h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47) return ("image/png", ".png");
        if (h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return ("image/jpeg", ".jpg");
        return null;
    }

    // ----- notifications -----
    [HttpGet("notifications")]
    public async Task<NotificationsResponse> Notifications()
    {
        var items = await db.Notifications.Where(n => n.StudentId == User.UserId()).OrderByDescending(n => n.Id).ToListAsync();
        return new NotificationsResponse(items.Count(n => !n.IsRead), items.Select(n => new NotificationDto(n.Id, n.Subject, n.Body, n.CreatedAt, n.IsRead)).ToList());
    }

    [HttpPost("notifications/read-all")]
    public async Task<IActionResult> ReadAll()
    {
        await db.Notifications.Where(n => n.StudentId == User.UserId() && !n.IsRead).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return NoContent();
    }

    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req) { await accounts.ChangePasswordAsync(User.UserId(), req); return NoContent(); }

    // ----- server-side printable papers (print_templates) -----
    [HttpGet("print-templates")]
    public async Task<List<PrintTemplateDto>> Templates() =>
        await db.PrintTemplates.Where(t => t.IsActive).OrderBy(t => t.Name).Select(t => new PrintTemplateDto(t.Code, t.Name, t.Description, t.PaymentPurpose)).ToListAsync();

    [HttpPost("print-templates/{code}/render")]
    public async Task<PrintResultDto> Render(string code)
    {
        var (reference, version, html) = await print.RenderAsync(code, User.UserId(), User.UserId());
        return new PrintResultDto(reference, code, version, html);
    }
}
