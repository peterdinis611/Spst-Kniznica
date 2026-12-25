using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace SpstKniznica.Common.Hosting;

public sealed class NetworkOptions
{
    public const string SectionName = "Network";

    /// <summary>
    /// When true (and ASPNETCORE_URLS is unset), bind only to loopback so the
    /// service is reachable from the same host / private network, not the public internet.
    /// </summary>
    public bool BindLoopbackOnly { get; set; }

    /// <summary>e.g. http://127.0.0.1:5203</summary>
    public string? ListenUrl { get; set; }
}

public static class NetworkIsolationExtensions
{
    public static WebApplicationBuilder UseSpstNetworkIsolation(this WebApplicationBuilder builder)
    {
        builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

        var network = builder.Configuration.GetSection(NetworkOptions.SectionName).Get<NetworkOptions>()
            ?? new NetworkOptions();

        if (!network.BindLoopbackOnly)
        {
            return builder;
        }

        var aspnetUrls = Environment.GetEnvironmentVariable("ASPNETCORE_URLS");
        if (!string.IsNullOrWhiteSpace(aspnetUrls))
        {
            if (!AreLoopbackUrls(aspnetUrls))
            {
                if (!builder.Environment.IsDevelopment())
                {
                    throw new InvalidOperationException(
                        $"Network:BindLoopbackOnly=true but ASPNETCORE_URLS='{aspnetUrls}' binds a non-loopback address.");
                }

                Console.Error.WriteLine(
                    $"[spst] WARNING: Network:BindLoopbackOnly=true but ASPNETCORE_URLS='{aspnetUrls}' binds non-loopback.");
            }

            return builder;
        }

        if (string.IsNullOrWhiteSpace(network.ListenUrl))
        {
            return builder;
        }

        builder.WebHost.UseUrls(network.ListenUrl.Trim());
        return builder;
    }

    internal static bool AreLoopbackUrls(string aspnetUrls)
    {
        foreach (var raw in aspnetUrls.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
            {
                return false;
            }

            var host = uri.Host.Trim('[', ']');
            if (host is not ("127.0.0.1" or "localhost" or "::1"))
            {
                return false;
            }
        }

        return true;
    }
}
