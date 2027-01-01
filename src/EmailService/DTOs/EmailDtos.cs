using System.ComponentModel.DataAnnotations;
using EmailService.Models;

namespace EmailService.DTOs;

public sealed class SendEmailRequest
{
    [Required, EmailAddress, MaxLength(320)]
    public string To { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ToName { get; set; }

    [Required, MaxLength(500)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(50_000)]
    public string BodyText { get; set; } = string.Empty;

    [MaxLength(100_000)]
    public string? BodyHtml { get; set; }

    [MaxLength(100)]
    public string? TemplateKey { get; set; }

    [MaxLength(100)]
    public string? CorrelationId { get; set; }
}

public sealed class LoanEmailTemplateRequest
{
    [Required]
    public Guid BookingId { get; set; }

    [Required]
    public Guid BookId { get; set; }

    [Required, EmailAddress, MaxLength(320)]
    public string BorrowerEmail { get; set; } = string.Empty;

    [MaxLength(200)]
    public string BorrowerName { get; set; } = string.Empty;

    [Required]
    public DateTimeOffset DueDate { get; set; }

    [MaxLength(300)]
    public string? BookTitle { get; set; }

    public DateTimeOffset? BorrowedAt { get; set; }

    public DateTimeOffset? ReturnedAt { get; set; }
}

public sealed class StaffOverdueDigestRequest
{
    [Required, EmailAddress, MaxLength(320)]
    public string To { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ToName { get; set; }

    public int OverdueCount { get; set; }

    /// <summary>Plain multiline rows for the digest body.</summary>
    [Required, MaxLength(20_000)]
    public string RowsText { get; set; } = string.Empty;

    public DateTimeOffset GeneratedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class OpsAlertEmailRequest
{
    [Required, EmailAddress, MaxLength(320)]
    public string To { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ToName { get; set; }

    [Required, MaxLength(500)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(50_000)]
    public string BodyText { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Reason { get; set; }

    [MaxLength(8_000)]
    public string? SummaryText { get; set; }

    [MaxLength(100)]
    public string? CorrelationId { get; set; }

    /// <summary>When set, ops-alert HTML shows a CTA for manual service restart (watchdog).</summary>
    [MaxLength(2_000)]
    public string? ManualRestartUrl { get; set; }

    [MaxLength(240)]
    public string? ManualRestartServices { get; set; }
}

public sealed class SupportTicketEmailRequest
{
    [Required, EmailAddress, MaxLength(320)]
    public string To { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ToName { get; set; }

    [Required, MaxLength(500)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(50_000)]
    public string BodyText { get; set; } = string.Empty;

    [MaxLength(16)]
    public string? TicketCode { get; set; }

    [MaxLength(40)]
    public string? KindLabel { get; set; }

    [MaxLength(120)]
    public string? ReporterName { get; set; }

    [MaxLength(320)]
    public string? ReporterEmail { get; set; }

    [MaxLength(240)]
    public string? PagePath { get; set; }

    [MaxLength(2000)]
    public string? MessageText { get; set; }

    [MaxLength(100)]
    public string? CorrelationId { get; set; }
}

public sealed class EmailMessageDto
{
    public Guid Id { get; set; }
    public string ToAddress { get; set; } = string.Empty;
    public string? ToName { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string? TemplateKey { get; set; }
    public string? CorrelationId { get; set; }
    public EmailDeliveryStatus Status { get; set; }
    public string? Error { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? SentAt { get; set; }
}

public sealed class UpsertEmailTemplateRequest
{
    [Required, MaxLength(80)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(80)]
    public string? Key { get; set; }

    [Required, MaxLength(500)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(20_000)]
    public string BodyText { get; set; } = string.Empty;

    [MaxLength(100_000)]
    public string? BodyHtml { get; set; }
}

public sealed class EmailTemplateDto
{
    public Guid Id { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string BodyText { get; set; } = string.Empty;
    public string? BodyHtml { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public string? UpdatedBy { get; set; }
}

public sealed class PreviewEmailTemplateRequest
{
    [Required, MaxLength(500)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(20_000)]
    public string BodyText { get; set; } = string.Empty;

    [MaxLength(100_000)]
    public string? BodyHtml { get; set; }

    public Dictionary<string, string>? Tokens { get; set; }
}

public sealed class EmailTemplatePreviewDto
{
    public string Subject { get; set; } = string.Empty;
    public string BodyText { get; set; } = string.Empty;
    public string? BodyHtml { get; set; }
}

public sealed class SendCustomTemplateRequest
{
    [Required, EmailAddress, MaxLength(320)]
    public string To { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ToName { get; set; }

    public Dictionary<string, string>? Tokens { get; set; }
}

public sealed class EmailServiceStatusDto
{
    public bool SmtpEnabled { get; set; }
    public string FromAddress { get; set; } = string.Empty;
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; }
    public int RecentCount { get; set; }
    public int FailedCount { get; set; }
}

public sealed class EmailPurgeResultDto
{
    public int Deleted { get; set; }
    public int KeepDays { get; set; }
}
