using IsusApi.Data;
using IsusApi.Dtos;
using IsusApi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace IsusApi.Services;

/// <summary>Login, lockout, change/forgot/reset password for both roles. Each role has its own lookup, so a student can never sign in as staff.</summary>
public class AccountService(AppDbContext db, IPasswordHasher<User> hasher, TokenService tokens, IEmailSender email, IConfiguration cfg)
{
    const int MaxFailures = 5;                       // same rule as the frontend lockout (5 fails -> 5 minutes)
    static readonly TimeSpan LockFor = TimeSpan.FromMinutes(5);
    static readonly TimeSpan ResetLife = TimeSpan.FromMinutes(30);
    static readonly User Dummy = new() { Username = "dummy" };
    static readonly string DummyHash = new PasswordHasher<User>().HashPassword(Dummy, "dummy-password-for-timing");

    public string Hash(User u, string password) => hasher.HashPassword(u, password);

    Task<User?> Find(Role role, string identifier)
    {
        if (role == Role.Staff)
        {
            var name = identifier.Trim().ToLower();
            return db.Users.FirstOrDefaultAsync(u => u.Role == Role.Staff && u.Username.ToLower() == name);
        }
        var id = Mapping.Normalize(identifier);
        return db.Users.FirstOrDefaultAsync(u => u.Role == Role.Student &&
            (u.Student!.Passport == id || u.Student.StudentNo == id || u.Username.ToUpper() == id));
    }

    public async Task<LoginResponse> LoginAsync(Role role, LoginRequest req)
    {
        var user = await Find(role, req.Identifier);
        if (user == null)
        {
            hasher.VerifyHashedPassword(Dummy, DummyHash, req.Password);      // keep timing similar
            throw ApiException.Unauthorized("invalid_credentials", "Invalid credentials.");
        }
        if (user.LockoutEnd > DateTime.UtcNow)
        {
            var mins = (int)Math.Ceiling((user.LockoutEnd.Value - DateTime.UtcNow).TotalMinutes);
            throw new ApiException(429, "account_locked", $"Too many failed attempts. Try again in {mins} minute(s).");
        }

        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password);
        if (result == PasswordVerificationResult.Failed)
        {
            user.FailedLogins++;
            if (user.FailedLogins >= MaxFailures) { user.LockoutEnd = DateTime.UtcNow + LockFor; user.FailedLogins = 0; }
            await db.SaveChangesAsync();
            throw ApiException.Unauthorized("invalid_credentials", "Invalid credentials.");
        }

        user.FailedLogins = 0; user.LockoutEnd = null;
        if (result == PasswordVerificationResult.SuccessRehashNeeded) user.PasswordHash = hasher.HashPassword(user, req.Password);
        await db.SaveChangesAsync();

        var (token, exp) = tokens.Create(user);
        return new LoginResponse(token, exp, "Bearer", new UserSummary(user.Id, user.Role == Role.Staff ? "staff" : "student", user.FullName));
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordRequest req)
    {
        var user = await db.Users.FindAsync(userId) ?? throw ApiException.Unauthorized("unauthorized", "Authentication is required.");
        if (hasher.VerifyHashedPassword(user, user.PasswordHash, req.CurrentPassword) == PasswordVerificationResult.Failed)
            throw ApiException.Validation("currentPassword", "Current password is incorrect.");
        user.PasswordHash = hasher.HashPassword(user, req.NewPassword);
        await db.SaveChangesAsync();
    }

    /// <summary>Always completes silently so accounts cannot be probed. Sends the link only when identifier + e-mail match.</summary>
    public async Task ForgotPasswordAsync(Role role, ForgotPasswordRequest req)
    {
        var user = await Find(role, req.Identifier);
        if (user == null || !string.Equals(user.Email, req.Email.Trim(), StringComparison.OrdinalIgnoreCase)) return;

        var old = await db.PasswordResets.Where(r => r.UserId == user.Id && r.UsedAt == null).ToListAsync();
        db.PasswordResets.RemoveRange(old);
        var (token, hash) = Tokens.NewResetToken();
        db.PasswordResets.Add(new PasswordReset { UserId = user.Id, TokenHash = hash, ExpiresAt = DateTime.UtcNow + ResetLife });
        await db.SaveChangesAsync();

        var link = $"{cfg["Frontend:BaseUrl"]?.TrimEnd('/')}/reset.html?token={token}";
        try
        {
            await email.SendAsync(user.Email, "Reset your password",
                $"Use this link to choose a new password (valid for 30 minutes, one use only):\n{link}\n\nIf you did not ask for this, ignore this e-mail.");
        }
        catch { /* never reveal delivery problems to the caller */ }
    }

    async Task<PasswordReset?> FindReset(string token)
    {
        var hash = Tokens.Hash(token);
        return await db.PasswordResets.Include(r => r.User)
            .FirstOrDefaultAsync(r => r.TokenHash == hash && r.UsedAt == null && r.ExpiresAt > DateTime.UtcNow);
    }

    /// <summary>Returns "student"/"staff" for a valid token, otherwise null (reset.html uses it to pick the sign-in link).</summary>
    public async Task<string?> ValidateResetAsync(string token)
    {
        var r = await FindReset(token);
        return r == null ? null : r.User.Role == Role.Staff ? "staff" : "student";
    }

    public async Task<string> ResetPasswordAsync(ResetPasswordRequest req)
    {
        var r = await FindReset(req.Token) ?? throw ApiException.BadRequest("invalid_token", "This reset link is invalid or has expired.");
        r.User.PasswordHash = hasher.HashPassword(r.User, req.NewPassword);
        r.User.FailedLogins = 0; r.User.LockoutEnd = null;
        r.UsedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return r.User.Role == Role.Staff ? "staff" : "student";
    }
}
