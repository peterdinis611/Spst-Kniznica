namespace SpstKniznica.Common.FakeData;

/// <summary>
/// Optional Bogus-powered catalog expansion for local/demo stacks. Must stay off in Production.
/// </summary>
public sealed class DemoDataOptions
{
    public const string SectionName = "DemoData";

    public bool Enabled { get; set; }

    /// <summary>Seed for reproducible Bogus output across services.</summary>
    public int BogusSeed { get; set; } = 20260101;

    /// <summary>Target total rows per service (fixed seed catalog + Bogus fill-up).</summary>
    public int ExtraAuthors { get; set; }

    public int ExtraCategories { get; set; }
    public int ExtraBooks { get; set; }
    public int ExtraBookings { get; set; }

    public int ClampExtra(int value) => Math.Clamp(value, 0, 10_000);

    public bool ShouldExpandAuthors => Enabled && ClampExtra(ExtraAuthors) > 0;
    public bool ShouldExpandCategories => Enabled && ClampExtra(ExtraCategories) > 0;
    public bool ShouldExpandBooks => Enabled && ClampExtra(ExtraBooks) > 0;
    public bool ShouldExpandBookings => Enabled && ClampExtra(ExtraBookings) > 0;
}