using AdminService.Data;
using AdminService.DTOs;
using AdminService.Models;
using AdminService.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using SpstKniznica.Common.Errors;

namespace AdminService.Tests.Services;

public class SupportTicketServiceTests : IAsyncLifetime
{
    private AdminDbContext _db = null!;
    private SupportTicketService _sut = null!;
    private readonly FakeMailer _mailer = new();

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<AdminDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new AdminDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new SupportTicketService(
            _db,
            _mailer,
            NullLogger<SupportTicketService>.Instance);
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_stores_ticket_and_notifies_admin()
    {
        var created = await _sut.CreateAsync(new CreateSupportTicketRequest
        {
            Kind = "bug",
            Subject = "Katalóg nenačíta výsledky",
            Message = "Po zadaní ISBN ostane stránka prázdna.",
            PagePath = "/books",
            ReporterName = "Jana Kováčová",
            ReporterEmail = "Jana@spst.sk",
            Source = "web",
        }, CancellationToken.None);

        created.Code.Should().StartWith("T-");
        created.Status.Should().Be("open");
        _mailer.Sent.Should().ContainSingle(x => x.Code == created.Code);

        var stored = await _db.SupportTickets.SingleAsync();
        stored.ReporterEmail.Should().Be("jana@spst.sk");
        stored.NotifyStatus.Should().Be("sent");
    }

    [Fact]
    public async Task CreateAsync_rejects_short_message()
    {
        var act = () => _sut.CreateAsync(new CreateSupportTicketRequest
        {
            Subject = "Chyba",
            Message = "krátke",
            ReporterName = "Jana",
            ReporterEmail = "jana@spst.sk",
        }, CancellationToken.None);

        await act.Should().ThrowAsync<AppValidationException>();
    }

    [Fact]
    public async Task UpdateAsync_closes_ticket()
    {
        var created = await _sut.CreateAsync(new CreateSupportTicketRequest
        {
            Subject = "Prihlásenie padá",
            Message = "Po návrate z Entra ostane prázdna stránka.",
            ReporterName = "Jana",
            ReporterEmail = "jana@spst.sk",
        }, CancellationToken.None);

        var updated = await _sut.UpdateAsync(created.Id, new UpdateSupportTicketRequest
        {
            Status = "closed",
            StaffNote = "Opravené v proxy.",
        }, CancellationToken.None);

        updated.Status.Should().Be("closed");
        updated.StaffNote.Should().Be("Opravené v proxy.");
        updated.ClosedAt.Should().NotBeNull();
    }

    private sealed class FakeMailer : ISupportTicketMailer
    {
        public List<SupportTicket> Sent { get; } = [];

        public Task<(string Status, string? Error)> NotifyAsync(
            SupportTicket ticket,
            CancellationToken cancellationToken)
        {
            Sent.Add(ticket);
            return Task.FromResult<(string, string?)>(("sent", null));
        }
    }
}
