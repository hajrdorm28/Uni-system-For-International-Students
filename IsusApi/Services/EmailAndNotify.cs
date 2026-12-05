using System.Net;
using System.Net.Mail;
using IsusApi.Data;
using IsusApi.Models;

namespace IsusApi.Services;

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string body, CancellationToken ct = default);
}

/// <summary>Sends through SMTP when Smtp:Host is configured; otherwise only logs (development).</summary>
public class SmtpEmailSender(IConfiguration cfg, IHostEnvironment env, ILogger<SmtpEmailSender> log) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string body, CancellationToken ct = default)
    {
        var host = cfg["Smtp:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            // Body is logged only in Development (it may contain a password-reset link).
            if (env.IsDevelopment()) log.LogInformation("[email not sent: no SMTP configured] To={To} Subject={Subject}\n{Body}", to, subject, body);
            else log.LogWarning("Email to {To} skipped: Smtp:Host is not configured.", to);
            return;
        }
        using var client = new SmtpClient(host, cfg.GetValue("Smtp:Port", 587))
        {
            EnableSsl = cfg.GetValue("Smtp:EnableSsl", true),
            Credentials = string.IsNullOrEmpty(cfg["Smtp:User"]) ? null : new NetworkCredential(cfg["Smtp:User"], cfg["Smtp:Password"]),
            Timeout = 15000
        };
        using var msg = new MailMessage(cfg["Smtp:From"] ?? "no-reply@localhost", to, subject, body);
        await client.SendMailAsync(msg, ct);
    }
}

/// <summary>Creates the in-app notification AND e-mails it to the student (README: email within 1 minute).</summary>
public class Notifier(AppDbContext db, IEmailSender email, ILogger<Notifier> log)
{
    /// <summary>Stages one notification per student, saves everything pending in the context, then sends the e-mails.</summary>
    public async Task NotifyAsync(IEnumerable<Student> students, string subject, string body, string kind, CancellationToken ct = default)
    {
        var rows = new List<(Notification N, string To)>();
        foreach (var s in students)
        {
            var n = new Notification { Student = s, Subject = subject, Body = body, Kind = kind, EmailSent = true };
            db.Notifications.Add(n);
            rows.Add((n, s.User.Email));
        }
        await db.SaveChangesAsync(ct);

        var failed = false;
        foreach (var (n, to) in rows)
        {
            try { await email.SendAsync(to, subject, body, ct); }
            catch (Exception ex) { n.EmailSent = false; failed = true; log.LogWarning(ex, "Email notification {Id} failed", n.Id); }
        }
        if (failed) await db.SaveChangesAsync(ct);
    }
}

