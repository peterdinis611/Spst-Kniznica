using AdminService.Data;
using AdminService.DTOs;
using AdminService.Models;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Services;

public sealed class SiteAppearanceService(AdminDbContext db)
{
    public async Task<SiteAppearanceDto> GetAsync(CancellationToken cancellationToken)
    {
        var row = await EnsureRowAsync(cancellationToken);
        return ToDto(row);
    }

    public async Task<SiteAppearanceDto> SaveAsync(
        UpdateSiteAppearanceRequest request,
        CancellationToken cancellationToken)
    {
        var row = await EnsureRowAsync(cancellationToken);
        row.ChristmasThemeEnabled = request.ChristmasThemeEnabled;
        row.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(row);
    }

    private async Task<SiteAppearance> EnsureRowAsync(CancellationToken cancellationToken)
    {
        var row = await db.SiteAppearances.SingleOrDefaultAsync(x => x.Id == 1, cancellationToken);
        if (row is not null) return row;

        row = new SiteAppearance { Id = 1, ChristmasThemeEnabled = false };
        db.SiteAppearances.Add(row);
        await db.SaveChangesAsync(cancellationToken);
        return row;
    }

    private static SiteAppearanceDto ToDto(SiteAppearance row) => new()
    {
        ChristmasThemeEnabled = row.ChristmasThemeEnabled,
        UpdatedAt = row.UpdatedAt,
    };
}
