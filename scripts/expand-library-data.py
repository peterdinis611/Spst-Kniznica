#!/usr/bin/env python3
"""Doplní lokálne SQLite dáta na demo objem.

Cieľ (približne):
  15000 kníh · 1500 autorov · 1500 kategórií · 5000 ľudí · 6000 objednávok

Skript je idempotentný: chýbajúce záznamy doplní, prebytočných CSV autorov
bez kníh oreže na cieľ. Existujúci seed (48 kníh a pod.) ostane.
"""

from __future__ import annotations

import argparse
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUTHOR_DB = ROOT / "src" / "AuthorService" / "authors.db"
CATEGORY_DB = ROOT / "src" / "CategoryService" / "categories.db"
BOOK_DB = ROOT / "src" / "BookService" / "books.db"
BOOKING_DB = ROOT / "src" / "BookingService" / "bookings.db"
ROLE_DB = ROOT / "src" / "RoleService" / "roles.db"
BOOK_SEED = ROOT / "src" / "BookService" / "Data" / "BookSeed.cs"
SEED_IDS = ROOT / "src" / "SpstKniznica.Common" / "Seed" / "LibrarySeedIds.cs"

TARGET_BOOKS = 15000
TARGET_AUTHORS = 1500
TARGET_CATEGORIES = 1500
TARGET_PEOPLE = 5000
TARGET_BOOKINGS = 6000
COPIES_PER_BOOK = 2
MAX_OPEN_PER_READER = 5

NS = uuid.UUID("7c2a91e4-0b55-4d18-9f3a-6e8c1b4d2a70")
CSV_AUTHOR_BIO = "Autor z importovaného fondu CSV."

FIRST_NAMES = (
    "Adam", "Barbora", "Daniel", "Elena", "Filip", "Hana", "Ivan", "Jana",
    "Karol", "Lucia", "Marek", "Nina", "Oliver", "Petra", "Richard", "Sofia",
    "Tomáš", "Veronika", "Jakub", "Laura", "Martin", "Simona", "Patrik", "Eva",
)
LAST_NAMES = (
    "Novák", "Horváth", "Kováč", "Varga", "Tóth", "Nagy", "Baláž", "Szabó",
    "Molnár", "Lukáč", "Hudák", "Král", "Polák", "Urban", "Kollár", "Farkaš",
)
TITLE_HEAD = (
    "Tiché", "Posledné", "Skryté", "Dlhé", "Krátke", "Modré", "Kamenné",
    "Nočné", "Prvé", "Ďalšie", "Zabudnuté", "Otvorené", "Severné",
    "Južné", "Vnútorné", "Vonkajšie",
)
TITLE_TAIL = (
    "mesto", "svetlo", "pobrežie", "nádvorie", "záznamy", "listy", "cesty",
    "mapy", "hodiny", "tiene", "mosty", "záhrady", "dielne", "archívy",
)
PUBLISHERS = (
    "Ikar", "Slovart", "Tatran", "Kalligram", "Absynt", "Premedia", "Petrus",
)
FORMATS = ("Paperback", "Hardcover", "Paperback", "Paperback")
OPEN_STATUSES = ("Reserved", "Active", "Overdue")


def uid(kind: str, raw: str) -> str:
    return str(uuid.uuid5(NS, f"spst-expand-{kind}:{raw}"))


def connect(path: Path) -> sqlite3.Connection:
    if not path.exists():
        raise SystemExit(f"Chýba databáza {path}. Najprv spusti služby, aby vznikol seed.")
    con = sqlite3.connect(path, timeout=20)
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA busy_timeout=15000")
    return con


def now_plain() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def now_offset(moment: datetime | None = None) -> str:
    stamp = moment or datetime.now(timezone.utc)
    return stamp.strftime("%Y-%m-%d %H:%M:%S.%f+00:00")


def isbn_for(index: int) -> str:
    body = f"97880{index:07d}"
    digits = [int(ch) for ch in body]
    checksum = (10 - (sum(d if i % 2 == 0 else d * 3 for i, d in enumerate(digits)) % 10)) % 10
    raw = body + str(checksum)
    return f"{raw[:3]}-{raw[3:5]}-{raw[5:10]}-{raw[10:12]}-{raw[12]}"


