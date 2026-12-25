#!/usr/bin/env python3
"""Import semicolon CSV (knihy_50000) into Author / Category / Book SQLite DBs.

Admin CSV import expects GUID AuthorId and max 2 000 rows, so this loader maps
integer CSV ids onto stable UUIDv5 values and writes SQLite directly.

Default --max-copies 3 keeps local disk usable: the source `skladom` column sums
to ~3 million exemplars. Pass --max-copies 0 to keep the raw stock counts.
"""

from __future__ import annotations

import argparse
import csv
import sqlite3
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CSV = ROOT / "data" / "knihy_50000.csv"
AUTHOR_DB = ROOT / "src" / "AuthorService" / "authors.db"
CATEGORY_DB = ROOT / "src" / "CategoryService" / "categories.db"
BOOK_DB = ROOT / "src" / "BookService" / "books.db"

NS = uuid.UUID("9d1c0f3a-6b2e-4a71-9c55-2f7a1e8b4d90")
PALETTE = (
    "#1F4E8C",
    "#7BA08A",
    "#1C6B7A",
    "#3A1D22",
    "#0E1A24",
    "#7A4E2D",
    "#5C3A21",
    "#2F4B7C",
    "#1F5C4A",
    "#4A2C6A",
    "#8B4513",
    "#2C2C54",
    "#4d7356",
)


def uid(kind: str, raw_id: str) -> str:
    return str(uuid.uuid5(NS, f"spst-csv-{kind}:{raw_id}"))


def now_book() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S+00:00")


def now_plain() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def connect(path: Path) -> sqlite3.Connection:
    if not path.exists():
        raise SystemExit(f"Chýba databáza {path}. Najprv spusti služby, aby vznikol seed.")
    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA busy_timeout=8000")
    return con


def load_rows(csv_path: Path) -> list[dict[str, str]]:
    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle, delimiter=";")
        required = {
            "id_knihy",
            "nazov",
            "id_autora",
            "autor",
            "id_kategorie",
            "kategoria",
            "rok_vydania",
            "pocet_stran",
            "isbn",
            "skladom",
        }
        if reader.fieldnames is None or not required.issubset(set(reader.fieldnames)):
            raise SystemExit(f"CSV nemá očakávané stĺpce: {reader.fieldnames}")
        return list(reader)


def copy_count(raw: str, max_copies: int) -> int:
    stock = int(raw)
    if stock < 0:
        raise ValueError(f"Neplatný stav skladu: {raw}")
    if max_copies > 0:
        return min(stock, max_copies)
    return stock


def import_authors(rows: list[dict[str, str]]) -> tuple[int, int]:
    stamp = now_plain()
    authors: dict[str, str] = {}
    for row in rows:
        authors[row["id_autora"]] = row["autor"].strip()

    con = connect(AUTHOR_DB)
    existing_ids = {r[0] for r in con.execute("SELECT Id FROM Authors")}
    existing_names = {r[0] for r in con.execute("SELECT Name FROM Authors")}
    inserted = 0
    skipped = 0
    batch: list[tuple] = []
    for raw_id, name in authors.items():
        author_id = uid("author", raw_id)
        if author_id in existing_ids or name in existing_names:
            skipped += 1
            continue
        batch.append(
            (
                author_id,
                name,
                f"Autor z importovaného fondu CSV (id {raw_id}).",
                "SK",
                None,
                1,
                stamp,
                stamp,
                None,
                None,
                None,
            )
        )
        existing_ids.add(author_id)
        existing_names.add(name)
        if len(batch) >= 1000:
            con.executemany(
                """
                INSERT INTO Authors
                (Id, Name, Biography, Nationality, BirthYear, IsActive, CreatedAt, UpdatedAt,
                 WikidataId, ViafId, ProfileUrl)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                batch,
            )
            inserted += len(batch)
            batch.clear()
    if batch:
        con.executemany(
            """
            INSERT INTO Authors
            (Id, Name, Biography, Nationality, BirthYear, IsActive, CreatedAt, UpdatedAt,
             WikidataId, ViafId, ProfileUrl)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            batch,
        )
        inserted += len(batch)
    con.commit()
    total = con.execute("SELECT COUNT(*) FROM Authors").fetchone()[0]
    con.close()
    print(f"[authors] inserted={inserted} skipped={skipped} total={total}")
    return inserted, total


