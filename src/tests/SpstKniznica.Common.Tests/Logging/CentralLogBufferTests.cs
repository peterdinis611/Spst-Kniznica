using FluentAssertions;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Logging;

namespace SpstKniznica.Common.Tests.Logging;

public class CentralLogBufferTests
{
    [Fact]
    public void Drain_returns_enqueued_events_in_order()
    {
        var buffer = new CentralLogBuffer(Options.Create(new CentralLogOptions
        {
            MaxQueueSize = 100,
        }));

        buffer.Enqueue(new CentralLogEvent { Message = "a", Level = "Warning" });
        buffer.Enqueue(new CentralLogEvent { Message = "b", Level = "Error" });

        var batch = buffer.Drain(10);
        batch.Select(x => x.Message).Should().Equal("a", "b");
        buffer.Count.Should().Be(0);
    }

    [Fact]
    public void Enqueue_drops_oldest_when_saturated()
    {
        var buffer = new CentralLogBuffer(Options.Create(new CentralLogOptions
        {
            MaxQueueSize = 2,
        }));

        buffer.Enqueue(new CentralLogEvent { Message = "1" });
        buffer.Enqueue(new CentralLogEvent { Message = "2" });
        buffer.Enqueue(new CentralLogEvent { Message = "3" });

        var batch = buffer.Drain(10);
        batch.Select(x => x.Message).Should().Equal("2", "3");
    }
}
