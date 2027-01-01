using FluentAssertions;
using SpstKniznica.Common.Text;

namespace SpstKniznica.Common.Tests.Text;

public class HtmlSafetyTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Elektrotechnika I")]
    [InlineData("Line\nbreak\tand tab")]
    public void IsPlainText_accepts_safe_values(string? value)
    {
        HtmlSafety.IsPlainText(value).Should().BeTrue();
    }

    [Theory]
    [InlineData("<script>alert(1)</script>")]
    [InlineData("Title </script><script>")]
    [InlineData("a\0b")]
    [InlineData("bell\u0007")]
    public void IsPlainText_rejects_markup_and_controls(string value)
    {
        HtmlSafety.IsPlainText(value).Should().BeFalse();
    }

    [Fact]
    public void ToPlainText_strips_tags_entities_and_controls()
    {
        HtmlSafety.ToPlainText("  <b>Zlá signatúra</b>  ", 160)
            .Should().Be("Zlá signatúra");
        HtmlSafety.ToPlainText("&lt;script&gt;alert(1)&lt;/script&gt;Katalóg", 160)
            .Should().Be("Katalóg");
        HtmlSafety.ToPlainText("riadok\n<script>x</script>", 160, allowNewlines: true)
            .Should().Be("riadok");
        HtmlSafety.ToPlainText("a\0b\u202Ecd", 160).Should().Be("abcd");
        HtmlSafety.ToPlainText(new string('x', 10_000) + "<b>keep</b>", 8)
            .Should().Be("xxxxxxxx");
    }

    [Theory]
    [InlineData("/books")]
    [InlineData("/books?q=data")]
    [InlineData("/report-issue")]
    public void SafeRelativePath_accepts_site_paths(string path)
    {
        HtmlSafety.SafeRelativePath(path).Should().Be(path);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("//evil.example/x")]
    [InlineData("/\\evil")]
    [InlineData("https://evil.example")]
    [InlineData("/books?next=javascript:alert(1)")]
    public void SafeRelativePath_rejects_unsafe_paths(string path)
    {
        HtmlSafety.SafeRelativePath(path).Should().BeNull();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("https://covers.openlibrary.org/b/isbn/9780131103627-L.jpg")]
    [InlineData("http://localhost:3000/cover.png")]
    public void IsSafeHttpUrl_accepts_http_https_or_blank(string? value)
    {
        HtmlSafety.IsSafeHttpUrl(value).Should().BeTrue();
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("data:text/html,<script>")]
    [InlineData("//evil.example/x")]
    [InlineData("/relative.jpg")]
    [InlineData("ftp://files.example/a.jpg")]
    public void IsSafeHttpUrl_rejects_non_http(string value)
    {
        HtmlSafety.IsSafeHttpUrl(value).Should().BeFalse();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("https://covers.openlibrary.org/b/isbn/9780131103627-L.jpg")]
    [InlineData("https://upload.wikimedia.org/wikipedia/commons/5/51/1984_first_edition_cover.jpg")]
    public void IsSafeCoverUrl_accepts_https_allowlisted_hosts_or_blank(string? value)
    {
        HtmlSafety.IsSafeCoverUrl(value).Should().BeTrue();
    }

    [Theory]
    [InlineData("http://covers.openlibrary.org/b/id/1-L.jpg")]
    [InlineData("https://cdn.example/cover.jpg")]
    [InlineData("https://evilcovers.openlibrary.org.attacker.test/x.jpg")]
    [InlineData("javascript:alert(1)")]
    public void IsSafeCoverUrl_rejects_http_and_unknown_hosts(string value)
    {
        HtmlSafety.IsSafeCoverUrl(value).Should().BeFalse();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("<p>Hello <strong>reader</strong></p>")]
    public void IsSafeHtmlFragment_allows_simple_markup(string? html)
    {
        HtmlSafety.IsSafeHtmlFragment(html).Should().BeTrue();
    }

    [Theory]
    [InlineData("<script>alert(1)</script>")]
    [InlineData("<img src=x onerror=alert(1)>")]
    [InlineData("<a href=\"javascript:alert(1)\">x</a>")]
    [InlineData("<iframe src=https://evil></iframe>")]
    [InlineData("<svg onload=alert(1)>")]
    [InlineData("<form action=https://evil><input></form>")]
    [InlineData("<meta http-equiv=refresh content=0;url=https://evil>")]
    [InlineData("<a href=\"data:text/html,<script>alert(1)</script>\">x</a>")]
    public void IsSafeHtmlFragment_rejects_active_content(string html)
    {
        HtmlSafety.IsSafeHtmlFragment(html).Should().BeFalse();
    }

    [Fact]
    public void IsSafeTrustedEmailDocument_allows_charset_meta_and_tables()
    {
        const string html =
            """
            <html><head><meta content="text/html; charset=UTF-8" http-equiv="Content-Type"/></head>
            <body><table><tr><td>Alert</td></tr></table></body></html>
            """;

        HtmlSafety.IsSafeTrustedEmailDocument(html).Should().BeTrue();
        HtmlSafety.IsSafeHtmlFragment(html).Should().BeFalse();
    }

    [Theory]
    [InlineData("<meta http-equiv=refresh content=0;url=https://evil>")]
    [InlineData("<html><body><script>alert(1)</script></body></html>")]
    [InlineData("<table><tr><td onclick=\"alert(1)\">x</td></tr></table>")]
    public void IsSafeTrustedEmailDocument_rejects_active_content(string html)
    {
        HtmlSafety.IsSafeTrustedEmailDocument(html).Should().BeFalse();
    }

    [Fact]
    public void HtmlSafety_init_does_not_impose_a_process_wide_regex_timeout()
    {
        HtmlSafety.IsPlainText("katalóg").Should().BeTrue();

        AppContext.GetData("REGEX_DEFAULT_MATCH_TIMEOUT").Should().BeNull(
            "a 250 ms process-wide timeout breaks Microsoft.Data.Sqlite connection-string parsing");
    }

    [Fact]
    public void Encode_escapes_angle_brackets()
    {
        HtmlSafety.Encode("<b>x</b>").Should().Be("&lt;b&gt;x&lt;/b&gt;");
    }

    [Fact]
    public void SanitizeEmailHtml_strips_script_and_keeps_token_href()
    {
        var cleaned = HtmlSafety.SanitizeEmailHtml(
            "<p style=\"color:#8c3a2f\">Ahoj</p><script>alert(1)</script><a href=\"{{CatalogUrl}}\">Katalóg</a>");

        cleaned.Should().Contain("<p");
        cleaned.Should().Contain("Ahoj");
        cleaned.Should().NotContain("<script");
        cleaned.Should().Contain("href=\"{{CatalogUrl}}\"");
        HtmlSafety.IsSafeHtmlFragment(cleaned).Should().BeTrue();
    }

    [Fact]
    public void SanitizeEmailHtml_removes_event_handlers_and_javascript_urls()
    {
        var cleaned = HtmlSafety.SanitizeEmailHtml(
            "<p onclick=\"alert(1)\">x</p><a href=\"javascript:alert(1)\">y</a>");

        cleaned.Should().NotContain("onclick");
        cleaned.Should().NotContain("javascript:");
        HtmlSafety.IsSafeHtmlFragment(cleaned).Should().BeTrue();
    }
}
