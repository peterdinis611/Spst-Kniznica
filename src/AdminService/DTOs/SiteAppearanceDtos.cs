namespace AdminService.DTOs;

public sealed class SiteAppearanceDto
{
    public bool ChristmasThemeEnabled { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}

public sealed class UpdateSiteAppearanceRequest
{
    public bool ChristmasThemeEnabled { get; set; }
}
