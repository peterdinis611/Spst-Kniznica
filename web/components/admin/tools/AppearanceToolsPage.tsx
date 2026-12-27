"use client";

import { useEffect, useState } from "react";
import { useNotify } from "react-admin";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import Chip from "@mui/material/Chip";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { useFestiveAppearance } from "@/components/theme/festive-appearance";
import { adminHttp } from "@/lib/admin/http";
import { isFestiveSeason } from "@/lib/theme/festive";
import type { SiteAppearance } from "@/lib/theme/appearance";

export function AppearanceToolsPage({
  initialAppearance,
}: {
  /** Storybook seed. When set, the appearance request is skipped. */
  initialAppearance?: SiteAppearance;
}) {
  const notify = useNotify();
  const { setChristmasThemeEnabled } = useFestiveAppearance();
  const [appearance, setAppearance] = useState<SiteAppearance | null>(
    initialAppearance ?? null,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialAppearance) return;
    void (async () => {
      try {
        const data = await adminHttp<SiteAppearance>("/api/admin/appearance");
        setAppearance(data);
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : "Vzhľad sa nepodarilo načítať",
          { type: "error" },
        );
      }
    })();
  }, [initialAppearance, notify]);

  async function save(enabled: boolean) {
    setSaving(true);
    try {
      const data = await adminHttp<SiteAppearance>(
        "/api/admin/appearance",
        { method: "PUT" },
        { christmasThemeEnabled: enabled },
      );
      setAppearance(data);
      setChristmasThemeEnabled(data.christmasThemeEnabled);
      notify(
        data.christmasThemeEnabled
          ? "Vianočná téma je zapnutá"
          : "Predvolená téma je zapnutá",
        { type: "info" },
      );
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Uloženie zlyhalo",
        { type: "error" },
      );
    } finally {
      setSaving(false);
    }
  }

  const seasonHint = isFestiveSeason()
    ? "Kalendárna vianočná sezóna práve beží, téma sa ale zapína ručne."
    : "Mimo kalendárnej sezóny ostáva predvolená téma, kým ju tu nezapneš.";

  return (
    <ToolShell
      title="Vzhľad webu"
      eyebrow="AdminService · téma"
      lead="Predvolený vzhľad knižnice je bez vianočnej výzdoby. Vianočnú tému môžeš kedykoľvek zapnúť alebo vypnúť — platí pre celý web aj túto administráciu."
    >
      <ToolCard title="Vianočná téma">
        {!appearance ? (
          <AdminSkeleton variant="panel" rows={3} label="Načítavam vzhľad…" />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Chip
                size="small"
                color={appearance.christmasThemeEnabled ? "success" : "default"}
                label={
                  appearance.christmasThemeEnabled
                    ? "Vianočná téma zapnutá"
                    : "Predvolená téma"
                }
              />
            </div>
            <FormControlLabel
              control={
                <Switch
                  checked={appearance.christmasThemeEnabled}
                  disabled={saving}
                  onChange={(_, checked) => {
                    void save(checked);
                  }}
                />
              }
              label="Zapnúť vianočnú tému"
            />
            <p className="max-w-xl text-sm text-muted-foreground">{seasonHint}</p>
            {appearance.updatedAt ? (
              <p className="font-mono text-[11px] text-muted-foreground">
                Naposledy zmenené{" "}
                {new Date(appearance.updatedAt).toLocaleString("sk-SK")}
              </p>
            ) : null}
          </div>
        )}
      </ToolCard>
    </ToolShell>
  );
}
