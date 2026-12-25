import { render } from "@react-email/render";
import { useEffect, useState, type ReactElement } from "react";

/** Isolated iframe so React Email `<Html>` does not nest inside Storybook. */
export function EmailPreview({
  cacheKey,
  email,
}: {
  cacheKey: string;
  email: ReactElement;
}) {
  const [html, setHtml] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void render(email)
      .then((next) => {
        if (!cancelled) {
          setHtml(next);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Náhľad e-mailu zlyhal.");
        }
      });
    return () => {
      cancelled = true;
    };
    // The element identity changes every render; cacheKey tracks story args.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  if (error) {
    return (
      <p className="text-sm text-stair-2" role="alert">
        {error}
      </p>
    );
  }

  return (
    <iframe
      title="Náhľad e-mailu"
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={html}
      className="h-[44rem] w-full border border-rule bg-[#f3efe6]"
    />
  );
}
