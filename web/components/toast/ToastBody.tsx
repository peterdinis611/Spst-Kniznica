import type { ReactNode } from "react";
import { ToastBook } from "@/components/toast/ToastBook";
import type {
  ToastBookInfo,
  ToastMetaItem,
} from "@/components/toast/ToastBook";

export function ToastBody({
  book,
  meta,
  message,
}: {
  book?: ToastBookInfo;
  meta?: ToastMetaItem[];
  message?: ReactNode | string;
}) {
  if (!book && !meta?.length) {
    return message ?? null;
  }

  return (
    <div className={book ? "toast-book-panel" : "toast-meta-panel"}>
      {book ? <ToastBook {...book} /> : null}
      <div className="toast-book-copy">
        {book ? (
          <p className="toast-book-copy__title">{book.title}</p>
        ) : null}
        {book?.author ? (
          <p className="toast-book-copy__author">{book.author}</p>
        ) : null}
        {message ? (
          <div className="toast-book-copy__message">{message}</div>
        ) : null}
        {meta?.length ? (
          <ul className="toast-book-meta">
            {meta.map((item) => (
              <li key={`${item.label}:${item.value}`}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
