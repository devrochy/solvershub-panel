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

/**
 * Nombre y grupo de cada ajuste. El esquema del pack no los trae: el título que genera sale del nombre técnico, sin
 * tildes («Dias Pago Inscripcion»), y todo quedaba en una sola lista (panel#215).
 */
const ROTULOS: Readonly<Record<string, readonly [etiqueta: string, grupo: string]>> = localized(() => ({
  umbral_mora_dias: [t("Days late to be high risk"), t("Overdue and reminders")],
  aviso_vencimiento_dias: [t("Installment reminder: days before"), t("Overdue and reminders")],
  dias_tolerancia_cobro: [t("Days of grace for the owner"), t("Charging the owner")],
  dias_anticipacion_cobro: [t("Charge to the owner: days in advance"), t("Charging the owner")],
  escalar_siempre_a_humano: [t("Always hand off to a person"), t("Who replies")],
  asistente_activo: [t("Automatic replies on WhatsApp"), t("Who replies")],
  dias_gracia: [t("Days of grace"), t("Charging and overdue")],
  dias_anticipacion: [t("Charge: days in advance"), t("Charging and overdue")],
  recordatorios_dias: [t("Reminder days"), t("Charging and overdue")],
  pausar_tras_dias_mora: [t("Days overdue to pause"), t("Charging and overdue")],
  prefijo_numero: [t("Sign-up number prefix"), t("Sign-up")],
  dias_pago_inscripcion: [t("Days to pay for the sign-up"), t("Sign-up")],
  aviso_cargo_texto: [t("New charge notice"), t("Messages with a payment link")],
  recordatorio_texto: [t("Payment reminder||suscripcion"), t("Messages with a payment link")],
  aviso_pausa_texto: [t("Pause notice"), t("Messages with a payment link")],
  aviso_cargo_transferencia_texto: [t("New charge notice (transfer)"), t("Messages to pay by transfer")],
  recordatorio_transferencia_texto: [t("Payment reminder (transfer)"), t("Messages to pay by transfer")],
  aviso_pausa_transferencia_texto: [t("Pause notice (transfer)"), t("Messages to pay by transfer")],
  dias_aviso_fin_prueba: [t("Notice: days before it ends"), t("End of the free trial")],
  aviso_fin_prueba_texto: [t("End of trial notice"), t("End of the free trial")],
  event_duration_minutes: [t("Appointment length (minutes)"), t("Appointments and hours")],
  slot_minutes: [t("Time slot size (minutes)"), t("Appointments and hours")],
  buffer_minutes: [t("Time between appointments (minutes)"), t("Appointments and hours")],
  business_hours: [t("Opening hours"), t("Appointments and hours")],
  appointment_moved_message: [t("When an appointment is moved"), t("Messages to the customer")],
  appointment_cancelled_message: [t("When an appointment is cancelled"), t("Messages to the customer")],
  appointments_cancelled_summary: [t("When several are cancelled at once"), t("Messages to the customer")],
  confirmacion_texto: [t("When an appointment is booked"), t("Messages to the customer")],
  follow_up_hours: [t("Hours without activity before writing again"), t("Lead follow-up")],
  seguimiento_recordatorios: [t("Notify me of scheduled follow-ups"), t("Lead follow-up")],
  seguimiento_resumen_diario: [t("Daily sales summary"), t("Lead follow-up")],
  seguimiento_resumen_hora: [t("Time of the daily summary"), t("Lead follow-up")],
  scoring_mode: [t("How leads are scored"), t("Lead follow-up")],
  auto_create_lead: [t("Create a lead with each new conversation"), t("Lead follow-up")],
  customer_frecuente_min_pedidos: [t("Frequent customer: minimum orders"), t("Customer classification")],
  customer_frecuente_intervalo_max_dias: [t("Frequent customer: maximum days between orders"), t("Customer classification")],
  customer_fiel_min_pedidos: [t("Loyal customer: minimum orders"), t("Customer classification")],
  customer_inactivo_dias_sin_comprar: [t("Inactive customer: days without buying"), t("Customer classification")],
  monto_alto_threshold: [t("Order amount that needs a person"), t("Orders")],
  tienda_max_unidades: [t("Units per purchase in the online store"), t("Orders")],
}));

/** Opciones que el esquema manda como códigos. */
const OPCIONES: Readonly<Record<string, Record<string, string>>> = localized(() => ({
  scoring_mode: { auto: t("Automatic (the agent asks and scores)"), manual: t("Manual||puntaje") },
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
  const visibles = Object.entries(original.properties).filter(([nombre]) => permitidos.has(nombre));
  if (visibles.length === 0) return esquema;
  // Los de un mismo grupo van juntos, en el orden en que aparece cada grupo.
  const grupos = [...new Set(visibles.map(([nombre]) => ROTULOS[nombre]?.[1]))];
  visibles.sort(([a], [b]) => grupos.indexOf(ROTULOS[a]?.[1]) - grupos.indexOf(ROTULOS[b]?.[1]));
  const propiedades = Object.fromEntries(
    visibles.map(([nombre, prop]) => [
      nombre,
      {
        ...(prop as object),
        ...(ROTULOS[nombre] ? { title: ROTULOS[nombre][0], "x-group": ROTULOS[nombre][1] } : {}),
        ...(OPCIONES[nombre] ? { "x-enumLabels": OPCIONES[nombre] } : {}),
      },
    ]),
  );
  return {
    ...original,
    properties: propiedades,
    required: (original.required ?? []).filter((nombre) => nombre in propiedades),
  };
}
