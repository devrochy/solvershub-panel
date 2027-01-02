"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Activity, BookOpen, ChevronUp, ClipboardList, Languages, LogOut, MessageSquareWarning, Palette, ScrollText, UserRound } from "lucide-react";

import { EVENTO_CAMBIAR_TEMA } from "@/components/shell/atajos-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuExternalLinkItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LanguageSwitch } from "@/components/domain/language-switch";
import { ThemeSwitch } from "@/components/ui/theme-switch";
import type { Me } from "@/lib/api/types";
import { useAvatarPerfil, urlAvatarPropio } from "@/lib/avatar-version";
import { DOCUMENTACION, OBSERVABILIDAD, REPORTES } from "@/lib/copy";
import { EVENTO_REPORTAR } from "@/lib/feedback";
import { SIN_OBSERVABILIDAD, type EnlacesObservabilidad } from "@/lib/observabilidad-url";
import { THEME_COOKIE, toggleTheme, type ThemeName } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/**
 * Tarjeta del usuario al pie del menú (D-SPEC-34): avatar + nombre en una tarjeta resaltada y
 * un submenú con el perfil, la documentación (si hay `WIKI_URL`), Grafana y Kibana (solo master, si hay
 * `GRAFANA_URL`/`KIBANA_URL`), «Reportar un problema» y «Mis reportes» (con los reportes encendidos, SPEC-54),
 * el tema, el idioma y cerrar sesión. En la barra plegada queda
 * solo el avatar.
 */
export function UserCard({
  me,
  initialTheme,
  collapsed = false,
  onNavigate,
  docsUrl = null,
  observabilidad = SIN_OBSERVABILIDAD,
  reportes = false,
}: {
  me: Me;
  initialTheme: ThemeName;
  /** Destino de «Documentación» (`WIKI_URL` resuelta en el servidor); sin él, el ítem no aparece. */
  docsUrl?: string | null;
  /** Destinos de Grafana y Kibana (resueltos en el servidor, `null` si no es master); sin URL, el ítem no aparece. */
  observabilidad?: EnlacesObservabilidad;
  /** Reportes de clientes encendidos (`GET /feedback/catalogo` respondió): muestra sus dos ítems. */
  reportes?: boolean;
  collapsed?: boolean;
  /** El cajón móvil lo usa para cerrarse al elegir una sección. */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeName>(initialTheme);
  const { version, preview } = useAvatarPerfil();
  const nombre = me.nombre?.trim() || me.username || me.email;
  const src = urlAvatarPropio(me.avatar_url, { version, preview });
  // La tarjeta muestra el negocio y el rol; el correo queda en el encabezado del menú.
  const rol = me.tenant?.role === "owner" ? t("Owner") : me.tenant?.role === "colaborador" ? t("Collaborator") : null;
  const contexto = [me.tenant?.name, rol].filter(Boolean).join(" · ") || me.email;

  function aplicarTema(next: ThemeName) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  // La paleta de comandos (Ctrl+K) también cambia el tema: escuchamos su evento aquí.
  const alternarTema = useEffectEvent(() => aplicarTema(toggleTheme(theme)));
  useEffect(() => {
    window.addEventListener(EVENTO_CAMBIAR_TEMA, alternarTema);
    return () => window.removeEventListener(EVENTO_CAMBIAR_TEMA, alternarTema);
  }, []);

  async function salir() {
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={collapsed ? nombre : contexto}
          aria-label={collapsed ? nombre : t("Your account menu")}
          className={cn(
            "group flex items-center rounded-md text-left transition-colors",
            "hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            "data-[state=open]:bg-hover",
            collapsed ? "h-11 w-11 justify-center" : "w-full gap-3 px-2 py-2",
          )}
        >
          <Avatar name={nombre} src={src} size="sm" />
          {!collapsed && (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-headline">{nombre}</span>
                <span className="truncate text-xs text-text-soft">{contexto}</span>
              </span>
              <ChevronUp
                aria-hidden
                className="h-4 w-4 shrink-0 text-text-soft transition-transform duration-200 group-data-[state=open]:rotate-180"
              />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60 p-1.5">
        <DropdownMenuLabel className="p-0">
          <span className="flex items-center gap-3 px-2 py-2">
            <Avatar name={nombre} src={src} size="md" />
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-headline">{nombre}</span>
                {rol && (
                  <Badge variant="neutral" className="shrink-0 px-1.5 py-0">
                    {rol}
                  </Badge>
                )}
              </span>
              <span className="truncate text-xs text-text-soft">{contexto}</span>
              <span className="truncate text-xs text-text-soft">{me.email}</span>
            </span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem href="/profile" current={pathname === "/profile"} onClick={onNavigate}>
          <UserRound className="h-4 w-4 text-text-soft" aria-hidden />
          {t("Edit profile")}
        </DropdownMenuLinkItem>
        {docsUrl && (
          <DropdownMenuExternalLinkItem
            href={docsUrl}
            avisoNuevaPestana={DOCUMENTACION.avisoNuevaPestana}
            onClick={onNavigate}
          >
            <BookOpen className="h-4 w-4 text-text-soft" aria-hidden />
            {DOCUMENTACION.etiqueta}
          </DropdownMenuExternalLinkItem>
        )}
        {reportes && (
          <>
            <DropdownMenuItem
              onSelect={() => {
                onNavigate?.();
                // El formulario vive en el layout: así no se desmonta con el menú móvil.
                window.dispatchEvent(new Event(EVENTO_REPORTAR));
              }}
              icon={<MessageSquareWarning className="text-text-soft" aria-hidden />}
            >
              {REPORTES.reportar}
            </DropdownMenuItem>
            <DropdownMenuLinkItem href="/reports" current={pathname?.startsWith("/reports")} onClick={onNavigate}>
              <ClipboardList className="h-4 w-4 text-text-soft" aria-hidden />
              {REPORTES.misReportes}
            </DropdownMenuLinkItem>
          </>
        )}
        {observabilidad.grafanaUrl && (
          <DropdownMenuExternalLinkItem
            href={observabilidad.grafanaUrl}
            avisoNuevaPestana={DOCUMENTACION.avisoNuevaPestana}
            onClick={onNavigate}
          >
            <Activity className="h-4 w-4 text-text-soft" aria-hidden />
            {OBSERVABILIDAD.grafana}
          </DropdownMenuExternalLinkItem>
        )}
        {observabilidad.kibanaUrl && (
          <DropdownMenuExternalLinkItem
            href={observabilidad.kibanaUrl}
            avisoNuevaPestana={DOCUMENTACION.avisoNuevaPestana}
            onClick={onNavigate}
          >
            <ScrollText className="h-4 w-4 text-text-soft" aria-hidden />
            {OBSERVABILIDAD.kibana}
          </DropdownMenuExternalLinkItem>
        )}
        <div className="flex items-center justify-between gap-3 px-2 py-1.5">
          <span className="flex items-center gap-2 text-sm text-body">
            <Palette className="h-4 w-4 text-text-soft" aria-hidden />
            {t("Theme")}
          </span>
          <ThemeSwitch
            oscuro={theme === "sh-dark"}
            onChange={(oscuro) => aplicarTema(oscuro ? "sh-dark" : "sh-light")}
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-2 py-1.5">
          <span className="flex items-center gap-2 text-sm text-body">
            <Languages className="h-4 w-4 text-text-soft" aria-hidden />
            {t("Language")}
          </span>
          <LanguageSwitch />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void salir()} tone="danger" icon={<LogOut aria-hidden />}>
          {t("Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
