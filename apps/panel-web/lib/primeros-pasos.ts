/**
 * Primeros pasos del Resumen (HU-SH-06): textos y destino de cada paso.
 *
 * El estado lo calcula el backend (`GET /admin/onboarding`) del estado real del negocio;
 * aquí solo se traduce a lenguaje de negocio (glosario: negocio, habilidad) y se elige
 * adónde lleva la acción. Nunca se muestra la clave o el motivo crudo.
 */
import type { PasoPrimerosPasos } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { localized, t } from "@/lib/i18n";

export interface CopiaDePaso {
  titulo: string;
  descripcion: string;
  /** Texto del botón (lo que pasa al pulsarlo). */
  accion: string;
  /** Ruta del panel donde se resuelve el paso; null = no hay acción en el panel. */
  href: string | null;
}

type Tipo = NonNullable<PasoPrimerosPasos["tipo"]>;

export const CONTENIDO: Record<Tipo, { titulo: string; descripcion: string; accion: string; href: string; unidad: [string, string] }> = localized(() => ({
  catalogo: {
    titulo: t("Upload your catalog"),
    descripcion: t("Add the products your assistant can offer and quote."),
    accion: t("Upload products"),
    href: "/commerce/products",
    unidad: [t("product uploaded"), t("products uploaded")],
  },
  servicios: {
    titulo: t("Define your services"),
    descripcion: t("Create the appointment types your customers can book."),
    accion: t("Create services"),
    href: "/calendar?ajustes=tipos",
    unidad: [t("service created"), t("services created")],
  },
  cartera: {
    titulo: t("Upload your portfolio"),
    descripcion: t("Add the customers your assistant will manage."),
    accion: t("Upload customers"),
    href: "/collections/customers",
    unidad: [t("customer uploaded"), t("customers uploaded")],
  },
}));

const WHATSAPP_EN_CURSO: Record<string, { descripcion: string; accion: string; href: string }> = localized(() => ({
  sin_verificar: {
    descripcion: t("Your number is connected. The diagnostic still needs to confirm it can send messages."),
    accion: t("Check connection"),
    // HU-UX-09: la salud vive en la ficha de cada número; la lista la muestra en cada fila Meta.
    href: "/connections",
  },
  con_problemas: {
    descripcion: t("The connection has a problem. Check the diagnostic to fix it."),
    accion: t("Check connection"),
    href: "/connections",
  },
  sin_terminar: {
    descripcion: t("You started connecting your WhatsApp: finish the process so your assistant can reply."),
    accion: t("Finish connection"),
    href: "/connections",
  },
}));

/** Textos y destino de un paso, según su clave, su estado y su motivo. */
export function copiaDelPaso(paso: PasoPrimerosPasos): CopiaDePaso {
  switch (paso.clave) {
    case "datos_negocio":
      return {
        titulo: t("Describe your business"),
        descripcion: t("Tell your assistant what you sell, where you are and how you serve customers."),
        accion: t("Complete details"),
        href: "/settings",
      };
    case "whatsapp": {
      const enCurso = paso.estado === "en_curso" && paso.motivo ? WHATSAPP_EN_CURSO[paso.motivo] : undefined;
      return {
        titulo: t("Connect your WhatsApp"),
        descripcion: enCurso?.descripcion ?? t("Your assistant serves your customers on your business's WhatsApp."),
        accion: enCurso?.accion ?? t("Connect WhatsApp"),
        href: enCurso?.href ?? "/connections",
      };
    }
    case "catalogo": {
      if (paso.motivo === "sin_habilidad" || !paso.tipo) {
        return {
          titulo: t("Upload your catalog or services"),
          descripcion: t("Create your first agent: when you choose its type we turn on what's needed to load what you offer."),
          accion: t("Create my agent"),
          href: "/agents/new",
        };
      }
      const contenido = CONTENIDO[paso.tipo];
      const cantidad = paso.cantidad ?? 0;
      const descripcion =
        paso.estado === "completo" && cantidad > 0
          ? `${formatNumber(cantidad)} ${cantidad === 1 ? contenido.unidad[0] : contenido.unidad[1]}.`
          : contenido.descripcion;
      return { titulo: contenido.titulo, descripcion, accion: contenido.accion, href: contenido.href };
    }
    case "probar_asistente":
      return {
        titulo: t("Test your assistant"),
        descripcion: t("Chat with it before opening it to your customers."),
        accion: t("Test assistant"),
        href: "/assistant",
      };
    case "equipo":
      return {
        titulo: t("Invite your team"),
        descripcion: t("Add the people who serve customers with you and set what each one can do."),
        accion: t("Invite"),
        href: "/collaborators",
      };
    case "activar_preset": {
      const nombre = paso.titulo ?? t("your business type");
      return {
        titulo: t("Turn on {nombre}'s skills", { nombre }),
        descripcion: paso.plan_requerido
          ? t("Your business type needs the {plan_requerido} plan to turn on its skills.", { plan_requerido: paso.plan_requerido })
          : t("Your business type needs a higher plan to turn on its skills."),
        accion: t("See plans"),
        href: "/plan",
      };
    }
    default:
      if (paso.clave.startsWith("configurar_") && paso.pack) {
        return {
          titulo: t("Set up {titulo}", { titulo: paso.titulo ?? t("the skill") }),
          descripcion: paso.explicacion || t("Complete its details so your assistant can use it."),
          accion: t("Set up"),
          href: `/skills/${encodeURIComponent(paso.pack)}`,
        };
      }
      return {
        titulo: paso.titulo ?? t("Pending step"),
        descripcion: paso.explicacion ?? "",
        accion: t("View"),
        href: null,
      };
  }
}

/** Porcentaje entero de avance (0 si no hay pasos). */
export function porcentajeDeAvance(completos: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(completos, total) / total) * 100);
}

/** Los primeros pasos se muestran mientras quede alguno sin cumplir. */
export function hayPasosPendientes(pasos: Pick<PasoPrimerosPasos, "estado">[]): boolean {
  return pasos.some((paso) => paso.estado !== "completo");
}

/**
 * Se muestran si queda algún paso que este usuario pueda resolver: a quien solo puede mirar
 * (un colaborador de lectura) el checklist no le pide nada.
 */
export function hayPasosParaActuar(pasos: Pick<PasoPrimerosPasos, "estado" | "puede_actuar">[]): boolean {
  return pasos.some((paso) => paso.estado !== "completo" && paso.puede_actuar);
}

/** Cookie no secreta con la preferencia de ver la lista plegada (se lee en el servidor: sin salto). */
export const PASOS_PLEGADOS_COOKIE = "panel_pasos_plegados";
