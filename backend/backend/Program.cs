using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using IsusApi.Data;
using IsusApi.Models;
using IsusApi.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ---------- JWT ----------
var jwt = cfg.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
var jwtKey = jwt.Key ?? "";
if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
    throw new InvalidOperationException("Jwt:Key is missing or shorter than 32 bytes. Set it with user-secrets or the Jwt__Key environment variable.");
builder.Services.Configure<JwtOptions>(cfg.GetSection("Jwt"));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;                       // keep claim names exactly as issued: sub, role, user_type
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwt.Issuer,
        ValidateAudience = true,
        ValidAudience = jwt.Audience,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = "name",
        RoleClaimType = "role"
    };
});

// ---------- Authorization: deny by default; each role has its own policy ----------
builder.Services.AddAuthorization(o =>
{
    o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build();   // anything without [AllowAnonymous] needs a valid token
    o.AddPolicy(Policies.Student, p => p.RequireAuthenticatedUser().RequireRole("student").RequireClaim("user_type", "student"));
    o.AddPolicy(Policies.Staff, p => p.RequireAuthenticatedUser().RequireRole("staff").RequireClaim("user_type", "staff"));
});

// ---------- Rate limiting for anonymous endpoints (login, forgot/reset password, contact) ----------
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("public", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    o.OnRejected = (c, _) => { var (code, msg) = ApiErrors.For(429); return new ValueTask(ApiErrors.WriteAsync(c.HttpContext, 429, code, msg)); };
});

// ---------- CORS (frontend origin(s) only) ----------
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(cfg.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>())
    .AllowAnyHeader().AllowAnyMethod()));

// ---------- MVC (API controllers only) + validation errors in the standard shape ----------
builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower));   // not_started, pending, completed, rejected
    })
    .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = ctx =>
    {
        var errors = ctx.ModelState.Where(kv => kv.Value!.Errors.Count > 0)
            .ToDictionary(kv => string.IsNullOrEmpty(kv.Key) ? "body" : JsonNamingPolicy.CamelCase.ConvertName(kv.Key),
                          kv => kv.Value!.Errors.Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "Invalid value." : e.ErrorMessage).ToArray());
        return new ObjectResult(new ApiError { Status = 400, Code = "validation_error", Message = "One or more fields are invalid.", Errors = errors, TraceId = ctx.HttpContext.TraceIdentifier }) { StatusCode = 400 };
    });

// ---------- Data + services ----------
// Database:Provider = "Sqlite" (one local file, default) or "PostgreSql" (a server that the whole team shares).
var dbProvider = cfg.GetValue<string>("Database:Provider") ?? "Sqlite";
var dbConnection = cfg.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(dbConnection))
    throw new InvalidOperationException("ConnectionStrings:Default is missing. See RUNNING.md (Shared database).");
builder.Services.AddDbContext<AppDbContext>(o =>
{
    if (dbProvider.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase)) o.UseNpgsql(dbConnection);
    else o.UseSqlite(dbConnection);
});
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<FileStore>();
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddScoped<AccountService>();
builder.Services.AddScoped<Notifier>();
builder.Services.AddScoped<PrintService>();
builder.Services.AddScoped<PaperService>();

var app = builder.Build();

// ---------- One error shape, no internals ----------
app.UseExceptionHandler(a => a.Run(async ctx =>
{
    var ex = ctx.Features.Get<IExceptionHandlerFeature>()?.Error;
    switch (ex)
    {
        case ApiException api:
            await ApiErrors.WriteAsync(ctx, api.Status, api.Code, api.Message, api.Errors); break;
        case BadHttpRequestException bad:
            var (c, m) = ApiErrors.For(bad.StatusCode);
            await ApiErrors.WriteAsync(ctx, bad.StatusCode, c, m); break;
        default:
            ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Unhandled").LogError(ex, "Unhandled exception");
            await ApiErrors.WriteAsync(ctx, 500, "server_error", "An unexpected error occurred."); break;
    }
}));
app.UseStatusCodePages(ctx =>      // bodies for 401 / 403 / 404 / 405 ... that have none
{
    var status = ctx.HttpContext.Response.StatusCode;
    var (code, msg) = ApiErrors.For(status);
    return ApiErrors.WriteAsync(ctx.HttpContext, status, code, msg);
});

if (!app.Environment.IsDevelopment()) { app.UseHsts(); app.UseHttpsRedirection(); }
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["Cache-Control"] = "no-store";
    await next();
});
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// ---------- Database ----------
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();                       // for production use EF migrations instead (see REPORT.md)
    await SchemaUpgrader.CreateMissingTablesAsync(db); // adds the Services / Payments tables to a database created before they existed
    if (cfg.GetValue<bool>("Seed:Enabled")) await Seeder.RunAsync(db);
    await SchemaUpgrader.SeedCatalogAndLedgerAsync(db); // built-in services + ledger rows for fees approved earlier
}

app.Run();
