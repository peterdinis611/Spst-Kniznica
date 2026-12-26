import type { JsonLd as JsonLdValue } from "@/lib/seo/json-ld";
import { serializeJsonLd } from "@/lib/seo/serialize-json-ld";

export function JsonLd({
  data,
  nonce,
}: {
  data: JsonLdValue | JsonLdValue[];
  nonce?: string;
}) {
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD is serialized by serializeJsonLd
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
