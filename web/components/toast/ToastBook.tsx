import type { CSSProperties } from "react";

export type ToastBookMotion = "open" | "shelve" | "return" | "flip";

export type ToastBookInfo = {
  title: string;
  author?: string;
  accent?: string;
  secondary?: string;
  motion?: ToastBookMotion;
};

export type ToastMetaItem = {
  label: string;
  value: string;
};

/** Mini 3D kniha do tela toastu — CSS motion, dekoratívna. */
export function ToastBook({
  title,
  accent = "#4d7356",
  secondary = "#d8e8d4",
  motion = "open",
}: ToastBookInfo) {
  const style = {
    "--toast-book-accent": accent,
    "--toast-book-secondary": secondary,
  } as CSSProperties;

  return (
    <div
      className={`toast-book toast-book--${motion}`}
      style={style}
      aria-hidden
    >
      <div className="toast-book__shadow" />
      <div className="toast-book__scene">
        <div className="toast-book__block">
          <span className="toast-book__page" />
          <span className="toast-book__page toast-book__page--turn" />
          <span className="toast-book__gutter" />
        </div>
        <div className="toast-book__cover">
          <span className="toast-book__rule" />
          <span className="toast-book__cover-title">{title}</span>
          <span className="toast-book__spine" />
          <span className="toast-book__cover-inside" />
        </div>
      </div>
      {motion === "shelve" ? <div className="toast-book__shelf" /> : null}
    </div>
  );
}
