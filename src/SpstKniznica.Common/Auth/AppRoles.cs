namespace SpstKniznica.Common.Auth;

public static class AppRoles
{
    public const string Reader = "Reader";
    public const string Librarian = "Librarian";
    public const string Admin = "Admin";

    /// <summary>Teacher / class filtering only — not staff (see <see cref="Staff"/>).</summary>
    public const string Teacher = "Teacher";

    public const string Staff = $"{Librarian},{Admin}";
}

public static class AuthPolicies
{
    public const string Authenticated = "Authenticated";
    public const string Staff = "Staff";
    public const string AdminOnly = "AdminOnly";
    public const string InternalService = "InternalService";
}
