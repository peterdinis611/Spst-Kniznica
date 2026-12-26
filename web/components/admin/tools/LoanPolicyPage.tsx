"use client";

import { useEffect, useState } from "react";
import { useNotify } from "react-admin";
import { useAction } from "next-safe-action/hooks";
import TextField from "@mui/material/TextField";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import Button from "@mui/material/Button";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import type { LoanPolicy } from "@/lib/bookings";
import {
  getLoanPolicyAction,
  updateLoanPolicyAction,
} from "@/lib/bookings";
export function LoanPolicyPage({
  initialPolicy,
}: {
  /** Storybook seed. When set, the loan policy action is skipped. */
  initialPolicy?: LoanPolicy;
}) {
  const notify = useNotify();
  const load = useAction(getLoanPolicyAction);
  const save = useAction(updateLoanPolicyAction);
  const [form, setForm] = useState<LoanPolicy | null>(initialPolicy ?? null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: load policy once on mount
  useEffect(() => {
    if (initialPolicy) return;
    void (async () => {
      const result = await load.executeAsync({});
      if (result?.data) setForm(result.data);
      else if (result?.serverError) {
        notify(result.serverError, { type: "error" });
      }
    })();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    const result = await save.executeAsync({
      defaultLoanDays: form.defaultLoanDays,
      maxActiveLoansPerReader: form.maxActiveLoansPerReader,
      renewExtraDays: form.renewExtraDays,
      maxRenewals: form.maxRenewals,
      freezeNewLoans: form.freezeNewLoans,
      schoolYearEndUtc: form.schoolYearEndUtc ?? null,
      reminderDaysBeforeDue: form.reminderDaysBeforeDue,
      skipNonSchoolDays: form.skipNonSchoolDays,
      finePerDay: form.finePerDay ?? 0.2,
      maxFine: form.maxFine ?? 10,
      blockLoansWhenFinesUnpaid: form.blockLoansWhenFinesUnpaid ?? true,
      pickupDays: form.pickupDays ?? 3,
      openingHours: form.openingHours ?? "Po–Pi 8:00–15:30",
    });
    if (result?.data) {
      setForm(result.data);
      notify("Pravidlá výpožičiek uložené", { type: "info" });
    } else if (result?.serverError) {
      notify(result.serverError, { type: "error" });
    }
  }

  function patch<K extends keyof LoanPolicy>(key: K, value: LoanPolicy[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  return (
    <ToolShell
      title="Pravidlá výpožičiek"
      eyebrow="BookingService · politika"
      lead="Úprava dĺžky výpožičky, limitov a zmrazenia nových rezervácií bez reštartu služby. Kód krajiny sviatkov zostáva v konfigurácii (appsettings)."
    >
      <ToolCard title="Efektívne nastavenia">
        {!form ? (
          <AdminSkeleton
            variant="panel"
            rows={5}
            label="Načítavam politiku…"
          />
        ) : (
          <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <TextField
              label="Predvolená dĺžka (dni)"
              type="number"
              value={form.defaultLoanDays}
              onChange={(e) =>
                patch("defaultLoanDays", Number.parseInt(e.target.value, 10) || 0)
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Max. aktívnych výpožičiek na čitateľa"
              type="number"
              value={form.maxActiveLoansPerReader}
              onChange={(e) =>
                patch(
                  "maxActiveLoansPerReader",
                  Number.parseInt(e.target.value, 10) || 0,
                )
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Dni pri predĺžení"
              type="number"
              value={form.renewExtraDays}
              onChange={(e) =>
                patch("renewExtraDays", Number.parseInt(e.target.value, 10) || 0)
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Max. počet predĺžení"
              type="number"
              value={form.maxRenewals}
              onChange={(e) =>
                patch("maxRenewals", Number.parseInt(e.target.value, 10) || 0)
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Rezervácia na vyzdvihnutie (dni)"
              type="number"
              value={form.pickupDays ?? 3}
              onChange={(e) =>
                patch("pickupDays", Number.parseInt(e.target.value, 10) || 1)
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Otváracie hodiny"
              value={form.openingHours ?? "Po–Pi 8:00–15:30"}
              onChange={(e) => patch("openingHours", e.target.value)}
              fullWidth
              size="small"
            />
            <TextField
              label="Pripomenutie (dni pred termínom)"
              type="number"
              value={form.reminderDaysBeforeDue}
              onChange={(e) =>
                patch(
                  "reminderDaysBeforeDue",
                  Number.parseInt(e.target.value, 10) || 0,
                )
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Koniec školského roka (ISO UTC, voliteľné)"
              value={form.schoolYearEndUtc ?? ""}
              onChange={(e) =>
                patch("schoolYearEndUtc", e.target.value || null)
              }
              fullWidth
              size="small"
              helperText="Prázdne = bez pevného limitu"
            />
            <TextField
              label="Pokuta za deň (€)"
              type="number"
              value={form.finePerDay ?? 0.2}
              onChange={(e) =>
                patch("finePerDay", Number.parseFloat(e.target.value) || 0)
              }
              fullWidth
              size="small"
            />
            <TextField
              label="Strop pokuty (€)"
              type="number"
              value={form.maxFine ?? 10}
              onChange={(e) =>
                patch("maxFine", Number.parseFloat(e.target.value) || 0)
              }
              fullWidth
              size="small"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={form.blockLoansWhenFinesUnpaid ?? true}
                  onChange={(e) =>
                    patch("blockLoansWhenFinesUnpaid", e.target.checked)
                  }
                />
              }
              label="Neuhradená pokuta blokuje nové rezervácie"
            />
            <div className="md:col-span-2 flex flex-col gap-2">
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.freezeNewLoans}
                    onChange={(_, checked) => patch("freezeNewLoans", checked)}
                  />
                }
                label="Zmraziť nové rezervácie"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.skipNonSchoolDays}
                    onChange={(_, checked) => patch("skipNonSchoolDays", checked)}
                  />
                }
                label="Preskakovať víkendy a sviatky pri termíne"
              />
              {form.holidayCountryCode ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  Kód krajiny sviatkov: {form.holidayCountryCode} (iba z konfigurácie)
                </p>
              ) : null}
            </div>
            <div className="md:col-span-2">
              <Button
                type="submit"
                variant="contained"
                disabled={save.isPending}
              >
                {save.isPending ? "Ukladám…" : "Uložiť"}
              </Button>
            </div>
          </form>
        )}
      </ToolCard>
    </ToolShell>
  );
}