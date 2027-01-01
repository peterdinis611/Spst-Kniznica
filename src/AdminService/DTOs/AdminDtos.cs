namespace AdminService.DTOs;

public sealed class AdminDashboardDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public string Actor { get; init; } = string.Empty;
    public IReadOnlyList<string> Roles { get; init; } = [];
    public IReadOnlyList<ServiceHealthDto> Services { get; init; } = [];
    public int HealthyCount { get; init; }
    public int DegradedCount { get; init; }
    public int UnhealthyCount { get; init; }
}

public sealed class ServiceHealthDto
{
    public string Name { get; init; } = string.Empty;
    public string Url { get; init; } = string.Empty;
    public bool Healthy { get; init; }
    public bool Degraded { get; init; }
    public string Status { get; init; } = string.Empty;
    public int? LatencyMs { get; init; }
    public string? LiveStatus { get; init; }
    public int? LiveHttpStatus { get; init; }
    public string? ReadyUrl { get; init; }
    public bool ReadyAvailable { get; init; }
    public string? ReadyStatus { get; init; }
    public int? ReadyHttpStatus { get; init; }
    public int? ReadyLatencyMs { get; init; }
    public string? Detail { get; init; }
    public int? UptimeSeconds { get; init; }
    public long? WorkingSetBytes { get; init; }
    public int? ThreadCount { get; init; }
    public int? HttpTotal { get; init; }
    public int? Http5xx { get; init; }
    public double? HttpAvgDurationMs { get; init; }
    public IReadOnlyDictionary<string, double>? Gauges { get; init; }
    public string? CheckedAt { get; init; }
}

public sealed class ServiceRegistryDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public IReadOnlyList<ServiceEndpointDto> Services { get; init; } = [];
}

public sealed class ServiceEndpointDto
{
    public string Name { get; init; } = string.Empty;
    public string ConfigKey { get; init; } = string.Empty;
    public string BaseUrl { get; init; } = string.Empty;
    public string HealthUrl { get; init; } = string.Empty;
}

public sealed class AdminOverviewDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public string Actor { get; init; } = string.Empty;
    public IReadOnlyList<string> Roles { get; init; } = [];
    public CatalogStatsDto Catalog { get; init; } = new();
    public BookingStatsDto Bookings { get; init; } = new();
    public IReadOnlyList<ServiceHealthDto> Services { get; init; } = [];
    public int HealthyCount { get; init; }
    public int DegradedCount { get; init; }
    public int UnhealthyCount { get; init; }
    public IReadOnlyList<BookingAttentionDto> Attention { get; init; } = [];
    public SchoolYearStatsDto SchoolYear { get; init; } = new();
}

/// <summary>Best-effort school-year (1 Sep → today) loan KPIs; <see cref="Partial"/> when sampling/downstream is incomplete.</summary>
public sealed class SchoolYearStatsDto
{
    /// <summary>e.g. "2026/2027"</summary>
    public string SchoolYear { get; init; } = string.Empty;
    public string From { get; init; } = string.Empty;
    public int TotalLoans { get; init; }
    /// <summary>0–1: loans overdue now or returned late ÷ total loans.</summary>
    public double OverdueRate { get; init; }
    public IReadOnlyList<TitleLoanCountDto> TopTitles { get; init; } = [];
    public IReadOnlyList<CategoryLoanCountDto> LoansByCategory { get; init; } = [];
    public bool Partial { get; init; }
}

public sealed class TitleLoanCountDto
{
    public string Title { get; init; } = string.Empty;
    public int Count { get; init; }
}

public sealed class CategoryLoanCountDto
{
    public string Category { get; init; } = string.Empty;
    public int Count { get; init; }
}

public sealed class CatalogStatsDto
{
    public int Books { get; init; }
    public int Authors { get; init; }
    public int Categories { get; init; }
    public int AvailableBooks { get; init; }
    public bool Partial { get; init; }
}

public sealed class BookingStatsDto
{
    public int Total { get; init; }
    public int Reserved { get; init; }
    public int Active { get; init; }
    public int Overdue { get; init; }
    public int Returned { get; init; }
    public int Cancelled { get; init; }
    public bool Partial { get; init; }
}

