using EmailService.DTOs;
using EmailService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace EmailService.Controllers;

/// <summary>
/// Service-to-service send endpoints — requires <c>X-Internal-Api-Key</c>.
/// Audit for send/fail is written inside <see cref="IEmailDispatchService"/>.
/// </summary>
[ApiController]
[Route("api/internal/emails")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalEmailsController(IEmailDispatchService emails) : ControllerBase
{
    [HttpGet("status")]
    [ProducesResponseType(typeof(EmailServiceStatusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<EmailServiceStatusDto>> Status(CancellationToken cancellationToken)
        => Ok(await emails.GetStatusAsync(cancellationToken));

    [HttpPost("send")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<EmailMessageDto>> Send(
        [FromBody] SendEmailRequest request,
        CancellationToken cancellationToken)
        => Ok(await emails.SendAsync(request, cancellationToken));

    [HttpPost("templates/loan-borrowed")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<ActionResult<EmailMessageDto>> LoanBorrowed(
        [FromBody] LoanEmailTemplateRequest request,
        CancellationToken cancellationToken)
        => SendTemplate(request, emails.SendLoanBorrowedAsync, cancellationToken);

    [HttpPost("templates/loan-returned")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<ActionResult<EmailMessageDto>> LoanReturned(
        [FromBody] LoanEmailTemplateRequest request,
        CancellationToken cancellationToken)
        => SendTemplate(request, emails.SendLoanReturnedAsync, cancellationToken);

    [HttpPost("templates/loan-due-reminder")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<ActionResult<EmailMessageDto>> LoanDueReminder(
        [FromBody] LoanEmailTemplateRequest request,
        CancellationToken cancellationToken)
        => SendTemplate(request, emails.SendLoanDueReminderAsync, cancellationToken);

    [HttpPost("templates/waitlist-promotion")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<ActionResult<EmailMessageDto>> WaitlistPromotion(
        [FromBody] LoanEmailTemplateRequest request,
        CancellationToken cancellationToken)
        => SendTemplate(request, emails.SendWaitlistPromotionAsync, cancellationToken);

    [HttpPost("templates/ops-alert")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<EmailMessageDto>> OpsAlert(
        [FromBody] OpsAlertEmailRequest request,
        CancellationToken cancellationToken)
        => Ok(await emails.SendOpsAlertAsync(request, cancellationToken));

    [HttpPost("templates/support-ticket")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<EmailMessageDto>> SupportTicket(
        [FromBody] SupportTicketEmailRequest request,
        CancellationToken cancellationToken)
        => Ok(await emails.SendSupportTicketAsync(request, cancellationToken));

    [HttpPost("templates/staff-overdue-digest")]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<EmailMessageDto>> StaffOverdueDigest(
        [FromBody] StaffOverdueDigestRequest request,
        CancellationToken cancellationToken)
        => Ok(await emails.SendStaffOverdueDigestAsync(request, cancellationToken));

    private async Task<ActionResult<EmailMessageDto>> SendTemplate(
        LoanEmailTemplateRequest request,
        Func<LoanEmailTemplateRequest, CancellationToken, Task<EmailMessageDto>> send,
        CancellationToken cancellationToken)
        => Ok(await send(request, cancellationToken));
}
