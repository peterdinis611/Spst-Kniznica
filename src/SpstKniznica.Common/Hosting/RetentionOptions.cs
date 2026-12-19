namespace SpstKniznica.Common.Hosting;

public sealed class RetentionOptions
{
    public const string SectionName = "Retention";

    public bool Enabled { get; set; } = true;

    public int KeepDays { get; set; } = 90;

    public int IntervalHours { get; set; } = 24;

    public int ClampKeepDays(int? overrideDays = null)
        => Math.Clamp(overrideDays ?? KeepDays, 7, 3650);
}
