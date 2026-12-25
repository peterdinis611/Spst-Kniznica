using System.ComponentModel.DataAnnotations;

namespace AdminService.DTOs;

public sealed class ClientErrorReportRequest
{
    [Required, MaxLength(500)]
    public string Message { get; set; } = string.Empty;

    [MaxLength(240)]
    public string? Path { get; set; }

    [MaxLength(80)]
    public string? Digest { get; set; }

    [MaxLength(40)]
    public string? Source { get; set; }

    [MaxLength(40)]
    public string? Name { get; set; }
}
