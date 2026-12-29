import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { HtmlObjectPreview } from "@/lib/html-object-preview";

/** Isolated object preview so React Email `<Html>` does not nest inside Storybook. */
export function EmailPreview({
  cacheKey,
  email,
}: {
  cacheKey: string;
  email: ReactElement;
}) {
  const [html, setHtml] = useState("");
  const [error, setError] = useState<string | null>(null);

  // The element identity changes every render; cacheKey tracks story args.
  // biome-ignore lint/correctness/useExhaustiveDependencies: cacheKey tracks story args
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
  }, [cacheKey]);

  if (error) {
    return (
      <p className="text-sm text-stair-2" role="alert">
        {error}
      </p>
    );
  }

  return (
    <HtmlObjectPreview
      html={html}
      title="Náhľad e-mailu"
      className="h-[58rem] w-full border border-rule bg-[#f3efe6]"
    />
  );
}
