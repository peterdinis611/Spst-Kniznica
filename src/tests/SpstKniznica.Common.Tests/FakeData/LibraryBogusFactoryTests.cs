using FluentAssertions;
using SpstKniznica.Common.FakeData;

namespace SpstKniznica.Common.Tests.FakeData;

public class LibraryBogusFactoryTests
{
    [Fact]
    public void Same_seed_produces_same_author_name()
    {
        var a = new LibraryBogusFactory(4242).AuthorName();
        var b = new LibraryBogusFactory(4242).AuthorName();
        a.Should().Be(b);
        a.Should().NotBeNullOrWhiteSpace();
    }

    [Fact]
    public void Different_seeds_can_diverge()
    {
        var a = new LibraryBogusFactory(1).BookTitle();
        var b = new LibraryBogusFactory(2).BookTitle();
        b.Should().NotBe(a);
    }
}