using EmailService.Data;
using EmailService.DTOs;
using EmailService.Options;
using EmailService.Services;
using EmailService.Templating;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using SpstKniznica.Common.Auth;

namespace EmailService.Tests.Services;

public class EmailTemplateServiceTests : IAsyncLifetime
{
    private EmailDbContext _db = null!;
    private RecordingTransport _transport = null!;
    private EmailTemplateService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<EmailDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new EmailDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();

        _transport = new RecordingTransport();
        var dispatch = new EmailDispatchService(
            _db,
            _transport,
            Microsoft.Extensions.Options.Options.Create(new SmtpOptions()),
            Microsoft.Extensions.Options.Options.Create(new EmailDispatchOptions
            {
                RequireTemplateKeyForRawSend = true,
                AllowBodyHtml = false,
                AllowedRecipientDomains = ["spst.sk"],
                MaxSendsPerMinute = 30,
            }),
            new LoanEmailHtmlRenderer(new TestHost(), NullLogger<LoanEmailHtmlRenderer>.Instance),
            new QuietAudit(),
            NullLogger<EmailDispatchService>.Instance);
        _sut = new EmailTemplateService(_db, dispatch);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task Create_slugifies_the_name_and_stores_the_template()
    {
        var saved = await _sut.CreateAsync(Draft("Pozvánka na besedu"), "admin-1");

        saved.Key.Should().Be("custom.pozvanka-na-besedu");
        saved.Name.Should().Be("Pozvánka na besedu");
        saved.UpdatedBy.Should().Be("admin-1");
        (await _sut.ListAsync()).Should().ContainSingle(t => t.Id == saved.Id);
    }

    [Fact]
    public async Task Create_strips_script_from_html_and_stores_clean_markup()
    {
        var request = Draft("Oznam");
        request.BodyHtml =
            "<p>Ahoj</p><script>alert(1)</script><a href=\"{{CatalogUrl}}\">Katalóg</a>";

        var saved = await _sut.CreateAsync(request, "admin-1");

        saved.BodyHtml.Should().NotBeNullOrWhiteSpace();
        saved.BodyHtml.Should().Contain("<p>Ahoj</p>");
        saved.BodyHtml.Should().NotContain("<script");
        saved.BodyHtml.Should().Contain("{{CatalogUrl}}");
    }

    [Fact]
    public async Task Create_rejects_html_that_sanitizes_to_empty()
    {
        var request = Draft("Oznam");
        request.BodyHtml = "<script>alert(1)</script>";

        var act = async () => await _sut.CreateAsync(request, "admin-1");

        await act.Should().ThrowAsync<ArgumentException>().WithMessage("*HTML*");
    }

    [Fact]
    public void Preview_encodes_token_values_inside_html()
    {
        var preview = _sut.Preview(new PreviewEmailTemplateRequest
        {
            Subject = "Oznam",
            BodyText = "Kniha {{BookTitle}}",
            BodyHtml = "<p>{{BorrowerName}}</p>",
            Tokens = new Dictionary<string, string>
            {
                ["BorrowerName"] = "Eva & Co",
                ["BookTitle"] = "Básne",
            },
        });

        preview.Subject.Should().Be("Oznam");
        preview.BodyText.Should().Be("Kniha Básne");
        preview.BodyHtml.Should().Be("<p>Eva &amp; Co</p>");
    }

    [Fact]
    public void Preview_rejects_markup_in_token_values()
    {
        var act = () => _sut.Preview(new PreviewEmailTemplateRequest
        {
            Subject = "Oznam",
            BodyText = "Ahoj",
            BodyHtml = "<p>{{BorrowerName}}</p>",
            Tokens = new Dictionary<string, string>
            {
                ["BorrowerName"] = "<b>Eva</b>",
            },
        });

        act.Should().Throw<ArgumentException>().WithMessage("*BorrowerName*");
    }

    [Fact]
    public async Task Send_delivers_stored_html_when_client_html_is_disabled()
    {
        var saved = await _sut.CreateAsync(Draft("Oznam"), "admin-1");

        var sent = await _sut.SendAsync(
            saved.Id,
            new SendCustomTemplateRequest
            {
                To = "reader@spst.sk",
                ToName = "Eva",
                Tokens = new Dictionary<string, string>
                {
                    ["BorrowerName"] = "Eva",
                    ["BookTitle"] = "Básne",
                },
            });

        sent.TemplateKey.Should().Be(saved.Key);
        _transport.Last.Should().NotBeNull();
        _transport.Last!.Subject.Should().Be("Ahoj Eva");
        _transport.Last.BodyHtml.Should().Contain("Eva");
        _transport.Last.BodyHtml.Should().NotContain("{{BorrowerName}}");
    }

    private static UpsertEmailTemplateRequest Draft(string name) => new()
    {
        Name = name,
        Subject = "Ahoj {{BorrowerName}}",
        BodyText = "Kniha {{BookTitle}} je pripravená.",
        BodyHtml = "<p>Ahoj {{BorrowerName}}, kniha {{BookTitle}}.</p>",
    };

    private sealed class RecordingTransport : IEmailTransport
    {
        public bool IsLive => false;
        public OutboundEmail? Last { get; private set; }

        public Task SendAsync(OutboundEmail email, CancellationToken cancellationToken = default)
        {
            Last = email;
            return Task.CompletedTask;
        }
    }

    private sealed class QuietAudit : IAuditLogger
    {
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
        }
    }

    private sealed class TestHost : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "EmailService.Tests";
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
