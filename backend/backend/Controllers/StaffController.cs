using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Controllers;

/// <summary>Profile, student records, additional fees and fee reports (Student Affairs only).</summary>
[ApiController, Authorize(Policy = Policies.Staff)]
[Route("api/staff")]
public class StaffController(AppDbContext db, AccountService accounts, Notifier notifier) : ControllerBase
{
    IQueryable<Student> Full() => db.Students.Include(s => s.User)
        .Include(s => s.Services).ThenInclude(r => r.Documents)
        .Include(s => s.Fees).ThenInclude(f => f.Documents)
        .Include(s => s.Payments)
        .AsSplitQuery();

    Task<List<ServiceDefinition>> Defs() => db.ServiceDefinitions.AsNoTracking().OrderBy(d => d.SortOrder).ThenBy(d => d.Id).ToListAsync();

    /// <summary>Starting fees for a new student = the catalogue amounts staff set on the Services page.</summary>
    async Task<Dictionary<string, decimal>> DefaultFees()
    {
        var d = await Defs();
        decimal Of(string k, decimal fallback) => d.FirstOrDefault(x => x.Key == k)?.DefaultAmount ?? fallback;
        return new Dictionary<string, decimal>
        {
            [ServiceKeys.Enrollment] = Of(ServiceKeys.Enrollment, 1200),
            [ServiceKeys.Book] = Of(ServiceKeys.Book, 350),
            [ServiceKeys.Residency] = Of(ServiceKeys.Residency, 600)
        };
    }

