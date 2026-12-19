namespace AdminService.Models;

public sealed class AlertNotifyState
{
    public int Id { get; set; } = 1;
    public string Fingerprint { get; set; } = string.Empty;
    public string SnapshotJson { get; set; } = "[]";
    public DateTimeOffset? LastSentAt { get; set; }
    public string? LastReason { get; set; }
    public string? LastRecipient { get; set; }
    public string? LastError { get; set; }
    public string LastStatus { get; set; } = "idle";
}
