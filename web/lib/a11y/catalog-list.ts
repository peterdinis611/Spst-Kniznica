/** Keep the first pages in the accessibility tree so a screen reader can browse them. */
export const CATALOG_A11Y_FULL_LIST_MAX = 80;

export function shouldVirtualizeCatalog(count: number): boolean {
  return count > CATALOG_A11Y_FULL_LIST_MAX;
}

export function catalogItemA11y(index: number, loadedCount: number) {
  return {
    "aria-posinset": index + 1,
    "aria-setsize": loadedCount,
  } as const;
}

export function catalogItemPositionLabel(index: number, loadedCount: number) {
  return `${index + 1} z ${loadedCount}`;
}
