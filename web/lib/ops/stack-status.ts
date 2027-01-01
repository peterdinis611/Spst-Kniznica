export type PublicStackLevel = "online" | "degraded" | "offline";

export type PublicStackStatus = {
  level: PublicStackLevel;
  /** Short Slovak copy for the status banner. */
  userMessage: string;
  /** Banner label (mono heading). */
  label: string;
  checkedAt: string;
};

type ReadyJson = { status?: string };

const GATEWAY_TIMEOUT_MS = 4_000;

function gatewayBase(): string {
  return (
    process.env.GATEWAY_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "http://127.0.0.1:5200"
  ).replace(/\/$/, "");
}

async function fetchGatewayHealth(
  path: string,
): Promise<{ ok: boolean; status?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);
  try {
    const response = await fetch(`${gatewayBase()}${path}`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok && path === "/health/ready") {
      try {
        const json = (await response.json()) as ReadyJson;
        return { ok: false, status: json.status };
      } catch {
        return { ok: false };
      }
    }
    if (path === "/health/ready") {
      const json = (await response.json()) as ReadyJson;
      const status = json.status ?? "Unhealthy";
      return {
        ok: response.ok,
        status,
      };
    }
    return { ok: response.ok };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function probePublicStackStatus(): Promise<PublicStackStatus> {
  const checkedAt = new Date().toISOString();
  const live = await fetchGatewayHealth("/health");
  if (!live.ok) {
    return {
      level: "offline",
      label: "Odpojené",
      userMessage:
        "Knižničný server je dočasne nedostupný. Katalóg a výpožičky nemusia fungovať — systém sa pokúša obnoviť služby na pozadí.",
      checkedAt,
    };
  }

  const ready = await fetchGatewayHealth("/health/ready");
  const readyStatus = ready.status ?? (ready.ok ? "Healthy" : "Unhealthy");
  if (readyStatus === "Degraded") {
    return {
      level: "degraded",
      label: "Obmedzený režim",
      userMessage:
        "Časť knižničných služieb sa obnovuje. Niektoré funkcie môžu byť spomalené — skús znova o chvíľu.",
      checkedAt,
    };
  }

  if (!ready.ok || readyStatus === "Unhealthy") {
    return {
      level: "degraded",
      label: "Obnovujeme",
      userMessage:
        "Rezervácie a výpožičky môžu dočasne nefungovať. Na pozadí prebieha automatický reštart služieb.",
      checkedAt,
    };
  }

  return {
    level: "online",
    label: "Online",
    userMessage: "",
    checkedAt,
  };
}