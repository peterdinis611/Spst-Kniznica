"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { isFestiveSeason } from "@/lib/theme/festive";

const Snowfall = dynamic(
  () => import("react-snowfall").then((mod) => mod.Snowfall),
  { ssr: false },
);

/** Snow + landing accents — only mount on the home page. */
export function FestiveHomeSnow() {
  const { resolvedTheme } = useTheme();
  const [active, setActive] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    setActive(isFestiveSeason());
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (!active) return null;

  const isDark = resolvedTheme === "dark";

  return (
    <>
      <div
        className="festive-garland pointer-events-none absolute inset-x-0 top-0 z-[70]"
        aria-hidden
      >
        <span className="festive-garland__band" />
        <span className="festive-garland__lights" />
      </div>

      {!reduceMotion ? (
        <div className="pointer-events-none absolute inset-0 z-[60]" aria-hidden>
          <Snowfall
            color={
              isDark ? "rgba(255, 250, 240, 0.95)" : "rgba(255, 255, 255, 0.92)"
            }
            snowflakeCount={isDark ? 140 : 110}
            radius={[0.6, 4.2]}
            speed={[0.4, 2.2]}
            wind={[-0.6, 1.4]}
            opacity={[0.35, 0.95]}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
          />
        </div>
      ) : null}

      <div
        className="festive-glow pointer-events-none absolute inset-0 z-[58]"
        aria-hidden
      />
    </>
  );
}
