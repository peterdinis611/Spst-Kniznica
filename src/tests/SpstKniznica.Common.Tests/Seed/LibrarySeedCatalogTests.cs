using FluentAssertions;
using SpstKniznica.Common.Seed;

namespace SpstKniznica.Common.Tests.Seed;

public class LibrarySeedCatalogTests
{
    [Fact]
    public void Catalog_lists_match_library_seed_ids_prefixes()
    {
        LibrarySeedCatalog.AuthorIds().Should().NotBeEmpty();
        LibrarySeedCatalog.CategoryIds().Should().NotBeEmpty();
        LibrarySeedCatalog.BookIds().Should().NotBeEmpty();

        LibrarySeedCatalog.AuthorIds().Should().OnlyHaveUniqueItems();
        LibrarySeedCatalog.BookIds().Should().Contain(LibrarySeedIds.BookPsychMoney);
    }
}