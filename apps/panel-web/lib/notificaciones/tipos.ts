import {
  AlertOctagon,
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Info,
  type LucideIcon,
  MessageSquare,
  Server,
  ShoppingBag,
} from "lucide-react";

import { NAV_GROUPS } from "@/components/shell/nav";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import type { NotificacionDestino } from "@/lib/api/types";
import { seccionesDePaleta, type PacksDelNegocio } from "@/lib/shell/paleta";
import type { EstadoModulo } from "@/lib/shell/modulos";
import type { Permisos } from "@/lib/shell/navegacion";
import { localeTag, localized, localizedList, t } from "@/lib/i18n";

/**
 * Clasificación visual del centro de notificaciones (ADR-0167). Dos ejes:
 * - la **categoría** (qué área del negocio) lleva el icono y la etiqueta;
 * - la **severidad** (qué tan urgente) lleva el color, siempre con icono y texto: el color
 *   nunca va solo (DESIGN.md · Accesibilidad).
 */
export const CATEGORIAS = ["conversaciones", "ventas", "cobros", "agenda", "sistema"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const SEVERIDADES = ["info", "success", "warning", "critical"] as const;
export type Severidad = (typeof SEVERIDADES)[number];

export const CATEGORIA: Record<Categoria, { label: string; icon: LucideIcon }> = localized(() => ({
  conversaciones: { label: t("Conversations"), icon: MessageSquare },
  ventas: { label: t("Sales"), icon: ShoppingBag },
  cobros: { label: t("Collections||cobros"), icon: Banknote },
  agenda: { label: t("Scheduling"), icon: CalendarClock },
  sistema: { label: t("System"), icon: Server },
}));

/** Tono (token `status-*` con AA por tema) y icono de cada severidad. */
export const SEVERIDAD: Record<
  Severidad,
  { label: string; icon: LucideIcon; tono: "info" | "success" | "warning" | "danger"; fondo: string; texto: string; borde: string }
> = localized(() => ({
  info: {
    label: t("Information"),
    icon: Info,
    tono: "info",
    fondo: "bg-status-info-bg",
    texto: "text-status-info-fg",
    borde: "border-status-info-border",
  },
  success: {
    label: t("Success"),
    icon: CheckCircle2,
    tono: "success",
    fondo: "bg-status-success-bg",
    texto: "text-status-success-fg",
    borde: "border-status-success-border",
  },
  warning: {
    label: t("Attention"),
    icon: AlertTriangle,
    tono: "warning",
    fondo: "bg-status-warning-bg",
    texto: "text-status-warning-fg",
    borde: "border-status-warning-border",
  },
  critical: {
    label: t("Urgent"),
    icon: AlertOctagon,
    tono: "danger",
    fondo: "bg-status-danger-bg",
    texto: "text-status-danger-fg",
    borde: "border-status-danger-border",
  },
}));

export function categoriaDe(valor: string): Categoria {
  return (CATEGORIAS as readonly string[]).includes(valor) ? (valor as Categoria) : "sistema";
}

/** Packs que cubren cada categoría. Sin packs = la categoría no depende de un módulo. */
const PACKS_DE_CATEGORIA: Record<Categoria, readonly string[]> = {
  conversaciones: [],
  ventas: ["pack_commerce"],
  cobros: ["pack_cobranza", "pack_subscriptions"],
  agenda: ["pack_calendar"],
  sistema: [],
};

/**
 * Categorías que el negocio puede usar en el filtro: las de módulo solo cuando su pack
 * está habilitado por un especialista publicado (`shell.modulos`). Conversaciones y Sistema
 * van siempre. Sin datos de módulos (tests, catálogo o consulta fallida) se muestran todas,
 * igual que el menú conserva la regla anterior. Los pagos en línea también cuentan como
 * Cobros: son una habilidad que se instala en un agente.
 */
export function categoriasDisponibles(
  modulos: Record<string, EstadoModulo> = {},
  packs: PacksDelNegocio = {},
): readonly Categoria[] {
  if (Object.keys(modulos).length === 0) return CATEGORIAS;
  return CATEGORIAS.filter((categoria) => {
    const requeridos = PACKS_DE_CATEGORIA[categoria];
    if (requeridos.length === 0) return true;
    if (requeridos.some((pack) => modulos[pack] === "habilitado")) return true;
    return categoria === "cobros" && packs.pack_payments?.enabled === true;
  });
}

export function severidadDe(valor: string): Severidad {
  return (SEVERIDADES as readonly string[]).includes(valor) ? (valor as Severidad) : "info";
}

const FILTRO_DE_DESTINO = /^[a-z_]+:[a-z0-9_]+$/;

/**
 * A dónde lleva cada entidad del destino neutro `{entity, id, section}`. Devuelve rutas
 * candidatas en orden de preferencia: la primera que el usuario ve en su menú es la que se
 * usa (nunca un 403 por diseño). `base` es la ruta sin query, la que se busca en el menú.
 */
export function candidatasDeDestino(destino: NotificacionDestino): { href: string; base: string }[] {
  const id = destino.id ? encodeURIComponent(destino.id) : null;
  const ruta = (base: string, href = base) => ({ href, base });
  switch (destino.entity) {
    case "conversacion":
      return [id ? ruta("/conversations", `/conversations?c=${id}`) : ruta("/conversations"), ruta("/escalations")];
    case "escalacion":
      return [ruta("/escalations")];
    case "lead":
    case "cliente": {
      // Con id (aviso de un cliente en concreto: lead nuevo, seguimiento vencido) abre su ficha.
      if (id) return [ruta("/leads", `/leads?cliente=${id}`)];
      // Con `filtro` (resumen diario de Ventas, HU-CRM-22) abre la lista de Ventas ya filtrada; quien no
      // la ve en su menú cae en Clientes, sin filtro. Solo pasa `clave:valor` simple, nunca texto libre.
      if (destino.filtro && FILTRO_DE_DESTINO.test(destino.filtro)) {
        return [ruta("/commerce/customers", `/commerce/customers?filtro=${encodeURIComponent(destino.filtro)}`), ruta("/leads")];
      }
      return [ruta("/leads")];
    }
    case "pedido":
    case "pago":
      return [ruta("/commerce/orders")];
    case "suscripcion":
      return [id ? ruta("/subscriptions/list", `/subscriptions/list/${id}`) : ruta("/subscriptions/list")];
    case "cobro":
      return [ruta("/subscriptions/payments")];
    case "cita":
      return [ruta("/calendar")];
    case "conexion":
      return [ruta("/connections")];
    case "mensaje_fallido":
      return [ruta("/dlq")];
    case "cobranza":
      return [ruta("/collections")];
    case "plan":
      return [ruta("/plan")];
    default:
      return [];
  }
}

/**
 * Avisos de consumo del crédito (HU-BILL-20): llegan con `section: "plan"` pero sin `target`, así que el
 * destino se deduce del `event_key` y lleva a Consumo y plan.
 */
export const EVENTOS_DE_CREDITO: ReadonlySet<string> = new Set(["core.credit_80", "core.credit_100", "core.credit_buffer"]);

/** El destino de una notificación: el `target` de la API o, si no lo trae, el que se deduce de su `event_key`. */
export function destinoDeNotificacion(item: { event_key: string; target?: NotificacionDestino | null }): NotificacionDestino | null {
  if (item.target) return item.target;
  if (EVENTOS_DE_CREDITO.has(item.event_key)) return { entity: "plan", id: null, section: "plan" };
  return null;
}

const UUID_DE_REPORTE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ruta a la que lleva una notificación para este usuario, o `null` si no tiene a dónde. */
export function rutaDeNotificacion(
  destino: NotificacionDestino | null | undefined,
  permisos: Permisos,
  packs: PacksDelNegocio = {},
  esMaster = false,
): string | null {
  if (!destino) return null;
  // Un reporte propio (SPEC-54) no es una sección del menú: cualquier rol del negocio ve los suyos.
  if (destino.entity === "feedback_reporte") {
    return destino.id && UUID_DE_REPORTE.test(destino.id) ? `/reports/${destino.id}` : "/reports";
  }
  const visibles = new Set(seccionesDePaleta(permisos, packs, NAV_GROUPS, esMaster).map((s) => s.href));
  for (const { href, base } of candidatasDeDestino(destino)) {
    if (visibles.has(base)) return href;
  }
  return null;
}

/** «hace 5 min», «hace 3 h», «ayer»… en español, sin librería. */
export function tiempoRelativo(iso: string, ahora: Date = new Date()): string {
  const diff = ahora.getTime() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return t("just now");
  if (min < 60) return t("{min} min ago", { min });
  const horas = Math.floor(min / 60);
  if (horas < 24) return t("{horas} h ago", { horas });
  const dias = Math.floor(horas / 24);
  if (dias === 1) return t("yesterday");
  if (dias < 7) return t("{dias} days ago||hace-dias", { dias });
  return new Date(iso).toLocaleDateString(localeTag(), {
    day: "numeric",
    month: "short",
    timeZone: ZONA_POR_DEFECTO,
  });
}

function inicioDelDia(fecha: Date): number {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
}

/** Encabezado del grupo por día: Hoy, Ayer o «12 de octubre». */
export function etiquetaDeDia(iso: string, ahora: Date = new Date()): string {
  const dias = Math.round((inicioDelDia(ahora) - inicioDelDia(new Date(iso))) / 86_400_000);
  if (dias <= 0) return t("Today");
  if (dias === 1) return t("Yesterday");
  return new Date(iso).toLocaleDateString(localeTag(), {
    day: "numeric",
    month: "long",
    timeZone: ZONA_POR_DEFECTO,
  });
}

export type GrupoDeDia<T extends { created_at: string }> = { dia: string; items: T[] };

/** Agrupa (en el orden recibido, el más reciente primero) por día. */
export function agruparPorDia<T extends { created_at: string }>(items: T[], ahora: Date = new Date()): GrupoDeDia<T>[] {
  const grupos: GrupoDeDia<T>[] = [];
  for (const item of items) {
    const dia = etiquetaDeDia(item.created_at, ahora);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.dia === dia) ultimo.items.push(item);
    else grupos.push({ dia, items: [item] });
  }
  return grupos;
}

/** Opciones de silencio del push (minutos). `null` = hasta mañana a las 8:00. */
export const OPCIONES_SILENCIO: { label: string; minutos: number | "manana" }[] = localizedList(() => [
  { label: t("1 hour"), minutos: 60 },
  { label: t("8 hours"), minutos: 480 },
  { label: t("Until tomorrow"), minutos: "manana" },
]);

export function minutosHastaManana(ahora: Date = new Date()): number {
  const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 8, 0, 0);
  return Math.max(1, Math.round((manana.getTime() - ahora.getTime()) / 60_000));
}
