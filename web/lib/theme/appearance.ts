import { cacheLife, cacheTag } from "next/cache";
import { apiGet } from "@/lib/api";

export type SiteAppearance = {
  christmasThemeEnabled: boolean;
  updatedAt?: string | null;
};

export const SITE_APPEARANCE_CACHE_TAG = "site-appearance";

const DEFAULT_APPEARANCE: SiteAppearance = {
  christmasThemeEnabled: false,
  updatedAt: null,
};

export async function getCachedSiteAppearance(): Promise<SiteAppearance> {
  "use cache";
  cacheLife("catalog");
  cacheTag(SITE_APPEARANCE_CACHE_TAG);

  try {
    const data = await apiGet<SiteAppearance>(
      "/api/site/appearance",
      undefined,
      undefined,
      { skipStatusRedirect: true },
    );
    return {
      christmasThemeEnabled: Boolean(data?.christmasThemeEnabled),
      updatedAt: data?.updatedAt ?? null,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