def count(con: sqlite3.Connection, table: str) -> int:
    return int(con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])


def trim_authors(target: int) -> None:
    books = connect(BOOK_DB)
    used = {row[0] for row in books.execute("SELECT DISTINCT AuthorId FROM Books WHERE AuthorId IS NOT NULL")}
    books.close()

    books = connect(BOOK_DB)
    books_total = count(books, "Books")
    books.close()

    con = connect(AUTHOR_DB)
    total = count(con, "Authors")

    # Keep a large imported catalog intact; trim only the leftover CSV authors
    # that never received books.
    if books_total >= TARGET_BOOKS or total <= target:
        print(f"[authors] total={total} (cieľ {target})")
        con.close()
        return

    keep = {
        row[0]
        for row in con.execute(
            "SELECT Id FROM Authors WHERE Biography IS NULL OR Biography != ?",
            (CSV_AUTHOR_BIO,),
        )
    }
    keep.update(used)

    extras = [
        row[0]
        for row in con.execute(
            "SELECT Id FROM Authors WHERE Biography = ? ORDER BY Name",
            (CSV_AUTHOR_BIO,),
        )
        if row[0] not in keep
    ]
    room = max(0, target - len(keep))
    keep.update(extras[:room])
    drop = extras[room:]
    if drop:
        con.executemany("DELETE FROM Authors WHERE Id = ?", [(author_id,) for author_id in drop])
        con.commit()
    print(f"[authors] trimmed {len(drop)} unused CSV rows, total={count(con, 'Authors')}")
    con.close()


def ensure_categories(target: int) -> None:
    con = connect(CATEGORY_DB)
    total = count(con, "Categories")
    if total >= target:
        print(f"[categories] total={total}")
        con.close()
        return

    stamp = now_plain()
    existing = {row[0] for row in con.execute("SELECT Name FROM Categories")}
    batch: list[tuple] = []
    index = 1
    while total + len(batch) < target:
        name = f"Fond – rada {index:04d}"
        index += 1
        if name in existing:
            continue
        batch.append(
            (
                uid("category", name),
                name,
                "Doplnená kategória pre rozšírený testovací fond.",
                "#1F4E8C",
                1,
                stamp,
                stamp,
            )
        )
        existing.add(name)
    con.executemany(
        """
        INSERT INTO Categories (Id, Name, Description, Color, IsActive, CreatedAt, UpdatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        batch,
    )
    con.commit()
    print(f"[categories] inserted={len(batch)} total={count(con, 'Categories')}")
    con.close()


def ensure_authors(target: int) -> None:
    con = connect(AUTHOR_DB)
    total = count(con, "Authors")
    if total >= target:
        print(f"[authors] total={total}")
        con.close()
        return

    stamp = now_plain()
    existing = {row[0] for row in con.execute("SELECT Name FROM Authors")}
    batch: list[tuple] = []
    index = 1
    while total + len(batch) < target:
        name = f"{FIRST_NAMES[index % len(FIRST_NAMES)]} {LAST_NAMES[index % len(LAST_NAMES)]} {index:04d}"
        index += 1
        if name in existing:
            continue
        batch.append(
            (
                uid("author", name),
                name,
                "Doplnený autor pre rozšírený testovací fond.",
                "SK",
                1960 + (index % 40),
                1,
                stamp,
                stamp,
                None,
                None,
                None,
            )
        )
        existing.add(name)
    con.executemany(
        """
        INSERT INTO Authors
        (Id, Name, Biography, Nationality, BirthYear, IsActive, CreatedAt, UpdatedAt,
         WikidataId, ViafId, ProfileUrl)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        batch,
    )
    con.commit()
    print(f"[authors] inserted={len(batch)} total={count(con, 'Authors')}")
    con.close()


