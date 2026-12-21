"use client";

import { useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { adminHttp, adminQuery } from "@/lib/admin/http";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";

type CacheStatus = {
  application: string;
  enabled: boolean;
  backend?: string;
  instanceName?: string;
  defaultTtlSeconds?: number;
  keyCount?: number;
  keyCountTruncated?: boolean;
  pingMs?: number | null;
  hitRate?: number | null;
  processLocal?: boolean;
};

type CachePrefixCount = {
  prefix: string;
  count: number;
};

type CacheStats = {
  enabled: boolean;
  backend: string;
  instanceName: string;
  defaultTtlSeconds: number;
  keyCount: number;
  keyCountTruncated: boolean;
  hits: number;
  misses: number;
  hitRate?: number | null;
  pingMs?: number | null;
  usedMemory?: string | null;
  connectedClients?: number | null;
  prefixes: CachePrefixCount[];
};

type CacheKeyPage = {
  keys: string[];
  truncated: boolean;
  take: number;
};

type CacheEntry = {
  key: string;
  found: boolean;
  value?: unknown;
  ttlSeconds?: number | null;
  sizeBytes?: number | null;
  backend?: string;
};

const SCOPES = [
  { id: "books", label: "Knihy" },
  { id: "authors", label: "Autori" },
  { id: "categories", label: "Kategórie" },
  { id: "relations", label: "Väzby" },
  { id: "bookings", label: "Výpožičky" },
  { id: "catalog", label: "Celý katalóg" },
] as const;

export function CacheToolsPage() {
  const notify = useNotify();
  const [status, setStatus] = useState<CacheStatus | null>(null);
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [pattern, setPattern] = useState("*");
  const [keys, setKeys] = useState<string[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [selectedKey, setSelectedKey] = useState("");
  const [entry, setEntry] = useState<CacheEntry | null>(null);
  const [prefix, setPrefix] = useState("books:");
  const [setKey, setSetKey] = useState("");
  const [setValue, setSetValue] = useState('{"ok":true}');
  const [setTtl, setSetTtl] = useState("60");
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const [nextStatus, nextStats] = await Promise.all([
        adminHttp<CacheStatus>("/api/cache/status"),
        adminHttp<CacheStats>("/api/cache/stats"),
      ]);
      setStatus(nextStatus);
      setStats(nextStats);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Stav zlyhal", {
        type: "error",
      });
    }
  }, [notify]);

  const loadKeys = useCallback(async () => {
    setBusy(true);
    try {
      const page = await adminHttp<CacheKeyPage>(
        adminQuery("/api/cache/keys", {
          pattern: pattern || undefined,
          take: 250,
        }),
      );
      setKeys(page?.keys ?? []);
      setTruncated(Boolean(page?.truncated));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Načítanie kľúčov zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [notify, pattern]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function inspectKey(key: string) {
    setSelectedKey(key);
    try {
      const data = await adminHttp<CacheEntry>(
        `/api/cache/${encodeURIComponent(key)}`,
      );
      setEntry(data);
    } catch (err) {
      setEntry(null);
      notify(err instanceof Error ? err.message : "Kľúč nenájdený", {
        type: "warning",
      });
    }
  }

  async function deleteKey(key: string) {
    if (!window.confirm(`Zmazať cache kľúč „${key}“?`)) return;
    try {
      await adminHttp(`/api/cache/${encodeURIComponent(key)}`, {
        method: "DELETE",
      });
      notify("Kľúč zmazaný", { type: "info" });
      setEntry(null);
      await Promise.all([loadKeys(), loadOverview()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Mazanie zlyhalo", {
        type: "error",
      });
    }
  }

  async function flushPrefix() {
    if (!prefix.trim()) return;
    if (!window.confirm(`Zmazať všetky kľúče s prefixom „${prefix}“?`)) return;
    try {
      const result = await adminHttp<{ removed?: number }>(
        adminQuery("/api/cache", { prefix }),
        { method: "DELETE" },
      );
      notify(
        `Prefix „${prefix}“ vyčistený (${result?.removed ?? 0})`,
        { type: "info" },
      );
      await Promise.all([loadKeys(), loadOverview()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Vyprázdnenie zlyhalo", {
        type: "error",
      });
    }
  }

  async function invalidateScope(scope: string) {
    if (!window.confirm(`Invalidovať cache scope „${scope}“?`)) return;
    try {
      const result = await adminHttp<{ removed?: number }>(
        "/api/cache/invalidate",
        { method: "POST" },
        { scopes: [scope] },
      );
      notify(`Scope „${scope}“ invalidovaný (${result?.removed ?? 0})`, {
        type: "info",
      });
      await Promise.all([loadKeys(), loadOverview()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalidácia zlyhala", {
        type: "error",
      });
    }
  }

  async function writeKey() {
    if (!setKey.trim()) {
      notify("Zadaj kľúč", { type: "warning" });
      return;
    }
    let parsed: unknown = setValue;
    try {
      parsed = JSON.parse(setValue);
    } catch {
      parsed = setValue;
    }
    const ttl = Number.parseInt(setTtl, 10);
    try {
      await adminHttp(
        `/api/cache/${encodeURIComponent(setKey.trim())}`,
        { method: "PUT" },
        {
          value: parsed,
          ttlSeconds: Number.isFinite(ttl) && ttl > 0 ? ttl : null,
        },
      );
      notify(`Kľúč „${setKey.trim()}“ uložený`, { type: "success" });
      await Promise.all([loadKeys(), loadOverview()]);
      await inspectKey(setKey.trim());
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uloženie zlyhalo", {
        type: "error",
      });
    }
  }

  return (
    <ToolShell
      title="Vyrovnávacia pamäť"
      eyebrow="CacheService · Redis / pamäť"
      lead="Stav backendu, prefixy katalógu, TTL a orezaný výpis kľúčov. Len pre personál."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <ToolCard title="Stav">
          {status ? (
            <dl className="space-y-2 text-sm">
              <Row label="Zapnuté" value={status.enabled ? "áno" : "nie"} ok={status.enabled} />
              <Row label="Backend" value={status.backend ?? "—"} />
              <Row label="Inštancia" value={status.instanceName ?? "—"} mono />
              <Row label="TTL" value={`${status.defaultTtlSeconds ?? "—"}s`} mono />
              <Row
                label="Kľúče"
                value={`${status.keyCount ?? 0}${status.keyCountTruncated ? "+" : ""}`}
                mono
              />
              <Row
                label="Ping"
                value={status.pingMs == null ? "—" : `${status.pingMs} ms`}
                mono
              />
              <Row
                label="Hit rate"
                value={
                  status.hitRate == null
                    ? "—"
                    : `${Math.round(status.hitRate * 1000) / 10} %`
                }
                mono
              />
              {status.processLocal ? (
                <p className="pt-1 text-xs text-muted-foreground">
                  Pamäťový backend je lokálny pre tento proces. Katalógové kľúče
                  sú v Redis, keď je Cache:Enabled zapnuté.
                </p>
              ) : null}
            </dl>
          ) : (
            <AdminSkeleton variant="panel" rows={4} />
          )}
          <Button
            size="small"
            variant="outlined"
            onClick={() => void loadOverview()}
            sx={{ mt: 2, borderRadius: 0 }}
          >
            Obnoviť
          </Button>
        </ToolCard>

        <ToolCard title="Prefixy">
          {stats ? (
            <dl className="space-y-2 text-sm">
              <Row label="Hity / miss" value={`${stats.hits} / ${stats.misses}`} mono />
              <Row label="Pamäť Redis" value={stats.usedMemory ?? "—"} mono />
              <Row
                label="Klienti"
                value={stats.connectedClients == null ? "—" : String(stats.connectedClients)}
                mono
              />
              {stats.prefixes.length === 0 ? (
                <p className="text-xs text-muted-foreground">Žiadne kľúče v tomto store.</p>
              ) : (
                stats.prefixes.map((item) => (
                  <Row key={item.prefix} label={item.prefix} value={String(item.count)} mono />
                ))
              )}
            </dl>
          ) : (
            <AdminSkeleton variant="panel" rows={4} />
          )}
        </ToolCard>
      </div>

      <ToolCard title="Invalidovať katalóg">
        <p className="mb-3 text-sm text-muted-foreground">
          Zmaže známe prefixy kníh, autorov, kategórií, väzieb alebo výpožičiek.
        </p>
        <div className="flex flex-wrap gap-2">
          {SCOPES.map((scope) => (
            <Button
              key={scope.id}
              size="small"
              color={scope.id === "catalog" ? "error" : "secondary"}
              variant="outlined"
              onClick={() => void invalidateScope(scope.id)}
              sx={{ borderRadius: 0 }}
            >
              {scope.label}
            </Button>
          ))}
        </div>
      </ToolCard>

      <div className="grid gap-4 md:grid-cols-2">
        <ToolCard title="Vyprázdniť podľa prefixu">
          <TextField
            size="small"
            fullWidth
            label="Prefix kľúčov"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <Button
            color="error"
            variant="outlined"
            onClick={() => void flushPrefix()}
            sx={{ mt: 2, borderRadius: 0 }}
          >
            Zmazať prefix
          </Button>
        </ToolCard>

        <ToolCard title="Nastaviť kľúč">
          <TextField
            size="small"
            fullWidth
            label="Kľúč"
            value={setKey}
            onChange={(e) => setSetKey(e.target.value)}
            sx={{ mb: 2, "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <TextField
            size="small"
            fullWidth
            multiline
            minRows={3}
            label="Hodnota (JSON alebo text)"
            value={setValue}
            onChange={(e) => setSetValue(e.target.value)}
            sx={{ mb: 2, "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <TextField
            size="small"
            fullWidth
            label="TTL (sekundy)"
            value={setTtl}
            onChange={(e) => setSetTtl(e.target.value)}
            sx={{ mb: 2, "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <Button
            variant="contained"
            color="secondary"
            onClick={() => void writeKey()}
            sx={{ borderRadius: 0 }}
          >
            Uložiť
          </Button>
        </ToolCard>
      </div>

      <ToolCard title="Kľúče">
        <div className="flex flex-col gap-2 sm:flex-row">
          <TextField
            size="small"
            fullWidth
            label="Vzor"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            helperText="napr. * alebo books:* · max 250 kľúčov na výpis"
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <Button
            variant="contained"
            color="secondary"
            disabled={busy}
            onClick={() => void loadKeys()}
            sx={{ borderRadius: 0, whiteSpace: "nowrap" }}
          >
            {busy ? "Hľadám…" : "Načítať"}
          </Button>
        </div>
        {truncated ? (
          <p className="mt-3 text-xs text-stair-2">
            Výpis je orezaný. Zúž vzor, napr. books:list:.
          </p>
        ) : null}
        {keys.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Žiadne kľúče (alebo ešte nebolo načítané).
          </p>
        ) : (
          <ul className="mt-3 max-h-72 divide-y divide-rule overflow-auto border border-rule dark:divide-white/10 dark:border-white/10">
            {keys.map((key) => (
              <li
                key={key}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <button
                  type="button"
                  className="min-w-0 truncate text-left font-mono text-xs hover:text-sage"
                  onClick={() => void inspectKey(key)}
                >
                  {key}
                </button>
                <Button
                  size="small"
                  color="error"
                  onClick={() => void deleteKey(key)}
                  sx={{ borderRadius: 0, minWidth: 0 }}
                >
                  Del
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ToolCard>

      {entry ? (
        <ToolCard title={`Hodnota · ${selectedKey}`}>
          <dl className="mb-3 grid gap-2 text-sm sm:grid-cols-3">
            <Row label="TTL" value={entry.ttlSeconds == null ? "—" : `${entry.ttlSeconds}s`} mono />
            <Row label="Veľkosť" value={entry.sizeBytes == null ? "—" : `${entry.sizeBytes} B`} mono />
            <Row label="Backend" value={entry.backend ?? "—"} />
          </dl>
          <pre className="max-h-80 overflow-auto bg-paper-deep/80 p-3 font-mono text-xs text-ink dark:bg-black/30">
            {JSON.stringify(entry.value, null, 2)}
          </pre>
        </ToolCard>
      ) : null}
    </ToolShell>
  );
}

function Row({
  label,
  value,
  mono,
  ok,
}: {
  label: string;
  value: string;
  mono?: boolean;
  ok?: boolean;
}) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={`${mono ? "font-mono text-xs" : ""} ${
          ok == null ? "" : ok ? "text-sage" : "text-stair-2"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
