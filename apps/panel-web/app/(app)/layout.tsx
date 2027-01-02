import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ChatDeAyudaProvider, PanelDeAyuda } from "@/components/ayuda/chat-de-ayuda";
import { AvisoDeOnboarding } from "@/components/domain/aviso-de-onboarding";
import { AvisoPlanFree } from "@/components/domain/aviso-plan-free";
import { ReportarProblema } from "@/components/domain/reportar-problema";
import { InvitacionesPendientes } from "@/components/domain/invitaciones-pendientes";
import { AtajosProvider } from "@/components/shell/atajos";
import { GuardiaDeModulo } from "@/components/shell/guardia-de-modulo";
import { GuardiaDeSeccion } from "@/components/shell/guardia-de-seccion";
import { MobileNav } from "@/components/shell/mobile-nav";
import { ScrollAlInicio } from "@/components/shell/scroll-al-inicio";
import { ShellProvider } from "@/components/shell/shell-context";
import { Sidebar } from "@/components/shell/sidebar";
import { TituloDePaginaProvider } from "@/components/shell/titulo-de-pagina";
import { Topbar } from "@/components/shell/topbar";
import { VigilanteDeSesion } from "@/components/shell/vigilante-de-sesion";
import { FeedbackProviders } from "@/components/ui/providers";
import { TENANT_COOKIE, apiFetch } from "@/lib/api/server";
import type {
  AgentsOverview,
  AyudaInicio,
  FeedbackCatalogo,
  Me,
  PendingInvitations,
  PluginSummary,
  PrimerosPasos,
  SettingsResponse,
} from "@/lib/api/types";
import { puedeEditarAsistente } from "@/lib/asistente";
import { estadosDeModulos } from "@/lib/shell/modulos";
import { resolverDocsUrl } from "@/lib/docs-url";
import { enlacesDeObservabilidad } from "@/lib/observabilidad-url";
import { ATAJOS_COOKIE, SIDEBAR_COOKIE, leerAtajosActivos, leerModoSidebar } from "@/lib/shell/preferencias";
import { THEME_COOKIE, normalizeTheme } from "@/lib/theme";
import { claveDeNegocio } from "@/lib/shell/sesion";
import { t } from "@/lib/i18n";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Preferencias del shell en cookies (HU-DS-04 y HU-DS-05): las lee el servidor, sin salto al cargar.
  const store = await cookies();
  // El catálogo de reportes (SPEC-54) responde 404 con la bandera apagada: entonces no hay formulario ni ítems.
  // La ayuda (SPEC-64) también: con 404, o sin contenido publicado, no hay botón.
  const [res, packsRes, catalogoRes, ayudaRes] = await Promise.all([
    apiFetch<Me>("/admin/me"),
    apiFetch<PluginSummary[]>("/admin/plugins"),
    apiFetch<FeedbackCatalogo>("/feedback/catalogo"),
    apiFetch<AyudaInicio>("/ayuda"),
  ]);
  if (!res.ok) {
    // Negocio suspendido (403 `tenant_suspended`) o cuenta desactivada (401): la sesión ya no
    // vale; se cierra en el navegador (cookies) y se vuelve a /login.
    if (res.status === 401 || res.code === "tenant_suspended") redirect("/api/session/close");
    // El negocio guardado ya no es de esta cuenta (se desvinculó): se olvida y se vuelve a
    // entrar con el que la API elija, en vez de rebotar a /login en bucle.
    if (res.status === 403 && store.get(TENANT_COOKIE)?.value) redirect("/api/tenant/reset");
    redirect("/login");
  }
  const me = res.data;
  // Invitaciones que esperan respuesta (HU-SH-06): se muestran al entrar, en cualquier sección.
  // Solo se pide la lista si `/me` dice que hay alguna.
  const invitaciones =
    me.invitaciones_pendientes > 0 ? await apiFetch<PendingInvitations>("/admin/invitations/pending") : null;
  // Estado del asistente para la barra superior (HU-UI-03): solo si el usuario ve
  // Configuración y hay un negocio activo. Si la consulta falla, no se muestra nada.
  const ajustes =
    me.tenant && me.permissions?.settings ? await apiFetch<SettingsResponse>("/admin/settings") : null;
  const asistentePausado = ajustes?.ok ? ajustes.data.identity.bot_paused : false;
  // Asistente de primer uso (HU-SH-10): el servidor dice si hay que abrirlo (negocio nuevo, sin tocar, y quien
  // consulta es el dueño) o si falta terminarlo (aviso permanente). Si la consulta falla, no se muestra nada.
  const primerUso = me.tenant ? await apiFetch<PrimerosPasos>("/admin/onboarding") : null;
  const recorrido = primerUso?.ok ? primerUso.data.recorrido : null;
  if (recorrido?.abrir) redirect("/welcome");
  // El tester actúa como dueño de su negocio de pruebas (SPEC-41 pide el aviso para los dos).
  const puedeTerminarPrimerUso = me.tenant?.role === "owner" || me.role === "master" || me.role === "tester";
  // Packs habilitados del tenant para el gating del menú (ADR-0019). Si la
  // consulta falla, no se bloquea nada (el menú se comporta como antes).
  const packs = Object.fromEntries(
    (packsRes.ok ? packsRes.data : []).map((p) => [
      p.id,
      { enabled: p.enabled_for_tenant },
    ]),
  );
  // Módulos del negocio: un módulo se habilita con un especialista publicado (regla del
  // dueño, 2026-11-12). Sin permiso `agents` o si la consulta falla, manda el pack.
  const agentesRes =
    me.tenant && me.permissions?.agents ? await apiFetch<AgentsOverview>("/admin/agents/overview") : null;
  const modulos = estadosDeModulos(packs, agentesRes?.ok ? agentesRes.data : null);

  const modoSidebar = leerModoSidebar(store.get(SIDEBAR_COOKIE)?.value);
  const theme = normalizeTheme(store.get(THEME_COOKIE)?.value);
  const atajosActivos = leerAtajosActivos(store.get(ATAJOS_COOKIE)?.value);
  const puedeEditar = puedeEditarAsistente(me.permissions);
  const esMaster = me.role === "master";
  // Destino de «Documentación» en la tarjeta del usuario: variable de servidor, leída en runtime.
  const docsUrl = resolverDocsUrl(process.env.WIKI_URL);
  // Grafana y Kibana en la misma tarjeta: solo al master; a los demás no les llega ni la URL.
  const catalogoDeReportes = me.tenant && catalogoRes.ok ? catalogoRes.data : null;
  const reportes = catalogoDeReportes !== null;
  const ayuda = me.tenant && ayudaRes.ok && ayudaRes.data.disponible ? ayudaRes.data : null;
  const observabilidad = enlacesDeObservabilidad(me, {
    GRAFANA_URL: process.env.GRAFANA_URL,
    KIBANA_URL: process.env.KIBANA_URL,
  });

  return (
    <ShellProvider
      key={claveDeNegocio(me)}
      permisos={me.permissions}
      esMaster={esMaster}
      negocioId={me.tenant?.id ?? null}
      packs={packs}
      modulos={modulos}
      asistentePausado={asistentePausado}
      puedeEditarAsistente={puedeEditar}
      plan={me.plan ?? null}
      timezone={me.timezone ?? "America/Bogota"}
      currency={me.currency ?? "COP"}
    >
      <FeedbackProviders>
        <AtajosProvider atajosActivosIniciales={atajosActivos}>
          {/* Permisos y negocio vigentes en cada navegación (no un snapshot de la primera carga). */}
          <VigilanteDeSesion />
          {catalogoDeReportes && <ReportarProblema catalogo={catalogoDeReportes} />}
          {/* Salto al contenido (HU-UI-03): primer elemento enfocable de cada página. */}
          <a
            href="#contenido"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:text-headline focus:shadow-elev-2"
          >
            {t("Skip to content")}
          </a>
          {/*
            * Shell de altura fija: en el navegador nunca crece la página. La barra lateral y la
            * topbar quedan quietas; el único que scrollea es `main` (y, dentro de Conversaciones,
            * la lista y el hilo por separado).
            */}
          <TituloDePaginaProvider>
            <ChatDeAyudaProvider inicio={ayuda} reportes={reportes} memoria={`${me.admin_id}:${me.tenant?.id ?? ""}`}>
              <div className="flex h-screen overflow-hidden supports-[height:100dvh]:h-dvh print:h-auto print:overflow-visible">
                {/* En celular la barra lateral vive en el menú móvil de la barra superior. */}
                <Sidebar me={me} packs={packs} modulos={modulos} modo={modoSidebar} initialTheme={theme} docsUrl={docsUrl} observabilidad={observabilidad} reportes={reportes} className="hidden h-full md:flex print:hidden" />
                {/* min-w-0: sin esto una tabla ancha estira la columna y desborda la página. */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <Topbar
                    me={me}
                    menu={<MobileNav me={me} packs={packs} modulos={modulos} initialTheme={theme} docsUrl={docsUrl} observabilidad={observabilidad} reportes={reportes} />}
                    asistentePausado={asistentePausado}
                    puedeReactivar={puedeEditar}
                  />
                  {/*
                   * La clave es el negocio activo: al cambiarlo, la vista se vuelve a montar y los
                   * formularios del cliente arrancan con los datos del negocio nuevo (un
                   * `router.refresh()` solo conserva el estado que ya tenían).
                   */}
                  <main
                    key={claveDeNegocio(me)}
                    id="contenido"
                    tabIndex={-1}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 focus:outline-none md:px-6 md:py-8 print:overflow-visible"
                  >
                    <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col">
                      {invitaciones?.ok && <InvitacionesPendientes items={invitaciones.data.items} />}
                      {puedeTerminarPrimerUso && <AvisoDeOnboarding recorrido={recorrido} />}
                      <AvisoPlanFree />
                      <GuardiaDeSeccion>
                        <GuardiaDeModulo packs={packs}>{children}</GuardiaDeModulo>
                      </GuardiaDeSeccion>
                    </div>
                  </main>
                </div>
                {/* Al lado del contenido, no encima: los pasos se leen mientras se hacen (SPEC-64). */}
                <PanelDeAyuda />
                <ScrollAlInicio />
              </div>
            </ChatDeAyudaProvider>
          </TituloDePaginaProvider>
        </AtajosProvider>
      </FeedbackProviders>
    </ShellProvider>
  );
}
