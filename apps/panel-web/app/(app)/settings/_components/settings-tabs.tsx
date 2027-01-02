"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { AccesibilidadPanel } from "@/app/(app)/settings/_components/accesibilidad-panel";
import { AdvancedPanel, type Advanced } from "@/app/(app)/settings/_components/advanced-panel";
import { BajasCard } from "@/app/(app)/settings/_components/bajas-card";
import { AvisoDatosCard } from "@/app/(app)/settings/_components/aviso-datos-card";
import { BrainForm } from "@/app/(app)/settings/_components/brain-form";
import { IdentityForm } from "@/app/(app)/settings/_components/identity-form";
import { MemoryForm } from "@/app/(app)/settings/_components/memory-form";
import { MultimediaForm } from "@/app/(app)/settings/_components/multimedia-form";
import { WebChatForm } from "@/app/(app)/settings/_components/web-chat-form";
import { WawebCard } from "@/app/(app)/settings/_components/waweb-card";
import { SubscriptionProviderCard } from "@/app/(app)/settings/_components/subscription-provider-card";
import { CuentasWompi } from "@/components/domain/pagos/cuentas-wompi";
import { TiposDePagoDelNegocio } from "@/components/domain/pagos/tipos-de-pago";
import { Badge } from "@/components/ui/badge";
import { useConfirm } from "@/components/ui/confirm";
import { AutomatizacionesDelAjuste } from "@/components/domain/automatizaciones-del-ajuste";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { AvisoDatos } from "@/lib/aviso-datos";
import { CambiosSinGuardarProvider, useRegistroDeCambios } from "@/lib/cambios-sin-guardar";
import {
  consultaConSeccion,
  esSeccionDeIdentidad,
  GRUPOS_MENU,
  resolverSeccion,
  SECCIONES,
  seccionesVisibles,
  seccionPorId,
  SECCIONES_DE_IDENTIDAD,
  type SeccionId,
} from "@/lib/configuracion-secciones";
import { cerebroEnPalabras, memoriaEnPalabras, resumenDeGrupos } from "@/lib/configuracion-resumen";
import { resumenDePagos, usoEnPalabras, type TiposDePago } from "@/lib/tipos-de-pago";
import type {
  BajasSettings,
  CatalogoConfig,
  MediaSettings,
  PaymentAccount,
  SettingsResponse,
  SubscriptionProviderSettings,
  WawebPolitica,
  WebChatSettings,
} from "@/lib/api/types";
import { joinList, quoted, localized, t } from "@/lib/i18n";

/** Filas de «Habilidades» que no son una sección del menú: se abren en el mismo cajón (`?seccion=captar-leads|mensajes-fallidos`). */
type Extra = "captar-leads" | "mensajes-fallidos";

const EXTRAS: Record<Extra, { titulo: string; descripcion: string }> = localized(() => ({
  "captar-leads": {
    titulo: t("Lead capture"),
    descripcion:
      t("Your page's form and the follow-up notices for your leads. It works with any agent that has Lead capture, even if you don't sell products."),
  },
  "mensajes-fallidos": {
    titulo: t("Failed messages"),
    descripcion: t("Customer messages the assistant couldn't process. Retrying puts them back in the queue."),
  },
}));

function extraDeUrl(crudo: string | undefined): Extra | null {
  return crudo === "captar-leads" || crudo === "mensajes-fallidos" ? crudo : null;
}

/** Sin la consulta de la sección: la URL vuelve al resumen. */
function urlSinSeccion(consulta: string): string {
  const parametros = new URLSearchParams(consulta);
  parametros.delete("seccion");
  parametros.delete("tab");
  const resto = parametros.toString();
  return resto ? `?${resto}` : window.location.pathname;
}

/** Los formularios que no son secciones del menú también pueden tener cambios. */
const TITULOS_EXTRA: Record<string, string> = localized(() => ({
  bajas: t("Opt-outs"),
  "aviso-datos": t("Data notice"),
  waweb: "WhatsApp Web",
}));

function tituloDeRegistro(id: string): string {
  const seccion = SECCIONES.find((s) => s.id === id);
  return seccion?.titulo ?? TITULOS_EXTRA[id] ?? id;
}

function nombrarTitulos(titulos: string[]): string {
  return joinList(titulos.map((titulo) => quoted(titulo)));
}

