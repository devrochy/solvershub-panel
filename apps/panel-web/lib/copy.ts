import { localized, t } from "@/lib/i18n";

/**
 * Ayuda en contexto del panel (HU-UX-03): qué es cada sección y qué hacer
 * primero, en lenguaje de negocio (glosario del manual de marca §9.3), sin
 * jerga técnica.
 */

export type SectionHelp = {
  /** Pregunta que describe la sección. */
  question: string;
  /** Para qué sirve la sección, en 1-2 frases. */
  what: string;
  /** Qué hacer primero. */
  first: string[];
};

export const SECTION_HELP: Record<string, SectionHelp> = localized(() => ({
  dashboard: {
    question: t("What is Overview?"),
    what: t("A snapshot of the business: key figures, each agent's activity and usage, over 7, 15 or 30 days."),
    first: [
      t("Change the window (7, 15 or 30 days) to read the trend."),
      t("Tap any figure or agent to open its details."),
      t("Check unanswered conversations and make sure the assistant is active."),
    ],
  },
  conversations: {
    question: t("What are Conversations?"),
    what: t("Every chat between your assistant and a customer. Here you see what was said and you can take over."),
    first: [t("Open a conversation to read the context."), t("Take over if you need to reply yourself.")],
  },
  agenda: {
    question: t("What is Schedule?"),
    what: t("Your business's appointments and who handles them. Your assistant books by WhatsApp and here you see the day, the weeks and the settings."),
    first: [
      t("Check today's appointments and confirm who's handling them."),
      t("Create the calendar or connect your Google Calendar if there isn't one yet."),
      t("Adjust appointment types and hours from Settings."),
    ],
  },
  ventas: {
    question: t("What is Sales?"),
    what: t("Your sales operation on WhatsApp: orders, catalog, categories and promotions. Here you see what needs action today and what you sold this month."),
    first: [
      t("Check orders to ship and pending payments."),
      t("Load your products and categories so the assistant quotes correctly."),
      t("Create a promotion if you want to push a sale."),
    ],
  },
  cobranza: {
    question: t("What is Collections?"),
    what: t("Your customer portfolio with balances: who owes, since when and what they promised to pay. The assistant collects by WhatsApp."),
    first: [
      t("Look at past-due accounts and today's promises to pay."),
      t("Open a portfolio to go through it customer by customer."),
      t("Assign a collector and check the assistant's activity."),
    ],
  },
  tenants: {
    question: t("What is Businesses?"),
    what: t("All the businesses on the platform, with their status and plan. Open one to change its plan, resend access to the owner, turn on features or see how its assistant is doing."),
    first: [t("Search by name or slug: the list filters as you type."), t("Open a business to manage it; deleting it asks for a confirmation phrase.")],
  },
  alta_automatica: {
    question: t("What is auto sign-up?"),
    what: t("The settings specific to SolversHub's sales agent: when a customer buys a plan by WhatsApp, the agent creates their business on its own. It isn't a feature for businesses."),
    first: [t("Check sign-ups that got held: approve or discard them."), t("Publish the documents the customer accepts; while one is missing, every sign-up stays in review."), t("Pause auto sign-up during an attack.")],
  },
  meta_app: {
    question: t("What is the Meta app?"),
    what: t("The checks of the platform's Meta app and of the infrastructure behind it. They run in the background and the last result is saved."),
    first: [t("Fix what appears at the top first: each item says how."), t("Review the Embedded Signup requirements before offering it to businesses.")],
  },
  crons: {
    question: t("What are crons?"),
    what: t("The platform's periodic tasks by module: whether they run on time, what failed and how to operate them."),
    first: [t("Look at the late and failed ones first."), t("The ones that touch customers charge or message for real: change them carefully.")],
  },
  pruebas: {
    question: t("What is Tests?"),
    what: t("The platform's test center: you run the catalog's tests step by step, leave evidence and send your report. Each cycle groups a round of testing before going to production."),
    first: [
      t("Start with the essential ones: they're the ones that can't fail."),
      t("Set up your test business in Data before the first test."),
    ],
  },
  agents: {
    question: t("What are Agents?"),
    what: t("Each agent that serves your business (Sales, Schedule, Collections…) and what it built: conversations, tasks, customers, records and usage."),
    first: [
      t("Open an agent to see what it did in the period."),
      t("Check its usage to know what's paying off."),
    ],
  },
  escalations: {
    question: t("What are Escalations?"),
    what: t("The cases the assistant handed off to a person: complaints, sensitive topics or when the customer asked."),
    first: [t("Handle the oldest first."), t("Check why it was escalated to improve the guidance.")],
  },
  leads: {
    question: t("What are Customers?"),
    what: t("The people who wrote to you or left their details. It's your list of sales opportunities."),
    first: [t("Contact the new ones."), t("Mark their status so you don't lose track of them.")],
  },
  connections: {
    question: t("What are Connections?"),
    what: t("The channels your assistant serves through (your WhatsApp, email, calendar)."),
    first: [t("Connect your WhatsApp."), t("Verify it shows as connected.")],
  },
  plugins: {
    question: t("What are Skills?"),
    what: t("What your assistant knows how to do: sell, collect, book, reply. They're turned on and configured here."),
    first: [t("Turn on the ones you use."), t("Set each one up with its guide.")],
  },
  collaborators: {
    question: t("What is Team?"),
    what: t("The people on your team who get into the panel, and what each one can do."),
    first: [t("Invite your team."), t("Set their role to give them just the right access.")],
  },
  settings: {
    question: t("What is Settings?"),
    what: t("How the assistant introduces itself and replies: name, voice, business hours and rules. It's organized by task in the left menu."),
    first: [t("Check the voice in “Voice & style”."), t("Confirm your business's currency in “Identity”.")],
  },
  costs: {
    question: t("What are LLM Costs?"),
    what: t("What the technology your assistant uses (the AI engine) costs, in provider dollars."),
    first: [t("Check the cost of the last 30 days."), t("Adjust the model if you want to spend less.")],
  },
  plan: {
    question: t("What is Usage & plan?"),
    what: t("Your plan, the credits you have left and what you've used in the period."),
    first: [t("Look at your balance."), t("Upgrade your plan or top up if you're running short.")],
  },
  seguridad: {
    question: t("What is Security?"),
    what: t("Which devices each person in the business uses to get into the app, and what happened with that access: new devices, failed attempts and blocked devices."),
    first: [
      t("Approve or reject the devices waiting: meanwhile that person can't get into the app."),
      t("Block a lost or shared device; you can block it for just one account or for all of them."),
      t("The new devices policy holds back the app, not the web panel."),
    ],
  },
  subscriptions: {
    question: t("What are Subscriptions?"),
    what: t("Customers who pay a plan every period: who you charge, how much each one owes and which payments are pending."),
    first: [
      t("Look first at those who are past due."),
      t("Open a subscription to pause it, resume it or resend the payment link."),
      t("Check the overview to see your monthly recurring revenue."),
    ],
  },
  plantillas_opciones: {
    question: t("What are templates with options?"),
    what: t("Messages with buttons: each option does something for you when the customer taps it (confirm an appointment, request a payment link…), without waiting for the assistant."),
    first: [
      t("Create a template and write the message."),
      t("Add the options and choose what each one does."),
      t("Look at the preview, publish it and send a test to a customer."),
      t("To also write outside the 24 hours, publish the version on Meta and wait for its approval."),
    ],
  },
  tools: {
    question: t("What are Tools?"),
    what: t("Diagnostics and tests: test the assistant, see failures and check WhatsApp requirements."),
    first: [t("Test your assistant before publishing."), t("Check the failed messages inbox if something didn't arrive.")],
  },
}));

export function sectionHelp(section: string): SectionHelp | undefined {
  return SECTION_HELP[section];
}

/** Enlace «Documentación» de la tarjeta del usuario (se muestra solo si hay `WIKI_URL`). */
export const DOCUMENTACION = localized(() => ({
  etiqueta: t("Documentation"),
  avisoNuevaPestana: t("opens in a new tab"),
} as const));

/** Reportes de clientes en la tarjeta del usuario (SPEC-54). */
export const REPORTES = localized(() => ({
  reportar: t("Report a problem"),
  misReportes: t("My reports"),
} as const));

/** Enlaces de observabilidad de la tarjeta del usuario (solo master, si hay `GRAFANA_URL`/`KIBANA_URL`). */
export const OBSERVABILIDAD = localized(() => ({
  grafana: t("Observability (Grafana)"),
  kibana: "Logs (Kibana)",
} as const));
