"use client";

import { bookOnlineSearchLinks } from "@/lib/admin/book-existence";

export function BookOnlineLinks({
  isbn,
  title,
  author,
}: {
  isbn?: string | null;
  title?: string | null;
  author?: string | null;
}) {
  const links = bookOnlineSearchLinks({ isbn, title, author });
  if (links.length === 0) return null;

  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        Overiť online
      </span>
      {links.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="text-sage underline-offset-2 hover:underline"
        >
          {link.label}
        </a>
      ))}
    </p>
  );
}
