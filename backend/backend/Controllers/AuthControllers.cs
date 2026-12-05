using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace IsusApi.Controllers;

/// <summary>Student entry point. Only student accounts can sign in here.</summary>
[ApiController, AllowAnonymous, EnableRateLimiting("public")]
[Route("api/student/auth")]
public class StudentAuthController(AccountService accounts) : ControllerBase
{
    [HttpPost("login")]
    public Task<LoginResponse> Login(LoginRequest req) => accounts.LoginAsync(Role.Student, req);

    [HttpPost("forgot-password")]
    public async Task<MessageResponse> Forgot(ForgotPasswordRequest req)
    {
        await accounts.ForgotPasswordAsync(Role.Student, req);
        return new MessageResponse("If the details match an account, a reset link has been sent to its e-mail address.");
    }
}

/// <summary>Staff entry point. Only Student Affairs accounts can sign in here.</summary>
[ApiController, AllowAnonymous, EnableRateLimiting("public")]
[Route("api/staff/auth")]
public class StaffAuthController(AccountService accounts) : ControllerBase
{
    [HttpPost("login")]
    public Task<LoginResponse> Login(LoginRequest req) => accounts.LoginAsync(Role.Staff, req);

    [HttpPost("forgot-password")]
    public async Task<MessageResponse> Forgot(ForgotPasswordRequest req)
    {
        await accounts.ForgotPasswordAsync(Role.Staff, req);
        return new MessageResponse("If the details match an account, a reset link has been sent to its e-mail address.");
    }
}

/// <summary>Shared by both roles: the emailed link carries a single-use token.</summary>
[ApiController, AllowAnonymous, EnableRateLimiting("public")]
[Route("api/auth/reset-password")]
public class PasswordResetController(AccountService accounts) : ControllerBase
{
    [HttpPost("validate")]
    public async Task<object> Validate(ResetTokenRequest req)
    {
        var role = await accounts.ValidateResetAsync(req.Token);
        return new { valid = role != null, role };
    }

    [HttpPost]
    public async Task<object> Reset(ResetPasswordRequest req)
    {
        var role = await accounts.ResetPasswordAsync(req);
        return new { message = "Password updated.", role };
    }
}

/// <summary>Home page contact form (public).</summary>
[ApiController, AllowAnonymous, EnableRateLimiting("public")]
[Route("api/contact")]
public class ContactController(AppDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Send(ContactRequest req)
    {
        db.ContactMessages.Add(new ContactMessage { Name = req.Name.Trim(), Email = req.Email.Trim(), Subject = req.Subject.Trim(), Message = req.Message.Trim() });
        await db.SaveChangesAsync();
        return StatusCode(201, new MessageResponse("Message received."));
    }
}
