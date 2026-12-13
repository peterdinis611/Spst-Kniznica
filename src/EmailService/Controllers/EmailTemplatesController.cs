using EmailService.DTOs;
using EmailService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace EmailService.Controllers;

[ApiController]
[Route("api/emails/templates/custom")]
[Authorize(Policy = AuthPolicies.Staff)]
[Produces("application/json")]
public class EmailTemplatesController(IEmailTemplateService templates, IAuditLogger audit) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<EmailTemplateDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EmailTemplateDto>>> List(CancellationToken cancellationToken)
        => Ok(await templates.ListAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(EmailTemplateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmailTemplateDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await templates.GetAsync(id, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost("preview")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(EmailTemplatePreviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public ActionResult<EmailTemplatePreviewDto> Preview([FromBody] PreviewEmailTemplateRequest request)
    {
        try
        {
            return Ok(templates.Preview(request));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpPost]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(EmailTemplateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<EmailTemplateDto>> Create(
        [FromBody] UpsertEmailTemplateRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var saved = await templates.CreateAsync(request, Actor(), cancellationToken);
            audit.StaffAction(User, "email.template.custom.create", "EmailTemplate", saved.Id.ToString(), new
            {
                saved.Key,
                saved.Name,
            });
            return Ok(saved);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpPut("{id:guid}")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(EmailTemplateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<EmailTemplateDto>> Update(
        Guid id,
        [FromBody] UpsertEmailTemplateRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var saved = await templates.UpdateAsync(id, request, Actor(), cancellationToken);
            audit.StaffAction(User, "email.template.custom.update", "EmailTemplate", saved.Id.ToString(), new
            {
                saved.Key,
                saved.Name,
            });
            return Ok(saved);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpDelete("{id:guid}")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        try
        {
            await templates.DeleteAsync(id, cancellationToken);
            audit.StaffAction(User, "email.template.custom.delete", "EmailTemplate", id.ToString());
            return NoContent();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
    }

    [HttpPost("{id:guid}/send")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(EmailMessageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<EmailMessageDto>> Send(
        Guid id,
        [FromBody] SendCustomTemplateRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var sent = await templates.SendAsync(id, request, cancellationToken);
            audit.StaffAction(User, "email.template.custom.send", "EmailMessage", sent.Id.ToString(), new
            {
                TemplateId = id,
                sent.TemplateKey,
                Status = sent.Status.ToString(),
            });
            return Ok(sent);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new { detail = ex.Message });
        }
    }

    private string Actor()
    {
        var id = User.GetObjectId();
        if (string.IsNullOrWhiteSpace(id))
        {
            return "staff";
        }

        return id.Length <= 80 ? id : id[..80];
    }
}