public sealed class BookingAttentionDto
{
    public Guid Id { get; init; }
    public Guid BookId { get; init; }
    public string? BookTitle { get; init; }
    /// <summary>overdue | dueSoon | pickup</summary>
    public string? Section { get; init; }
    public string BorrowerName { get; init; } = string.Empty;
    public string BorrowerEmail { get; init; } = string.Empty;
    public int Status { get; init; }
    public DateTimeOffset DueDate { get; init; }
}

public sealed class AdminAlertsDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public string Actor { get; init; } = string.Empty;
    public int AlertCount { get; init; }
    public AdminAlertOverviewDto Overview { get; init; } = new();
    public AdminAlertNotifyDto Notify { get; init; } = new();
    public IReadOnlyList<AdminAlertDto> Alerts { get; init; } = [];
}

public sealed class AdminAlertNotifyDto
{
    public bool Enabled { get; init; }
    public IReadOnlyList<string> Recipients { get; init; } = [];
    public string LastStatus { get; init; } = "idle";
    public string? LastReason { get; init; }
    public string? LastRecipient { get; init; }
    public string? LastError { get; init; }
    public string? LastSentAt { get; init; }
    public int IntervalSeconds { get; init; } = 60;
}

public sealed class AdminAlertOverviewDto
{
    public int HealthyCount { get; init; }
    public int DegradedCount { get; init; }
    public int UnhealthyCount { get; init; }
    public bool? EmailsAvailable { get; init; }
    public bool? SmtpEnabled { get; init; }
    public string? EmailHost { get; init; }
    public int? EmailPort { get; init; }
    public int? EmailRecentCount { get; init; }
    public int? FailedEmailCount { get; init; }
    public bool? LogsAvailable { get; init; }
    public int? LogTotal { get; init; }
    public int? LogLast24Hours { get; init; }
    public int? ErrorsLast24Hours { get; init; }
    public int LogErrorWarningThreshold { get; init; }
    public int LogErrorCriticalThreshold { get; init; }
    public string? DiskName { get; init; }
    public double? DiskFreeRatio { get; init; }
    public long? DiskFreeBytes { get; init; }
    public long? DiskTotalBytes { get; init; }
    public double MinFreeDiskRatio { get; init; }
    public double CriticalFreeDiskRatio { get; init; }
    public IReadOnlyList<AdminAlertSeriesPointDto> ErrorsBySource { get; init; } = [];
    public IReadOnlyList<AdminAlertSeriesPointDto> ErrorsByHour { get; init; } = [];
}

public sealed class AdminAlertSeriesPointDto
{
    public string Label { get; init; } = string.Empty;
    public string? At { get; init; }
    public int Count { get; init; }
}

public sealed class AdminAlertDto
{
    public string Severity { get; init; } = "warning";
    public string Source { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Message { get; init; } = string.Empty;
    public string? Href { get; init; }
    public IReadOnlyList<AdminAlertFactDto> Facts { get; init; } = [];
    public IReadOnlyList<AdminAlertSampleDto> Samples { get; init; } = [];
    public IReadOnlyList<AdminAlertIncidentDto> Incidents { get; init; } = [];
}

public sealed class AdminAlertIncidentDto
{
    public string Key { get; init; } = string.Empty;
    public string Kind { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Summary { get; init; } = string.Empty;
    public string? Source { get; init; }
    public int Count { get; init; }
    public string LastOccurredAt { get; init; } = string.Empty;
    public IReadOnlyList<AdminAlertSampleDto> Samples { get; init; } = [];
}

public sealed class AdminAlertFactDto
{
    public string Label { get; init; } = string.Empty;
    public string Value { get; init; } = string.Empty;
}

public sealed class AdminAlertSampleDto
{
    public Guid Id { get; init; }
    public string OccurredAt { get; init; } = string.Empty;
    public string Level { get; init; } = string.Empty;
    public string? Source { get; init; }
    public string Message { get; init; } = string.Empty;
    public string? TraceId { get; init; }
    public string? Exception { get; init; }
}

public sealed class AdminProbeDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public IReadOnlyList<ServiceHealthDto> Services { get; init; } = [];
    public int HealthyCount { get; init; }
    public int DegradedCount { get; init; }
    public int UnhealthyCount { get; init; }
}

/// <summary>Host watchdog (<c>restart-unhealthy.py</c>) reports failed automatic restarts.</summary>
public sealed class WatchdogRestartReportDto
{
    public IReadOnlyList<string> AttemptedRestarts { get; init; } = [];
    public IReadOnlyList<string> StillUnhealthy { get; init; } = [];
}
