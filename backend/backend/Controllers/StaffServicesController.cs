using System.Text.RegularExpressions;
using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Controllers;

/// <summary>The service catalogue: staff rename / re-price / switch off services and add new ones (Student Affairs only).</summary>
[ApiController, Authorize(Policy = Policies.Staff)]
[Route("api/staff/services")]
public class StaffServicesController(AppDbContext db, FileStore files, PaperService papers) : ControllerBase
{
    const long MaxTemplateBytes = 5 * 1024 * 1024;

    static ServiceDefinitionDto ToDto(ServiceDefinition d, int started, ServiceTemplate? tpl = null) =>
        new(d.Id, d.Key, d.Name, d.NameAr, d.Description, d.DescriptionAr, d.DefaultAmount, d.IsActive, d.IsSystem, d.SortOrder, started,
            tpl?.FileName, tpl?.UploadedAt);

    Task<ServiceTemplate?> TemplateOf(string key) => db.ServiceTemplates.FirstOrDefaultAsync(t => t.ServiceKey == key);

    async Task<Dictionary<string, int>> StartedCounts()
    {
        var rows = await db.ServiceRecords.Where(r => r.Status != ServiceStatus.NotStarted)
            .GroupBy(r => r.ServiceKey).Select(g => new { Key = g.Key, N = g.Count() }).ToListAsync();
        return rows.ToDictionary(x => x.Key, x => x.N);
    }

    [HttpGet]
    public async Task<List<ServiceDefinitionDto>> List()
    {
        var started = await StartedCounts();
        var defs = await db.ServiceDefinitions.OrderBy(d => d.SortOrder).ThenBy(d => d.Id).ToListAsync();
        var tpls = await db.ServiceTemplates.AsNoTracking().ToDictionaryAsync(t => t.ServiceKey);
        return defs.Select(d => ToDto(d, started.GetValueOrDefault(d.Key), tpls.GetValueOrDefault(d.Key))).ToList();
    }

    [HttpPost]
    public async Task<ActionResult<ServiceDefinitionDto>> Create(ServiceSaveRequest req)
    {
        var name = req.Name.Trim();
        if (name.Length == 0) throw ApiException.Validation("name", "Name is required.");
        if (await NameTaken(name, null)) throw ApiException.Conflict("duplicate_service", "A service with this name already exists.");

        var max = (await db.ServiceDefinitions.Select(d => (int?)d.SortOrder).MaxAsync()) ?? 0;
        var d = new ServiceDefinition
        {
            Key = await NewKey(name),
            Name = name,
            NameAr = req.NameAr?.Trim() ?? "",
            Description = req.Description?.Trim() ?? "",
            DescriptionAr = req.DescriptionAr?.Trim() ?? "",
            DefaultAmount = req.Amount,
            IsActive = req.IsActive,
            IsSystem = false,
            SortOrder = max + 1
        };
        db.ServiceDefinitions.Add(d);
        await db.SaveChangesAsync();
        return StatusCode(201, ToDto(d, 0));
    }

    [HttpPut("{id:int}")]
    public async Task<ServiceDefinitionDto> Update(int id, ServiceSaveRequest req)
    {
        var d = await db.ServiceDefinitions.FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var name = req.Name.Trim();
        if (name.Length == 0) throw ApiException.Validation("name", "Name is required.");
        if (await NameTaken(name, id)) throw ApiException.Conflict("duplicate_service", "A service with this name already exists.");

        d.Name = name;
        d.NameAr = req.NameAr?.Trim() ?? "";
        d.Description = req.Description?.Trim() ?? "";
        d.DescriptionAr = req.DescriptionAr?.Trim() ?? "";
        d.DefaultAmount = req.Amount;
        d.IsActive = req.IsActive;

        // Enrollment / book / residency are charged per student: optionally push the new amount to everyone.
        if (req.ApplyToAll && d.Key is ServiceKeys.Enrollment or ServiceKeys.Book or ServiceKeys.Residency)
        {
            foreach (var s in await db.Students.ToListAsync())
            {
                if (d.Key == ServiceKeys.Enrollment) s.EnrollmentFee = req.Amount;
                else if (d.Key == ServiceKeys.Book) s.BookFee = req.Amount;
                else s.ResidencyFee = req.Amount;
            }
        }
        await db.SaveChangesAsync();
        return ToDto(d, (await StartedCounts()).GetValueOrDefault(d.Key), await TemplateOf(d.Key));
    }