def import_categories(rows: list[dict[str, str]]) -> tuple[int, int]:
    stamp = now_plain()
    categories: dict[str, str] = {}
    for row in rows:
        categories[row["id_kategorie"]] = row["kategoria"].strip()

    con = connect(CATEGORY_DB)
    existing_ids = {r[0] for r in con.execute("SELECT Id FROM Categories")}
    existing_names = {r[0] for r in con.execute("SELECT Name FROM Categories")}
    inserted = 0
    skipped = 0
    batch: list[tuple] = []
    for raw_id, name in categories.items():
        category_id = uid("category", raw_id)
        if category_id in existing_ids or name in existing_names:
            skipped += 1
            continue
        color = PALETTE[int(raw_id) % len(PALETTE)]
        batch.append(
            (
                category_id,
                name,
                f"Kategória z importovaného fondu CSV (id {raw_id}).",
                color,
                1,
                stamp,
                stamp,
            )
        )
        existing_ids.add(category_id)
        existing_names.add(name)
    if batch:
        con.executemany(
            """
            INSERT INTO Categories
            (Id, Name, Description, Color, IsActive, CreatedAt, UpdatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            batch,
        )
        inserted = len(batch)
    con.commit()
    total = con.execute("SELECT COUNT(*) FROM Categories").fetchone()[0]
    con.close()
    print(f"[categories] inserted={inserted} skipped={skipped} total={total}")
    return inserted, total


def import_books(rows: list[dict[str, str]], max_copies: int) -> tuple[int, int, int]:
    stamp = now_book()
    con = connect(BOOK_DB)
    existing_isbn = {
        "".join(ch for ch in r[0] if ch not in "- ")
        for r in con.execute("SELECT Isbn FROM Books WHERE Isbn IS NOT NULL")
    }
    existing_ids = {r[0] for r in con.execute("SELECT Id FROM Books")}

    books: list[tuple] = []
    copies: list[tuple] = []
    inserted = 0
    skipped = 0
    copy_inserted = 0

    def flush() -> None:
        nonlocal inserted, copy_inserted
        if books:
            con.executemany(
                """
                INSERT INTO Books
                (Id, Title, Author, Isbn, PublishedYear, AvailableCopies, CategoryName,
                 CreatedAt, Description, Format, Language, PageCount, Publisher, ShelfLocation,
                 Subtitle, TotalCopies, UpdatedAt, CategoryId, AuthorId, CoverUrl, IsTextbook)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                books,
            )
            inserted += len(books)
            books.clear()
        if copies:
            con.executemany(
                """
                INSERT INTO BookCopies
                (Id, BookId, InventoryNumber, Barcode, Status, ShelfLocation, CreatedAt, UpdatedAt, Version)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                copies,
            )
            copy_inserted += len(copies)
            copies.clear()
        con.commit()

    for index, row in enumerate(rows, start=1):
        isbn = row["isbn"].strip()
        book_id = uid("book", row["id_knihy"])
        if isbn in existing_isbn or book_id in existing_ids:
            skipped += 1
            continue

        copies_n = copy_count(row["skladom"], max_copies)
        category_name = row["kategoria"].strip()
        books.append(
            (
                book_id,
                row["nazov"].strip(),
                row["autor"].strip(),
                isbn,
                int(row["rok_vydania"]),
                copies_n,
                category_name,
                stamp,
                None,
                "Paperback",
                "sk",
                int(row["pocet_stran"]),
                None,
                None,
                None,
                copies_n,
                stamp,
                uid("category", row["id_kategorie"]),
                uid("author", row["id_autora"]),
                None,
                1 if category_name.startswith("Učebnica") else 0,
            )
        )
        existing_isbn.add(isbn)
        existing_ids.add(book_id)

        csv_book_id = int(row["id_knihy"])
        for seq in range(1, copies_n + 1):
            copy_id = uid("copy", f"{row['id_knihy']}:{seq}")
            inv = f"INV-CSV-{csv_book_id:05d}-{seq:03d}"
            barcode = f"BCCSV{csv_book_id:05d}{seq:03d}"
            copies.append(
                (copy_id, book_id, inv, barcode, "Available", None, stamp, stamp, 0)
            )

        if len(books) >= 500:
            flush()
            if index % 5000 == 0:
                print(f"[books] processed {index}/{len(rows)}")

    flush()
    total_books = con.execute("SELECT COUNT(*) FROM Books").fetchone()[0]
    total_copies = con.execute("SELECT COUNT(*) FROM BookCopies").fetchone()[0]
    con.close()
    print(
        f"[books] inserted={inserted} skipped={skipped} copies={copy_inserted} "
        f"total_books={total_books} total_copies={total_copies}"
    )
    return inserted, total_books, total_copies


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV)
    parser.add_argument(
        "--max-copies",
        type=int,
        default=3,
        help="Cap exemplárov na knihu (0 = bez limitu, použi skladom).",
    )
    args = parser.parse_args()
    if not args.csv.exists():
        raise SystemExit(f"CSV neexistuje: {args.csv}")

    rows = load_rows(args.csv)
    cap = "bez limitu (skladom)" if args.max_copies <= 0 else str(args.max_copies)
    print(f"Načítaných {len(rows)} riadkov z {args.csv}; max kópií na knihu: {cap}")
    import_authors(rows)
    import_categories(rows)
    import_books(rows, args.max_copies)
    return 0


if __name__ == "__main__":
    sys.exit(main())
