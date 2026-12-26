using System.ComponentModel.DataAnnotations;

namespace AdminService.DTOs;

public sealed class CreateSupportTicketRequest
{
    [MaxLength(20)]
    public string? Kind { get; set; }

    [Required, MaxLength(160)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(2000)]
    public string Message { get; set; } = string.Empty;

    [MaxLength(240)]
    public string? PagePath { get; set; }

    [Required, MaxLength(120)]
    public string ReporterName { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(320)]
    public string ReporterEmail { get; set; } = string.Empty;

    [MaxLength(80)]
    public string? ReporterUserId { get; set; }

    [MaxLength(20)]
    public string? Source { get; set; }
}

public sealed class UpdateSupportTicketRequest
{
    [MaxLength(20)]
    public string? Status { get; set; }

    [MaxLength(1000)]
    public string? StaffNote { get; set; }
}

public sealed class SupportTicketDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? PagePath { get; set; }
    public string ReporterName { get; set; } = string.Empty;
    public string ReporterEmail { get; set; } = string.Empty;
    public string? ReporterUserId { get; set; }
    public string Source { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? StaffNote { get; set; }
    public string NotifyStatus { get; set; } = string.Empty;
    public string? NotifyError { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
    public string? UpdatedAt { get; set; }
    public string? ClosedAt { get; set; }
}

public sealed class SupportTicketCreatedDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Status { get; set; } = "open";
}

public sealed class SupportTicketListDto
{
    public int Total { get; set; }
    public int OpenCount { get; set; }
    public IReadOnlyList<SupportTicketDto> Items { get; set; } = [];
}
