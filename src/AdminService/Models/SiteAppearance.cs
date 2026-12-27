namespace AdminService.Models;

public sealed class SiteAppearance
{
    public int Id { get; set; } = 1;
    public bool ChristmasThemeEnabled { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}