def ensure_books(target: int) -> None:
    authors_con = connect(AUTHOR_DB)
    categories_con = connect(CATEGORY_DB)
    authors = list(authors_con.execute("SELECT Id, Name FROM Authors ORDER BY Name"))
    categories = list(categories_con.execute("SELECT Id, Name FROM Categories ORDER BY Name"))
    authors_con.close()
    categories_con.close()
    if not authors or not categories:
        raise SystemExit("Chýbajú autori alebo kategórie, knihy nedoplním.")

    con = connect(BOOK_DB)
    total = count(con, "Books")
    if total >= target:
        print(f"[books] total={total}")
        con.close()
        return

    existing_ids = {row[0] for row in con.execute("SELECT Id FROM Books")}
    existing_isbn = {row[0] for row in con.execute("SELECT Isbn FROM Books WHERE Isbn IS NOT NULL")}
    existing_inv = {row[0] for row in con.execute("SELECT InventoryNumber FROM BookCopies")}
    stamp = now_offset()
    books: list[tuple] = []
    copies: list[tuple] = []
    made = 0
    index = 1
    needed = target - total

    while made < needed:
        book_id = uid("book", str(index))
        isbn = isbn_for(index)
        inv_base = f"INV-GEN-{index:05d}"
        index += 1
        if book_id in existing_ids or isbn in existing_isbn or f"{inv_base}-01" in existing_inv:
            continue

        author_id, author_name = authors[made % len(authors)]
        category_id, category_name = categories[made % len(categories)]
        seq_index = index - 1
        title = (
            f"{TITLE_HEAD[seq_index % len(TITLE_HEAD)]} "
            f"{TITLE_TAIL[(seq_index // len(TITLE_HEAD)) % len(TITLE_TAIL)]} "
            f"{seq_index:05d}"
        )
        shelf = f"{chr(65 + (made % 12))}-{(made % 40) + 1:02d}"
        books.append(
            (
                book_id,
                title,
                author_name,
                isbn,
                1980 + (made % 45),
                COPIES_PER_BOOK,
                category_name,
                stamp,
                f"Testovací titul v kategórii {category_name}.",
                FORMATS[made % len(FORMATS)],
                "sk",
                120 + (made % 380),
                PUBLISHERS[made % len(PUBLISHERS)],
                shelf,
                None,
                COPIES_PER_BOOK,
                stamp,
                category_id,
                author_id,
                None,
                1 if category_name.startswith("Učebnica") else 0,
            )
        )
        for seq in range(1, COPIES_PER_BOOK + 1):
            copies.append(
                (
                    uid("copy", f"{seq_index}:{seq}"),
                    book_id,
                    f"{inv_base}-{seq:02d}",
                    f"BCGEN{seq_index:05d}{seq:02d}",
                    "Available",
                    shelf,
                    stamp,
                    stamp,
                    0,
                )
            )
        existing_ids.add(book_id)
        existing_isbn.add(isbn)
        made += 1

        if len(books) >= 400:
            flush_books(con, books, copies)

    flush_books(con, books, copies)
    print(
        f"[books] inserted={made} copies={made * COPIES_PER_BOOK} "
        f"total_books={count(con, 'Books')} total_copies={count(con, 'BookCopies')}"
    )
    con.close()


def flush_books(con: sqlite3.Connection, books: list[tuple], copies: list[tuple]) -> None:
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
        copies.clear()
    con.commit()


