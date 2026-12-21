"use client";

import { useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { adminHttp } from "@/lib/admin/http";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";

type MessagingStatus = {
  application: string;
  kafkaEnabled: boolean;
  rabbitMqEnabled: boolean;
  kafkaBootstrap?: string;
  rabbitHost?: string;
};

type PublishResult = {
  eventId: string;
  eventType: string;
  transports: string[];
};

type RabbitQueue = {
  name: string;
  role: string;
  state: string;
  messages: number;
  ready: number;
  unacked: number;
  consumers: number;
  durable: boolean;
  expected: boolean;
  kind?: string;
};

type QueueBoard = {
  enabled: boolean;
  reachable: boolean;
  host: string;
  exchange: string;
  detail?: string | null;
  runningCount: number;
  queueCount: number;
  queues: RabbitQueue[];
};

const STATE_LABEL: Record<string, string> = {
  running: "beží",
  idle: "čaká",
  missing: "chýba",
  unknown: "neznámy",
};

function stateLabel(state: string) {
  return STATE_LABEL[state] ?? state;
}

export function MessagingToolsPage() {
  const notify = useNotify();
  const [status, setStatus] = useState<MessagingStatus | null>(null);
  const [board, setBoard] = useState<QueueBoard | null>(null);
  const [target, setTarget] = useState("all");
  const [message, setMessage] = useState("Testovací ping zo SPST pultu");
  const [source, setSource] = useState("spst-admin");
  const [last, setLast] = useState<PublishResult | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const [nextStatus, nextBoard] = await Promise.all([
        adminHttp<MessagingStatus>("/api/messaging/status"),
        adminHttp<QueueBoard>("/api/messaging/queues"),
      ]);
      setStatus(nextStatus);
      setBoard(nextBoard);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Stav zlyhal", {
        type: "error",
      });
    }
  }, [notify]);

  useEffect(() => {
    void loadStatus();
    const timer = window.setInterval(() => {
      void loadStatus();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [loadStatus]);

  async function requeueDeadLetters() {
    setBusy(true);
    try {
      const result = await adminHttp<{ moved: number }>(
        "/api/messaging/queues/requeue-dead-letters",
        { method: "POST" },
      );
      notify(`Z DLQ vrátené: ${result.moved}`, { type: "success" });
      await loadStatus();
    } catch (err) {
      notify(err instanceof Error ? err.message : "DLQ retry zlyhal", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    try {
      const result = await adminHttp<PublishResult>(
        "/api/messaging/publish",
        { method: "POST" },
        { target, source, message },
      );
      setLast(result);
      notify(`Publikované: ${result.transports.join(", ")}`, {
        type: "success",
      });
      await loadStatus();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Publikovanie zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolShell
      title="Správy"
      eyebrow="Kafka · RabbitMQ"
      lead="Stav brokerov, bežiace RabbitMQ fronty a manuálny testovací ping."
    >
      <ToolCard title="Stav">
        {status ? (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Kafka</dt>
              <dd className={status.kafkaEnabled ? "text-sage" : "text-stair-2"}>
                {status.kafkaEnabled ? "zapnuté" : "vypnuté"} ·{" "}
                <span className="font-mono text-xs">
                  {status.kafkaBootstrap ?? "—"}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">RabbitMQ</dt>
              <dd
                className={
                  status.rabbitMqEnabled ? "text-sage" : "text-stair-2"
                }
              >
                {status.rabbitMqEnabled ? "zapnuté" : "vypnuté"} ·{" "}
                <span className="font-mono text-xs">
                  {status.rabbitHost ?? board?.host ?? "—"}
                </span>
              </dd>
            </div>
          </dl>
        ) : (
          <AdminSkeleton variant="panel" rows={3} />
        )}
      </ToolCard>

      <ToolCard title="Fronty RabbitMQ">
        {board ? (
          <div className="space-y-4">
            <div className="grid gap-4 border-b border-rule pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end dark:border-white/10">
              <div className="min-w-0">
                <p className="font-display text-3xl leading-none tabular-nums text-ink">
                  {String(board.runningCount).padStart(2, "0")}
                  <span className="text-muted-foreground">
                    /{String(board.queueCount).padStart(2, "0")}
                  </span>
                </p>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  Fronty s konzumentom. Exchange{" "}
                  <span className="font-mono text-xs">{board.exchange}</span>
                  {board.reachable ? " · broker online" : " · broker offline"}
                </p>
              </div>
              <Button
                variant="outlined"
                onClick={() => void loadStatus()}
                sx={{ borderRadius: 0, justifySelf: "start" }}
              >
                Obnoviť fronty
              </Button>
            </div>
            {board.detail ? (
              <p className="text-sm text-stair-2" role="status">
                {board.detail}
              </p>
            ) : null}
            <ul className="divide-y divide-rule dark:divide-white/10">
              {board.queues
                .filter((queue) => queue.kind !== "dead-letter")
                .map((queue) => {
                const live = queue.consumers > 0 || queue.state === "running";
                return (
                  <li
                    key={queue.name}
                    className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.5fr))] sm:items-end"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                        {queue.role}
                      </p>
                      <p className="mt-1 truncate font-mono text-sm text-ink">
                        {queue.name}
                      </p>
                      <p
                        className={
                          live
                            ? "mt-1 text-xs text-sage"
                            : "mt-1 text-xs text-stair-2"
                        }
                      >
                        {stateLabel(queue.state)}
                        {queue.durable ? " · durable" : ""}
                        {queue.expected ? "" : " · extra"}
                      </p>
                    </div>
                    <Metric label="Správy" value={queue.messages} />
                    <Metric label="Čaká" value={queue.ready} />
                    <Metric label="Konzumenti" value={queue.consumers} />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <AdminSkeleton variant="panel" rows={4} />
        )}
      </ToolCard>

      <ToolCard title="Dead-letter fronty">
        {board ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sem padajú správy, ktoré konzument odmietol. Retry ich vráti do
              pôvodnej fronty.
            </p>
            <ul className="divide-y divide-rule dark:divide-white/10">
              {board.queues
                .filter((queue) => queue.kind === "dead-letter")
                .map((queue) => (
                  <li
                    key={queue.name}
                    className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,0.5fr))] sm:items-end"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                        {queue.role}
                      </p>
                      <p className="mt-1 truncate font-mono text-sm text-ink">
                        {queue.name}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {stateLabel(queue.state)}
                      </p>
                    </div>
                    <Metric label="Správy" value={queue.messages} />
                    <Metric label="Čaká" value={queue.ready} />
                  </li>
                ))}
            </ul>
            <Button
              variant="contained"
              color="secondary"
              disabled={busy}
              onClick={() => void requeueDeadLetters()}
              sx={{ borderRadius: 0 }}
            >
              Vrátiť dead-letter do front
            </Button>
          </div>
        ) : (
          <AdminSkeleton variant="panel" rows={3} />
        )}
      </ToolCard>

      <ToolCard title="Odoslať testovací ping">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            select
            size="small"
            label="Cieľ"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          >
            <MenuItem value="all">všetko</MenuItem>
            <MenuItem value="kafka">kafka</MenuItem>
            <MenuItem value="rabbitmq">rabbitmq</MenuItem>
          </TextField>
          <TextField
            size="small"
            label="Zdroj"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <TextField
            size="small"
            label="Správa"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            fullWidth
            multiline
            minRows={2}
            sx={{ gridColumn: "1 / -1", "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
        </div>
        <Button
          variant="contained"
          color="secondary"
          disabled={busy}
          onClick={() => void publish()}
          sx={{ mt: 2, borderRadius: 0 }}
        >
          {busy ? "Posielam…" : "Publikovať"}
        </Button>
        {last ? (
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            {last.eventType} · {last.eventId}
            <br />
            prenosy: {last.transports.join(", ")}
          </p>
        ) : null}
      </ToolCard>
    </ToolShell>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl tabular-nums text-ink">
        {String(value).padStart(2, "0")}
      </p>
    </div>
  );
}
