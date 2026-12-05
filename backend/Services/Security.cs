using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using IsusApi.Models;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace IsusApi.Services;

public class JwtOptions
{
    public string Issuer { get; set; } = "";
    public string Audience { get; set; } = "";
    public string Key { get; set; } = "";
    public int ExpiryMinutes { get; set; } = 30;
}

public static class Policies
{
    public const string Student = "StudentOnly";
    public const string Staff = "StaffOnly";
}

/// <summary>Issues JWTs that carry the user type in both the "role" and "user_type" claims.</summary>
public class TokenService(IOptions<JwtOptions> options)
{
    private readonly JwtOptions _o = options.Value;

    public (string Token, DateTime ExpiresAt) Create(User user)
    {
        var type = user.Role == Role.Staff ? "staff" : "student";
        var expires = DateTime.UtcNow.AddMinutes(_o.ExpiryMinutes);
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim("sub", user.Id.ToString()),
                new Claim("name", user.FullName),
                new Claim("role", type),
                new Claim("user_type", type),
            }),
            Issuer = _o.Issuer,
            Audience = _o.Audience,
            Expires = expires,
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_o.Key)), SecurityAlgorithms.HmacSha256),
        };
        return (new JsonWebTokenHandler().CreateToken(descriptor), expires);
    }
}

public static class Tokens
{
    /// <summary>Random URL-safe token and its SHA-256 hash (only the hash is stored).</summary>
    public static (string Token, string Hash) NewResetToken()
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return (token, Hash(token));
    }
    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

public static class UserExtensions
{
    /// <summary>Id of the signed-in user from the JWT "sub" claim.</summary>
    public static int UserId(this ClaimsPrincipal p) =>
        int.TryParse(p.FindFirstValue("sub"), out var id) ? id : throw ApiException.Unauthorized("unauthorized", "Authentication is required.");
}
