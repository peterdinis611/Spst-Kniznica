#!/usr/bin/env python3
"""Import semicolon CSV (knihy_50000) into Author / Category / Book DBs (SQLite or PostgreSQL).

Admin CSV import expects GUID AuthorId and max 2 000 rows, so this loader maps
integer CSV ids onto stable UUIDv5 values and writes directly to SQLite or PostgreSQL.

Default --max-copies 3 keeps local disk usable: the source `skladom` column sums
to ~3 million exemplars. Pass --max-copies 0 to keep the raw stock counts.
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import shutil
import sqlite3
import subprocess
import sys
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CSV = ROOT / "data" / "knihy_50000.csv"
AUTHOR_DB = ROOT / "src" / "AuthorService" / "authors.db"
CATEGORY_DB = ROOT / "src" / "CategoryService" / "categories.db"
BOOK_DB = ROOT / "src" / "BookService" / "books.db"

PG_NULL = r"\N"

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


def build_author_records(rows: list[dict[str, str]]) -> list[tuple]:
    stamp = now_plain()
    authors: dict[str, str] = {}
    for row in rows:
        authors[row["id_autora"]] = row["autor"].strip()

    records: list[tuple] = []
    for raw_id, name in authors.items():
        records.append(
            (
                uid("author", raw_id),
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
    return records


def build_category_records(rows: list[dict[str, str]]) -> list[tuple]:
    stamp = now_plain()
    categories: dict[str, str] = {}
    for row in rows:
        categories[row["id_kategorie"]] = row["kategoria"].strip()

    records: list[tuple] = []
    for raw_id, name in categories.items():
        color = PALETTE[int(raw_id) % len(PALETTE)]
        records.append(
            (
                uid("category", raw_id),
                name,
                f"Kategória z importovaného fondu CSV (id {raw_id}).",
                color,
                1,
                stamp,
                stamp,
            )
        )
    return records


def build_book_and_copy_records(
    rows: list[dict[str, str]], max_copies: int
) -> tuple[list[tuple], list[tuple]]:
    stamp = now_book()
    books: list[tuple] = []
    copies: list[tuple] = []
    for row in rows:
        isbn = row["isbn"].strip()
        book_id = uid("book", row["id_knihy"])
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
        csv_book_id = int(row["id_knihy"])
        for seq in range(1, copies_n + 1):
            copies.append(
                (
                    uid("copy", f"{row['id_knihy']}:{seq}"),
                    book_id,
                    f"INV-CSV-{csv_book_id:05d}-{seq:03d}",
                    f"BCCSV{csv_book_id:05d}{seq:03d}",
                    "Available",
                    None,
                    stamp,
                    stamp,
                    0,
                )
            )
    return books, copies


@dataclass(frozen=True)
class PgConfig:
    host: str
    port: int
    user: str
    password: str
    author_db: str
    category_db: str
    book_db: str


def _csv_stream(records: list[tuple]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    for rec in records:
        writer.writerow([PG_NULL if v is None else v for v in rec])
    return buf.getvalue()


def _psql_command(cfg: PgConfig, db: str) -> tuple[list[str], dict[str, str]]:
    env = os.environ.copy()
    env["PGPASSWORD"] = cfg.password
    psql_bin = shutil.which("psql")
    if psql_bin:
        cmd = [
            psql_bin,
            "-h",
            cfg.host,
            "-p",
            str(cfg.port),
            "-U",
            cfg.user,
            "-d",
            db,
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-At",
        ]
        return cmd, env
    docker_bin = shutil.which("docker")
    if docker_bin:
        cmd = [
            docker_bin,
            "exec",
            "-i",
            "-e",
            f"PGPASSWORD={cfg.password}",
            "spst-postgres",
            "psql",
            "-h",
            "127.0.0.1",
            "-p",
            "5432",
            "-U",
            cfg.user,
            "-d",
            db,
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-At",
        ]
        return cmd, env
    raise SystemExit("Chýba `psql` aj `docker` na pripojenie k PostgreSQL.")


def run_psql(cfg: PgConfig, db: str, sql_script: str) -> list[str]:
    cmd, env = _psql_command(cfg, db)
    proc = subprocess.run(
        cmd,
        input=sql_script,
        text=True,
        encoding="utf-8",
        capture_output=True,
        env=env,
    )
    if proc.returncode != 0:
        err = proc.stderr.strip() or proc.stdout.strip()
        raise SystemExit(f"PostgreSQL import pre '{db}' zlyhal:\n{err}")
    return [line for line in proc.stdout.splitlines() if line.strip()]


def ensure_pg_table(cfg: PgConfig, db: str, table: str) -> None:
    out = run_psql(cfg, db, f"SELECT to_regclass('\"{table}\"') IS NOT NULL;\n")
    if not out or out[-1] != "t":
        raise SystemExit(
            f"Chýba tabuľka \"{table}\" v PostgreSQL databáze '{db}'. "
            "Najprv spusti služby / EF migrácie."
        )


def import_authors_pg(rows: list[dict[str, str]], cfg: PgConfig) -> tuple[int, int]:
    ensure_pg_table(cfg, cfg.author_db, "Authors")
    records = build_author_records(rows)
    cols = (
        '"Id", "Name", "Biography", "Nationality", "BirthYear", "IsActive", '
        '"CreatedAt", "UpdatedAt", "WikidataId", "ViafId", "ProfileUrl"'
    )
    script = (
        "BEGIN;\n"
        'CREATE TEMP TABLE _stg_authors (LIKE "Authors") ON COMMIT DROP;\n'
        f"\\copy _stg_authors ({cols}) FROM STDIN WITH (FORMAT csv, NULL '{PG_NULL}')\n"
        + _csv_stream(records)
        + "\\.\n"
        "WITH ins AS (\n"
        f'  INSERT INTO "Authors" ({cols})\n'
        f"  SELECT {cols} FROM _stg_authors s\n"
        '  WHERE NOT EXISTS (SELECT 1 FROM "Authors" a WHERE a."Id" = s."Id" OR a."Name" = s."Name")\n'
        "  ON CONFLICT DO NOTHING\n"
        "  RETURNING 1\n"
        ")\n"
        "SELECT COUNT(*) FROM ins;\n"
        'SELECT COUNT(*) FROM "Authors";\n'
        "COMMIT;\n"
    )
    out = run_psql(cfg, cfg.author_db, script)
    inserted = int(out[-2])
    total = int(out[-1])
    skipped = len(records) - inserted
    print(f"[authors:pg] inserted={inserted} skipped={skipped} total={total}")
    return inserted, total


def import_categories_pg(rows: list[dict[str, str]], cfg: PgConfig) -> tuple[int, int]:
    ensure_pg_table(cfg, cfg.category_db, "Categories")
    records = build_category_records(rows)
    cols = '"Id", "Name", "Description", "Color", "IsActive", "CreatedAt", "UpdatedAt"'
    script = (
        "BEGIN;\n"
        'CREATE TEMP TABLE _stg_categories (LIKE "Categories") ON COMMIT DROP;\n'
        f"\\copy _stg_categories ({cols}) FROM STDIN WITH (FORMAT csv, NULL '{PG_NULL}')\n"
        + _csv_stream(records)
        + "\\.\n"
        "WITH ins AS (\n"
        f'  INSERT INTO "Categories" ({cols})\n'
        f"  SELECT {cols} FROM _stg_categories s\n"
        '  WHERE NOT EXISTS (SELECT 1 FROM "Categories" c WHERE c."Id" = s."Id" OR c."Name" = s."Name")\n'
        "  ON CONFLICT DO NOTHING\n"
        "  RETURNING 1\n"
        ")\n"
        "SELECT COUNT(*) FROM ins;\n"
        'SELECT COUNT(*) FROM "Categories";\n'
        "COMMIT;\n"
    )
    out = run_psql(cfg, cfg.category_db, script)
    inserted = int(out[-2])
    total = int(out[-1])
    skipped = len(records) - inserted
    print(f"[categories:pg] inserted={inserted} skipped={skipped} total={total}")
    return inserted, total


def import_books_pg(
    rows: list[dict[str, str]], max_copies: int, cfg: PgConfig
) -> tuple[int, int, int]:
    ensure_pg_table(cfg, cfg.book_db, "Books")
    ensure_pg_table(cfg, cfg.book_db, "BookCopies")
    books, copies = build_book_and_copy_records(rows, max_copies)
    book_cols = (
        '"Id", "Title", "Author", "Isbn", "PublishedYear", "AvailableCopies", '
        '"CategoryName", "CreatedAt", "Description", "Format", "Language", '
        '"PageCount", "Publisher", "ShelfLocation", "Subtitle", "TotalCopies", '
        '"UpdatedAt", "CategoryId", "AuthorId", "CoverUrl", "IsTextbook"'
    )
    copy_cols = (
        '"Id", "BookId", "InventoryNumber", "Barcode", "Status", '
        '"ShelfLocation", "CreatedAt", "UpdatedAt", "Version"'
    )
    script = (
        "BEGIN;\n"
        'CREATE TEMP TABLE _stg_books (LIKE "Books") ON COMMIT DROP;\n'
        f"\\copy _stg_books ({book_cols}) FROM STDIN WITH (FORMAT csv, NULL '{PG_NULL}')\n"
        + _csv_stream(books)
        + "\\.\n"
        'CREATE TEMP TABLE _stg_copies (LIKE "BookCopies") ON COMMIT DROP;\n'
        f"\\copy _stg_copies ({copy_cols}) FROM STDIN WITH (FORMAT csv, NULL '{PG_NULL}')\n"
        + _csv_stream(copies)
        + "\\.\n"
        "WITH ins_b AS (\n"
        f'  INSERT INTO "Books" ({book_cols})\n'
        f"  SELECT {book_cols} FROM _stg_books s\n"
        '  WHERE NOT EXISTS (\n'
        '    SELECT 1 FROM "Books" b\n'
        '    WHERE b."Id" = s."Id"\n'
        "      OR replace(replace(COALESCE(b.\"Isbn\", ''), '-', ''), ' ', '') = s.\"Isbn\"\n"
        "  )\n"
        "  ON CONFLICT DO NOTHING\n"
        '  RETURNING "Id"\n'
        "),\n"
        "ins_c AS (\n"
        f'  INSERT INTO "BookCopies" ({copy_cols})\n'
        f"  SELECT {copy_cols} FROM _stg_copies s\n"
        "  WHERE (\n"
        '    EXISTS (SELECT 1 FROM ins_b WHERE ins_b."Id" = s."BookId")\n'
        '    OR EXISTS (SELECT 1 FROM "Books" b WHERE b."Id" = s."BookId")\n'
        "  )\n"
        '    AND NOT EXISTS (\n'
        '      SELECT 1 FROM "BookCopies" c\n'
        '      WHERE c."Id" = s."Id" OR c."InventoryNumber" = s."InventoryNumber" OR c."Barcode" = s."Barcode"\n'
        "    )\n"
        "  ON CONFLICT DO NOTHING\n"
        "  RETURNING 1\n"
        ")\n"
        "SELECT (SELECT COUNT(*) FROM ins_b), (SELECT COUNT(*) FROM ins_c);\n"
        'SELECT COUNT(*) FROM "Books";\n'
        'SELECT COUNT(*) FROM "BookCopies";\n'
        "COMMIT;\n"
    )
    out = run_psql(cfg, cfg.book_db, script)
    ins_b, ins_c = (int(x) for x in out[-3].split("|"))
    total_books = int(out[-2])
    total_copies = int(out[-1])
    skipped = len(books) - ins_b
    print(
        f"[books:pg] inserted={ins_b} skipped={skipped} copies={ins_c} "
        f"total_books={total_books} total_copies={total_copies}"
    )
    return ins_b, total_books, total_copies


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


def resolve_provider(raw: str) -> str:
    if raw != "auto":
        return raw
    env_provider = os.environ.get("Database__Provider", "Sqlite")
    if env_provider.lower().startswith("postgre"):
        return "postgres"
    return "sqlite"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV)
    parser.add_argument(
        "--max-copies",
        type=int,
        default=3,
        help="Cap exemplárov na knihu (0 = bez limitu, použi skladom).",
    )
    parser.add_argument(
        "--provider",
        choices=("auto", "sqlite", "postgres"),
        default="auto",
        help="Cieľový DB provider (auto číta Database__Provider, default sqlite).",
    )
    parser.add_argument(
        "--pg-host",
        default=os.environ.get("Database__Postgres__Host")
        or os.environ.get("POSTGRES_HOST")
        or "127.0.0.1",
    )
    parser.add_argument(
        "--pg-port",
        type=int,
        default=int(
            os.environ.get("Database__Postgres__Port")
            or os.environ.get("POSTGRES_PORT")
            or 5432
        ),
    )
    parser.add_argument(
        "--pg-user",
        default=os.environ.get("Database__Postgres__Username")
        or os.environ.get("POSTGRES_USER")
        or "spst",
    )
    parser.add_argument(
        "--pg-password",
        default=os.environ.get("Database__Postgres__Password")
        or os.environ.get("POSTGRES_PASSWORD")
        or "spst",
    )
    parser.add_argument("--pg-author-db", default="spst_author")
    parser.add_argument("--pg-category-db", default="spst_category")
    parser.add_argument("--pg-book-db", default="spst_book")
    args = parser.parse_args()
    if not args.csv.exists():
        raise SystemExit(f"CSV neexistuje: {args.csv}")

    provider = resolve_provider(args.provider)
    rows = load_rows(args.csv)
    cap = "bez limitu (skladom)" if args.max_copies <= 0 else str(args.max_copies)
    print(
        f"Načítaných {len(rows)} riadkov z {args.csv}; "
        f"provider: {provider}; max kópií na knihu: {cap}"
    )

    if provider == "postgres":
        pg_cfg = PgConfig(
            host=args.pg_host,
            port=args.pg_port,
            user=args.pg_user,
            password=args.pg_password,
            author_db=args.pg_author_db,
            category_db=args.pg_category_db,
            book_db=args.pg_book_db,
        )
        import_authors_pg(rows, pg_cfg)
        import_categories_pg(rows, pg_cfg)
        import_books_pg(rows, args.max_copies, pg_cfg)
    else:
        import_authors(rows)
        import_categories(rows)
        import_books(rows, args.max_copies)
    return 0


if __name__ == "__main__":
    sys.exit(main())
