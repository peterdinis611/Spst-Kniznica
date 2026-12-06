namespace BookingService.Options;

public sealed class StaffDigestOptions
{
    public const string SectionName = "StaffDigest";

    /// <summary>Staff emails that receive the weekly overdue digest.</summary>
    public string[] Recipients { get; set; } = [];
}
