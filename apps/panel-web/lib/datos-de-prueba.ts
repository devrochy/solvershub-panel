import { joinList, localized, localizedList, t } from "@/lib/i18n";

/**
 * Datos de prueba por agente (HU-QA-10, ADR-0146): textos del resumen de un lote y llamadas del
 * navegador al BFF `/api/agentes/{id}/datos-de-prueba`. Solo existe en test: fuera de test la API
 * responde 404 y el panel no muestra el botón.
 */

/** Tipos que se cuentan en el resumen, en orden, con su singular y plural. Los demás (variantes,
 * cuotas, pagos, bloqueos) son detalle de estos y no se nombran. */
const TIPOS: [string, string, string][] = localizedList(() => [
  ["producto", "producto", "productos"],
  ["categoria", t("category"), t("categories")],
  ["tipo", t("appointment type"), t("appointment types")],
  ["cita", "cita", "citas"],
  ["cartera", "cartera", "carteras"],
  ["cliente", "cliente", "clientes"],
  ["prestamo", t("loan"), t("loans")],
  ["suscripcion", t("subscription"), t("subscriptions||suscripciones")],
  ["cargo", "cargo", "cargos"],
  ["plan", "plan", "planes"],
  ["inmueble", "inmueble", "inmuebles"],
]);

export type ModuloDatosDePrueba = "ventas" | "agenda" | "cobranza" | "suscripciones";

export const MODULOS_DE_PRUEBA: Record<
  ModuloDatosDePrueba,
  { titulo: string; descripcion: string; aviso: string }
> = localized(() => ({
  ventas: {
    titulo: t("Sales"),
    descripcion: t("Products, prices and categories to test the catalog."),
    aviso: t("They're generated from your business description. What you created by hand doesn't change."),
  },
  agenda: {
    titulo: t("Scheduling"),
    descripcion: t("Appointment types and upcoming appointments to test the calendar."),
    aviso: t("They're generated from your business description. What you created by hand doesn't change."),
  },
  cobranza: {
    titulo: t("Collections"),
    descripcion: t("A portfolio with customers who are up to date, past due and without a loan."),
    aviso: t("They're generated from your business description. What you created by hand doesn't change."),
  },
  suscripciones: {
    titulo: t("Subscriptions"),
    descripcion: t("Sample plans, subscribed customers and charges."),
    aviso: t("They're generated from your business description. What you created by hand doesn't change."),
  },
}));

function lista(partes: string[]): string {
  if (partes.length <= 1) return partes.join("");
  return joinList(partes);
}

/** «12 productos y 3 categorías», o «sin registros nuevos». */
export function conteoLegible(conteos: Record<string, number>): string {
  const partes = TIPOS.filter(([k]) => (conteos[k] ?? 0) > 0).map(([k, uno, varios]) => {
    const n = conteos[k] ?? 0;
    return `${n} ${n === 1 ? uno : varios}`;
  });
  return partes.length ? lista(partes) : t("no new records");
}

/** Aviso al terminar una generación. */
export function resumenDelLote(lote: {
  conteos: Record<string, number>;
  origen: "llm" | "plantilla";
  motivo_plantilla?: "proveedor" | "formato" | null;
}): string {
  const que = conteoLegible(lote.conteos);
  if (lote.origen === "llm") return t("Done: {que}, generated with AI for your business.", { que });
  const porque =
    lote.motivo_plantilla === "formato"
      ? t("the AI didn't return valid data")
      : t("the AI didn't respond");
  return t("Done: {que}, using the sample template because {porque}.", { que, porque });
}

export const IR_A_IDENTIDAD = "/settings?tab=identidad";

export type Respuesta<T> = { ok: true; data: T } | { ok: false; error: string; code?: string; status: number };

export async function llamarDatosDePruebaDeModulo<T>(
  modulo: ModuloDatosDePrueba,
  method: "GET" | "POST" | "DELETE",
): Promise<Respuesta<T>> {
  try {
    const res = await fetch(`/api/modules/${modulo}/test-data`, { method });
    const json = (await res.json().catch(() => null)) as (T & { error?: unknown; code?: unknown }) | null;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json && typeof json.error === "string" ? json.error : t("Couldn't complete the action."),
        ...(json && typeof json.code === "string" ? { code: json.code } : {}),
      };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: t("No connection to the server."), status: 0 };
  }
}

export async function llamarDatosDePrueba<T>(
  agenteId: string,
  method: "GET" | "POST" | "DELETE",
): Promise<Respuesta<T>> {
  try {
    const res = await fetch(`/api/agents/${agenteId}/test-data`, { method });
    const json = (await res.json().catch(() => null)) as (T & { error?: unknown; code?: unknown }) | null;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json && typeof json.error === "string" ? json.error : t("Couldn't complete the action."),
        ...(json && typeof json.code === "string" ? { code: json.code } : {}),
      };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: t("No connection to the server."), status: 0 };
  }
}
