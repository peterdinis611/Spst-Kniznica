/** Retired AI-ingest endpoints: no catalog dump, no agent cheat-sheet. */
export const AI_INGEST_GONE_BODY =
  "Tento obsah nie je určený na automatické kopírovanie ani tréning AI.\n";

export const AI_INGEST_GONE_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noai, noimageai",
  "TDM-Reservation": "1",
} as const;

export function aiIngestGoneResponse(): Response {
  return new Response(AI_INGEST_GONE_BODY, {
    status: 410,
    headers: AI_INGEST_GONE_HEADERS,
  });
}
