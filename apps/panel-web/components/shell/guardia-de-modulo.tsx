"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, LockKeyhole, type LucideIcon } from "lucide-react";

import { useShell } from "@/components/shell/shell-context";
import type { PackState } from "@/components/shell/sidebar";
import { Button } from "@/components/ui/button";
import type { EstadoModulo } from "@/lib/shell/modulos";
import { hojaDe, rutasDelMenu } from "@/lib/shell/navegacion";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { localized, t } from "@/lib/i18n";

/** Lo que incluye cada módulo, para que la pantalla de bloqueo diga algo concreto. */
const INCLUYE: Record<string, string[]> = localized(() => ({
  pack_commerce: [t("Orders and products"), t("Promotions and partners"), t("Customers with sales data")],
  pack_calendar: [t("Appointments and team calendar"), t("Business hours and blocked times"), t("Customers who book")],
  pack_cobranza: [t("Portfolios and collections"), t("Promises to pay"), t("Amount collected reports")],
  pack_inmobiliario: [t("Property inventory with map and photos"), t("Import from Excel or CSV"), t("Listing intakes to validate")],
  pack_subscriptions: [t("Subscriptions and plans"), t("Recurring payments"), t("Subscribed customers")],
}));

function incluyeDe(pack: string, label: string): string[] {
  return INCLUYE[pack] ?? [t("What the {label} module does", { label }), t("Its business data"), t("Its reports")];
}

/**
 * Bloquea la página de un módulo que el negocio no tiene habilitado (regla del dueño,
 * 2026-11-12): sin especialista publicado se pide mejorar el plan; con especialista pero
 * sin la habilidad instalada se lleva a Agentes (ADR-0206: la habilidad es del negocio solo
 * si algún agente activo la tiene instalada; no hay interruptor a nivel negocio). No se renderiza el contenido: no hay datos ni acciones
 * que se puedan tocar. A diferencia de `GuardiaDeSeccion` (permisos), esto es del negocio.
 */
export function GuardiaDeModulo({
  packs,
  children,
}: {
  packs: Record<string, PackState>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const shell = useShell();
  const entrada = rutasDelMenu().find((ruta) => {
    const item = hojaDe(ruta);
    return (
      Boolean(ruta.entrada.pack) &&
      item.ready &&
      !item.legacy &&
      (pathname === item.href || pathname.startsWith(`${item.href}/`))
    );
  })?.entrada;
  if (!entrada?.pack) return <>{children}</>;

  const estado: EstadoModulo =
    shell?.modulos?.[entrada.pack] ??
    (packs[entrada.pack]?.enabled === false ? "pack" : "habilitado");
  if (estado === "habilitado") return <>{children}</>;

  return <ModuloBloqueado entrada={entrada} pack={entrada.pack} estado={estado} />;
}

function ModuloBloqueado({
  entrada,
  pack,
  estado,
}: {
  entrada: { label: string; icon: LucideIcon };
  pack: string;
  estado: Exclude<EstadoModulo, "habilitado">;
}) {
  const Icon = entrada.icon;
  const esPlan = estado === "plan";
  const titulo = esPlan ? t("{label} isn't in your plan", { label: entrada.label }) : t("{label} is off", { label: entrada.label });

  return (
    <section
      aria-labelledby="modulo-bloqueado-titulo"
      className="mx-auto flex max-w-lg flex-col items-center gap-4 py-12 text-center md:py-16"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-hover text-text-soft">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="text-sh-caption font-medium tracking-[0.06em] text-text-soft uppercase">
        {esPlan ? t("Module not included") : t("Module off")}
      </p>
      <h1 id="modulo-bloqueado-titulo" className="font-display text-sh-h1 tracking-tight text-headline">
        {titulo}
      </h1>
      <p className="text-sm text-body">
        {esPlan
          ? t("Your current plan doesn't include the {label} agent. Upgrade your plan to use it from the panel.", { label: entrada.label })
          : t("No active agent has the {label} skill installed. It's installed on the agent that uses it: when you create it from a template or in its skills.", { label: entrada.label })}
      </p>
      <ul className="flex w-full flex-col gap-2 rounded-lg border border-border-soft bg-surface p-4 text-left text-sm">
        <li className="flex items-center gap-2 text-body">
          <LockKeyhole className="h-4 w-4 shrink-0 text-text-soft" aria-hidden />
          {esPlan ? t("Available when you upgrade your plan") : t("Available when you install the skill on an agent")}
        </li>
        {incluyeDe(pack, entrada.label).map((linea) => (
          <li key={linea} className="flex items-center gap-2 text-body">
            <Check className="h-4 w-4 shrink-0 text-link" aria-hidden />
            {linea}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row">
        {esPlan ? (
          <Button asChild variant="accent">
            <Link href={`${RUTA_MEJORAR_PLAN}?ver=planes`}>{TEXTO_MEJORAR_PLAN()}</Link>
          </Button>
        ) : (
          <Button asChild variant="accent">
            <Link href="/agents">{t("Go to Agents")}</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/dashboard">{t("Back to Overview")}</Link>
        </Button>
      </div>
    </section>
  );
}
