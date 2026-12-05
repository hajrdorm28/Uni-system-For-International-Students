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
public class StaffServicesController(AppDbContext db) : ControllerBase
{
    static ServiceDefinitionDto ToDto(ServiceDefinition d, int started) =>
        new(d.Id, d.Key, d.Name, d.NameAr, d.Description, d.DescriptionAr, d.DefaultAmount, d.IsActive, d.IsSystem, d.SortOrder, started);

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
        return defs.Select(d => ToDto(d, started.GetValueOrDefault(d.Key))).ToList();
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
        return ToDto(d, (await StartedCounts()).GetValueOrDefault(d.Key));
    }

    /// <summary>Only services nobody has used yet can be deleted; otherwise switch them off so history is kept.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var d = await db.ServiceDefinitions.FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        if (d.IsSystem) throw ApiException.Conflict("system_service", "Built-in services cannot be deleted. Switch it off instead.");
        if (await db.ServiceRecords.AnyAsync(r => r.ServiceKey == d.Key) || await db.Payments.AnyAsync(p => p.ServiceKey == d.Key))
            throw ApiException.Conflict("service_in_use", "Students have already used this service. Switch it off instead of deleting it.");
        db.ServiceDefinitions.Remove(d);
        await db.SaveChangesAsync();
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
