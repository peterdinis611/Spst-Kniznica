import { revalidateTag } from "next/cache";
import { catalogTagsForMutation } from "./cache-tags";

/** Expire Next catalog caches after a successful catalog or loan mutation. */
export function revalidateCatalogCache(path: string, method: string): void {
  for (const tag of catalogTagsForMutation(path, method)) {
    revalidateTag(tag, { expire: 0 });
  }
}

/** Same as {@link revalidateCatalogCache}, but never fails the mutation. */
export function expireCatalogAfterMutation(path: string, method: string): void {
  try {
    revalidateCatalogCache(path, method);
  } catch {
    /* Cache invalidation must not fail the write. */
  }
}
