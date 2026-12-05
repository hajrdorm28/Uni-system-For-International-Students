using IsusApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace IsusApi.Services;

/// <summary>Uploaded files live on disk outside any web-served folder; only server-generated names are used on disk.</summary>
public class FileStore(IConfiguration cfg, IWebHostEnvironment env)
{
    string Root
    {
        get
        {
            var p = cfg["Storage:UploadsPath"] ?? "uploads";
            return Path.IsPathRooted(p) ? p : Path.Combine(env.ContentRootPath, p);
        }
    }

    public async Task<string> SaveAsync(IFormFile file, string extension)
    {
        Directory.CreateDirectory(Root);
        var stored = Guid.NewGuid().ToString("N") + extension;
        await using var fs = File.Create(Path.Combine(Root, stored));
        await file.CopyToAsync(fs);
        return stored;
    }

    public async Task<string> SaveBytesAsync(byte[] data, string extension)
    {
        Directory.CreateDirectory(Root);
        var stored = Guid.NewGuid().ToString("N") + extension;
        await File.WriteAllBytesAsync(Path.Combine(Root, stored), data);
        return stored;
    }

    public async Task<byte[]> ReadAsync(string stored)
    {
        var path = Path.Combine(Root, Path.GetFileName(stored));
        if (!File.Exists(path)) throw ApiException.NotFound("File not available.");
        return await File.ReadAllBytesAsync(path);
    }

    public void Delete(string? stored)
    {
        if (string.IsNullOrEmpty(stored)) return;
        try { var path = Path.Combine(Root, Path.GetFileName(stored)); if (File.Exists(path)) File.Delete(path); }
        catch (IOException) { /* a leftover file is harmless */ }
    }

    public IActionResult Serve(ControllerBase c, Document? d)
    {
        if (d?.StoredName == null) throw ApiException.NotFound("File not available.");
        var path = Path.Combine(Root, Path.GetFileName(d.StoredName));
        if (!File.Exists(path)) throw ApiException.NotFound("File not available.");
        return c.PhysicalFile(path, d.ContentType, d.FileName);
    }
}
