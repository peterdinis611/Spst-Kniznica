using FluentAssertions;
using SpstKniznica.Common.FakeData;

namespace SpstKniznica.Common.Tests.FakeData;

public class DemoDataGuidsTests
{
    [Fact]
    public void For_same_kind_and_key_returns_stable_guid()
    {
        var first = DemoDataGuids.For("book", "expand-0");
        var second = DemoDataGuids.For("book", "expand-0");
        first.Should().Be(second);
        first.Should().NotBe(DemoDataGuids.For("book", "expand-1"));
        DemoDataGuids.For("author", "expand-0").Should().NotBe(first);
    }
}