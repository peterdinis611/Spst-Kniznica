using AdminService.Data;
using AdminService.DTOs;
using AdminService.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Tests.Services;

public class SiteAppearanceServiceTests : IAsyncLifetime
{
    private AdminDbContext _db = null!;
    private SiteAppearanceService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<AdminDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new AdminDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new SiteAppearanceService(_db);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task GetAsync_defaults_to_christmas_theme_off()
    {
        var appearance = await _sut.GetAsync(CancellationToken.None);
        appearance.ChristmasThemeEnabled.Should().BeFalse();
    }

    [Fact]
    public async Task SaveAsync_persists_admin_toggle()
    {
        var saved = await _sut.SaveAsync(
            new UpdateSiteAppearanceRequest { ChristmasThemeEnabled = true },
            CancellationToken.None);

        saved.ChristmasThemeEnabled.Should().BeTrue();
        saved.UpdatedAt.Should().NotBeNull();

        var loaded = await _sut.GetAsync(CancellationToken.None);
        loaded.ChristmasThemeEnabled.Should().BeTrue();
    }
}
