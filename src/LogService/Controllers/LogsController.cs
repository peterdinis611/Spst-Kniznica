using LogService.DTOs;
using LogService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Export;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Pagination;

namespace LogService.Controllers;

[ApiController]
[Route("api/logs")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.AdminOnly)]
public class LogsController(ApplicationLogService logs, IAuditLogger audit) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ApplicationLogDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ApplicationLogDto>>> List(
        [FromQuery] ApplicationLogQuery query,
        [FromQuery] List<Guid>? ids,
        CancellationToken cancellationToken)
    {
        if (ids is { Count: > 0 })
        {
            var batch = await logs.GetByIdsAsync(ids, cancellationToken);
            return Ok(new PagedResult<ApplicationLogDto>
            {
                Items = batch,
                Page = 1,
                PageSize = batch.Count,
                TotalCount = batch.Count,
            });
        }

        return Ok(await logs.SearchAsync(query, cancellationToken));
    }

    [HttpGet("export")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.DataExportPolicy)]
    [Produces("text/csv", "application/xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Export(
        [FromQuery] ApplicationLogQuery query,
        [FromQuery] ExportQuery export,
        CancellationToken cancellationToken)
    {
        export.Normalize();
        var items = await logs.ListForExportAsync(query, export.Take, cancellationToken);

        string[] headers =
        [
            "id", "occurredAt", "level", "sourceService", "category", "traceId", "message", "exception",
        ];

        var rows = items.Select(x => (IReadOnlyList<string?>)
        [
            SecureTabularExport.Cell(x.Id),
            SecureTabularExport.Cell(x.OccurredAt),
            SecureTabularExport.Cell(x.Level),
            SecureTabularExport.Cell(x.SourceService),
            SecureTabularExport.Cell(x.Category),
            SecureTabularExport.Cell(x.TraceId),
            SecureTabularExport.Cell(x.Message),
            SecureTabularExport.Cell(x.Exception),
        ]);

        audit.StaffAction(User, "logs.export", "ApplicationLog", export.Format, new
        {
            export.Format,
            Count = items.Count,
            Cap = export.Take,
        });

        return ExportFileResult.Create(
            this,
            export.ResolvedFormat,
            "application-logs",
            headers,
            rows,
            "applicationLogs",
            "entry");
    }

    [HttpGet("stats")]
    [ProducesResponseType(typeof(ApplicationLogStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApplicationLogStatsDto>> Stats(CancellationToken cancellationToken)
        => Ok(await logs.GetStatsAsync(cancellationToken));

    [HttpPost("purge")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(PurgeResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PurgeResultDto>> Purge(
        [FromQuery] int? keepDays,
        CancellationToken cancellationToken)
    {
        var days = Math.Clamp(keepDays ?? 90, 7, 3650);
        var deleted = await logs.PurgeOlderThanAsync(days, cancellationToken);
        audit.StaffAction(User, "logs.purge", "ApplicationLog", "batch", new { deleted, days });
        return Ok(new PurgeResultDto { Deleted = deleted, KeepDays = days });
    }

    [HttpPost("delete-batch")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(DeleteLogsResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DeleteLogsResultDto>> DeleteBatch(
        [FromBody] DeleteLogsBatchRequest body,
        CancellationToken cancellationToken)
    {
        var requested = body.Ids?.Count ?? 0;
        var deleted = await logs.DeleteByIdsAsync(body.Ids ?? [], cancellationToken);
        audit.StaffAction(User, "logs.delete", "ApplicationLog", "batch", new { deleted, requested });
        return Ok(new DeleteLogsResultDto { Deleted = deleted, Requested = requested });
    }

    [HttpDelete("{id:guid}")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!await logs.DeleteByIdAsync(id, cancellationToken))
        {
            return NotFound();
        }

        audit.StaffAction(User, "logs.delete", "ApplicationLog", id.ToString(), null);
        return NoContent();
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApplicationLogDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApplicationLogDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var item = await logs.GetByIdAsync(id, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }
}
