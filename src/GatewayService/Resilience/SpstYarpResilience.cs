using Microsoft.Extensions.Http.Resilience;
using Polly;
using Polly.Timeout;
using Yarp.ReverseProxy.Forwarder;

namespace GatewayService.Resilience;

public static class SpstYarpResilience
{
    /// <summary>Registers Polly pipeline + custom YARP forwarder factory (retry, timeout).</summary>
    public static IServiceCollection AddSpstYarpForwarderResilience(
        this IServiceCollection services,
        double attemptTimeoutSeconds = 8,
        int maxRetryAttempts = 2)
    {
        services.AddSingleton(_ =>
        {
            var attemptTimeout = TimeSpan.FromSeconds(attemptTimeoutSeconds);
            return new ResiliencePipelineBuilder<HttpResponseMessage>()
                .AddRetry(new HttpRetryStrategyOptions
                {
                    MaxRetryAttempts = Math.Clamp(maxRetryAttempts, 0, 5),
                    BackoffType = DelayBackoffType.Exponential,
                    UseJitter = true,
                })
                .AddTimeout(new TimeoutStrategyOptions
                {
                    Timeout = attemptTimeout,
                })
                .Build();
        });

        services.AddSingleton<IForwarderHttpClientFactory, SpstYarpForwarderHttpClientFactory>();
        return services;
    }
}