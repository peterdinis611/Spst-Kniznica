using System.Reflection;

namespace SpstKniznica.Common.Seed;

public static class LibrarySeedCatalog
{
    public static IReadOnlyList<Guid> AuthorIds() => SeedIds("Author");

    public static IReadOnlyList<Guid> CategoryIds() => SeedIds("Category");

    public static IReadOnlyList<Guid> BookIds() => SeedIds("Book");

    private static IReadOnlyList<Guid> SeedIds(string prefix)
    {
        var type = typeof(LibrarySeedIds);
        return type
            .GetFields(BindingFlags.Public | BindingFlags.Static)
            .Where(f => f.FieldType == typeof(Guid) && f.Name.StartsWith(prefix, StringComparison.Ordinal))
            .OrderBy(f => f.Name, StringComparer.Ordinal)
            .Select(f => (Guid)f.GetValue(null)!)
            .ToList();
    }
}