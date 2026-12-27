"use client";

import { useEffect, useEffectEvent, useOptimistic, useState, useTransition } from "react";
import { useAction } from "next-safe-action/hooks";
import { Heart } from "@/components/icons";
import { useAuth } from "@/components/auth/AuthProvider";
import { useHydrated } from "@/hooks/use-hydrated";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import {
  addFavoriteAction,
  listFavoritesAction,
  removeFavoriteByBookAction,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FavoriteToggle({ bookId }: { bookId: string }) {
  const hydrated = useHydrated();
  const { user, getAccessToken, entraEnabled } = useAuth();
  const [active, setActive] = useState(false);
  const [optimisticActive, setOptimisticActive] = useOptimistic(active);
  const [isPending, startTransition] = useTransition();
  const list = useAction(listFavoritesAction);
  const add = useAction(addFavoriteAction);
  const remove = useAction(removeFavoriteByBookAction);

  const loadFavorite = useEffectEvent(async () => {
    if (!user?.isAuthenticated) {
      setActive(false);
      return;
    }
    const accessToken = await resolveActionAccessToken({
      entraEnabled,
      getAccessToken,
    });
    const result = await list.executeAsync({ accessToken });
    const found = (result?.data ?? []).some((f) => f.bookId === bookId);
    setActive(found);
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload on reader/title change; Effect Event sees latest token helpers
  useEffect(() => {
    void loadFavorite();
  }, [user?.isAuthenticated, bookId, entraEnabled]);

  if (!hydrated || !user?.isAuthenticated) return null;

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      aria-pressed={optimisticActive}
      aria-label={
        optimisticActive
          ? "Odstrániť z obľúbených"
          : "Pridať do obľúbených"
      }
      className={cn(
        "h-11 rounded-none border-rule",
        optimisticActive && "border-stair-2 text-stair-2",
      )}
      onClick={() => {
        const currentlyActive = optimisticActive;
        startTransition(async () => {
          setOptimisticActive(!currentlyActive);
          const accessToken = await resolveActionAccessToken({
            entraEnabled,
            getAccessToken,
          });
          if (currentlyActive) {
            await remove.executeAsync({ bookId, accessToken });
            setActive(false);
          } else {
            await add.executeAsync({ bookId, accessToken });
            setActive(true);
          }
        });
      }}
    >
      <Heart
        className={cn("size-4", optimisticActive && "fill-current")}
        aria-hidden
      />
      {optimisticActive ? "V obľúbených" : "Do obľúbených"}
    </Button>
  );
}
