import type { ServiceHealth } from "@/lib/admin/ops";

export type ServiceTone = "ok" | "degraded" | "down";
export type ServiceFilter = "all" | "problems" | "slow";

export function serviceTone(service: ServiceHealth): ServiceTone {
  if (service.degraded) return "degraded";
  if (service.healthy) return "ok";
  return "down";
}

export function serviceStatusLabel(service: ServiceHealth): string {
  const tone = serviceTone(service);
  if (tone === "ok") return "v poriadku";
  if (tone === "degraded") return "degradovaná";
  if (service.status === "Unreachable") return "nedostupná";
  if (service.status === "Unhealthy") return "mimo prevádzky";
  return service.status || "zlyhalo";
}

export function hopLabel(status?: string | null, available = true): string {
  if (!available) return "—";
  if (!status) return "—";
  if (status === "Healthy") return "OK";
  if (status === "Degraded") return "degrad.";
  if (status === "Unreachable") return "nedost.";
  if (status === "Unhealthy") return "dole";
  return status;
}

export function worstLatencyMs(service: ServiceHealth): number {
  return Math.max(service.latencyMs ?? 0, service.readyLatencyMs ?? 0);
}

export function isSlowService(service: ServiceHealth): boolean {
  return (service.latencyMs ?? 0) >= 80 || (service.readyLatencyMs ?? 0) >= 1_000;
}

export function sortServicesForOps(services: ServiceHealth[]): ServiceHealth[] {
  const rank = (service: ServiceHealth) => {
    const tone = serviceTone(service);
    if (tone === "down") return 0;
    if (tone === "degraded") return 1;
    if (isSlowService(service)) return 2;
    return 3;
  };

  return [...services].sort((left, right) => {
    const byTone = rank(left) - rank(right);
    if (byTone !== 0) return byTone;
    return worstLatencyMs(right) - worstLatencyMs(left);
  });
}

export function filterServices(
  services: ServiceHealth[],
  filter: ServiceFilter,
): ServiceHealth[] {
  if (filter === "problems") {
    return services.filter((service) => serviceTone(service) !== "ok");
  }
  if (filter === "slow") {
    return services.filter(isSlowService);
  }
  return services;
}

export function formatUptime(seconds?: number | null): string {
  if (seconds == null || Number.isNaN(seconds)) return "—";
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} d`;
  if (hours > 0) return `${hours} h ${minutes} min`;
  if (minutes > 0) return `${minutes} min`;
  return `${total} s`;
}

export function formatBytes(bytes?: number | null): string {
  if (bytes == null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["kB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export function formatLatency(ms?: number | null): string {
  if (ms == null || Number.isNaN(ms)) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10_000 ? 0 : 1)} s`;
  return `${ms} ms`;
}

export function logsFilterHref(serviceName: string): string {
  return `/logs?filter=${encodeURIComponent(JSON.stringify({ sourceService: serviceName }))}`;
}
