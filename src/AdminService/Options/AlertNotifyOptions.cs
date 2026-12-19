namespace AdminService.Options;

public sealed class AlertNotifyOptions
{
    public const string SectionName = "Alerts";

    public bool NotifyEnabled { get; set; } = true;
    public int NotifyIntervalSeconds { get; set; } = 60;
    public string[] NotifyEmails { get; set; } = [];
    public string NotifyName { get; set; } = "Admin";
    public string PublicSiteUrl { get; set; } = "http://localhost:3000";
}
