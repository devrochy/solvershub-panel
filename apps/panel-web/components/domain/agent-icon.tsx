import {
  Bot,
  Calendar,
  CircleDollarSign,
  Repeat,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { localized, t } from "@/lib/i18n";

type Meta = { icon: LucideIcon; tone: string; label: string };

/** Icono por agente del negocio. La clave viene de la API (`agents[].key`). */
const AGENTES: Record<string, Meta> = localized(() => ({
  general: { icon: Bot, tone: "text-data-2", label: "General" },
  ventas: { icon: ShoppingCart, tone: "text-status-warning-fg", label: t("Sales") },
  cobranza: { icon: Wallet, tone: "text-status-danger-fg", label: t("Collections") },
  agenda: { icon: Calendar, tone: "text-data-1", label: t("Scheduling") },
  suscripciones: { icon: Repeat, tone: "text-data-4", label: t("Subscriptions") },
  pagos: { icon: CircleDollarSign, tone: "text-status-success-fg", label: t("Payments") },
}));

export function agentMeta(key: string | null | undefined, name?: string | null): Meta {
  return (
    (key ? AGENTES[key] : undefined) ?? {
      icon: Bot,
      tone: "text-body",
      label: name?.trim() || key || t("Agent"),
    }
  );
}

/** Icono de un agente. */
export function AgentIcon({
  agentKey,
  name,
}: {
  agentKey: string | null | undefined;
  name?: string | null;
}) {
  const meta = agentMeta(agentKey, name);
  const Icon = meta.icon;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-hover",
        meta.tone,
      )}
      title={meta.label}
    >
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}
