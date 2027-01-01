namespace AdminService.Services;

public static class WatchdogManualRestart
{
    public static (string AdminUrl, string ServicesLabel, string ShellCommand) Build(
        string publicSiteUrl,
        IReadOnlyList<string> serviceShortNames)
    {
        var site = publicSiteUrl.TrimEnd('/');
        var ordered = serviceShortNames
            .Where(static n => !string.IsNullOrWhiteSpace(n))
            .Select(static n => n.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .Order(StringComparer.Ordinal)
            .ToList();

        var csv = string.Join(",", ordered);
        var adminUrl = $"{site}/admin#/tools/health?restart={Uri.EscapeDataString(csv)}";
        var label = string.Join(", ", ordered);
        var shellCommand = ordered.Count == 0
            ? "./scripts/restart-services.py <služba>"
            : $"./scripts/restart-services.py {string.Join(" ", ordered)}";

        return (adminUrl, label, shellCommand);
    }

    public static string AppendPlainTextInstructions(
        string body,
        string adminUrl,
        string shellCommand,
        string servicesLabel)
    {
        return body
            + "\n\n--- Manuálny reštart ---\n"
            + $"Služby: {servicesLabel}\n"
            + "Na serveri (z koreňa repa):\n"
            + $"  {shellCommand}\n"
            + $"Postup v administrácii: {adminUrl}\n";
    }
}