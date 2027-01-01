using Polly;
using Yarp.ReverseProxy.Forwarder;

namespace GatewayService.Resilience;

/// <summary>
/// YARP forwarder with retry + timeout (Polly via <c>Microsoft.Extensions.Http.Resilience</c>).
/// YARP does not use <see cref="IHttpClientFactory"/>, so HttpClient resilience extensions do not apply here.
/// </summary>
internal sealed class SpstYarpForwarderHttpClientFactory : ForwarderHttpClientFactory
{
    private readonly ResiliencePipeline<HttpResponseMessage> _pipeline;

    public SpstYarpForwarderHttpClientFactory(
        ILogger<SpstYarpForwarderHttpClientFactory> logger,
        ResiliencePipeline<HttpResponseMessage> pipeline)
        : base(logger)
    {
        _pipeline = pipeline;
    }

    protected override HttpMessageHandler WrapHandler(ForwarderHttpClientContext context, HttpMessageHandler handler)
    {
        handler = new ResiliencePipelineHttpHandler(_pipeline, handler);
        return base.WrapHandler(context, handler);
    }
}