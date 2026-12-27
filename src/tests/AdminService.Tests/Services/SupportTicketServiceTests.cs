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

    [Fact]
    public async Task CreateAsync_strips_xss_and_stores_sql_payload_as_text()
    {
        var created = await _sut.CreateAsync(new CreateSupportTicketRequest
        {
            Subject = "<script>alert(1)</script>Katalóg",
            Message = "Popis &lt;img src=x onerror=alert(1)&gt; a dosť dlhý text.",
            PagePath = "javascript:alert(1)",
            ReporterName = "Jana",
            ReporterEmail = "jana@spst.sk",
        }, CancellationToken.None);

        var stored = await _db.SupportTickets.SingleAsync(x => x.Id == created.Id);
        stored.Subject.Should().Be("Katalóg");
        stored.Message.Should().NotContain("<");
        stored.Message.Should().NotContain("onerror");
        stored.PagePath.Should().BeNull();

        var listed = await _sut.ListAsync(null, CancellationToken.None);
        listed.Items.Should().ContainSingle(x => x.Id == created.Id);
        (await _db.SupportTickets.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task CreateAsync_keeps_sql_injection_text_literal()
    {
        const string payload = "'; DROP TABLE SupportTickets;--";
        await _sut.CreateAsync(new CreateSupportTicketRequest
        {
            Subject = payload,
            Message = "Používateľ vložil SQL text do popisu hlásenia.",
            ReporterName = "Jana",
            ReporterEmail = "jana@spst.sk",
        }, CancellationToken.None);

        var stored = await _db.SupportTickets.SingleAsync();
        stored.Subject.Should().Be(payload);
        (await _db.SupportTickets.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task ListAsync_rejects_unknown_status_filter()
    {
        var act = () => _sut.ListAsync("open' OR '1'='1", CancellationToken.None);
        await act.Should().ThrowAsync<AppValidationException>();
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