    [HttpGet("me")]
    public async Task<StaffDto> Me()
    {
        var s = await db.Staff.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == User.UserId()) ?? throw ApiException.NotFound();
        return s.ToDto();
    }

    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req) { await accounts.ChangePasswordAsync(User.UserId(), req); return NoContent(); }

    // ---------- students ----------
    [HttpGet("students")]
    public async Task<List<StudentListItemDto>> Students([FromQuery] string? search)
    {
        var q = Full();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim().ToLower();
            q = q.Where(s => s.User.FullName.ToLower().Contains(t) || s.StudentNo.ToLower().Contains(t) || s.Passport.ToLower().Contains(t)
                          || s.Nationality.ToLower().Contains(t) || s.Program.ToLower().Contains(t));
        }
        var list = await q.OrderBy(s => s.StudentNo).ToListAsync();
        var defs = await Defs();
        return list.Select(s =>
        {
            var rows = Mapping.Rows(s, defs);
            return new StudentListItemDto(s.ToDto(), Mapping.Progress(rows), rows.Count(r => r.Status == ServiceStatus.Pending), Mapping.Totals(rows, s.Payments),
                s.User.CreatedAt, s.Payments.Count == 0 ? null : s.Payments.Max(p => p.PaidAt));
        }).ToList();
    }

    [HttpGet("students/{id:int}")]
    public async Task<StudentDetailsDto> Student(int id)
    {
        var s = await Full().FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var rows = Mapping.Rows(s, await Defs());
        return new StudentDetailsDto(s.ToDto(), rows, Mapping.Progress(rows), Mapping.Totals(rows, s.Payments));
    }

    /// <summary>Everything this student has paid since they were registered (newest first), plus what is still owed.</summary>
    [HttpGet("students/{id:int}/payments")]
    public async Task<StudentPaymentsDto> StudentPayments(int id)
    {
        var s = await Full().FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var rows = Mapping.Rows(s, await Defs());
        var items = s.Payments.OrderByDescending(p => p.PaidAt).ThenByDescending(p => p.Id)
            .Select(p => new PaymentDto(p.Id, p.ServiceKey, p.Label, p.Amount, p.PaidAt, p.DocumentId)).ToList();
        var owed = rows.Where(r => r.Status != ServiceStatus.Completed && r.Amount > 0).ToList();
        return new StudentPaymentsDto(s.ToDto(), s.User.CreatedAt, Mapping.Totals(rows, s.Payments), items, owed);
    }

    /// <summary>Registers a student. The first-login password is the date of birth as YYYYMMDD (hashed in the database).</summary>
    [HttpPost("students")]
    public async Task<ActionResult<CreatedStudentDto>> Create(StudentUpsertRequest req)
    {
        var passport = Mapping.Normalize(req.Passport);
        if (await db.Students.AnyAsync(s => s.Passport == passport))
            throw ApiException.Conflict("duplicate_student", "A student with this passport number already exists.");

        var student = Add(req, passport, await NextNumber(), await DefaultFees());
        await notifier.NotifyAsync(new[] { student }, "Your student account is ready", AccountReadyBody, "info");
        return StatusCode(201, new CreatedStudentDto(student.ToDto(), Mapping.Digits(student.Dob)));
    }

    /// <summary>Bulk import (the frontend parses the CSV and posts the rows). Duplicate passports are skipped.</summary>
    [HttpPost("students/bulk")]
    public async Task<BulkResultDto> Bulk([FromBody] List<StudentUpsertRequest> items)
    {
        if (items.Count is 0 or > 500) throw ApiException.Validation("items", "Send between 1 and 500 rows.");
        var known = (await db.Students.Select(s => s.Passport).ToListAsync()).ToHashSet();
        var next = await NextNumber();
        var defaults = await DefaultFees();
        var made = new List<Student>();
        foreach (var r in items)
        {
            if (Catalog.Canonical(r.Program) == null) continue;      // not one of the three departments -> skipped
            var passport = Mapping.Normalize(r.Passport);
            if (!known.Add(passport)) continue;
            made.Add(Add(r, passport, next++, defaults));
        }
        if (made.Count > 0) await notifier.NotifyAsync(made, "Your student account is ready", AccountReadyBody, "info");
        return new BulkResultDto(made.Count, items.Count - made.Count, made.Select(m => new CreatedStudentDto(m.ToDto(), Mapping.Digits(m.Dob))).ToList());
    }

    [HttpPut("students/{id:int}")]
    public async Task<StudentDto> Update(int id, StudentUpsertRequest req)
    {
        var s = await db.Students.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var passport = Mapping.Normalize(req.Passport);
        if (await db.Students.AnyAsync(x => x.Id != id && x.Passport == passport))
            throw ApiException.Conflict("duplicate_student", "A student with this passport number already exists.");

        s.User.FullName = req.FullName.Trim(); s.User.Email = req.Email.Trim(); s.User.Phone = req.Phone?.Trim();
        s.Passport = passport; s.Nationality = req.Nationality?.Trim() ?? ""; s.Dob = req.Dob!.Value;
        s.Faculty = Catalog.Faculty; s.Program = Department(req.Program);
        if (req.EnrollmentFee != null) s.EnrollmentFee = req.EnrollmentFee.Value;
        if (req.BookFee != null) s.BookFee = req.BookFee.Value;
        if (req.ResidencyFee != null) s.ResidencyFee = req.ResidencyFee.Value;
        await db.SaveChangesAsync();
        return s.ToDto();
    }

    async Task<long> NextNumber()
    {
        var nos = await db.Students.Select(s => s.StudentNo).ToListAsync();
        var max = nos.Select(n => long.TryParse(n, out var v) ? v : 0).DefaultIfEmpty(0).Max();
        return max == 0 ? 2026001 : max + 1;
    }

    /// <summary>Students belong to one of the faculty's three departments (stored in Student.Program).</summary>
    static string Department(string? value) => Catalog.Canonical(value)
        ?? throw ApiException.Validation("program", "Choose a department: " + string.Join(", ", Catalog.Departments) + ".");

    const string AccountReadyBody = "Sign in with your passport number and your date of birth (YYYYMMDD) for the first login.";

    Student Add(StudentUpsertRequest r, string passport, long number, Dictionary<string, decimal> defaults)
    {
        var no = number.ToString();
        var dob = r.Dob!.Value;
        var user = new User { Username = no, FullName = r.FullName.Trim(), Email = r.Email.Trim(), Phone = r.Phone?.Trim(), Role = Role.Student };
        user.PasswordHash = accounts.Hash(user, Mapping.Digits(dob));
        var s = new Student
        {
            User = user,
            StudentNo = no,
            Passport = passport,
            Nationality = r.Nationality?.Trim() ?? "",
            Dob = dob,
            Faculty = Catalog.Faculty,
            Program = Department(r.Program),
            EnrollmentFee = r.EnrollmentFee ?? defaults[ServiceKeys.Enrollment],
            BookFee = r.BookFee ?? defaults[ServiceKeys.Book],
            ResidencyFee = r.ResidencyFee ?? defaults[ServiceKeys.Residency]
        };
        foreach (var k in ServiceKeys.Base) s.Services.Add(new ServiceRecord { ServiceKey = k });
        db.Students.Add(s);
        return s;
    }

    // ---------- additional fees ----------
    [HttpPost("students/{id:int}/fees")]
    public async Task<ServiceRowDto> AddFee(int id, AddFeeRequest req)
    {
        var s = await db.Students.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id) ?? throw ApiException.NotFound();
        var fee = new Fee { Student = s, Name = req.Name.Trim(), Amount = req.Amount, Due = req.Due };
        db.Fees.Add(fee);
        await notifier.NotifyAsync(new[] { s }, $"New fee added: {fee.Name}",
            $"Amount: ${fee.Amount:0.##}. Please sign in to view and pay it.", "fee");
        return new ServiceRowDto(ServiceKeys.Additional, fee.Id, fee.Name, fee.Amount, fee.Status, null, fee.Due, null);
    }

    // ---------- reports ----------
    [HttpGet("reports/fees")]
    public async Task<FeeReportDto> FeeReport()
    {
        var list = await Full().OrderBy(s => s.StudentNo).ToListAsync();
        var defs = await Defs();
        var items = list.Select(s =>
        {
            var t = Mapping.Totals(Mapping.Rows(s, defs), s.Payments);
            return new FeeReportRowDto(s.Id, s.StudentNo, s.User.FullName, t.Total, t.Paid, t.Unpaid,
                s.User.CreatedAt, s.Payments.Count, s.Payments.Count == 0 ? null : s.Payments.Max(p => p.PaidAt));
        }).ToList();
        return new FeeReportDto(items, new FeeTotalsDto(items.Sum(i => i.Total), items.Sum(i => i.Paid), items.Sum(i => i.Unpaid)));
    }
}
