using System.Net.Mail;
using AdminService.Data;
using AdminService.DTOs;
using AdminService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace AdminService.Services;

public sealed class SupportTicketService(
    AdminDbContext db,
    ISupportTicketMailer mailer,
    ILogger<SupportTicketService> logger)
{
    private static readonly HashSet<string> Kinds = new(StringComparer.OrdinalIgnoreCase)
    {
        "bug", "catalog", "account", "other",
    };

    private static readonly HashSet<string> Statuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "open", "in_progress", "closed",
    };

    public async Task<SupportTicketCreatedDto> CreateAsync(
        CreateSupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var subject = RequirePlain(request.Subject, 160, "subject");
        var message = RequirePlain(request.Message, 2000, "message", allowNewlines: true);
        if (message.Length < 10)
        {
            throw AppValidationException.ForField("message", "Popis musí mať aspoň 10 znakov.");
        }

        var reporterName = RequirePlain(request.ReporterName, 120, "reporterName");
        var reporterEmail = RequireEmail(request.ReporterEmail);
        var kind = NormalizeKind(request.Kind);
        var source = string.Equals(request.Source, "admin", StringComparison.OrdinalIgnoreCase)
            ? "admin"
            : "web";

        var ticket = new SupportTicket
        {
            Id = Guid.NewGuid(),
            Code = await NextCodeAsync(cancellationToken),
            Kind = kind,
            Subject = subject,
            Message = message,
            PagePath = HtmlSafety.SafeRelativePath(request.PagePath),
            ReporterName = reporterName,
            ReporterEmail = reporterEmail,
            ReporterUserId = HtmlSafety.ToPlainText(request.ReporterUserId, 80),
            Source = source,
            Status = "open",
            NotifyStatus = "pending",
            CreatedAt = DateTimeOffset.UtcNow,
        };

        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            var (status, error) = await mailer.NotifyAsync(ticket, cancellationToken);
            ticket.NotifyStatus = status;
            ticket.NotifyError = error is { Length: > 500 } ? error[..500] : error;
            ticket.UpdatedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Support ticket {Code} stored, but admin mail failed", ticket.Code);
            ticket.NotifyStatus = "failed";
            ticket.NotifyError = "Odoslanie e-mailu adminovi zlyhalo.";
            ticket.UpdatedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }

        return new SupportTicketCreatedDto
        {
            Id = ticket.Id,
            Code = ticket.Code,
            Status = ticket.Status,
        };
    }

    public async Task<SupportTicketListDto> ListAsync(
        string? status,
        CancellationToken cancellationToken)
    {
        var query = db.SupportTickets.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalized = status.Trim().ToLowerInvariant();
            if (!Statuses.Contains(normalized))
            {
                throw AppValidationException.ForField("status", "Neplatný stav tiketu.");
            }

            query = query.Where(x => x.Status == normalized);
        }

        var openCount = await db.SupportTickets.CountAsync(x => x.Status != "closed", cancellationToken);
        var total = await query.CountAsync(cancellationToken);

        List<SupportTicket> rows;
        if (db.Database.CanOrderByDateTimeOffset())
        {
            rows = await query
                .OrderByDescending(x => x.CreatedAt)
                .Take(80)
                .ToListAsync(cancellationToken);
        }
        else
        {
            var all = await query.ToListAsync(cancellationToken);
            rows = all.OrderByDescending(x => x.CreatedAt).Take(80).ToList();
        }

        return new SupportTicketListDto
        {
            Total = total,
            OpenCount = openCount,
            Items = rows.Select(ToDto).ToList(),
        };
    }

    public async Task<SupportTicketDto> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var ticket = await db.SupportTickets.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw NotFoundException.For("Support ticket", id);
        return ToDto(ticket);
    }

    public async Task<SupportTicketDto> UpdateAsync(
        Guid id,
        UpdateSupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var ticket = await db.SupportTickets.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw NotFoundException.For("Support ticket", id);

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            var status = request.Status.Trim().ToLowerInvariant();
            if (!Statuses.Contains(status))
            {
                throw AppValidationException.ForField("status", "Neplatný stav tiketu.");
            }

            ticket.Status = status;
            ticket.ClosedAt = status == "closed" ? DateTimeOffset.UtcNow : null;
        }

        if (request.StaffNote is not null)
        {
            ticket.StaffNote = HtmlSafety.ToPlainText(request.StaffNote, 1000, allowNewlines: true);
        }

        ticket.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(ticket);
    }

    public static string? Sanitize(string? value, int max)
        => HtmlSafety.ToPlainText(value, max, allowNewlines: true);

    private async Task<string> NextCodeAsync(CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < 8; attempt++)
        {
            var code = $"T-{Convert.ToHexString(Guid.NewGuid().ToByteArray())[..6]}";
            var exists = await db.SupportTickets.AnyAsync(x => x.Code == code, cancellationToken);
            if (!exists)
            {
                return code;
            }
        }

        return $"T-{Guid.NewGuid():N}"[..8].ToUpperInvariant();
    }

    private static string NormalizeKind(string? kind)
    {
        var value = string.IsNullOrWhiteSpace(kind) ? "bug" : kind.Trim().ToLowerInvariant();
        if (!Kinds.Contains(value))
        {
            throw AppValidationException.ForField("kind", "Neplatný typ tiketu.");
        }

        return value;
    }

    private static string RequirePlain(string? value, int max, string field, bool allowNewlines = false)
    {
        var sanitized = HtmlSafety.ToPlainText(value, max, allowNewlines);
        if (string.IsNullOrWhiteSpace(sanitized))
        {
            throw AppValidationException.ForField(field, $"{field} is required.");
        }

        return sanitized;
    }

    private static string RequireEmail(string? value)
    {
        var email = HtmlSafety.ToPlainText(value, 320)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email))
        {
            throw AppValidationException.ForField("reporterEmail", "Zadaj platný e-mail.");
        }

        try
        {
            var parsed = new MailAddress(email);
            if (!string.Equals(parsed.Address, email, StringComparison.OrdinalIgnoreCase) ||
                parsed.Address.StartsWith('@') ||
                !parsed.Address.Contains('.', StringComparison.Ordinal))
            {
                throw AppValidationException.ForField("reporterEmail", "Zadaj platný e-mail.");
            }

            return parsed.Address.ToLowerInvariant();
        }
        catch (FormatException)
        {
            throw AppValidationException.ForField("reporterEmail", "Zadaj platný e-mail.");
        }
    }

    private static SupportTicketDto ToDto(SupportTicket ticket) => new()
    {
        Id = ticket.Id,
        Code = ticket.Code,
        Kind = ticket.Kind,
        Subject = HtmlSafety.ToPlainText(ticket.Subject, 160) ?? string.Empty,
        Message = HtmlSafety.ToPlainText(ticket.Message, 2000, allowNewlines: true) ?? string.Empty,
        PagePath = HtmlSafety.SafeRelativePath(ticket.PagePath),
        ReporterName = HtmlSafety.ToPlainText(ticket.ReporterName, 120) ?? string.Empty,
        ReporterEmail = HtmlSafety.ToPlainText(ticket.ReporterEmail, 320) ?? string.Empty,
        ReporterUserId = HtmlSafety.ToPlainText(ticket.ReporterUserId, 80),
        Source = ticket.Source,
        Status = ticket.Status,
        StaffNote = HtmlSafety.ToPlainText(ticket.StaffNote, 1000, allowNewlines: true),
        NotifyStatus = ticket.NotifyStatus,
        NotifyError = HtmlSafety.ToPlainText(ticket.NotifyError, 500),
        CreatedAt = ticket.CreatedAt.ToString("O"),
        UpdatedAt = ticket.UpdatedAt?.ToString("O"),
        ClosedAt = ticket.ClosedAt?.ToString("O"),
    };
}