def person_name(index: int) -> tuple[str, str]:
    first = FIRST_NAMES[index % len(FIRST_NAMES)]
    last = LAST_NAMES[(index // len(FIRST_NAMES)) % len(LAST_NAMES)]
    if first[-1] in "aá" and not last.endswith("ová"):
        last = f"{last}ová"
    return f"{first} {last}", f"citadel.{index:05d}@spst.sk"


def ensure_people(target: int) -> list[tuple[str, str]]:
    con = connect(ROLE_DB)
    existing_emails = {
        (row[0] or "").lower()
        for row in con.execute("SELECT Email FROM user_role_assignments WHERE Email IS NOT NULL")
    }
    total = count(con, "user_role_assignments")
    stamp = now_offset()
    batch: list[tuple] = []
    index = 1
    while total + len(batch) < target:
        display, email = person_name(index)
        object_id = f"reader-{index:05d}"
        index += 1
        if email in existing_emails:
            continue
        role = "Teacher" if index % 25 == 0 else "Reader"
        class_name = None if role == "Teacher" else f"{(index % 4) + 1}.{'ABCDEF'[index % 6]}"
        batch.append(
            (
                uid("person", object_id),
                object_id,
                role,
                display,
                email,
                "dev-admin",
                stamp,
                class_name,
            )
        )
        existing_emails.add(email)

    if batch:
        con.executemany(
            """
            INSERT INTO user_role_assignments
            (Id, ObjectId, Role, DisplayName, Email, AssignedByObjectId, AssignedAtUtc, ClassName)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            batch,
        )
        con.commit()
    people = [
        (row[0] or "Čitateľ", row[1])
        for row in con.execute(
            """
            SELECT DisplayName, Email FROM user_role_assignments
            WHERE Email IS NOT NULL AND Role IN ('Reader', 'Teacher')
            ORDER BY Email
            """
        )
    ]
    print(f"[people] inserted={len(batch)} total={count(con, 'user_role_assignments')}")
    con.close()
    return people


def booking_status(index: int) -> str:
    slot = index % 20
    if slot < 11:
        return "Returned"
    if slot < 14:
        return "Active"
    if slot < 16:
        return "Reserved"
    if slot < 18:
        return "Overdue"
    return "Cancelled"


def ensure_bookings(target: int, people: list[tuple[str, str]]) -> None:
    if not people:
        raise SystemExit("Chýbajú ľudia, objednávky nedoplním.")

    books_con = connect(BOOK_DB)
    books = list(books_con.execute("SELECT Id FROM Books"))
    available = list(
        books_con.execute(
            """
            SELECT Id, BookId FROM BookCopies
            WHERE Status = 'Available' AND InventoryNumber LIKE 'INV-GEN-%'
            ORDER BY InventoryNumber
            """
        )
    )
    books_con.close()
    if not books:
        raise SystemExit("Chýbajú knihy, objednávky nedoplním.")

    con = connect(BOOKING_DB)
    total = count(con, "Bookings")
    if total >= target:
        print(f"[bookings] total={total}")
        con.close()
        return

    open_by_email: dict[str, int] = {}
    for email, n in con.execute(
        """
        SELECT BorrowerEmail, COUNT(*) FROM Bookings
        WHERE Status IN ('Reserved', 'Active', 'Overdue')
        GROUP BY BorrowerEmail
        """
    ):
        open_by_email[email] = int(n)

    existing_ids = {row[0] for row in con.execute("SELECT Id FROM Bookings")}
    now = datetime.now(timezone.utc)
    batch: list[tuple] = []
    copy_updates: list[tuple[str, str]] = []
    made = 0
    index = 1
    needed = target - total
    copy_cursor = 0

    while made < needed:
        booking_id = uid("booking", str(index))
        index += 1
        if booking_id in existing_ids:
            continue

        status = booking_status(made)
        name, email = people[made % len(people)]
        book_id = books[made % len(books)][0]
        copy_id = None

        if status in OPEN_STATUSES:
            if open_by_email.get(email, 0) >= MAX_OPEN_PER_READER:
                status = "Returned"
            elif copy_cursor >= len(available):
                status = "Returned"
            else:
                copy_id, book_id = available[copy_cursor]
                copy_cursor += 1
                open_by_email[email] = open_by_email.get(email, 0) + 1
                copy_updates.append(
                    (copy_id, "Reserved" if status == "Reserved" else "Borrowed")
                )

        reserved = now - timedelta(days=3 + (made % 80))
        borrowed = reserved + timedelta(days=1) if status not in {"Reserved", "Cancelled"} else None
        due = reserved + timedelta(days=14)
        returned = None
        if status == "Returned":
            returned = due - timedelta(days=2)
        if status == "Overdue":
            due = now - timedelta(days=2 + (made % 10))
            borrowed = due - timedelta(days=14)
        if status == "Cancelled":
            borrowed = None

        created = reserved
        updated = returned or borrowed or reserved
        batch.append(
            (
                booking_id,
                book_id,
                copy_id,
                name,
                email,
                status,
                now_offset(reserved),
                now_offset(borrowed) if borrowed else None,
                now_offset(due),
                now_offset(returned) if returned else None,
                "Doplnená testovacia objednávka",
                now_offset(created),
                now_offset(updated),
                None,
                0,
                "0",
                None,
                None,
                None,
            )
        )
        existing_ids.add(booking_id)
        made += 1
        if len(batch) >= 500:
            flush_bookings(con, batch)

    flush_bookings(con, batch)
    print(f"[bookings] inserted={made} total={count(con, 'Bookings')}")
    con.close()

    if copy_updates:
        books_con = connect(BOOK_DB)
        stamp = now_offset()
        books_con.executemany(
            "UPDATE BookCopies SET Status = ?, UpdatedAt = ? WHERE Id = ?",
            [(status, stamp, copy_id) for copy_id, status in copy_updates],
        )
        books_con.execute(
            """
            UPDATE Books
            SET AvailableCopies = (
                    SELECT COUNT(*) FROM BookCopies
                    WHERE BookCopies.BookId = Books.Id AND BookCopies.Status = 'Available'
                ),
                TotalCopies = (
                    SELECT COUNT(*) FROM BookCopies WHERE BookCopies.BookId = Books.Id
                ),
                UpdatedAt = ?
            """,
            (stamp,),
        )
        books_con.commit()
        books_con.close()
        print(f"[copies] marked open loans={len(copy_updates)}")


def flush_bookings(con: sqlite3.Connection, batch: list[tuple]) -> None:
    if not batch:
        return
    con.executemany(
        """
        INSERT INTO Bookings
        (Id, BookId, BookCopyId, BorrowerName, BorrowerEmail, Status, ReservedAt, BorrowedAt,
         DueDate, ReturnedAt, Notes, CreatedAt, UpdatedAt, LastReminderAt, RenewalCount,
         FineAmount, FinePaidAt, FineWaivedAt, FineNote)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        batch,
    )
    con.commit()
    batch.clear()


def seed_copy_statuses() -> dict[str, str]:
    ids = {
        name: guid.lower()
        for name, guid in re.findall(
            r"public static readonly Guid (Book\w+) = Guid\.Parse\(\"([0-9a-fA-F-]+)\"\)",
            SEED_IDS.read_text(encoding="utf-8"),
        )
    }
    text = BOOK_SEED.read_text(encoding="utf-8")
    expected: dict[str, str] = {}
    for match in re.finditer(
        r"B\(LibrarySeedIds\.(Book\w+),.*?now,\s*(Avail\(\d+\)|\[.*?\])\)",
        text,
        flags=re.S,
    ):
        book_id = ids[match.group(1)]
        short_id = book_id.replace("-", "")[-8:].upper()
        spec = match.group(2)
        copies: list[tuple[str, int]] = []
        avail = re.fullmatch(r"Avail\((\d+)\)", spec)
        if avail:
            copies = [("Available", i) for i in range(1, int(avail.group(1)) + 1)]
        else:
            copies = [
                (status, int(index))
                for status, index in re.findall(
                    r"BookCopyStatus\.(\w+),\s*(\d+)",
                    spec,
                )
            ]
        for status, index in copies:
            expected[f"INV-{short_id}-{index:02d}"] = status
    return expected


def recalc_book_counts(con: sqlite3.Connection) -> None:
    stamp = now_offset()
    con.execute(
        """
        UPDATE Books
        SET AvailableCopies = (
                SELECT COUNT(*) FROM BookCopies
                WHERE BookCopies.BookId = Books.Id AND BookCopies.Status = 'Available'
            ),
            TotalCopies = (
                SELECT COUNT(*) FROM BookCopies WHERE BookCopies.BookId = Books.Id
            ),
            UpdatedAt = ?
        """,
        (stamp,),
    )


def repair_seed_availability() -> None:
    expected = seed_copy_statuses()
    if not expected:
        print("[repair] BookSeed stavy sa nepodarilo načítať")
        return

    books = connect(BOOK_DB)
    stamp = now_offset()
    restored = 0
    for inventory, status in expected.items():
        cur = books.execute(
            "UPDATE BookCopies SET Status = ?, UpdatedAt = ? WHERE InventoryNumber = ? AND Status != ?",
            (status, stamp, inventory, status),
        )
        restored += cur.rowcount
    books.commit()

    seed_copy_ids = {
        row[0]
        for row in books.execute(
            "SELECT Id FROM BookCopies WHERE InventoryNumber NOT LIKE 'INV-GEN-%'"
        )
    }
    free_gen = list(
        books.execute(
            """
            SELECT Id, BookId FROM BookCopies
            WHERE InventoryNumber LIKE 'INV-GEN-%' AND Status = 'Available'
            ORDER BY InventoryNumber
            """
        )
    )
    books.close()

    bookings = connect(BOOKING_DB)
    moved = 0
    copy_updates: list[tuple[str, str, str]] = []
    booking_updates: list[tuple[str, str, str]] = []
    cursor = 0
    for booking_id, copy_id, status in bookings.execute(
        """
        SELECT Id, BookCopyId, Status FROM Bookings
        WHERE Notes = 'Doplnená testovacia objednávka'
          AND Status IN ('Reserved', 'Active', 'Overdue')
          AND BookCopyId IS NOT NULL
        """
    ):
        if copy_id not in seed_copy_ids:
            continue
        if cursor >= len(free_gen):
            break
        new_copy, new_book = free_gen[cursor]
        cursor += 1
        booking_updates.append((new_copy, new_book, booking_id))
        copy_updates.append(
            (
                new_copy,
                "Reserved" if status == "Reserved" else "Borrowed",
                stamp,
            )
        )
        moved += 1

    if booking_updates:
        bookings.executemany(
            "UPDATE Bookings SET BookCopyId = ?, BookId = ?, UpdatedAt = ? WHERE Id = ?",
            [(copy_id, book_id, stamp, booking_id) for copy_id, book_id, booking_id in booking_updates],
        )
        bookings.commit()
    bookings.close()

    books = connect(BOOK_DB)
    if copy_updates:
        books.executemany(
            "UPDATE BookCopies SET Status = ?, UpdatedAt = ? WHERE Id = ?",
            [(status, updated, copy_id) for copy_id, status, updated in copy_updates],
        )
    recalc_book_counts(books)
    books.commit()
    available_seed = books.execute(
        """
        SELECT COUNT(*) FROM Books
        WHERE Id LIKE 'c3333333-%' AND AvailableCopies > 0
        """
    ).fetchone()[0]
    books.close()
    print(
        f"[repair] restored seed copies={restored} moved loans={moved} "
        f"seed books with stock={available_seed}"
    )


def report() -> None:
    pairs = (
        ("authors", AUTHOR_DB, "Authors"),
        ("categories", CATEGORY_DB, "Categories"),
        ("books", BOOK_DB, "Books"),
        ("copies", BOOK_DB, "BookCopies"),
        ("people", ROLE_DB, "user_role_assignments"),
        ("bookings", BOOKING_DB, "Bookings"),
    )
    print("==> Stav databáz")
    for label, path, table in pairs:
        con = connect(path)
        print(f"  {label:12} {count(con, table)}")
        con.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--books", type=int, default=TARGET_BOOKS)
    parser.add_argument("--authors", type=int, default=TARGET_AUTHORS)
    parser.add_argument("--categories", type=int, default=TARGET_CATEGORIES)
    parser.add_argument("--people", type=int, default=TARGET_PEOPLE)
    parser.add_argument("--bookings", type=int, default=TARGET_BOOKINGS)
    args = parser.parse_args()

    trim_authors(args.authors)
    ensure_authors(args.authors)
    ensure_categories(args.categories)
    ensure_books(args.books)
    people = ensure_people(args.people)
    ensure_bookings(args.bookings, people)
    repair_seed_availability()
    report()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
