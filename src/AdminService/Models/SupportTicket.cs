namespace AdminService.Models;

public sealed class SupportTicket
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Kind { get; set; } = "bug";
    public string Subject { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? PagePath { get; set; }
    public string ReporterName { get; set; } = string.Empty;
    public string ReporterEmail { get; set; } = string.Empty;
    public string? ReporterUserId { get; set; }
    public string Source { get; set; } = "web";
    public string Status { get; set; } = "open";
    public string? StaffNote { get; set; }
    public string NotifyStatus { get; set; } = "pending";
    public string? NotifyError { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
}
