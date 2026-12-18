"use client";

import { useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Chip from "@mui/material/Chip";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { adminHttp } from "@/lib/admin/http";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";

type UserAssignment = {
  objectId: string;
  displayName: string | null;
  email: string | null;
  className: string | null;
  roles: string[];
  updatedAtUtc: string | null;
};

const CATALOG = ["Reader", "Librarian", "Admin", "Teacher"] as const;

export type RolesToolsPageProps = {
  /** When set (Storybook), skip the initial RoleService fetch. */
  initialAssignments?: UserAssignment[];
};

export function RolesToolsPage({
  initialAssignments,
}: RolesToolsPageProps) {
  const notify = useNotify();
  const seeded = initialAssignments !== undefined;
  const [assignments, setAssignments] = useState<UserAssignment[]>(
    initialAssignments ?? [],
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [objectId, setObjectId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [className, setClassName] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = query.trim()
        ? `?q=${encodeURIComponent(query.trim())}`
        : "";
      const data = await adminHttp<UserAssignment[]>(
        `/api/roles/assignments${qs}`,
      );
      setAssignments(data);
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "Načítanie priradení zlyhalo (vyžaduje administrátora)",
        { type: "error" },
      );
    } finally {
      setLoading(false);
    }
  }, [notify, query]);

  useEffect(() => {
    if (seeded) return;
    void load();
  }, [load, seeded]);

  function toggleRole(role: string) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  }

  function editAssignment(row: UserAssignment) {
    setObjectId(row.objectId);
    setDisplayName(row.displayName ?? "");
    setEmail(row.email ?? "");
    setClassName(row.className ?? "");
    setSelectedRoles([...row.roles]);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const oid = objectId.trim();
    if (!oid) {
      notify("Object ID (Entra oid) je povinné", { type: "warning" });
      return;
    }

    setSaving(true);
    try {
      const saved = await adminHttp<UserAssignment>(
        `/api/roles/assignments/${encodeURIComponent(oid)}`,
        { method: "PUT" },
        {
          roles: selectedRoles,
          displayName: displayName.trim() || null,
          email: email.trim() || null,
          // "" clears the class; the API keeps the stored value only when null.
          className: className.trim(),
        },
      );
      notify("Lokálne role uložené", { type: "info" });
      setObjectId(saved.objectId);
      setDisplayName(saved.displayName ?? "");
      setEmail(saved.email ?? "");
      setClassName(saved.className ?? "");
      setSelectedRoles([...saved.roles]);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uloženie zlyhalo", {
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ToolShell
      title="Lokálne role"
      eyebrow="RoleService · Reader / Librarian / Admin / Teacher"
      lead="Priraďujte app role bez Azure portálu. Lokálne priradenia sa zlúčia s Entra claims (union). Entra role sa tu neodoberajú."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ToolCard title="Priradenie">
          <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
            <TextField
              label="Object ID (Entra oid)"
              value={objectId}
              onChange={(e) => setObjectId(e.target.value)}
              fullWidth
              required
              size="small"
              helperText="GUID používateľa z Entra / tokenu (claim oid)"
            />
            <TextField
              label="Meno (voliteľné)"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              fullWidth
              size="small"
            />
            <TextField
              label="E-mail (voliteľné)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              size="small"
            />
            <TextField
              label="Trieda (voliteľné, napr. 3.A)"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              fullWidth
              size="small"
              slotProps={{ htmlInput: { maxLength: 64 } }}
              helperText="Používa sa pre rolu Teacher (filtrovanie podľa triedy)"
            />
            <FormGroup row>
              {CATALOG.map((role) => (
                <FormControlLabel
                  key={role}
                  control={
                    <Checkbox
                      checked={selectedRoles.includes(role)}
                      onChange={() => toggleRole(role)}
                      size="small"
                    />
                  }
                  label={role}
                />
              ))}
            </FormGroup>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="contained"
                disabled={saving}
                sx={{ borderRadius: 0 }}
              >
                {saving ? "Ukladám…" : "Uložiť"}
              </Button>
              <Button
                type="button"
                variant="outlined"
                sx={{ borderRadius: 0 }}
                onClick={() => {
                  setObjectId("");
                  setDisplayName("");
                  setEmail("");
                  setClassName("");
                  setSelectedRoles([]);
                }}
              >
                Vyčistiť
              </Button>
            </div>
          </form>
        </ToolCard>

        <ToolCard title="Existujúce priradenia">
          <div className="mb-3 flex flex-wrap gap-2">
            <TextField
              label="Hľadať"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              size="small"
              sx={{ flex: 1, minWidth: 160 }}
            />
            <Button
              variant="outlined"
              disabled={loading}
              onClick={() => void load()}
              sx={{ borderRadius: 0 }}
            >
              {loading ? "Načítavam…" : "Obnoviť"}
            </Button>
          </div>
          {assignments.length === 0 ? (
            loading ? (
              <AdminSkeleton variant="list" rows={3} />
            ) : (
              <AdminEmptyState title="Žiadne lokálne priradenia" />
            )
          ) : (
            <ul className="divide-y divide-rule dark:divide-white/10">
              {assignments.map((row) => (
                <li
                  key={row.objectId}
                  className="flex flex-wrap items-start justify-between gap-2 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-display text-base text-ink">
                      {row.displayName || row.email || row.objectId}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground break-all">
                      {row.objectId}
                    </p>
                    {row.email ? (
                      <p className="text-xs text-muted-foreground">{row.email}</p>
                    ) : null}
                    {row.className ? (
                      <p className="text-xs text-muted-foreground">
                        Trieda: {row.className}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {row.roles.map((role) => (
                        <Chip key={role} size="small" label={role} />
                      ))}
                    </div>
                  </div>
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => editAssignment(row)}
                    sx={{ borderRadius: 0 }}
                  >
                    Upraviť
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </ToolCard>
      </div>
    </ToolShell>
  );
}
