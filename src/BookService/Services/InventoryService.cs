using BookService.Data;
using BookService.DTOs;
using BookService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;

namespace BookService.Services;

public sealed class InventoryService(BookDbContext db)
{
    public async Task<InventorySessionDto> StartAsync(
        string startedBy,
        string? notes,
        CancellationToken cancellationToken = default)
    {
        var open = await db.InventorySessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.ClosedAt == null, cancellationToken);
        if (open is not null)
        {
            throw new ConflictException("Inventúra už beží. Najprv ju uzavrite.");
        }

        var session = new InventorySession
        {
            Id = Guid.NewGuid(),
            StartedAt = DateTimeOffset.UtcNow,
            StartedBy = string.IsNullOrWhiteSpace(startedBy) ? "staff" : startedBy.Trim(),
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
        };
        db.InventorySessions.Add(session);
        await db.SaveChangesAsync(cancellationToken);
        return MapSession(session, []);
    }

    public async Task<IReadOnlyList<InventorySessionDto>> ListSessionsAsync(
        CancellationToken cancellationToken = default)
    {
        var sessions = await db.InventorySessions
            .AsNoTracking()
            .Include(s => s.Scans)
            .ToListAsync(cancellationToken);
        return sessions
            .OrderByDescending(s => s.StartedAt)
            .Take(30)
            .Select(s => MapSession(s, s.Scans))
            .ToList();
    }

    public async Task<InventorySummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var recent = await ListSessionsAsync(cancellationToken);
        var lastClosed = recent.FirstOrDefault(s => s.ClosedAt is not null);
        var lastMissing = 0;
        if (lastClosed is not null)
        {
            var report = await GetReportAsync(lastClosed.Id, cancellationToken);
            lastMissing = report.Missing.Count;
        }

        var damaged = await db.BookCopies.AsNoTracking()
            .CountAsync(
                c => c.Status == BookCopyStatus.Damaged
                     || c.Status == BookCopyStatus.Maintenance
                     || c.Status == BookCopyStatus.Lost,
                cancellationToken);

        return new InventorySummaryDto
        {
            Sessions = recent.Count,
            OpenSessions = recent.Count(s => s.ClosedAt is null),
            LastMissing = lastMissing,
            DamagedOrLost = damaged,
            Recent = recent,
        };
    }

    public async Task<InventorySessionDto?> GetOpenAsync(CancellationToken cancellationToken = default)
    {
        var session = await db.InventorySessions
            .AsNoTracking()
            .Include(s => s.Scans)
            .FirstOrDefaultAsync(s => s.ClosedAt == null, cancellationToken);
        return session is null ? null : MapSession(session, session.Scans);
    }

    public async Task<InventoryScanDto> ScanAsync(
        Guid sessionId,
        string code,
        CancellationToken cancellationToken = default)
    {
        var session = await db.InventorySessions
            .Include(s => s.Scans)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken)
            ?? throw NotFoundException.For("Inventory session", sessionId);

        if (session.ClosedAt is not null)
        {
            throw new ConflictException("Inventúra je už uzavretá.");
        }

        var trimmed = code.Trim();
        if (trimmed.Length == 0)
        {
            throw AppValidationException.ForField("code", "code is required.");
        }

        var copy = await db.BookCopies.AsNoTracking().FirstOrDefaultAsync(
            c => c.InventoryNumber == trimmed || c.Barcode == trimmed,
            cancellationToken);

        var scan = new InventoryScan
        {
            Id = Guid.NewGuid(),
            SessionId = session.Id,
            CopyId = copy?.Id,
            Code = trimmed,
            Result = copy is null ? "unknown" : "matched",
            ScannedAt = DateTimeOffset.UtcNow,
        };
        db.InventoryScans.Add(scan);
        await db.SaveChangesAsync(cancellationToken);
        return MapScan(scan);
    }

    public async Task<InventoryReportDto> CloseAsync(
        Guid sessionId,
        CancellationToken cancellationToken = default)
    {
        var session = await db.InventorySessions
            .Include(s => s.Scans)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken)
            ?? throw NotFoundException.For("Inventory session", sessionId);

        if (session.ClosedAt is null)
        {
            session.ClosedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }

        return await BuildReportAsync(session, cancellationToken);
    }

    public async Task<InventoryReportDto> GetReportAsync(
        Guid sessionId,
        CancellationToken cancellationToken = default)
    {
        var session = await db.InventorySessions
            .AsNoTracking()
            .Include(s => s.Scans)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken)
            ?? throw NotFoundException.For("Inventory session", sessionId);
        return await BuildReportAsync(session, cancellationToken);
    }

    private async Task<InventoryReportDto> BuildReportAsync(
        InventorySession session,
        CancellationToken cancellationToken)
    {
        var expected = await db.BookCopies.AsNoTracking()
            .Where(c => c.Status != BookCopyStatus.Lost)
            .Select(c => new InventoryCopyIssueDto
            {
                CopyId = c.Id,
                BookId = c.BookId,
                InventoryNumber = c.InventoryNumber,
                Barcode = c.Barcode,
                Status = c.Status.ToString(),
                ShelfLocation = c.ShelfLocation,
            })
            .ToListAsync(cancellationToken);

        var matchedIds = session.Scans
            .Where(s => s.CopyId is not null)
            .Select(s => s.CopyId!.Value)
            .ToHashSet();

        var missing = expected.Where(c => !matchedIds.Contains(c.CopyId)).ToList();
        var damaged = await db.BookCopies.AsNoTracking()
            .Where(c =>
                c.Status == BookCopyStatus.Damaged ||
                c.Status == BookCopyStatus.Maintenance ||
                c.Status == BookCopyStatus.Lost)
            .Select(c => new InventoryCopyIssueDto
            {
                CopyId = c.Id,
                BookId = c.BookId,
                InventoryNumber = c.InventoryNumber,
                Barcode = c.Barcode,
                Status = c.Status.ToString(),
                ShelfLocation = c.ShelfLocation,
            })
            .ToListAsync(cancellationToken);

        return new InventoryReportDto
        {
            Session = MapSession(session, session.Scans),
            ExpectedCount = expected.Count,
            MatchedCount = matchedIds.Count,
            Missing = missing,
            DamagedOrLost = damaged,
            UnknownScans = session.Scans.Where(s => s.Result == "unknown").Select(MapScan).ToList(),
        };
    }

    private static InventorySessionDto MapSession(InventorySession session, IEnumerable<InventoryScan> scans)
    {
        var list = scans as ICollection<InventoryScan> ?? scans.ToList();
        return new InventorySessionDto
        {
            Id = session.Id,
            StartedAt = session.StartedAt,
            ClosedAt = session.ClosedAt,
            StartedBy = session.StartedBy,
            Notes = session.Notes,
            ScanCount = list.Count,
            MatchedCount = list.Count(s => s.Result == "matched"),
            UnknownCount = list.Count(s => s.Result == "unknown"),
        };
    }

    private static InventoryScanDto MapScan(InventoryScan scan) => new()
    {
        Id = scan.Id,
        CopyId = scan.CopyId,
        Code = scan.Code,
        Result = scan.Result,
        ScannedAt = scan.ScannedAt,
    };
}
