namespace IsusApi.Models;

/// <summary>The one faculty this system serves and its three departments. Student.Faculty / Student.Program hold these values.</summary>
public static class Catalog
{
    public const string Faculty = "Faculty of Computers & Information";

    public static readonly string[] Departments = { "Information Systems", "Computer Science", "Information Technology" };

    /// <summary>Returns the department spelled exactly as stored (case-insensitive match), or null if it is not one of the three.</summary>
    public static string? Canonical(string? value) =>
        Departments.FirstOrDefault(d => string.Equals(d, value?.Trim(), StringComparison.OrdinalIgnoreCase));
}