    /// <summary>Only services nobody has used yet can be deleted; otherwise switch them off so history is kept.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var d = await db.ServiceDefinitions.FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        if (d.IsSystem) throw ApiException.Conflict("system_service", "Built-in services cannot be deleted. Switch it off instead.");
        if (await db.ServiceRecords.AnyAsync(r => r.ServiceKey == d.Key) || await db.Payments.AnyAsync(p => p.ServiceKey == d.Key))
            throw ApiException.Conflict("service_in_use", "Students have already used this service. Switch it off instead of deleting it.");
        var tpl = await TemplateOf(d.Key);
        if (tpl != null) db.ServiceTemplates.Remove(tpl);
        db.ServiceDefinitions.Remove(d);
        await db.SaveChangesAsync();
        files.Delete(tpl?.StoredName);
        return NoContent();
    }

    // ----- Word (.docx) print format of a service -----

    /// <summary>
    /// Upload the Word file that is the page students print for this service. Use placeholders such as {{student_name}}
    /// and {{amount}} where the student's data and the service fee must appear. Uploading again replaces the file.
    /// </summary>
    [HttpPost("{id:int}/template")]
    [RequestSizeLimit(MaxTemplateBytes + 64 * 1024)]
    public async Task<TemplateUploadResultDto> UploadTemplate(int id, [FromForm] IFormFile file)
    {
        var d = await db.ServiceDefinitions.FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        if (file == null || file.Length == 0 || file.Length > MaxTemplateBytes) throw ApiException.Validation("file", "File must be between 1 byte and 5 MB.");
        if (!Path.GetExtension(file.FileName).Equals(".docx", StringComparison.OrdinalIgnoreCase))
            throw ApiException.Validation("file", "Please upload a Word .docx file (in Word: File > Save As > Word Document).");

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        var data = ms.ToArray();
        if (!DocxTemplate.LooksLikeDocx(data)) throw ApiException.Validation("file", "This is not a valid Word .docx file.");

        List<string> found, unknown;
        try { (found, unknown) = DocxTemplate.Inspect(data, PaperService.KnownSet); }
        catch (Exception ex) when (ex is System.IO.InvalidDataException or System.Xml.XmlException)
        { throw ApiException.Validation("file", "The Word file could not be read. Open it in Word and save it again."); }

        var stored = await files.SaveBytesAsync(data, ".docx");
        var name = Path.GetFileName(file.FileName);
        if (name.Length > 150) name = name[^150..];

        var tpl = await TemplateOf(d.Key);
        var oldStored = tpl?.StoredName;
        if (tpl == null) { tpl = new ServiceTemplate { ServiceKey = d.Key }; db.ServiceTemplates.Add(tpl); }
        tpl.FileName = name; tpl.StoredName = stored; tpl.Size = data.Length; tpl.UploadedAt = DateTime.UtcNow; tpl.UploadedByUserId = User.UserId();
        await db.SaveChangesAsync();
        files.Delete(oldStored);

        return new TemplateUploadResultDto(ToDto(d, (await StartedCounts()).GetValueOrDefault(d.Key), tpl), found, unknown);
    }

    /// <summary>Download the Word file exactly as it was uploaded (to edit it and upload again).</summary>
    [HttpGet("{id:int}/template")]
    public async Task<IActionResult> DownloadTemplate(int id)
    {
        var d = await db.ServiceDefinitions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var tpl = await TemplateOf(d.Key) ?? throw new ApiException(404, "no_template", "No Word format has been uploaded for this service.");
        return File(await files.ReadAsync(tpl.StoredName), PaperService.DocxType, tpl.FileName);
    }

    /// <summary>Preview: the Word file filled with a made-up student and this service's current fee.</summary>
    [HttpGet("{id:int}/template/sample")]
    public async Task<IActionResult> SampleTemplate(int id)
    {
        var d = await db.ServiceDefinitions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var (bytes, name) = await papers.RenderSampleAsync(d);
        return File(bytes, PaperService.DocxType, name);
    }

    [HttpDelete("{id:int}/template")]
    public async Task<IActionResult> DeleteTemplate(int id)
    {
        var d = await db.ServiceDefinitions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var tpl = await TemplateOf(d.Key);
        if (tpl == null) return NoContent();
        db.ServiceTemplates.Remove(tpl);
        await db.SaveChangesAsync();
        files.Delete(tpl.StoredName);
        return NoContent();
    }

    async Task<bool> NameTaken(string name, int? exceptId)
    {
        var lower = name.ToLower();
        return await db.ServiceDefinitions.AnyAsync(d => d.Id != exceptId && d.Name.ToLower() == lower);
    }

    /// <summary>URL-safe unique key such as "custom-lab-test" (the key is used in links and never changes).</summary>
    async Task<string> NewKey(string name)
    {
        var slug = new string(name.ToLowerInvariant().Select(c => c is >= 'a' and <= 'z' or >= '0' and <= '9' ? c : '-').ToArray());
        slug = Regex.Replace(slug, "-+", "-").Trim('-');
        if (slug.Length > 40) slug = slug[..40].Trim('-');
        var baseKey = slug.Length == 0 ? "custom" : "custom-" + slug;
        var key = baseKey;
        for (var i = 2; await db.ServiceDefinitions.AnyAsync(d => d.Key == key); i++) key = baseKey + "-" + i;
        return key;
    }
}
