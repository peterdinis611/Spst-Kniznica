using System.Runtime.CompilerServices;

namespace SpstKniznica.Common.Text;

internal static class RegexMatchDefaults
{
    /// <summary>
    /// Caps catastrophic backtracking for <see cref="System.Text.RegularExpressions.GeneratedRegexAttribute"/>
    /// patterns, which otherwise run without a timeout.
    /// </summary>
    internal static readonly TimeSpan MatchTimeout = TimeSpan.FromMilliseconds(250);

    [ModuleInitializer]
    internal static void ApplyDefaultMatchTimeout()
    {
        AppContext.SetData("REGEX_DEFAULT_MATCH_TIMEOUT", MatchTimeout);
    }
}
