using Bogus;

namespace SpstKniznica.Common.FakeData;

/// <summary>Bogus generators for Slovak-skewed school library demo data.</summary>
public sealed class LibraryBogusFactory
{
    private readonly Faker _faker;

    public LibraryBogusFactory(int seed)
    {
        Randomizer.Seed = new Random(seed);
        _faker = new Faker("sk");
    }

    public string AuthorName() => _faker.Name.FullName();

    public string AuthorBiography() =>
        $"Autorka/autor syntetického fondu (Bogus). {_faker.Lorem.Sentence(8)}";

    public string AuthorNationality() => _faker.PickRandom("SK", "CZ", "PL", "HU", "AT", "DE", "US", "UK");

    public int? AuthorBirthYear() => _faker.Random.Bool(0.85f)
        ? _faker.Random.Int(1935, 2005)
        : null;

    public string CategoryName() =>
        $"{_faker.PickRandom("Tiché", "Skryté", "Nočné", "Prvé", "Ďalšie")} {_faker.PickRandom("témy", "oblasti", "smery", "kapitoly")}";

    public string CategoryDescription() => _faker.Lorem.Sentence(10);

    public string CategoryColor() => _faker.Internet.Color();

    public string BookTitle() =>
        $"{_faker.PickRandom("Tiché", "Posledné", "Skryté", "Modré", "Kamenné", "Nočné")} " +
        $"{_faker.PickRandom("mesto", "pobrežie", "záznamy", "cesty", "tiene", "záhrady")}";

    public string BookSubtitle() => _faker.Random.Bool(0.35f) ? _faker.Lorem.Sentence(4) : "";

    public string BookDescription() => _faker.Lorem.Paragraph();

    public string Publisher() => _faker.PickRandom("Ikar", "Slovart", "Tatran", "Kalligram", "Absynt", "Premedia");

    public string Isbn13() => _faker.Commerce.Ean13();

    public string ShelfCode() =>
        $"{_faker.PickRandom("A", "B", "C", "D", "E", "F", "G", "H", "M", "N", "P", "S", "T")}-" +
        $"{_faker.Random.Int(1, 40):D2}";

    public int PublishedYear() => _faker.Random.Int(1970, DateTime.UtcNow.Year);

    public int PageCount() => _faker.Random.Int(96, 640);

    /// <summary>Days in the past for demo loans (1–120).</summary>
    public int DaysAgo() => _faker.Random.Int(1, 120);

    /// <summary>0–99 roll for weighted booking status in expanders.</summary>
    public int BookingStatusDice() => _faker.Random.Int(0, 99);

    public (string Name, string Email) Borrower()
    {
        var first = _faker.Name.FirstName();
        var last = _faker.Name.LastName();
        var ascii = RemoveDiacritics($"{first}.{last}").ToLowerInvariant();
        var email = $"{ascii}@spst.sk";
        return ($"{first} {last}", email);
    }

    private static string RemoveDiacritics(string value)
    {
        var normalized = value.Normalize(System.Text.NormalizationForm.FormD);
        var builder = new System.Text.StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            var category = System.Globalization.CharUnicodeInfo.GetUnicodeCategory(ch);
            if (category != System.Globalization.UnicodeCategory.NonSpacingMark)
            {
                builder.Append(ch);
            }
        }

        return builder.ToString().Normalize(System.Text.NormalizationForm.FormC);
    }
}