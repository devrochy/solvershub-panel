import { localized, t } from "@/lib/i18n";

/**
 * Ajustes por módulo (HU-CFG-14): cada módulo (pack) trae un botón «Ajustes» que abre `/habilidades/<pack>`.
 * Allí se muestra una lista corta de campos, no todo el esquema del pack: lo que ya tiene pantalla propia
 * (llaves de Wompi, credenciales de Google, formas de pago, cuentas de transferencia) no se repite.
 * Un pack que no está aquí conserva su formulario completo (se llega por enlaces sueltos, p. ej. Conexiones).
 */

export interface AjustesDeModulo {
  /** Nombre del módulo en la pantalla de ajustes. */
  titulo: string;
  /** Campos del esquema del pack que se muestran, en este orden de aparición del esquema. */
  campos: readonly string[];
  /** ¿El módulo tiene validaciones propias (guardrails) que el dueño puede apagar? */
  conValidaciones: boolean;
}

export const AJUSTES_POR_MODULO: Readonly<Record<string, AjustesDeModulo>> = localized(() => ({
  pack_cobranza: {
    titulo: t("Collections"),
    campos: [
      "umbral_mora_dias",
      "aviso_vencimiento_dias",
      "dias_tolerancia_cobro",
      "dias_anticipacion_cobro",
      "escalar_siempre_a_humano",
      "asistente_activo",
    ],
    conValidaciones: true,
  },
  pack_subscriptions: {
    titulo: t("Subscriptions"),
    campos: [
      "dias_gracia",
      "dias_anticipacion",
      "recordatorios_dias",
      "pausar_tras_dias_mora",
      "prefijo_numero",
      "dias_pago_inscripcion",
      "aviso_cargo_texto",
      "recordatorio_texto",
      "aviso_pausa_texto",
      "aviso_cargo_transferencia_texto",
      "recordatorio_transferencia_texto",
      "aviso_pausa_transferencia_texto",
      "dias_aviso_fin_prueba",
      "aviso_fin_prueba_texto",
    ],
    conValidaciones: true,
  },
  pack_calendar: {
    titulo: t("Scheduling"),
    campos: [
      "event_duration_minutes",
      "slot_minutes",
      "buffer_minutes",
      "business_hours",
      "appointment_moved_message",
      "appointment_cancelled_message",
      "appointments_cancelled_summary",
      "confirmacion_texto",
    ],
    conValidaciones: true,
  },
  pack_commerce: {
    titulo: t("Sales"),
    campos: [
      "follow_up_hours",
      "seguimiento_recordatorios",
      "seguimiento_resumen_diario",
      "seguimiento_resumen_hora",
      "scoring_mode",
      "auto_create_lead",
      "customer_frecuente_min_pedidos",
      "customer_frecuente_intervalo_max_dias",
      "customer_fiel_min_pedidos",
      "customer_inactivo_dias_sin_comprar",
      "monto_alto_threshold",
      "tienda_max_unidades",
    ],
    conValidaciones: false,
  },
}));

/** Dónde abre el botón «Ajustes» de un módulo. */
export const rutaDeAjustes = (pack: string): string => `/skills/${encodeURIComponent(pack)}`;

type Esquema = { properties?: Record<string, unknown>; required?: string[]; [clave: string]: unknown };

/**
 * El esquema del pack reducido a los campos acordados. Los demás valores guardados del pack no se pierden:
 * el formulario los reenvía tal cual al guardar. Si el pack no tiene lista, o la lista no coincide con
 * ningún campo del esquema (p. ej. se renombraron), se devuelve el esquema completo: nunca una pantalla vacía.
 */
export function esquemaCurado(pack: string, esquema: Record<string, unknown>): Record<string, unknown> {
  const definido = AJUSTES_POR_MODULO[pack];
  const original = esquema as Esquema;
  if (!definido || !original.properties) return esquema;
  const permitidos = new Set(definido.campos);
  const propiedades = Object.fromEntries(Object.entries(original.properties).filter(([nombre]) => permitidos.has(nombre)));
  if (Object.keys(propiedades).length === 0) return esquema;
  return {
    ...original,
    properties: propiedades,
    required: (original.required ?? []).filter((nombre) => nombre in propiedades),
  };
}
