using AdminService.Models;
using AdminService.Options;
using Microsoft.Extensions.Options;

namespace AdminService.Services;

public interface ISupportTicketMailer
{
    Task<(string Status, string? Error)> NotifyAsync(
        SupportTicket ticket,
        CancellationToken cancellationToken);
}

public sealed class SupportTicketMailer(
    AdminDownstreamClient downstream,
    IOptions<AlertNotifyOptions> options,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<SupportTicketMailer> logger) : ISupportTicketMailer
{
    public async Task<(string Status, string? Error)> NotifyAsync(
        SupportTicket ticket,
        CancellationToken cancellationToken)
    {
        var opts = options.Value;
        var recipients = AlertRecipientGuard.Filter(
            opts.NotifyEmails,
            configuration.GetSection("EmailDispatch:AllowedRecipientDomains").Get<string[]>(),
            requireAllowlist: !environment.IsDevelopment());

        if (!opts.NotifyEnabled || recipients.Count == 0)
        {
            return ("skipped", "Odosielanie e-mailov adminovi je vypnuté alebo bez príjemcu.");
        }

        var site = (opts.PublicSiteUrl ?? "http://localhost:3000").TrimEnd('/');
        var subject = $"[SPST] Tiket {ticket.Code}: {ticket.Subject}";
        var body = ComposeBody(ticket, site);
        var sentTo = new List<string>();
        string? lastError = null;

        foreach (var recipient in recipients)
        {
            var result = await downstream.PostJsonAsync<TicketEmailRequest, TicketEmailResponse>(
                "Services:EmailService",
                "http://127.0.0.1:5212",
                "/api/internal/emails/templates/support-ticket",
                new TicketEmailRequest
                {
                    To = recipient,
                    ToName = opts.NotifyName,
                    Subject = subject,
                    BodyText = body,
                    TicketCode = ticket.Code,
                    KindLabel = KindLabel(ticket.Kind),
                    ReporterName = ticket.ReporterName,
                    ReporterEmail = ticket.ReporterEmail,
                    PagePath = string.IsNullOrWhiteSpace(ticket.PagePath) ? "—" : ticket.PagePath,
                    MessageText = ticket.Message,
                    TicketsUrl = $"{site}/admin#/tools/tickets",
                    CorrelationId = $"support-ticket-{ticket.Code}",
                },
                cancellationToken,
                internalAuth: true);

            if (result is null)
            {
                lastError = $"EmailService neprijal tiket pre {recipient}.";
                logger.LogWarning(
                    "Failed to send support ticket {Code} to {Recipient}",
                    ticket.Code,
                    recipient);
                continue;
            }

            sentTo.Add(recipient);
        }

        if (sentTo.Count == 0)
        {
            return ("failed", lastError ?? "Odoslanie e-mailu adminovi zlyhalo.");
        }

        return ("sent", lastError);
    }

    public static string KindLabel(string kind) => kind switch
    {
        "catalog" => "Katalóg / kniha",
        "account" => "Účet / prihlásenie",
        "other" => "Iné",
        _ => "Chyba v aplikácii",
    };

    private static string ComposeBody(SupportTicket ticket, string site) =>
        $"""
        Ahoj admin,

        v SPST Knižnici pribudol tiket {ticket.Code}.

        Typ: {KindLabel(ticket.Kind)}
        Predmet: {ticket.Subject}
        Od: {ticket.ReporterName} ({ticket.ReporterEmail})
        Stránka: {ticket.PagePath ?? "—"}
        Zdroj: {ticket.Source}

        {ticket.Message}

        Tikety: {site}/admin#/tools/tickets
        """;

    private sealed class TicketEmailRequest
    {
        public string To { get; set; } = string.Empty;
        public string? ToName { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string BodyText { get; set; } = string.Empty;
        public string TicketCode { get; set; } = string.Empty;
        public string KindLabel { get; set; } = string.Empty;
        public string ReporterName { get; set; } = string.Empty;
        public string ReporterEmail { get; set; } = string.Empty;
        public string PagePath { get; set; } = string.Empty;
        public string MessageText { get; set; } = string.Empty;
        public string TicketsUrl { get; set; } = string.Empty;
        public string? CorrelationId { get; set; }
    }

    private sealed class TicketEmailResponse
    {
        public Guid Id { get; set; }
    }
}
