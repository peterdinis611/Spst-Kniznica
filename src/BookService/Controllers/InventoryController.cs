using BookService.DTOs;
using BookService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace BookService.Controllers;

[ApiController]
[Route("api/books/inventory")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class InventoryController(InventoryService inventory, IAuditLogger audit) : ControllerBase
{
    [HttpGet("sessions")]
    [ProducesResponseType(typeof(IReadOnlyList<InventorySessionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<InventorySessionDto>>> List(CancellationToken cancellationToken)
        => Ok(await inventory.ListSessionsAsync(cancellationToken));

    [HttpGet("reports/summary")]
    [ProducesResponseType(typeof(InventorySummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InventorySummaryDto>> Summary(CancellationToken cancellationToken)
        => Ok(await inventory.GetSummaryAsync(cancellationToken));

    [HttpGet("sessions/open")]
    [ProducesResponseType(typeof(InventorySessionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InventorySessionDto>> Open(CancellationToken cancellationToken)
    {
        var session = await inventory.GetOpenAsync(cancellationToken);
        return session is null ? NotFound() : Ok(session);
    }

    [HttpPost("sessions")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(InventorySessionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InventorySessionDto>> Start(
        [FromBody] StartInventoryRequest? request,
        CancellationToken cancellationToken)
    {
        var session = await inventory.StartAsync(
            User.GetDisplayName() ?? User.GetEmail() ?? "staff",
            request?.Notes,
            cancellationToken);
        audit.StaffAction(User, "book.inventory.start", "InventorySession", session.Id.ToString(), new
        {
            session.Notes,
        });
        return Ok(session);
    }

    [HttpPost("sessions/{id:guid}/scan")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(InventoryScanDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InventoryScanDto>> Scan(
        Guid id,
        [FromBody] InventoryScanRequest request,
        CancellationToken cancellationToken)
    {
        var scan = await inventory.ScanAsync(id, request.Code, cancellationToken);
        audit.StaffAction(User, "book.inventory.scan", "InventorySession", id.ToString(), new
        {
            scan.Code,
            scan.Result,
            scan.CopyId,
        });
        return Ok(scan);
    }

    [HttpPost("sessions/{id:guid}/close")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(InventoryReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InventoryReportDto>> Close(Guid id, CancellationToken cancellationToken)
    {
        var report = await inventory.CloseAsync(id, cancellationToken);
        audit.StaffAction(User, "book.inventory.close", "InventorySession", id.ToString(), new
        {
            report.ExpectedCount,
            report.MatchedCount,
            Missing = report.Missing.Count,
        });
        return Ok(report);
    }

    [HttpGet("sessions/{id:guid}/report")]
    [ProducesResponseType(typeof(InventoryReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InventoryReportDto>> Report(Guid id, CancellationToken cancellationToken)
        => Ok(await inventory.GetReportAsync(id, cancellationToken));
}