/**
 * Configuración como resumen (rediseño B): cada ajuste en una fila con su valor actual («Lun a vie, 9:00 a. m.
 * a 6:00 p. m.», «Cercano · emojis: pocos»), agrupados por tarea; tocar uno lo abre en un cajón para cambiarlo.
 * Habilidades y Mensajes fallidos son filas más (CFG-11). La sección abierta vive en la URL (`?seccion=`;
 * `?tab=` y sus alias siguen valiendo) y cerrar el cajón con cambios sin guardar pide confirmación.
 */
export function SettingsTabs({
  defaultTab,
  defaultSeccion,
  settings,
  webChat,
  advanced,
  media,
  catalogo,
  bajas,
  waweb,
  datosCliente,
  pagos = null,
  puedeEditar = true,
  puedeSubirQr = false,
  esMaster = false,
  incluyeAvanzado = null,
  fallidos = null,
  proveedorSuscripciones = null,
  contenidoCaptarLeads = null,
  contenidoFallidos = null,
  puedeEditarAutomatizaciones = false,
}: {
  /** `?tab=` de la URL (id de la antigua pantalla o alias del panel clásico). */
  defaultTab?: string;
  /** `?seccion=` de la URL; gana a `defaultTab`. */
  defaultSeccion?: string;
  settings: SettingsResponse;
  webChat: WebChatSettings;
  advanced: Advanced;
  media: MediaSettings;
  catalogo: CatalogoConfig | null;
  bajas: BajasSettings | null;
  waweb: WawebPolitica | null;
  /** Aviso de tratamiento de datos del negocio (HU-CRM-16); la matriz vive en cada agente (HU-CRM-28). */
  datosCliente: {
    puedeEditar: boolean;
    aviso: AvisoDatos | null;
    avisoError?: string;
  };
  /** Tipos de pago del negocio y sus cuentas Wompi (ADR-0220); `null` = no se pudieron leer (la fila no aparece). */
  pagos?: { tipos: TiposDePago; cuentas: PaymentAccount[] } | null;
  /** Quien solo puede ver recibe los formularios sin botones de guardado. */
  puedeEditar?: boolean;
  /** Propietario o admin de plataforma: puede subir y quitar el QR de una cuenta de transferencia. */
  puedeSubirQr?: boolean;
  /** AgentSpec y proveedor es del equipo técnico: solo lo ve el master (CFG-04). */
  esMaster?: boolean;
  /** ¿El plan incluye el nivel Avanzado? `null` si no se pudo leer: decide el 409 de la API. */
  incluyeAvanzado?: boolean | null;
  /** Mensajes fallidos por reintentar; `null` = sin permiso o no se pudo leer. */
  fallidos?: number | null;
  /** Quién cobra los planes recurrentes; `null` = el negocio no vende suscripciones. */
  proveedorSuscripciones?: SubscriptionProviderSettings | null;
  /** Contenido de «Captar leads» y de «Mensajes fallidos» (los arma el servidor); se abren en el cajón. */
  contenidoCaptarLeads?: ReactNode;
  contenidoFallidos?: ReactNode;
  /** ¿Escribe en Automatizaciones? (el master y quien tiene `write`; el resto las ve sin controles). */
  puedeEditarAutomatizaciones?: boolean;
}) {
  const confirm = useConfirm();
  const registro = useRegistroDeCambios();
  // Lo último guardado del formulario de identidad: el resumen se actualiza al guardar, sin recargar.
  const [identidad, setIdentidad] = useState(settings.identity);
  const [cuentasWompi, setCuentasWompi] = useState<PaymentAccount[]>(pagos?.cuentas ?? []);
  const visibles = seccionesVisibles({ waweb: Boolean(waweb && catalogo), agentspec: esMaster }).filter((s) => s.id !== "pagos" || pagos !== null);
  const disponibles = new Set(visibles.map((s) => s.id));
  const extraPorUrl = extraDeUrl(defaultSeccion);
  // Un extra no es una sección: sin esta guarda, `resolverSeccion` caía en Identidad y abría su cajón encima (A-37).
  const pedidaPorUrl = extraPorUrl ? null : defaultSeccion || defaultTab ? resolverSeccion({ seccion: defaultSeccion, tab: defaultTab }, disponibles) : null;
  const [abierta, setAbierta] = useState<SeccionId | null>(pedidaPorUrl);
  const [extra, setExtra] = useState<Extra | null>(extraPorUrl);
  // Si la página se vuelve a pedir con otra sección (un enlace a ?seccion=… estando aquí), se sigue la URL.
  const [pedidaAntes, setPedidaAntes] = useState(pedidaPorUrl);
  if (pedidaPorUrl !== pedidaAntes) {
    setPedidaAntes(pedidaPorUrl);
    setAbierta(pedidaPorUrl);
  }
  const [extraAntes, setExtraAntes] = useState(extraPorUrl);
  if (extraPorUrl !== extraAntes) {
    setExtraAntes(extraPorUrl);
    setExtra(extraPorUrl);
  }

  function abrirDirecto(id: SeccionId) {
    setAbierta(id);
    // Sin `router`: solo se reescribe la URL (compartible y sobrevive a recargar) sin volver a pedir los datos.
    window.history.replaceState(null, "", consultaConSeccion(window.location.search, id));
  }

  /**
   * Cambiar de sección desmonta el formulario. Las cuatro secciones de identidad comparten uno solo,
   * así que entre ellas no se pierde nada; hacia otra sección se pregunta, nombrando lo que se pierde.
   * `forzar` lo usa el salto a un error: la persona ya sabe que hay algo que corregir y conserva lo escrito.
   */
  async function abrir(id: SeccionId, opciones: { forzar?: boolean } = {}) {
    if (id === abierta) return;
    const comparteFormulario = abierta !== null && esSeccionDeIdentidad(abierta) && esSeccionDeIdentidad(id);
    if (!opciones.forzar && abierta !== null && !comparteFormulario && registro.hayCambios()) {
      const titulos = registro.cambios().map(tituloDeRegistro);
      const salir = await confirm({
        title: t("You have unsaved changes"),
        description: titulos.length
          ? t("If you switch sections, you'll lose what you changed in {nombrarTitulos}.", { nombrarTitulos: nombrarTitulos(titulos) })
          : t("If you switch sections, you'll lose what you changed in “{titulo}”.", { titulo: seccionPorId(abierta).titulo }),
        confirmLabel: t("Discard changes"),
        cancelLabel: t("Keep editing"),
        destructive: true,
      });
      if (!salir) return;
    }
    abrirDirecto(id);
  }

  function abrirExtra(id: Extra) {
    setExtra(id);
    window.history.replaceState(null, "", `${window.location.pathname}?seccion=${id}`);
  }

  function cerrarSinPreguntar() {
    setAbierta(null);
    setExtra(null);
    window.history.replaceState(null, "", urlSinSeccion(window.location.search));
  }

  async function cerrar() {
    if (abierta && registro.hayCambios()) {
      const cambios = registro.cambios();
      const titulos = cambios.map(tituloDeRegistro);
      const soloActual = titulos.length === 1 && cambios[0] === abierta;
      const salir = await confirm({
        title: t("You have unsaved changes"),
        // Cuando el único formulario sucio es el que se cierra, el aviso de siempre; si el guardado
        // conjunto alcanzó otras secciones, se nombran para que nadie se lleve una sorpresa.
        description: soloActual
          ? t("If you close “{titulo}”, you'll lose what you changed.", { titulo: seccionPorId(abierta).titulo })
          : titulos.length
            ? t("If you close “{titulo}”, you'll lose what you changed in {nombrarTitulos}.", { titulo: seccionPorId(abierta).titulo, nombrarTitulos: nombrarTitulos(titulos) })
            : t("If you close “{titulo}”, you'll lose what you changed.", { titulo: seccionPorId(abierta).titulo }),
        confirmLabel: t("Discard changes"),
        cancelLabel: t("Keep editing"),
        destructive: true,
      });
      if (!salir) return;
    }
    cerrarSinPreguntar();
  }

  /** El valor actual de cada ajuste, en palabras. */
  function resumen(id: SeccionId): string {
    const seccion = seccionPorId(id);
    const valoresIdentidad = identidad as unknown as Record<string, unknown>;
    if (seccion.gruposIdentidad) {
      // La fila de Identidad se lee con lo que importa: nombre + moneda; el estado va en su badge.
      if (id === "identidad") {
        const nombre = identidad.assistant_name.trim() || t("Unnamed");
        return `${nombre} · ${identidad.currency}`;
      }
      return resumenDeGrupos(catalogo, seccion.gruposIdentidad, valoresIdentidad) || seccion.descripcion;
    }
    switch (id) {
      case "datos-cliente":
        return datosCliente.aviso?.activo ? t("data notice on") : t("data notice off");
      case "pagos":
        return pagos ? `${resumenDePagos(pagos.tipos.items)} · ${usoEnPalabras(pagos.tipos.uso)}` : seccion.descripcion;
      case "memoria":
        return memoriaEnPalabras(settings.memory);
      case "cerebro":
        return cerebroEnPalabras(settings.brain);
      case "chat-web": {
        const sitios = webChat.allowed_origins.length;
        return webChat.enabled ? (sitios === 1 ? t("Active on 1 site") : t("Active on {sitios} sites", { sitios })) : t("Off||apagado");
      }
      case "multimedia":
        return [media.audio.enabled ? t("Transcribes voice notes") : t("Doesn't listen to voice notes"), media.vision.enabled ? t("looks at images") : t("doesn't look at images")].join(" · ");
      case "whatsapp-web":
        return t("SolversHub team policy");
      case "agentspec": {
        const { llm_provider, llm_model, has_api_key } = advanced.llm;
        if (!llm_provider) return t("SolversHub AI");
        return [llm_provider, llm_model].filter(Boolean).join(" · ") + (has_api_key ? ` · ${t("own key")}` : "");
      }
      case "accesibilidad":
        return t("Keyboard shortcuts, in this browser only");
      default:
        return seccion.descripcion;
    }
  }

  const grupos = GRUPOS_MENU.map((g) => ({ ...g, secciones: visibles.filter((s) => s.grupo === g.id) })).filter((g) => g.secciones.length > 0);
  const actual = abierta ? seccionPorId(abierta) : null;
  const esIdentidad = abierta !== null && SECCIONES_DE_IDENTIDAD.includes(abierta);
  const fila = "flex min-h-14 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

  return (
    <CambiosSinGuardarProvider registro={registro}>
      <div className="flex max-w-4xl flex-col gap-6">
        {grupos.map((g) => (
          <section key={g.id} aria-labelledby={`grupo-${g.id}`} className="flex flex-col gap-2">
            <h2 id={`grupo-${g.id}`} className="px-1 text-xs font-medium tracking-[0.06em] text-text-soft uppercase">
              {g.titulo}
            </h2>
            {g.nota && <p className="px-1 text-xs text-text-soft">{g.nota}</p>}
            <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
              {g.secciones.map((s) => (
                <li key={s.id} className="border-b border-border-soft last:border-b-0">
                  <button type="button" onClick={() => void abrir(s.id)} className={fila} aria-haspopup="dialog">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                      <span className="shrink-0 text-sm font-medium text-headline sm:w-48">{s.titulo}</span>
                      <span className="min-w-0 text-sm text-body max-sm:text-xs max-sm:text-text-soft">{resumen(s.id)}</span>
                    </span>
                    {s.id === "identidad" && identidad.bot_paused && <Badge variant="warning">{t("Paused||pausado")}</Badge>}
                    <ChevronRight aria-hidden className="ml-auto h-4 w-4 shrink-0 text-text-soft" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section aria-labelledby="grupo-habilidades" className="flex flex-col gap-2">
          <h2 id="grupo-habilidades" className="px-1 text-xs font-medium tracking-[0.06em] text-text-soft uppercase">
            {t("Skills")}
          </h2>
          {proveedorSuscripciones && <SubscriptionProviderCard settings={proveedorSuscripciones} />}
          <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
            <li className="border-b border-border-soft last:border-b-0">
              <button type="button" onClick={() => abrirExtra("captar-leads")} className={fila} aria-haspopup="dialog">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                  <span className="shrink-0 text-sm font-medium text-headline sm:w-48">{t("Lead capture")}</span>
                  <span className="min-w-0 text-sm text-body max-sm:text-xs max-sm:text-text-soft">{t("Your page's form and follow-up notices")}</span>
                </span>
                <ChevronRight aria-hidden className="ml-auto h-4 w-4 shrink-0 text-text-soft" />
              </button>
            </li>
            {fallidos !== null && (
              <li className="border-b border-border-soft last:border-b-0">
                <button type="button" onClick={() => abrirExtra("mensajes-fallidos")} className={fila} aria-haspopup="dialog">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                    <span className="shrink-0 text-sm font-medium text-headline sm:w-48">{t("Failed messages")}</span>
                    <span className="min-w-0 text-sm text-body max-sm:text-xs max-sm:text-text-soft">
                      {fallidos === 0 ? t("Everything arrived") : fallidos === 1 ? t("1 to retry") : t("{fallidos} to retry", { fallidos })}
                    </span>
                  </span>
                  {fallidos > 0 && <Badge variant="warning">{fallidos}</Badge>}
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-text-soft" />
                </button>
              </li>
            )}
          </ul>
        </section>

        {/* HU-CFG-19: las automatizaciones generales (memoria y avisos) se abren en un cajón, como lo demás. Las de
            cada módulo viven en los ajustes de ese módulo. Sin automatizaciones visibles, la fila no aparece. */}
        <AutomatizacionesDelAjuste
          ajuste="plataforma"
          titulo={t("Automations")}
          puedeEditar={puedeEditarAutomatizaciones}
          abiertaAlInicio={defaultSeccion === "automatizaciones"}
        />
      </div>

      <Sheet open={extra !== null} onOpenChange={(o) => !o && cerrarSinPreguntar()}>
        {extra && (
          <SheetContent title={EXTRAS[extra].titulo} description={EXTRAS[extra].descripcion} className="sm:max-w-2xl">
            <div className="flex flex-col gap-6">{extra === "captar-leads" ? contenidoCaptarLeads : contenidoFallidos}</div>
          </SheetContent>
        )}
      </Sheet>

      <Sheet open={abierta !== null} onOpenChange={(o) => !o && void cerrar()}>
        {actual && (
          <SheetContent title={actual.titulo} description={actual.descripcion} className="sm:max-w-2xl">
            <div className="flex flex-col gap-6">
              {actual.grupo === "avanzado" && actual.id !== "accesibilidad" && (
                <p role="note" className="text-xs text-text-soft">
                  {t("You usually don't need to touch this: the defaults work for most businesses.")}
                </p>
              )}
              {/* Las secciones de identidad comparten el formulario: sigue montado al pasar de una a otra. */}
              {esIdentidad && abierta && (
                <IdentityForm
                  identity={identidad}
                  catalogo={catalogo}
                  seccion={abierta}
                  puedeEditar={puedeEditar}
                  irASeccion={(id) => void abrir(id, { forzar: true })}
                  onGuardado={(nueva) => {
                    setIdentidad(nueva);
                    cerrarSinPreguntar();
                  }}
                />
              )}
              {abierta === "identidad" && bajas && <BajasCard bajas={bajas} catalogo={catalogo} puedeEditar={puedeEditar} />}
              {abierta === "whatsapp-web" && waweb && catalogo && <WawebCard politica={waweb} catalogo={catalogo} />}
              {abierta === "cerebro" && <BrainForm brain={settings.brain} catalogo={catalogo} puedeEditar={puedeEditar} incluyeAvanzado={incluyeAvanzado} onGuardado={cerrarSinPreguntar} />}
              {abierta === "memoria" && <MemoryForm memory={settings.memory} catalogo={catalogo} puedeEditar={puedeEditar} onGuardado={cerrarSinPreguntar} />}
              {abierta === "datos-cliente" && (
                <>
                  <p className="text-sm text-text-soft">
                    {t("Which data each agent asks for in its operations is set in that agent's editor, in the “Customer details” step.")}
                  </p>
                  <AvisoDatosCard aviso={datosCliente.aviso} error={datosCliente.avisoError} puedeEditar={datosCliente.puedeEditar} />
                </>
              )}
              {abierta === "pagos" && pagos && (
                <>
                  <TiposDePagoDelNegocio inicial={pagos.tipos} cuentas={cuentasWompi} puedeEditar={puedeEditar} puedeSubirQr={puedeSubirQr} />
                  <section aria-labelledby="cuentas-wompi" className="flex flex-col gap-3">
                    <h3 id="cuentas-wompi" className="font-display text-sh-block text-headline">
                      {t("Wompi accounts")}
                    </h3>
                    <p className="text-sm text-text-soft">{t("The keys for each online payment account. An online payment type charges with one of them.")}</p>
                    <CuentasWompi inicial={cuentasWompi} puedeEditar={puedeEditar} onCambio={setCuentasWompi} />
                  </section>
                </>
              )}
              {abierta === "chat-web" && <WebChatForm webChat={webChat} catalogo={catalogo} puedeEditar={puedeEditar} />}
              {abierta === "multimedia" && <MultimediaForm media={media} puedeEditar={puedeEditar} />}
              {abierta === "agentspec" && <AdvancedPanel advanced={advanced} puedeEditar={puedeEditar} />}
              {abierta === "accesibilidad" && <AccesibilidadPanel />}
            </div>
          </SheetContent>
        )}
      </Sheet>
    </CambiosSinGuardarProvider>
  );
}
