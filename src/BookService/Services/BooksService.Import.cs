using System.Globalization;
using System.IO.Compression;
using System.Xml;
using System.Xml.Linq;
using BookService.DTOs;
using BookService.Exceptions;
using BookService.Interfaces;
using BookService.Models;
using BookService.Validators;
using ClosedXML.Excel;
using CsvHelper;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Messaging;
using SpstKniznica.Common.Text;

namespace BookService.Services;

public partial class BooksService
{
    internal const int MaxImportRows = 2_000;
    internal const int MaxImportUncompressedBytes = 40_000_000;
    internal const int MaxImportZipEntries = 64;

    public Task<BulkImportResult> ImportCsvAsync(Stream fileStream, CancellationToken cancellationToken = default)
        => ImportAsync(fileStream, "import.csv", cancellationToken);

    public Task<BulkImportResult> ImportXmlAsync(Stream fileStream, CancellationToken cancellationToken = default)
        => ImportAsync(fileStream, "import.xml", cancellationToken);

    public async Task<BulkImportResult> ImportAsync(
        Stream fileStream,
        string fileName,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(fileStream);
        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new AppValidationException("File name is required.");
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        logger.LogInformation("Parsing import file {FileName} as {Format}", fileName, extension);

        List<ImportRow> rows;
        try
        {
            rows = extension switch
            {
                ".csv" => await ReadCsvAsync(fileStream, cancellationToken),
                ".xml" => await ReadXmlAsync(fileStream, cancellationToken),
                ".xlsx" or ".xlsm" => ReadExcel(fileStream),
                _ => throw new AppValidationException(new Dictionary<string, string[]>
                {
                    ["file"] = ["Supported formats are .csv, .xml and .xlsx."]
                })
            };
        }
        catch (Exception ex) when (ex is not AppValidationException)
        {
            logger.LogError(ex, "Failed to parse import file {FileName}", fileName);
            throw;
        }

        if (rows.Count > MaxImportRows)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["file"] = [$"Import môže mať najviac {MaxImportRows} riadkov."]
            });
        }

        logger.LogInformation("Parsed {RowCount} rows from {FileName}", rows.Count, fileName);

        var errors = new List<BulkImportError>();
        var imported = new List<Book>();
        var usedIsbns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var usedInventory = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var usedBarcodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var importValidator = new ImportBookRequestValidator();
        var pending = new List<(int RowNumber, ImportRow Row, CreateBookRequest Request)>();

        for (var i = 0; i < rows.Count; i++)
        {
            var rowNumber = i + 1;
            var row = rows[i];

            try
            {
                var request = MapImportRow(row);
                var validation = await importValidator.ValidateAsync(request, cancellationToken);
                if (!validation.IsValid)
                {
                    errors.Add(new BulkImportError
                    {
                        RowNumber = rowNumber,
                        Message = string.Join(" ", validation.Errors.Select(e => e.ErrorMessage))
                    });
                    continue;
                }

                pending.Add((rowNumber, row, request));
            }
            catch (Exception ex) when (ex is AppValidationException or FormatException or ArgumentException or InvalidOperationException)
            {
                errors.Add(new BulkImportError { RowNumber = rowNumber, Message = ex.Message });
            }
        }

        var authors = await authorLookup.GetByIdsAsync(
            pending.Select(item => item.Request.AuthorId).Distinct().ToArray(),
            cancellationToken);
        var categoryIds = pending
            .Select(item => item.Request.CategoryId)
            .Where(id => id is { } value && value != Guid.Empty)
            .Select(id => id!.Value)
            .Distinct()
            .ToArray();
        var categories = await categoryLookup.GetByIdsAsync(categoryIds, cancellationToken);
        var existingIsbns = await unitOfWork.Books.FindExistingIsbnsAsync(
            pending.Select(item => item.Request.Isbn).Where(isbn => !string.IsNullOrWhiteSpace(isbn)).Cast<string>().ToArray(),
            cancellationToken);

        foreach (var item in pending)
        {
            try
            {
                var book = item.Request.ToBook();
                ApplyAuthor(book, item.Request.AuthorId, authors);
                ApplyCategory(book, item.Request.CategoryId, categories);
                if (book.Isbn is not null)
                {
                    if (!usedIsbns.Add(book.Isbn) || existingIsbns.Contains(book.Isbn))
                    {
                        errors.Add(new BulkImportError { RowNumber = item.RowNumber, Message = $"Duplicate ISBN '{book.Isbn}'." });
                        continue;
                    }
                }

                var copyCount = Math.Max(item.Request.TotalCopies, 1);
                CreateCopies(book, copyCount, item.Row.InventoryNumber, item.Row.Barcode, usedInventory, usedBarcodes);
                book.RecalculateCopyCounts();
                imported.Add(book);
            }
            catch (Exception ex) when (ex is AppValidationException or FormatException or ArgumentException or InvalidOperationException or HttpRequestException)
            {
                errors.Add(new BulkImportError { RowNumber = item.RowNumber, Message = ex.Message });
            }
        }

        if (imported.Count > 0)
        {
            await unitOfWork.Books.AddRangeAsync(imported, cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);

            foreach (var book in imported)
            {
                await eventPublisher.PublishAsync(
                    new BookCreatedEvent(
                        book.Id,
                        book.Title,
                        book.AuthorId,
                        book.Author,
                        book.Isbn,
                        book.CategoryId,
                        book.CategoryName),
                    cancellationToken);
            }
        }

        logger.LogInformation(
            "Bulk import finished. Imported={Imported}, Skipped={Skipped}, File={File}",
            imported.Count,
            errors.Count,
            fileName);

        return new BulkImportResult
        {
            TotalRows = rows.Count,
            ImportedCount = imported.Count,
            SkippedCount = errors.Count,
            Errors = errors
        };
    }

    private async Task ApplyAuthorAsync(Book book, Guid authorId, CancellationToken cancellationToken)
    {
        if (authorId == Guid.Empty)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = ["AuthorId is required."]
            });
        }

        var author = await authorLookup.GetByIdAsync(authorId, cancellationToken);
        if (author is null)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = [$"Author '{authorId}' was not found."]
            });
        }

        if (!author.IsActive)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = [$"Author '{author.Name}' is inactive."]
            });
        }

        book.AuthorId = author.Id;
        book.Author = author.Name;
    }

    private async Task ApplyCategoryAsync(Book book, Guid? categoryId, CancellationToken cancellationToken)
    {
        if (categoryId is null || categoryId == Guid.Empty)
        {
            book.CategoryId = null;
            book.CategoryName = null;
            return;
        }

        var category = await categoryLookup.GetByIdAsync(categoryId.Value, cancellationToken);
        if (category is null)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["CategoryId"] = [$"Category '{categoryId}' was not found."]
            });
        }

        if (!category.IsActive)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["CategoryId"] = [$"Category '{category.Name}' is inactive."]
            });
        }

        book.CategoryId = category.Id;
        book.CategoryName = category.Name;
    }

    private static void ApplyAuthor(
        Book book,
        Guid authorId,
        IReadOnlyDictionary<Guid, AuthorLookupResult> authors)
    {
        if (authorId == Guid.Empty)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = ["AuthorId is required."]
            });
        }

        if (!authors.TryGetValue(authorId, out var author))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = [$"Author '{authorId}' was not found."]
            });
        }

        if (!author.IsActive)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["AuthorId"] = [$"Author '{author.Name}' is inactive."]
            });
        }

        book.AuthorId = author.Id;
        book.Author = author.Name;
    }

    private static void ApplyCategory(
        Book book,
        Guid? categoryId,
        IReadOnlyDictionary<Guid, CategoryLookupResult> categories)
    {
        if (categoryId is null || categoryId == Guid.Empty)
        {
            book.CategoryId = null;
            book.CategoryName = null;
            return;
        }

        if (!categories.TryGetValue(categoryId.Value, out var category))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["CategoryId"] = [$"Category '{categoryId}' was not found."]
            });
        }

        if (!category.IsActive)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["CategoryId"] = [$"Category '{category.Name}' is inactive."]
            });
        }

        book.CategoryId = category.Id;
        book.CategoryName = category.Name;
    }

    private static Guid? ParseGuid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return Guid.TryParse(value.Trim(), out var id) && id != Guid.Empty
            ? id
            : throw new AppValidationException($"Invalid CategoryId '{value}'.");
    }

    private async Task EnsureUniqueIsbnAsync(string? isbn, Guid? excludeId, CancellationToken cancellationToken)
    {
        if (isbn is null)
        {
            return;
        }

        if (await unitOfWork.Books.IsbnExistsAsync(isbn, excludeId, cancellationToken))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Isbn"] = ["A book with this ISBN already exists."]
            });
        }
    }

    private static void EnsureCopyCountConsistency(Book book)
    {
        if (book.TotalCopies < 1)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["TotalCopies"] = ["Total copies must be at least 1."]
            });
        }
    }

    private static void CreateCopies(
        Book book,
        int count,
        string? preferredInventory = null,
        string? preferredBarcode = null,
        HashSet<string>? usedInventory = null,
        HashSet<string>? usedBarcodes = null)
    {
        var now = DateTimeOffset.UtcNow;
        usedInventory ??= new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        usedBarcodes ??= new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        for (var i = 1; i <= count; i++)
        {
            var inventory = i == 1 && !string.IsNullOrWhiteSpace(preferredInventory)
                ? preferredInventory.Trim()
                : GenerateInventoryNumber(book.Id, i);

            while (!usedInventory.Add(inventory))
            {
                inventory = GenerateInventoryNumber(book.Id, i, Guid.NewGuid());
            }

            string? barcode = null;
            if (i == 1 && !string.IsNullOrWhiteSpace(preferredBarcode))
            {
                barcode = preferredBarcode.Trim();
                if (!usedBarcodes.Add(barcode))
                {
                    throw new AppValidationException($"Duplicate barcode '{barcode}'.");
                }
            }
            else
            {
                barcode = GenerateBarcode(book.Id, i);
                usedBarcodes.Add(barcode);
            }

            book.Copies.Add(new BookCopy
            {
                Id = Guid.NewGuid(),
                BookId = book.Id,
                InventoryNumber = inventory,
                Barcode = barcode,
                Status = BookCopyStatus.Available,
                ShelfLocation = book.ShelfLocation,
                CreatedAt = now,
                UpdatedAt = now
            });
        }
    }

    private static void AdjustCopyCount(Book book, int desiredTotal)
    {
        if (desiredTotal < 1)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["TotalCopies"] = ["Total copies must be at least 1."]
            });
        }

        var current = book.Copies.Count;
        if (desiredTotal == current)
        {
            return;
        }

        if (desiredTotal > current)
        {
            var now = DateTimeOffset.UtcNow;
            var existingInventory = book.Copies.Select(c => c.InventoryNumber).ToHashSet(StringComparer.OrdinalIgnoreCase);
            var existingBarcodes = book.Copies
                .Where(c => c.Barcode is not null)
                .Select(c => c.Barcode!)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            var sequence = current + 1;
            while (book.Copies.Count < desiredTotal)
            {
                var inventory = GenerateInventoryNumber(book.Id, sequence);
                while (!existingInventory.Add(inventory))
                {
                    sequence++;
                    inventory = GenerateInventoryNumber(book.Id, sequence, Guid.NewGuid());
                }

                var barcode = GenerateBarcode(book.Id, sequence);
                while (!existingBarcodes.Add(barcode))
                {
                    sequence++;
                    barcode = GenerateBarcode(book.Id, sequence);
                }

                book.Copies.Add(new BookCopy
                {
                    Id = Guid.NewGuid(),
                    BookId = book.Id,
                    InventoryNumber = inventory,
                    Barcode = barcode,
                    Status = BookCopyStatus.Available,
                    ShelfLocation = book.ShelfLocation,
                    CreatedAt = now,
                    UpdatedAt = now
                });
                sequence++;
            }

            return;
        }

        var removable = book.Copies
            .Where(c => c.Status == BookCopyStatus.Available)
            .OrderByDescending(c => c.CreatedAt)
            .Take(current - desiredTotal)
            .ToList();

        if (removable.Count < current - desiredTotal)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["TotalCopies"] = ["Cannot reduce copies below the number of non-available exemplars."]
            });
        }

        foreach (var copy in removable)
        {
            book.Copies.Remove(copy);
        }
    }

    private static string GenerateInventoryNumber(Guid bookId, int sequence, Guid? salt = null)
    {
        var suffix = (salt ?? bookId).ToString("N")[..8].ToUpperInvariant();
        return $"INV-{suffix}-{sequence:D3}";
    }

    private static string GenerateBarcode(Guid bookId, int sequence)
        => $"BC{bookId.ToString("N")[..10].ToUpperInvariant()}{sequence:D3}";

    private static void EnsureValid(FluentValidation.Results.ValidationResult validation)
    {
        if (!validation.IsValid)
        {
            throw new AppValidationException(validation.ToDictionary());
        }
    }

    private static string? ResolveCoverUrl(Book book)
        => HtmlSafety.NormalizeCoverUrl(book.CoverUrl)
            ?? OpenLibraryCovers.ForIsbn(book.Isbn);

    private static BookDetailDto MapDetail(Book book)
    {
        var copies = book.Copies
            .OrderBy(c => c.InventoryNumber)
            .Select(c => new BookCopyDto
            {
                Id = c.Id,
                InventoryNumber = c.InventoryNumber,
                Barcode = c.Barcode,
                Status = c.Status,
                ShelfLocation = c.ShelfLocation
            })
            .ToList();

        return new BookDetailDto
        {
            Id = book.Id,
            Title = book.Title,
            Subtitle = book.Subtitle,
            AuthorId = book.AuthorId,
            Author = book.Author,
            Publisher = book.Publisher,
            Isbn = book.Isbn,
            PublishedYear = book.PublishedYear,
            Language = book.Language,
            CategoryId = book.CategoryId,
            CategoryName = book.CategoryName,
            Description = book.Description,
            CoverUrl = ResolveCoverUrl(book),
            PageCount = book.PageCount,
            Format = book.Format,
            FormatLabel = FormatLabel(book.Format),
            ShelfLocation = book.ShelfLocation,
            IsTextbook = book.IsTextbook,
            TotalCopies = book.TotalCopies,
            AvailableCopies = book.AvailableCopies,
            CopySummary = new BookCopyStatusSummaryDto
            {
                Available = copies.Count(c => c.Status == BookCopyStatus.Available),
                Borrowed = copies.Count(c => c.Status == BookCopyStatus.Borrowed),
                Reserved = copies.Count(c => c.Status == BookCopyStatus.Reserved),
                Lost = copies.Count(c => c.Status == BookCopyStatus.Lost),
                Maintenance = copies.Count(c => c.Status == BookCopyStatus.Maintenance),
                Damaged = copies.Count(c => c.Status == BookCopyStatus.Damaged),
                Inventory = copies.Count(c => c.Status == BookCopyStatus.Inventory),
            },
            CreatedAt = book.CreatedAt,
            UpdatedAt = book.UpdatedAt,
            Copies = copies
        };
    }

    private static string FormatLabel(BookFormat format) => format switch
    {
        BookFormat.Paperback => "Brožovaná",
        BookFormat.Hardcover => "Viazaná",
        BookFormat.Ebook => "E-kniha",
        _ => "Iné"
    };

    private static CreateBookRequest MapImportRow(ImportRow row)
    {
        if (string.IsNullOrWhiteSpace(row.Title))
        {
            throw new AppValidationException("Title is required.");
        }

        var authorId = ParseGuid(row.AuthorId)
            ?? throw new AppValidationException("AuthorId is required.");

        var format = BookFormat.Paperback;
        if (!string.IsNullOrWhiteSpace(row.Format) && !Enum.TryParse(row.Format, true, out format))
        {
            throw new AppValidationException($"Invalid format '{row.Format}'.");
        }

        var totalCopies = 1;
        if (!string.IsNullOrWhiteSpace(row.TotalCopies) &&
            !int.TryParse(row.TotalCopies, NumberStyles.Integer, CultureInfo.InvariantCulture, out totalCopies))
        {
            throw new AppValidationException($"Invalid TotalCopies '{row.TotalCopies}'.");
        }

        int? publishedYear = null;
        if (!string.IsNullOrWhiteSpace(row.PublishedYear))
        {
            if (!int.TryParse(row.PublishedYear, NumberStyles.Integer, CultureInfo.InvariantCulture, out var year))
            {
                throw new AppValidationException($"Invalid PublishedYear '{row.PublishedYear}'.");
            }

            publishedYear = year;
        }

        int? pageCount = null;
        if (!string.IsNullOrWhiteSpace(row.PageCount))
        {
            if (!int.TryParse(row.PageCount, NumberStyles.Integer, CultureInfo.InvariantCulture, out var pages))
            {
                throw new AppValidationException($"Invalid PageCount '{row.PageCount}'.");
            }

            pageCount = pages;
        }

        return new CreateBookRequest
        {
            Title = row.Title,
            Subtitle = row.Subtitle,
            AuthorId = authorId,
            Publisher = row.Publisher,
            Isbn = row.Isbn,
            PublishedYear = publishedYear,
            Language = row.Language,
            CategoryId = ParseGuid(row.CategoryId),
            Description = row.Description,
            PageCount = pageCount,
            Format = format,
            ShelfLocation = row.ShelfLocation,
            TotalCopies = Math.Max(totalCopies, 1),
            AvailableCopies = Math.Max(totalCopies, 1)
        };
    }

    private static async Task<List<ImportRow>> ReadCsvAsync(Stream stream, CancellationToken cancellationToken)
    {
        var options = new CsvReaderOptions
        {
            TrimWhitespace = true,
            NormalizeHeaderName = header => header.Trim().ToLowerInvariant()
        };
        using var csv = CsvReader.Create(stream, options, leaveOpen: true);

        var rows = new List<ImportRow>();
        await foreach (var row in csv.GetRecordsAsync<ImportRow>(cancellationToken))
        {
            rows.Add(row);
            if (rows.Count > MaxImportRows)
            {
                throw ImportTooManyRows();
            }
        }

        return rows;
    }

    private static async Task<List<ImportRow>> ReadXmlAsync(Stream stream, CancellationToken cancellationToken)
    {
        XDocument document;
        try
        {
            var settings = new XmlReaderSettings
            {
                DtdProcessing = DtdProcessing.Prohibit,
                XmlResolver = null,
                MaxCharactersFromEntities = 0,
                Async = true,
            };
            using var xml = XmlReader.Create(stream, settings);
            document = await XDocument.LoadAsync(xml, System.Xml.Linq.LoadOptions.None, cancellationToken);
        }
        catch (Exception ex)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["file"] = [$"Invalid XML file: {ex.Message}"]
            });
        }

        var bookElements = document.Root?
            .Elements()
            .Where(e => e.Name.LocalName.Equals("book", StringComparison.OrdinalIgnoreCase))
            .ToList()
            ?? [];

        if (bookElements.Count == 0 && document.Root is not null &&
            document.Root.Name.LocalName.Equals("book", StringComparison.OrdinalIgnoreCase))
        {
            bookElements = [document.Root];
        }

        if (bookElements.Count == 0)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["file"] = ["XML must contain <books><book>...</book></books> elements."]
            });
        }

        static string? Value(XElement book, params string[] names)
        {
            foreach (var name in names)
            {
                var element = book.Elements()
                    .FirstOrDefault(e => e.Name.LocalName.Equals(name, StringComparison.OrdinalIgnoreCase));
                if (element is not null)
                {
                    return element.Value.Trim();
                }

                var attribute = book.Attributes()
                    .FirstOrDefault(a => a.Name.LocalName.Equals(name, StringComparison.OrdinalIgnoreCase));
                if (attribute is not null)
                {
                    return attribute.Value.Trim();
                }
            }

            return null;
        }

        return bookElements.Select(book => new ImportRow
        {
            Title = Value(book, "title") ?? string.Empty,
            Subtitle = Value(book, "subtitle"),
            AuthorId = Value(book, "authorId", "author"),
            Publisher = Value(book, "publisher"),
            Isbn = Value(book, "isbn"),
            PublishedYear = Value(book, "publishedYear", "year"),
            Language = Value(book, "language"),
            CategoryId = Value(book, "categoryId", "category"),
            Description = Value(book, "description"),
            PageCount = Value(book, "pageCount", "pages"),
            Format = Value(book, "format"),
            ShelfLocation = Value(book, "shelfLocation", "shelf"),
            TotalCopies = Value(book, "totalCopies", "copies"),
            InventoryNumber = Value(book, "inventoryNumber", "inventory"),
            Barcode = Value(book, "barcode")
        }).ToList();
    }

    private static List<ImportRow> ReadExcel(Stream stream)
    {
        using var buffered = BufferImportStream(stream);
        EnsureSafeXlsxArchive(buffered);
        using var workbook = new XLWorkbook(buffered);
        var worksheet = workbook.Worksheets.First();
        var rows = worksheet.RangeUsed()?.RowsUsed().Skip(1) ?? Enumerable.Empty<IXLRangeRow>();
        var header = worksheet.RangeUsed()?.FirstRow().Cells()
            .ToDictionary(
                c => c.GetString().Trim().ToLowerInvariant(),
                c => c.Address.ColumnNumber,
                StringComparer.OrdinalIgnoreCase)
            ?? new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        string? Cell(IXLRangeRow row, params string[] names)
        {
            foreach (var name in names)
            {
                if (header.TryGetValue(name, out var col))
                {
                    return row.Cell(col).GetString();
                }
            }

            return null;
        }

        return rows.Select(row => new ImportRow
        {
            Title = Cell(row, "title") ?? string.Empty,
            Subtitle = Cell(row, "subtitle"),
            AuthorId = Cell(row, "authorid", "author"),
            Publisher = Cell(row, "publisher"),
            Isbn = Cell(row, "isbn"),
            PublishedYear = Cell(row, "publishedyear", "year"),
            Language = Cell(row, "language"),
            CategoryId = Cell(row, "categoryid", "category"),
            Description = Cell(row, "description"),
            PageCount = Cell(row, "pagecount", "pages"),
            Format = Cell(row, "format"),
            ShelfLocation = Cell(row, "shelflocation", "shelf"),
            TotalCopies = Cell(row, "totalcopies", "copies"),
            InventoryNumber = Cell(row, "inventorynumber", "inventory"),
            Barcode = Cell(row, "barcode")
        }).ToList();
    }

    private static MemoryStream BufferImportStream(Stream stream)
    {
        var buffered = new MemoryStream();
        stream.CopyTo(buffered);
        if (buffered.Length > MaxImportUncompressedBytes)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["file"] = ["XLSX je príliš veľký."]
            });
        }

        buffered.Position = 0;
        return buffered;
    }

    private static void EnsureSafeXlsxArchive(Stream stream)
    {
        var start = stream.Position;
        try
        {
            using var zip = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: true);
            if (zip.Entries.Count > MaxImportZipEntries)
            {
                throw new AppValidationException(new Dictionary<string, string[]>
                {
                    ["file"] = ["XLSX archív má príliš veľa častí."]
                });
            }

            long uncompressed = 0;
            var buffer = new byte[8192];
            foreach (var entry in zip.Entries)
            {
                using var entryStream = entry.Open();
                int read;
                while ((read = entryStream.Read(buffer, 0, buffer.Length)) > 0)
                {
                    uncompressed += read;
                    if (uncompressed > MaxImportUncompressedBytes)
                    {
                        throw new AppValidationException(new Dictionary<string, string[]>
                        {
                            ["file"] = ["XLSX je po rozbalení príliš veľký."]
                        });
                    }
                }
            }
        }
        catch (InvalidDataException)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["file"] = ["Invalid XLSX file."]
            });
        }
        finally
        {
            stream.Position = start;
        }
    }

    private static AppValidationException ImportTooManyRows() =>
        new(new Dictionary<string, string[]>
        {
            ["file"] = [$"Import môže mať najviac {MaxImportRows} riadkov."]
        });

    [CsvRecord]
    internal sealed partial class ImportRow
    {
        public string Title { get; set; } = string.Empty;
        [CsvColumn(Optional = true)]
        public string? Subtitle { get; set; }
        [CsvColumn(Optional = true)]
        public string? AuthorId { get; set; }
        [CsvColumn(Optional = true)]
        public string? Publisher { get; set; }
        [CsvColumn(Optional = true)]
        public string? Isbn { get; set; }
        [CsvColumn(Optional = true)]
        public string? PublishedYear { get; set; }
        [CsvColumn(Optional = true)]
        public string? Language { get; set; }
        [CsvColumn(Optional = true)]
        public string? CategoryId { get; set; }
        [CsvColumn(Optional = true)]
        public string? Description { get; set; }
        [CsvColumn(Optional = true)]
        public string? PageCount { get; set; }
        [CsvColumn(Optional = true)]
        public string? Format { get; set; }
        [CsvColumn(Optional = true)]
        public string? ShelfLocation { get; set; }
        [CsvColumn(Optional = true)]
        public string? TotalCopies { get; set; }
        [CsvColumn(Optional = true)]
        public string? InventoryNumber { get; set; }
        [CsvColumn(Optional = true)]
        public string? Barcode { get; set; }
    }
}
