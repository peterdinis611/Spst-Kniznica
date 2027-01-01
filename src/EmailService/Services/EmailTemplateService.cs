using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using EmailService.Data;
using EmailService.DTOs;
using EmailService.Models;
using EmailService.Templating;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace EmailService.Services;

public sealed partial class EmailTemplateService(
    EmailDbContext db,
    IEmailDispatchService dispatch) : IEmailTemplateService
{
    public const int MaxTemplates = 40;

    public async Task<IReadOnlyList<EmailTemplateDto>> ListAsync(CancellationToken cancellationToken = default)
    {
        var items = await db.Templates.AsNoTracking().ToListAsync(cancellationToken);
        return items
            .OrderByDescending(x => x.UpdatedAt)
            .Select(ToDto)
            .ToList();
    }

    public async Task<EmailTemplateDto?> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.Templates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        return item is null ? null : ToDto(item);
    }

    public async Task<EmailTemplateDto> CreateAsync(
        UpsertEmailTemplateRequest request,
        string? updatedBy,
        CancellationToken cancellationToken = default)
    {
        var count = await db.Templates.CountAsync(cancellationToken);
        if (count >= MaxTemplates)
        {
            throw new ArgumentException($"Najviac {MaxTemplates} vlastných šablón.");
        }

        var draft = Validate(request);
        if (await db.Templates.AnyAsync(x => x.Key == draft.Key, cancellationToken))
        {
            throw new ConflictException("Šablóna s týmto kľúčom už existuje.");
        }

        var entity = new EmailTemplate
        {
            Id = Guid.NewGuid(),
            Key = draft.Key,
            Name = draft.Name,
            Subject = draft.Subject,
            BodyText = draft.BodyText,
            BodyHtml = draft.BodyHtml,
            UpdatedAt = DateTimeOffset.UtcNow,
            UpdatedBy = updatedBy,
        };
        db.Templates.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(entity);
    }

    public async Task<EmailTemplateDto> UpdateAsync(
        Guid id,
        UpsertEmailTemplateRequest request,
        string? updatedBy,
        CancellationToken cancellationToken = default)
    {
        var entity = await db.Templates.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw NotFoundException.For("Šablóna", id);

        var draft = Validate(request);
        var taken = await db.Templates.AnyAsync(
            x => x.Key == draft.Key && x.Id != id,
            cancellationToken);
        if (taken)
        {
            throw new ConflictException("Šablóna s týmto kľúčom už existuje.");
        }

        entity.Key = draft.Key;
        entity.Name = draft.Name;
        entity.Subject = draft.Subject;
        entity.BodyText = draft.BodyText;
        entity.BodyHtml = draft.BodyHtml;
        entity.UpdatedAt = DateTimeOffset.UtcNow;
        entity.UpdatedBy = updatedBy;
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(entity);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await db.Templates.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw NotFoundException.For("Šablóna", id);
        db.Templates.Remove(entity);
        await db.SaveChangesAsync(cancellationToken);
    }

    public EmailTemplatePreviewDto Preview(PreviewEmailTemplateRequest request)
    {
        var tokens = NormalizeTokens(request.Tokens);
        var subject = EmailTemplateRenderer.ApplyPlain(RequirePlain(request.Subject, "Predmet"), tokens);
        var body = EmailTemplateRenderer.ApplyPlain(RequirePlain(request.BodyText, "Text"), tokens);
        if (!HtmlSafety.IsPlainText(subject) || subject.Length > 500)
        {
            throw new ArgumentException("Predmet po dosadení polí musí ostať obyčajný text do 500 znakov.");
        }

        string? html = null;
        if (!string.IsNullOrWhiteSpace(request.BodyHtml))
        {
            var cleaned = HtmlSafety.SanitizeEmailHtml(request.BodyHtml);
            if (string.IsNullOrWhiteSpace(cleaned) || !HtmlSafety.IsSafeHtmlFragment(cleaned))
            {
                throw new ArgumentException(
                    "HTML obsahuje nepovolený aktívny obsah (skript, iframe, štýl, obsluha udalosti).");
            }

            html = EmailTemplateRenderer.ApplyHtml(cleaned, tokens);
            html = HtmlSafety.SanitizeEmailHtml(html);
            if (string.IsNullOrWhiteSpace(html) || !HtmlSafety.IsSafeHtmlFragment(html))
            {
                throw new ArgumentException("HTML po dosadení polí neprešlo kontrolou.");
            }
        }

        return new EmailTemplatePreviewDto
        {
            Subject = subject,
            BodyText = body,
            BodyHtml = html,
        };
    }

    public async Task<EmailMessageDto> SendAsync(
        Guid id,
        SendCustomTemplateRequest request,
        CancellationToken cancellationToken = default)
    {
        var entity = await db.Templates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw NotFoundException.For("Šablóna", id);

        var preview = Preview(new PreviewEmailTemplateRequest
        {
            Subject = entity.Subject,
            BodyText = entity.BodyText,
            BodyHtml = entity.BodyHtml,
            Tokens = request.Tokens,
        });

        return await dispatch.SendStoredHtmlAsync(
            new SendEmailRequest
            {
                To = request.To,
                ToName = request.ToName,
                Subject = preview.Subject,
                BodyText = preview.BodyText,
                BodyHtml = preview.BodyHtml,
                TemplateKey = entity.Key,
                CorrelationId = entity.Id.ToString("N"),
            },
            cancellationToken);
    }

    private static Validated Validate(UpsertEmailTemplateRequest request)
    {
        var name = RequirePlain(request.Name, "Názov").Trim();
        if (name.Length is < 1 or > 80)
        {
            throw new ArgumentException("Názov má mať 1 až 80 znakov.");
        }

        var key = NormalizeKey(request.Key, name);
        var subject = RequirePlain(request.Subject, "Predmet").Trim();
        if (subject.Length is < 1 or > 500)
        {
            throw new ArgumentException("Predmet má mať 1 až 500 znakov.");
        }

        var body = RequirePlain(request.BodyText, "Text").Trim();
        if (body.Length is < 1 or > 20_000)
        {
            throw new ArgumentException("Text šablóny je prázdny alebo príliš dlhý.");
        }

        string? html = null;
        if (!string.IsNullOrWhiteSpace(request.BodyHtml))
        {
            if (request.BodyHtml.Length > 100_000)
            {
                throw new ArgumentException("HTML šablóny je príliš dlhé.");
            }

            html = HtmlSafety.SanitizeEmailHtml(request.BodyHtml);
            if (string.IsNullOrWhiteSpace(html) || !HtmlSafety.IsSafeHtmlFragment(html))
            {
                throw new ArgumentException(
                    "HTML obsahuje nepovolený aktívny obsah (skript, iframe, štýl, obsluha udalosti).");
            }
        }

        return new Validated(key, name, subject, body, html);
    }

    internal static string NormalizeKey(string? requested, string name)
    {
        var raw = string.IsNullOrWhiteSpace(requested) ? Slug(name) : requested.Trim().ToLowerInvariant();
        if (!raw.StartsWith("custom.", StringComparison.Ordinal))
        {
            raw = "custom." + raw.Trim('.');
        }

        if (!KeyRegex().IsMatch(raw))
        {
            throw new ArgumentException(
                "Kľúč môže obsahovať len malé písmená, čísla a pomlčky, s predponou custom.");
        }

        return raw;
    }

    private static string Slug(string name)
    {
        var normalized = name.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            if (char.IsAsciiLetterOrDigit(c))
            {
                sb.Append(char.ToLowerInvariant(c));
            }
            else if (sb.Length > 0 && sb[^1] != '-')
            {
                sb.Append('-');
            }
        }

        var slug = sb.ToString().Trim('-');
        if (slug.Length == 0)
        {
            slug = "sablona";
        }

        return slug.Length > 60 ? slug[..60].Trim('-') : slug;
    }

    private static Dictionary<string, string> NormalizeTokens(Dictionary<string, string>? tokens)
    {
        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        if (tokens is null)
        {
            return result;
        }

        if (tokens.Count > 24)
        {
            throw new ArgumentException("Najviac 24 polí v jednej šablóne.");
        }

        foreach (var (key, value) in tokens)
        {
            if (string.IsNullOrWhiteSpace(key) || !TokenNameRegex().IsMatch(key))
            {
                throw new ArgumentException($"Neplatný názov poľa „{key}\".");
            }

            if (value is { Length: > 500 } || !HtmlSafety.IsPlainText(value))
            {
                throw new ArgumentException($"Pole {key} musí byť obyčajný text do 500 znakov.");
            }

            result[key] = value ?? string.Empty;
        }

        return result;
    }

    private static string RequirePlain(string? value, string label)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException($"{label} je povinný.");
        }

        if (!HtmlSafety.IsPlainText(value))
        {
            throw new ArgumentException($"{label} musí byť obyčajný text, bez HTML.");
        }

        return value;
    }

    private static EmailTemplateDto ToDto(EmailTemplate entity) => new()
    {
        Id = entity.Id,
        Key = entity.Key,
        Name = entity.Name,
        Subject = entity.Subject,
        BodyText = entity.BodyText,
        BodyHtml = entity.BodyHtml,
        UpdatedAt = entity.UpdatedAt,
        UpdatedBy = entity.UpdatedBy,
    };

    [GeneratedRegex(@"^custom\.[a-z0-9]+(?:-[a-z0-9]+)*$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex KeyRegex();

    [GeneratedRegex(@"^[A-Za-z][A-Za-z0-9]{0,40}$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex TokenNameRegex();

    private sealed record Validated(
        string Key,
        string Name,
        string Subject,
        string BodyText,
        string? BodyHtml);
}
