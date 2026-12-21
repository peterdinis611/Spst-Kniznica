using AdminService.DTOs;
using AdminService.Services;
using FluentAssertions;

namespace AdminService.Tests.Services;

public class AdminAlertNotifyTests
{
    [Fact]
    public void Fingerprint_changes_when_incident_count_grows()
    {
        var first = Snapshot(errorCount: 30, incidentCount: 3);
        var grown = Snapshot(errorCount: 34, incidentCount: 7);

        AdminAlertFingerprint.Compute(first).Should().NotBe(AdminAlertFingerprint.Compute(grown));
        AdminAlertFingerprint.DescribeChange(AdminAlertFingerprint.Canonical(first), grown)
            .Should().Contain("rozvinul");
    }

    [Fact]
    public void Fingerprint_is_stable_for_the_same_alert_scope()
    {
        var left = Snapshot(errorCount: 30, incidentCount: 3);
        var right = Snapshot(errorCount: 30, incidentCount: 3);

        AdminAlertFingerprint.Compute(left).Should().Be(AdminAlertFingerprint.Compute(right));
    }

    [Fact]
    public void Mail_includes_incident_detail_without_trace_or_exception()
    {
        var snapshot = Snapshot(errorCount: 30, incidentCount: 3);
        var (subject, body) = AdminAlertMailComposer.Compose(
            snapshot,
            "Pribudol alert logs.errors (LogService).",
            "http://localhost:3000");

        subject.Should().Contain("Kritický alert");
        body.Should().Contain("Waitlist čitateľa padá");
        body.Should().Contain("SQLite nevie radiť stĺpce DateTimeOffset");
        body.Should().NotContain("Trace:");
        body.Should().NotContain("NotSupportedException");
        body.Should().NotContain("System.NotSupportedException");
        body.Should().Contain("/admin#/tools/alerts");
        body.Should().Contain("Voľné bajty: 5,8 GB");
    }

    private static AdminAlertsDto Snapshot(int errorCount, int incidentCount) =>
        new()
        {
            GeneratedAt = "2026-12-19T10:08:17Z",
            Actor = "alert-watcher",
            AlertCount = 2,
            Overview = new AdminAlertOverviewDto
            {
                HealthyCount = 9,
                UnhealthyCount = 0,
                ErrorsLast24Hours = errorCount,
                LogLast24Hours = 3700,
                DiskName = "/",
                DiskFreeRatio = 0.01,
                DiskFreeBytes = 5_800_000_000,
                DiskTotalBytes = 494_384_795_648,
                FailedEmailCount = 0,
            },
            Alerts =
            [
                new AdminAlertDto
                {
                    Severity = "critical",
                    Source = "LogService",
                    Code = "logs.errors",
                    Title = "Chybové záznamy v logoch",
                    Message = $"Za posledných 24 hodín pribudlo {errorCount} chybových záznamov.",
                    Facts =
                    [
                        new AdminAlertFactDto { Label = "Chyby za 24 h", Value = errorCount.ToString() },
                    ],
                    Incidents =
                    [
                        new AdminAlertIncidentDto
                        {
                            Key = "waitlist",
                            Kind = "waitlist-mine",
                            Title = "Waitlist čitateľa padá",
                            Summary = "GET /api/bookings/waitlist/mine končí chybou 500. SQLite nevie radiť stĺpce DateTimeOffset.",
                            Source = "BookingService",
                            Count = incidentCount,
                            LastOccurredAt = "2026-12-19T09:45:15Z",
                            Samples =
                            [
                                new AdminAlertSampleDto
                                {
                                    Id = Guid.Parse("93b68bec-60b2-44fb-9e53-c3e9e9afaa67"),
                                    OccurredAt = "2026-12-19T09:45:15Z",
                                    Level = "Error",
                                    Source = "BookingService",
                                    Message = "HTTP \"GET\" \"/api/bookings/waitlist/mine\" responded 500",
                                    TraceId = "0HNQTMI4NJ3AF:00000002",
                                    Exception = "System.NotSupportedException: SQLite does not support expressions of type 'DateTimeOffset' in ORDER BY clauses.",
                                },
                            ],
                        },
                    ],
                },
                new AdminAlertDto
                {
                    Severity = "critical",
                    Source = "host",
                    Code = "disk.low",
                    Title = "Málo voľného miesta na disku",
                    Message = "Na / ostáva 1 % voľného miesta.",
                    Facts =
                    [
                        new AdminAlertFactDto { Label = "Voľné bajty", Value = "5,8 GB" },
                    ],
                },
            ],
        };
}
