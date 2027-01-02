/**
 * Crear el agente de la bienvenida y dejarlo listo para probar (SPEC-47, antes el paso «Crea tu agente»).
 * Corre al salir de «Horario y reglas» y, otra vez, antes de «Pruébalo» y al terminar, para que la prueba
 * y la versión final usen lo último que el dueño configuró. Las dos llamadas del servidor son idempotentes.
 */
import { esAsistentePersonal } from "@/lib/asistente-personal";
import { plantillaDe, respuestasDeCreacion, type EstadoDelAsistente, type Recorrido, type SubPaso } from "@/lib/onboarding";
import { t } from "@/lib/i18n";

export type DejarListo = { conexion_id: string; listo: boolean; pasos: SubPaso[]; recorrido: Recorrido };

type Respuesta<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

async function enviar<T>(url: string, cuerpo: unknown): Promise<Respuesta<T>> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
    if (!res.ok) return { ok: false, error: typeof json.error === "string" ? json.error : t("Something went wrong. Try again."), code: json.code };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: t("Couldn't reach the server.") };
  }
}

/** Mensaje para el dueño de un error de `dejar-listo`. */
export function textoDeErrorAlDejarListo(error: { error: string; code?: string }): string {
  return error.code === "canal_en_vivo"
    ? t("You already have a live web chat. To leave it untouched, finish these steps later from Agents or pause that chat.")
    : error.error;
}

/** Publica el agente en el chat de pruebas cerrado y deja activa su versión (idempotente). */
export async function dejarListo(agenteId: string): Promise<Respuesta<DejarListo>> {
  return enviar<DejarListo>("/api/onboarding/dejar-listo", { agent_id: agenteId });
}

/**
 * Crea el agente con lo decidido (si aún no existe) y lo deja listo. Devuelve el id del agente y lo que
 * respondió `dejar-listo`, o el error para mostrar.
 *
 * Un asistente personal no pasa por `dejar-listo` (`listo: null`): esa llamada lo publica en el chat web, que es
 * público, y el servidor solo lo deja atender en una conexión restringida (ADR-0228 §9). Sigue en Personalizar.
 */
export async function crearYDejarListo(
  estado: EstadoDelAsistente,
  agenteId: string | null,
): Promise<{ ok: true; agenteId: string; listo: DejarListo | null } | { ok: false; error: string; code?: string }> {
  let agente = agenteId;
  if (agente) {
    // Volvió a «Tu negocio» con el agente ya creado: el nombre lo manda esta estación (HU-UX-25).
    const nombre = estado.nombreDelAgente.trim();
    if (nombre) {
      const renombrado = await fetch(`/api/agent-editor/${agente}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nombre }),
      }).catch(() => null);
      if (!renombrado?.ok) return { ok: false, error: t("Couldn't change your agent's name. Try again.") };
    }
  } else {
    if (!estado.tipo) return { ok: false, error: t("Select the agent type.") };
    const creado = await enviar<{ agentId: string }>("/api/agent-editor/from-script", {
      template_key: plantillaDe(estado.tipo),
      answers: respuestasDeCreacion(estado),
      name: estado.nombreDelAgente.trim(),
    });
    // `code` viaja para reconocer el 409 del plan (`plan_plugin_not_included`, `plan_limit_agentes`).
    if (!creado.ok) return { ok: false, error: creado.error, code: creado.code };
    agente = creado.data.agentId;
    if (esAsistentePersonal(estado.tipo)) return { ok: true, agenteId: agente, listo: null };
  }
  const listo = await dejarListo(agente);
  if (!listo.ok) return { ok: false, error: textoDeErrorAlDejarListo(listo) };
  return { ok: true, agenteId: agente, listo: listo.data };
}
