import { locale } from "./index";

/**
 * Rótulos fijos que la API escribe en español (KPIs del Resumen, motivos de escalación). No son datos del negocio:
 * son interfaz, así que en inglés se traducen aquí. Lo que no está en la tabla pasa igual.
 */
const EN: Record<string, string> = {
  // core/metricas/resumen_agentes.py
  "Conversaciones": "Conversations",
  "Escalaciones pendientes": "Pending escalations",
  "Esperan a una persona": "Waiting for a person",
  "Tasa de escalamiento": "Escalation rate",
  "Sin datos suficientes": "Not enough data",
  "Costo de IA": "AI cost",
  "Consistencia": "Consistency",
  "Procedimientos dentro del umbral": "Procedures within the threshold",
  "Sin mediciones todavía": "No measurements yet",
  "Turnos atendidos": "Turns handled",
  "Escalados a una persona": "Escalated to a person",
  "Tareas abiertas": "Open tasks",
  "En curso ahora": "In progress now",
  // pack-commerce
  "Pedidos": "Orders",
  "Ventas pagadas": "Paid sales",
  "Pedidos con pago confirmado": "Orders with confirmed payment",
  "Pedidos por despachar": "Orders to ship",
  "Abiertos ahora": "Open now",
  "Clientes nuevos": "New customers",
  // pack-calendar
  "Citas de hoy": "Today's appointments",
  "Agendadas para hoy": "Booked for today",
  "Próximos 7 días": "Next 7 days",
  "Citas por venir": "Upcoming appointments",
  "Citas agendadas": "Appointments booked",
  "Canceladas o sin asistir": "Canceled or no-show",
  // pack-cobranza
  "Recaudo": "Amount collected",
  "Cartera en mora": "Overdue portfolio",
  "Cuotas atrasadas ahora": "Installments overdue now",
  "Promesas pendientes": "Pending promises",
  "Por cumplirse": "Coming due",
  "Promesas cumplidas": "Promises kept",
  "Cumplidas sobre vencidas": "Kept out of due",
  "Carteras": "Portfolios",
  "Clientes": "Customers",
  "Préstamos vigentes": "Active loans",
  "Saldo en cartera": "Portfolio balance",
  "Mora": "Overdue",
  "Cobrado (7 días)": "Collected (7 days)",
  "Gastos (30 días)": "Expenses (30 days)",
  // pack-subscriptions
  "Ingreso recurrente (MRR)": "Recurring revenue (MRR)",
  "Frente al cierre del mes anterior": "Compared with last month's close",
  "Descuento vigente": "Active discount",
  "Altas del mes": "New this month",
  "Frente al mes anterior": "Compared with last month",
  "Bajas del mes": "Canceled this month",
  "Sobre las vivas al inicio del mes": "Out of those active at the start of the month",
  "Cobros vencidos": "Overdue charges",
  // core/orchestrator/motivos_escalacion.py
  "Solicitud del cliente": "Customer request",
  "Queja": "Complaint",
  "Fuera de alcance": "Out of scope",
  "Intentos fallidos": "Failed attempts",
  "Monto alto": "High amount",
  "Pidió hablar con una persona": "Asked to talk to a person",
  "Acción de una habilidad": "A skill's action",
  "Regla del negocio": "Business rule",
  "Respuesta no verificada": "Unverified reply",
  "Frase prohibida por la personalidad": "Phrase banned by the personality",
  "Falla del asistente de IA": "AI assistant failure",
  "El asistente no pudo responder": "The assistant couldn't reply",
  "No se pudo enviar el mensaje": "The message couldn't be sent",
  "Varios turnos sin resolver": "Several turns unresolved",
  "El asistente no llegó a una respuesta": "The assistant didn't reach an answer",
  "Se agotó el crédito del plan": "The plan ran out of credit",
  "Otro": "Other",
};

const CON_DATOS: [RegExp, string][] = [
  [/^Últimos (\d+) días$/, "Last $1 days"],
  [/^Creadas en los últimos (\d+) días$/, "Created in the last $1 days"],
  [/^(\d+) cobros sin pagar$/, "$1 unpaid charges"],
  [/^Por mes, en (\d+) suscripciones; el MRR no lo resta$/, "Per month, across $1 subscriptions; MRR doesn't subtract it"],
  [/^Acción de (.+)$/, "$1 action"],
];

/** El rótulo de la API en el idioma de la persona. */
export function deLaApi(texto: string): string {
  if (locale() === "es") return texto;
  if (Object.hasOwn(EN, texto)) return EN[texto];
  for (const [patron, ingles] of CON_DATOS) if (patron.test(texto)) return texto.replace(patron, ingles);
  return texto;
}
