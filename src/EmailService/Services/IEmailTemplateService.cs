using EmailService.DTOs;

namespace EmailService.Services;

public interface IEmailTemplateService
{
    Task<IReadOnlyList<EmailTemplateDto>> ListAsync(CancellationToken cancellationToken = default);

    Task<EmailTemplateDto?> GetAsync(Guid id, CancellationToken cancellationToken = default);

    Task<EmailTemplateDto> CreateAsync(
        UpsertEmailTemplateRequest request,
        string? updatedBy,
        CancellationToken cancellationToken = default);

    Task<EmailTemplateDto> UpdateAsync(
        Guid id,
        UpsertEmailTemplateRequest request,
        string? updatedBy,
        CancellationToken cancellationToken = default);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);

    EmailTemplatePreviewDto Preview(PreviewEmailTemplateRequest request);

    Task<EmailMessageDto> SendAsync(
        Guid id,
        SendCustomTemplateRequest request,
        CancellationToken cancellationToken = default);
}
