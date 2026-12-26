using EmailService.DTOs;

namespace EmailService.Services;

public interface IEmailDispatchService
{
    Task<EmailMessageDto> SendAsync(SendEmailRequest request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Sends HTML that was already checked and stored on a <c>custom.*</c> template.
    /// Client-supplied <c>BodyHtml</c> on <see cref="SendAsync"/> stays gated.
    /// </summary>
    Task<EmailMessageDto> SendStoredHtmlAsync(
        SendEmailRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendLoanBorrowedAsync(
        LoanEmailTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendLoanReturnedAsync(
        LoanEmailTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendLoanDueReminderAsync(
        LoanEmailTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendWaitlistPromotionAsync(
        LoanEmailTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendStaffOverdueDigestAsync(
        StaffOverdueDigestRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendOpsAlertAsync(
        OpsAlertEmailRequest request,
        CancellationToken cancellationToken = default);

    Task<EmailMessageDto> SendSupportTicketAsync(
        SupportTicketEmailRequest request,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<EmailMessageDto>> ListRecentAsync(int take, CancellationToken cancellationToken = default);

    Task<EmailMessageDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<EmailMessageDto> ResendAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Re-attempt SMTP for an existing Failed row (durable retry worker).</summary>
    Task<bool> RetryFailedInPlaceAsync(Guid id, CancellationToken cancellationToken = default);

    Task<EmailServiceStatusDto> GetStatusAsync(CancellationToken cancellationToken = default);

    Task<int> PurgeOlderThanAsync(int keepDays, CancellationToken cancellationToken = default);
}
