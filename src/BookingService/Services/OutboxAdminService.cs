using BookingService.Data;
using BookingService.DTOs;
using Microsoft.EntityFrameworkCore;

namespace BookingService.Services;

/// <summary>
/// Staff view of the booking integration outbox. Payloads stay off the wire (PII).
/// </summary>
public sealed class OutboxAdminService(BookingDbContext db)
{
    public const int MaxAttempts = 20;
    private const int ListCap = 80;

    public async Task<OutboxBoardDto> GetBoardAsync(CancellationToken cancellationToken = default)
    {
        var pending = await db.OutboxMessages.AsNoTracking()
            .Where(m => m.ProcessedAt == null && m.AttemptCount < MaxAttempts)
            .ToListAsync(cancellationToken);
        var dead = await db.OutboxMessages.AsNoTracking()
            .Where(m => m.ProcessedAt == null && m.AttemptCount >= MaxAttempts)
            .ToListAsync(cancellationToken);
        var processed = await db.OutboxMessages.AsNoTracking()
            .CountAsync(m => m.ProcessedAt != null, cancellationToken);

        return new OutboxBoardDto
        {
            PendingCount = pending.Count,
            DeadLetterCount = dead.Count,
            ProcessedCount = processed,
            MaxAttempts = MaxAttempts,
            Pending = pending
                .OrderBy(m => m.CreatedAt)
                .Take(ListCap)
                .Select(m => Map(m, "pending"))
                .ToList(),
            DeadLetter = dead
                .OrderBy(m => m.CreatedAt)
                .Take(ListCap)
                .Select(m => Map(m, "dead-letter"))
                .ToList(),
        };
    }

    public async Task<OutboxRetryResultDto> RetryDeadLetterAsync(
        Guid? id,
        CancellationToken cancellationToken = default)
    {
        var query = db.OutboxMessages.Where(m => m.ProcessedAt == null && m.AttemptCount >= MaxAttempts);
        if (id is { } only)
        {
            query = query.Where(m => m.Id == only);
        }

        var rows = await query.ToListAsync(cancellationToken);
        foreach (var row in rows)
        {
            row.AttemptCount = 0;
            row.LastError = null;
        }

        await db.SaveChangesAsync(cancellationToken);
        return new OutboxRetryResultDto
        {
            Reset = rows.Count,
            Ids = rows.Select(r => r.Id).ToList(),
        };
    }

    private static OutboxRowDto Map(Models.OutboxMessage row, string state) => new()
    {
        Id = row.Id,
        EventType = row.EventType,
        CreatedAt = row.CreatedAt,
        AttemptCount = row.AttemptCount,
        LastError = row.LastError,
        State = state,
    };
}
