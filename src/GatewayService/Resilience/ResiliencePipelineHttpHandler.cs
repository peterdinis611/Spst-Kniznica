using Polly;

namespace GatewayService.Resilience;

/// <summary>Runs outbound HTTP through a configured <see cref="ResiliencePipeline{HttpResponseMessage}"/>.</summary>
internal sealed class ResiliencePipelineHttpHandler : DelegatingHandler
{
    private readonly ResiliencePipeline<HttpResponseMessage> _pipeline;

    public ResiliencePipelineHttpHandler(
        ResiliencePipeline<HttpResponseMessage> pipeline,
        HttpMessageHandler inner)
        : base(inner)
    {
        _pipeline = pipeline;
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken) =>
        await _pipeline.ExecuteAsync(
            static async (state, ct) =>
            {
                var self = (ResiliencePipelineHttpHandler)state.self;
                var message = state.request;
                return await self.BaseSendAsync(message, ct);
            },
            (self: this, request),
            cancellationToken);

    private Task<HttpResponseMessage> BaseSendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
        base.SendAsync(request, cancellationToken);
}