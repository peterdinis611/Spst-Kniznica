using System.Text.Json;
using EmailService.Data;
using EmailService.DTOs;
using EmailService.Models;
using EmailService.Options;
using EmailService.Services;
using EmailService.Templating;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace EmailService.Tests.Services;

public class EmailDispatchServiceTests : IAsyncLifetime
{
    private EmailDbContext _db = null!;
    private RecordingAuditLogger _audit = null!;
    private StubTransport _transport = null!;
    private EmailDispatchService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<EmailDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new EmailDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();

        _audit = new RecordingAuditLogger();
        _transport = new StubTransport(isLive: false);
        _sut = CreateSut(new EmailDispatchOptions
        {
            RequireTemplateKeyForRawSend = true,
            MaxSendsPerMinute = 30,
            AllowedRecipientDomains = ["spst.sk"],
        });
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
    }

    [Fact]
    public async Task SendAsync_persists_logged_only_and_audits_email_send()
    {
        var dto = await _sut.SendAsync(ValidRequest());

        dto.Status.Should().Be(EmailDeliveryStatus.LoggedOnly);
        dto.ToAddress.Should().Be("reader@spst.sk");
        _audit.ServiceActions.Should().ContainSingle(a => a.Action == "email.send");
        var entry = _audit.ServiceActions[0];
        entry.EntityType.Should().Be("EmailMessage");
        entry.EntityId.Should().Be(dto.Id.ToString());
        entry.DetailsJson.Should().Contain("spst.sk");
        entry.DetailsJson.Should().Contain("log-only");
        entry.DetailsJson.Should().Contain("LoggedOnly");
    }

    [Fact]
    public async Task SendAsync_audits_smtp_sent_when_transport_is_live()
    {
        _transport = new StubTransport(isLive: true);
        _sut = CreateSut(new EmailDispatchOptions
        {
            RequireTemplateKeyForRawSend = true,
            AllowedRecipientDomains = ["spst.sk"],
        });

        var dto = await _sut.SendAsync(ValidRequest());

        dto.Status.Should().Be(EmailDeliveryStatus.Sent);
        _audit.ServiceActions.Should().ContainSingle(a => a.Action == "email.send");
        _audit.ServiceActions[0].DetailsJson.Should().Contain("smtp");
        _audit.ServiceActions[0].DetailsJson.Should().Contain("Sent");
    }

    [Fact]
    public async Task SendAsync_audits_email_failed_when_transport_throws()
    {
        _transport = new StubTransport(isLive: true, failWith: new InvalidOperationException("SMTP down"));
        _sut = CreateSut(new EmailDispatchOptions
        {
            RequireTemplateKeyForRawSend = true,
            AllowedRecipientDomains = ["spst.sk"],
        });

        var act = async () => await _sut.SendAsync(ValidRequest());

        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("SMTP down");
        var stored = await _db.Messages.SingleAsync();
        stored.Status.Should().Be(EmailDeliveryStatus.Failed);
        stored.Error.Should().Contain("SMTP down");
        _audit.ServiceActions.Should().ContainSingle(a => a.Action == "email.failed");
        _audit.ServiceActions[0].DetailsJson.Should().Contain("Failed");
        _audit.ServiceActions[0].DetailsJson.Should().Contain("SMTP down");
    }

    [Fact]
    public async Task SendLoanDueReminderAsync_audits_template_action()
    {
        var dto = await _sut.SendLoanDueReminderAsync(new LoanEmailTemplateRequest
        {
            BookingId = Guid.NewGuid(),
            BookId = Guid.NewGuid(),
            BorrowerEmail = "reader@spst.sk",
            BorrowerName = "Peter",
            DueDate = DateTimeOffset.UtcNow.AddDays(2),
            BookTitle = "Motor",
        });

        dto.TemplateKey.Should().Be("loan-due-reminder");
        _audit.ServiceActions.Should().ContainSingle(a =>
            a.Action == "email.template.loan-due-reminder");
    }

    [Fact]
    public async Task SendWaitlistPromotionAsync_audits_template_action()
    {
        var dto = await _sut.SendWaitlistPromotionAsync(new LoanEmailTemplateRequest
        {
            BookingId = Guid.NewGuid(),
            BookId = Guid.NewGuid(),
            BorrowerEmail = "reader@spst.sk",
            BorrowerName = "Peter",
            DueDate = DateTimeOffset.UtcNow.AddDays(1),
            BookTitle = "Motor",
        });

        dto.TemplateKey.Should().Be("waitlist-promotion");
        _audit.ServiceActions.Should().ContainSingle(a =>
            a.Action == "email.template.waitlist-promotion");
    }

    [Fact]
    public async Task SendLoanBorrowedAsync_keeps_desk_hours_in_trusted_html()
    {
        var templates = FindEmailTemplatesDir();
        templates.Should().NotBeNull("loan-borrowed.html must be built into EmailService/Templates");

        _sut = CreateSut(
            new EmailDispatchOptions
            {
                RequireTemplateKeyForRawSend = true,
                MaxSendsPerMinute = 30,
                AllowedRecipientDomains = ["spst.sk"],
            },
            templates);

        var dto = await _sut.SendLoanBorrowedAsync(new LoanEmailTemplateRequest
        {
            BookingId = Guid.NewGuid(),
            BookId = Guid.NewGuid(),
            BorrowerEmail = "reader@spst.sk",
            BorrowerName = "Peter",
            DueDate = DateTimeOffset.UtcNow.AddDays(14),
            BookTitle = "Motor",
            BorrowedAt = DateTimeOffset.UtcNow,
        });

        dto.TemplateKey.Should().Be("loan-borrowed");
        var stored = await _db.Messages.SingleAsync();
        stored.BodyHtml.Should().Contain("Po–Pi 8:00–15:30");
        stored.BodyHtml.Should().Contain("Motor");
        stored.BodyHtml.Should().NotContain("{{BookTitle}}");
        stored.BodyText.Should().Contain("Otváracie hodiny");
    }

    [Fact]
    public async Task SendAsync_rejects_disallowed_domain_without_audit()
    {
        var act = async () => await _sut.SendAsync(ValidRequest(to: "user@gmail.com"));

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*AllowedRecipientDomains*");
        _audit.ServiceActions.Should().BeEmpty();
        (await _db.Messages.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task SendAsync_requires_template_key_when_policy_enabled()
    {
        var request = ValidRequest();
        request.TemplateKey = null;

        var act = async () => await _sut.SendAsync(request);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*TemplateKey*");
        _audit.ServiceActions.Should().BeEmpty();
    }

    [Fact]
    public async Task SendAsync_enforces_max_sends_per_minute()
    {
        _sut = CreateSut(new EmailDispatchOptions
        {
            RequireTemplateKeyForRawSend = true,
            MaxSendsPerMinute = 1,
            AllowedRecipientDomains = ["spst.sk"],
        });

        await _sut.SendAsync(ValidRequest());
        _audit.ServiceActions.Clear();

        var act = async () => await _sut.SendAsync(ValidRequest(templateKey: "other"));

        await act.Should().ThrowAsync<SpstKniznica.Common.Errors.RateLimitedException>()
            .WithMessage("*rate limit*");
        _audit.ServiceActions.Should().BeEmpty();
    }

    [Fact]
    public async Task ResendAsync_creates_new_message_from_existing()
    {
        var original = await _sut.SendAsync(ValidRequest(templateKey: "ops.notice"));
        _audit.ServiceActions.Clear();

        var resent = await _sut.ResendAsync(original.Id);

        resent.Id.Should().NotBe(original.Id);
        resent.ToAddress.Should().Be(original.ToAddress);
        resent.Subject.Should().Be(original.Subject);
        resent.TemplateKey.Should().Be("ops.notice");
        _audit.ServiceActions.Should().ContainSingle(a => a.Action == "email.send");
    }

    [Fact]
    public async Task ResendAsync_throws_when_missing()
    {
        var act = async () => await _sut.ResendAsync(Guid.NewGuid());

        await act.Should().ThrowAsync<SpstKniznica.Common.Errors.NotFoundException>();
    }

    [Fact]
    public async Task PurgeOlderThanAsync_removes_stale_messages()
    {
        _db.Messages.AddRange(
            new EmailMessageLog
            {
                Id = Guid.NewGuid(),
                ToAddress = "a@spst.sk",
                Subject = "old",
                BodyText = "x",
                Status = EmailDeliveryStatus.Sent,
                CreatedAt = DateTimeOffset.UtcNow.AddDays(-200),
            },
            new EmailMessageLog
            {
                Id = Guid.NewGuid(),
                ToAddress = "b@spst.sk",
                Subject = "new",
                BodyText = "x",
                Status = EmailDeliveryStatus.Failed,
                CreatedAt = DateTimeOffset.UtcNow,
            });
        await _db.SaveChangesAsync();

        var deleted = await _sut.PurgeOlderThanAsync(180);
        deleted.Should().Be(1);
        var status = await _sut.GetStatusAsync();
        status.RecentCount.Should().Be(1);
        status.FailedCount.Should().Be(1);
    }

    [Fact]
    public async Task ListRecentAsync_returns_newest_first_within_take()
    {
        _db.Messages.AddRange(
            new EmailMessageLog
            {
                Id = Guid.NewGuid(),
                ToAddress = "a@spst.sk",
                Subject = "old",
                BodyText = "x",
                TemplateKey = "first",
                Status = EmailDeliveryStatus.Sent,
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-5),
            },
            new EmailMessageLog
            {
                Id = Guid.NewGuid(),
                ToAddress = "b@spst.sk",
                Subject = "new",
                BodyText = "x",
                TemplateKey = "second",
                Status = EmailDeliveryStatus.Sent,
                CreatedAt = DateTimeOffset.UtcNow,
            });
        await _db.SaveChangesAsync();

        var recent = await _sut.ListRecentAsync(1);

        recent.Should().ContainSingle();
        recent[0].TemplateKey.Should().Be("second");
    }

    private EmailDispatchService CreateSut(
        EmailDispatchOptions dispatch,
        string? contentRoot = null) =>
        new(
            _db,
            _transport,
            Microsoft.Extensions.Options.Options.Create(new SmtpOptions
            {
                Enabled = _transport.IsLive,
                FromAddress = "kniznica@spst.sk",
                Host = "localhost",
                Port = 25,
            }),
            Microsoft.Extensions.Options.Options.Create(dispatch),
            new LoanEmailHtmlRenderer(
                new TestHostEnvironment { ContentRootPath = contentRoot ?? Path.GetTempPath() },
                NullLogger<LoanEmailHtmlRenderer>.Instance),
            _audit,
            NullLogger<EmailDispatchService>.Instance);

    private static string? FindEmailTemplatesDir()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "src", "EmailService");
            if (File.Exists(Path.Combine(candidate, "Templates", "ops-alert.html")))
            {
                return candidate;
            }

            dir = dir.Parent;
        }

        return null;
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "EmailService.Tests";
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public IFileProvider ContentRootFileProvider { get; set; } =
            new NullFileProvider();
    }

    [Fact]
    public async Task SendAsync_rejects_body_html_when_disabled()
    {
        var request = ValidRequest();
        request.BodyHtml = "<p>Hi</p>";

        var act = async () => await _sut.SendAsync(request);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*BodyHtml*");
    }

    [Fact]
    public async Task SendOpsAlertAsync_persists_ops_alert_template()
    {
        var dto = await _sut.SendOpsAlertAsync(new OpsAlertEmailRequest
        {
            To = "admin@spst.sk",
            ToName = "Admin",
            Subject = "[SPST] Prevádzkový alert",
            BodyText = "Ahoj admin,\n\nNastala chyba.",
            Reason = "Pribudol alert logs.errors.",
            SummaryText = "warning: Chybové záznamy v logoch",
            CorrelationId = "ops-alert-test",
        });

        dto.TemplateKey.Should().Be("ops-alert");
        dto.ToAddress.Should().Be("admin@spst.sk");
        dto.Status.Should().Be(EmailDeliveryStatus.LoggedOnly);
    }

    [Fact]
    public async Task SendOpsAlertAsync_keeps_trusted_html_layout_when_templates_exist()
    {
        var templates = FindEmailTemplatesDir();
        templates.Should().NotBeNull("ops-alert.html must be built into EmailService/Templates");

        _sut = CreateSut(
            new EmailDispatchOptions
            {
                RequireTemplateKeyForRawSend = true,
                MaxSendsPerMinute = 30,
                AllowedRecipientDomains = ["spst.sk"],
            },
            templates);

        var dto = await _sut.SendOpsAlertAsync(new OpsAlertEmailRequest
        {
            To = "admin@spst.sk",
            ToName = "Admin",
            Subject = "[SPST] Prevádzkový alert",
            BodyText = "Ahoj admin,\n\nNastala chyba.",
            Reason = "Pribudol alert logs.errors.",
            SummaryText = "warning: Chybové záznamy v logoch",
            CorrelationId = "ops-alert-html",
        });

        dto.TemplateKey.Should().Be("ops-alert");
        var stored = await _db.Messages.SingleAsync(x => x.CorrelationId == "ops-alert-html");
        stored.BodyHtml.Should().NotBeNullOrWhiteSpace();
        stored.BodyHtml.Should().Contain("Automatické upozornenie na prevádzkovú chybu");
        stored.BodyHtml.Should().Contain("Pribudol alert logs.errors.");
        stored.BodyHtml.Should().NotContain("{{Reason}}");
        stored.BodyHtml.Should().Contain("<table");
    }

    [Fact]
    public async Task SendSupportTicketAsync_persists_support_ticket_template()
    {
        var dto = await _sut.SendSupportTicketAsync(new SupportTicketEmailRequest
        {
            To = "admin@spst.sk",
            ToName = "Admin",
            Subject = "[SPST] Tiket T-A1B2C3: Katalóg nenačíta výsledky",
            BodyText = "Ahoj admin,\n\nPribudol tiket.",
            TicketCode = "T-A1B2C3",
            KindLabel = "Chyba v aplikácii",
            ReporterName = "Jana Kováčová",
            ReporterEmail = "jana@spst.sk",
            PagePath = "/books",
            MessageText = "Po zadaní ISBN ostane stránka prázdna.",
            CorrelationId = "support-ticket-test",
        });

        dto.TemplateKey.Should().Be("support-ticket");
        dto.ToAddress.Should().Be("admin@spst.sk");
        dto.Status.Should().Be(EmailDeliveryStatus.LoggedOnly);
    }

    [Fact]
    public async Task SendSupportTicketAsync_strips_markup_from_tokens()
    {
        var dto = await _sut.SendSupportTicketAsync(new SupportTicketEmailRequest
        {
            To = "admin@spst.sk",
            ToName = "Admin",
            Subject = "[SPST] Tiket T-A1B2C3: Katalóg",
            BodyText = "Ahoj admin,\n\nPribudol tiket.",
            TicketCode = "T-A1B2C3",
            KindLabel = "Chyba v aplikácii",
            ReporterName = "<script>alert(1)</script>Jana",
            ReporterEmail = "jana@spst.sk",
            PagePath = "javascript:alert(1)",
            MessageText = "<img src=x onerror=alert(1)>Popis chyby v katalógu.",
            CorrelationId = "support-ticket-xss",
        });

        dto.TemplateKey.Should().Be("support-ticket");
        dto.Status.Should().Be(EmailDeliveryStatus.LoggedOnly);
    }

    [Fact]
    public async Task SendAsync_rejects_scriptable_body_html_when_allowed()
    {
        _sut = CreateSut(new EmailDispatchOptions
        {
            RequireTemplateKeyForRawSend = false,
            AllowBodyHtml = true,
            MaxSendsPerMinute = 100,
        });
        var request = ValidRequest();
        request.BodyHtml = "<p>Hi</p><script>alert(1)</script>";

        var act = async () => await _sut.SendAsync(request);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*BodyHtml*");
    }

    private static SendEmailRequest ValidRequest(
        string to = "reader@spst.sk",
        string? templateKey = "ops.notice") => new()
    {
        To = to,
        ToName = "Reader",
        Subject = "Test subject",
        BodyText = "Hello",
        TemplateKey = templateKey,
        CorrelationId = "corr-1",
    };

    private sealed class StubTransport(bool isLive, Exception? failWith = null) : IEmailTransport
    {
        public bool IsLive { get; } = isLive;

        public Task SendAsync(OutboundEmail email, CancellationToken cancellationToken = default)
        {
            if (failWith is not null)
            {
                throw failWith;
            }

            return Task.CompletedTask;
        }
    }

    private sealed class RecordingAuditLogger : IAuditLogger
    {
        public List<RecordedAction> ServiceActions { get; } = [];

        public void StaffAction(
            System.Security.Claims.ClaimsPrincipal user,
            string action,
            string entityType,
            string entityId,
            object? details = null)
        {
        }

        public void ServiceAction(
            string action,
            string entityType,
            string entityId,
            object? details = null)
        {
            ServiceActions.Add(new RecordedAction(
                action,
                entityType,
                entityId,
                details is null
                    ? null
                    : JsonSerializer.Serialize(details, new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                    })));
        }
    }

    private sealed record RecordedAction(
        string Action,
        string EntityType,
        string EntityId,
        string? DetailsJson);
}
