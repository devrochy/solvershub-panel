"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import { AsistenteDeConfiguracion } from "@/app/(app)/settings/_components/asistente-de-configuracion";
import { CampoOpcion } from "@/app/(app)/settings/_components/campo-opcion";
import { VozYEstilo } from "@/app/(app)/settings/_components/voz-y-estilo";
import { EstadoDelAsistente } from "@/app/(app)/settings/_components/estado-del-asistente";
import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/settings/_components/solo-lectura";
import { VistaPreviaIdentidad } from "@/app/(app)/settings/_components/vista-previa-identidad";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { CatalogoConfig, IdentitySettings, OpcionConfig, PropuestaAsistente } from "@/lib/api/types";
import { ayudaFueraDeHorario, cuerpoIdentidad } from "@/lib/asistente";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { conCambiosAplicados, guionDe } from "@/lib/configuracion-asistente";
import { valorEnPalabras } from "@/lib/configuracion-resumen";
import {
  ayudaDeOpcion,
  GRUPOS_IDENTIDAD,
  erroresDeRango,
  indexarCatalogo,
  opcionesDelGrupo,
} from "@/lib/catalogo-config";
import {
  igualProfundo,
  seccionDeClave,
  seccionesConErrores,
  seccionesDeClaves,
  seccionPorId,
  SECCIONES_DE_IDENTIDAD,
  type SeccionId,
} from "@/lib/configuracion-secciones";
import { usePendientes } from "@/lib/frases-pendientes";
import { erroresDeFranjas } from "@/lib/horario-atencion";
import { toast } from "@/lib/toast-store";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

const AYUDA_MONEDA = () => t("Only changes how amounts are shown in the panel; charges use each skill's currency.");

/** Claves que arman cada zona de Identidad (SPEC-37 mantiene las claves; la zona es de producto). */
const CLAVES_PRESENTACION = ["assistant_name", "business_description"];
const CLAVES_DATOS = ["language", "currency", "timezone"];
const CLAVE_PAUSA = "bot_paused";

function nombrarSecciones(titulos: string[]): string {
  if (titulos.length === 1) return titulos[0];
  if (titulos.length === 2) return `${titulos[0]} y ${titulos[1]}`;
  return `${titulos.slice(0, -1).join(", ")} y ${titulos[titulos.length - 1]}`;
}

/**
 * Formulario de Identidad y de las secciones que comparten su formulario (Horario, Voz y Calidad),
 * pintado desde el catálogo de opciones (SPEC-37, ADR-0166): etiquetas, ayudas, valores y rangos los
 * sirve el backend. Responsabilidad: editar y guardar. El resultado va en un aviso del kit (HU-UI-02)
 * y los errores de validación se marcan junto a cada campo.
 *
 * Se reparte en varias secciones del menú: el shell lo mantiene montado mientras se cambia entre
 * ellas, así lo escrito en una no se pierde al pasar a otra. `seccion` decide qué zonas se pintan. El
 * PUT del backend es completo, pero cada sección guarda solo lo suyo: el resto del cuerpo sale de lo
 * último guardado y lo editado en otras secciones queda pendiente.
 */
export function IdentityForm({
  identity,
  catalogo,
  seccion,
  puedeEditar = true,
  irASeccion,
  onGuardado,
}: {
  identity: IdentitySettings;
  catalogo: CatalogoConfig | null;
  /** Sección del menú que se está viendo; decide las zonas del catálogo que se pintan. */
  seccion: SeccionId;
  puedeEditar?: boolean;
  /** Para llevar a la persona a la sección donde está un error de validación. */
  irASeccion?: (id: SeccionId) => void;
  /** Tras guardar bien (el cajón se cierra y el resumen muestra el valor nuevo). */
  onGuardado?: (identity: IdentitySettings) => void;
}) {
  const [values, setValues] = useState(identity);
  // Lo último guardado: la comparación con `values` dice si hay cambios sin guardar.
  const [guardado, setGuardado] = useState(identity);
  const [errores, setErrores] = useState<Record<string, string>>({});
  // Algunos controles (el horario, el texto sin agregar de las listas) guardan su propio texto: al cambiar
  // los valores desde fuera —descartar o aplicar el asistente— se vuelven a montar para que lo muestren.
  const [version, setVersion] = useState(0);
  const { run, pending } = useAction();
  const pendientes = usePendientes();

  const indice = indexarCatalogo(catalogo);
  const valores = values as unknown as Record<string, unknown>;
  const guardadoValores = guardado as unknown as Record<string, unknown>;
  const clavesCambiadas = Object.keys(valores).filter(
    (clave) => !igualProfundo(valores[clave], guardadoValores[clave]),
  );
  const seccionesCambiadas = catalogo
    ? seccionesDeClaves(clavesCambiadas, (clave) => indice.get(clave)?.grupo)
    : [];
  const sucio = seccionesCambiadas.length > 0;
  // Identidad, Horario, Voz y Calidad comparten formulario; el registro del shell necesita los ids
  // reales para nombrarlas en el aviso de cierre y no confundirlas con «Identidad».
  useAvisarCambios(seccionesCambiadas, sucio);

  const seccionesConError = catalogo
    ? seccionesDeClaves(Object.keys(errores), (clave) => indice.get(clave)?.grupo)
    : [];

  if (!catalogo) {
    return (
      <p role="alert" className="text-status-danger-fg">
        {t("Couldn't load the catalog of identity options. Reload the page; if it keeps happening, let us know.")}
      </p>
    );
  }

  // El asistente por preguntas (HU-CFG-11) solo aparece si el catálogo trae su guion para esta sección y
  // la persona puede editar: un catálogo anterior no lo trae y la sección queda como siempre.
  const guion = puedeEditar ? guionDe(catalogo, seccion) : null;
  const grupos = seccionPorId(seccion).gruposIdentidad ?? [];
  const sucioAqui = seccionesCambiadas.includes(seccion);
  /** Las claves de esta sección: solo ellas se validan y se guardan desde aquí. */
  const esDeAqui = (clave: string) => seccionDeClave(clave, indice.get(clave)?.grupo) === seccion;
  const deEstaSeccion = (origen: IdentitySettings): Partial<IdentitySettings> =>
    Object.fromEntries(Object.entries(origen).filter(([clave]) => esDeAqui(clave))) as Partial<IdentitySettings>;
  const opcionesDe = (grupo: OpcionConfig["grupo"]) => opcionesDelGrupo(catalogo, grupo, valores);

  const presentacion = opcionesDe("identidad").filter((o) => CLAVES_PRESENTACION.includes(o.clave));
  const datosDelNegocio = opcionesDe("identidad").filter((o) => CLAVES_DATOS.includes(o.clave));
  const idioma = datosDelNegocio.find((o) => o.clave === "language");
  const moneda = datosDelNegocio.find((o) => o.clave === "currency");
  const zonaHoraria = datosDelNegocio.find((o) => o.clave === "timezone");
  const sobrantes = opcionesDe("identidad").filter(
    (o) => !CLAVES_PRESENTACION.includes(o.clave) && !CLAVES_DATOS.includes(o.clave) && o.clave !== CLAVE_PAUSA && o.clave !== "brand_voice",
  );
  const vozDeMarca = indice.get("brand_voice");

  const etiquetaDe = (clave: string): string => {
    const opcion = indice.get(clave);
    return opcion ? valorEnPalabras(opcion, valores[clave]) : String(valores[clave] ?? "");
  };

  /** Vuelve a lo último guardado: el asistente parte de lo guardado, no de lo editado sin guardar. */
  const descartarCambios = () => {
    setValues((prev) => ({ ...prev, ...deEstaSeccion(guardado) }) as IdentitySettings);
    setErrores({});
    pendientes.descartar();
    setVersion((v) => v + 1);
  };
  /** El servidor aplicó la propuesta del asistente: el formulario ya muestra el resultado, sin cambios pendientes. */
  const reflejarAplicado = (propuesta: PropuestaAsistente) => {
    setValues((prev) => conCambiosAplicados(prev, propuesta.cambios));
    setGuardado((prev) => conCambiosAplicados(prev, propuesta.cambios));
    setErrores({});
    setVersion((v) => v + 1);
  };
  const cambiar = (clave: string, valor: unknown) => {
    setValues((prev) => ({ ...prev, [clave]: valor }) as IdentitySettings);
    setErrores((prev) => {
      if (!(clave in prev)) return prev;
      const { [clave]: _quitado, ...resto } = prev; // eslint-disable-line @typescript-eslint/no-unused-vars
      return resto;
    });
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    // El texto escrito en una lista y no agregado se suma antes de validar y de guardar.
    const pendiente = pendientes.completar((clave) => (Array.isArray(valores[clave]) ? (valores[clave] as string[]) : undefined));
    const completos = { ...values, ...pendiente.listas } as IdentitySettings;
    // Solo se valida y se guarda lo de esta sección; el resto del cuerpo es lo último guardado.
    const propios = deEstaSeccion(completos);
    const aGuardar = { ...guardado, ...propios } as IdentitySettings;
    const locales = {
      ...erroresDeRango(catalogo!, propios as Record<string, unknown>),
      ...Object.fromEntries(Object.entries(pendiente.errores).filter(([clave]) => esDeAqui(clave))),
    };
    // El editor de horario marca el día; aquí solo se bloquea el guardado y se enruta al campo.
    const erroresHorario = "business_ranges" in propios ? erroresDeFranjas(aGuardar.business_ranges) : [];
    const todos = {
      ...locales,
      ...(erroresHorario.length > 0 ? { business_ranges: erroresHorario[0].message } : {}),
    };
    setErrores(locales);
    if (Object.keys(todos).length > 0) {
      avisarErrores(todos);
      return;
    }
    setValues(completos);
    pendiente.limpiar();
    const ok = await run(async () => {
      const res = await fetch("/api/settings/identity", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // Una sola zona en la UI: el horario de atención usa la del negocio.
        body: JSON.stringify(cuerpoIdentidad(aGuardar, identity)),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (!res.ok) {
        setErrores(json.fields ?? {});
        return {
          ok: false,
          status: res.status,
          error: json.fields ? textoDeErrores(json.fields) : (json.error ?? t("Couldn't save the changes.")),
        };
      }
      setGuardado(aGuardar);
      return { ok: true, success: t("Changes saved.") };
    });
    if (ok) onGuardado?.(aGuardar);
  }

  /** «Revisa los campos marcados», nombrando la sección si el error está en una que no se ve. */
  function textoDeErrores(campos: Record<string, string>): string {
    const fuera = seccionesConErrores(Object.keys(campos), (clave) => indice.get(clave)?.grupo).filter((id) => id !== seccion);
    const visibles = Object.keys(campos).some(
      (clave) => seccionDeClave(clave, indice.get(clave)?.grupo) === seccion,
    );
    if (fuera.length === 0) return t("Check the highlighted fields before saving.");
    const nombres = fuera.map((id) => `«${seccionPorId(id).titulo}»`).join(", ");
    return visibles
      ? t("Check the fields marked here and in {nombres} before saving.", { nombres })
      : t("Check the fields marked in {nombres} before saving.", { nombres });
  }

  function avisarErrores(campos: Record<string, string>) {
    toast.error(textoDeErrores(campos));
    // Si el error está solo en otra sección, se lleva a la persona hasta allí.
    const fuera = seccionesConErrores(Object.keys(campos), (clave) => indice.get(clave)?.grupo);
    if (fuera.length > 0 && !fuera.includes(seccion)) irASeccion?.(fuera[0]);
  }

  const ayudaExtra = (opcion: OpcionConfig): string | undefined =>
    opcion.clave === "out_of_hours_message"
      ? ayudaFueraDeHorario(
          values.out_of_hours_message,
          identity.out_of_hours_default_message,
          values.business_ranges.length > 0,
        )
      : opcion.clave === "currency"
        ? `${ayudaDeOpcion(opcion)} ${AYUDA_MONEDA()}`
        : undefined;

  const campo = (opcion: OpcionConfig) => (
    <CampoOpcion
      key={opcion.clave}
      opcion={opcion}
      valores={valores}
      onChange={cambiar}
      error={errores[opcion.clave]}
      onPendiente={pendientes.registrar(opcion.clave)}
      etiquetaDe={(clave) => indice.get(clave)?.etiqueta}
      ayudaExtra={ayudaExtra(opcion)}
    />
  );

  const titulosConError = SECCIONES_DE_IDENTIDAD.filter((id) => seccionesConError.includes(id)).map(
    (id) => seccionPorId(id).titulo,
  );
  const textoEstado =
    titulosConError.length > 0
      ? t("There's a field to check in {nombrarSecciones}", { nombrarSecciones: nombrarSecciones(titulosConError) })
      : sucioAqui
        ? t("Unsaved changes")
        : t("All saved");

  return (
    <>
      {guion && (
        <AsistenteDeConfiguracion
          key={guion.seccion}
          guion={guion}
          catalogo={catalogo}
          hayCambiosSinGuardar={sucioAqui}
          onDescartar={descartarCambios}
          onAplicado={reflejarAplicado}
        />
      )}
      <Card>
        <CardContent className="flex flex-col gap-5 pt-5">
          {seccion === "identidad" && (
            <VistaPreviaIdentidad
              nombre={values.assistant_name}
              descripcion={values.business_description}
              idioma={etiquetaDe("language")}
              moneda={values.currency}
              zona={etiquetaDe("timezone")}
              pausado={values.bot_paused === true}
              puedeEditar={puedeEditar}
              onReactivar={() => cambiar("bot_paused", false)}
            />
          )}

          {/* noValidate: los errores salen en español junto a cada campo, no en la burbuja del navegador. */}
          <form key={version} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
            <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-8">
              {seccion === "identidad" ? (
                <>
                  <section aria-labelledby="zona-presentacion" className="flex flex-col gap-4">
                    <div>
                      <h3 id="zona-presentacion" className="text-sm font-semibold text-headline">
                        {t("How it introduces itself")}
                      </h3>
                      <p className="text-sh-label text-text-soft">
                        {t("What the customer sees and feels in the first message.")}
                      </p>
                    </div>
                    <div className="flex flex-col gap-4">{presentacion.map(campo)}</div>
                  </section>

                  <section aria-labelledby="zona-datos" className="flex flex-col gap-4 border-t border-border-soft pt-6">
                    <div>
                      <h3 id="zona-datos" className="text-sm font-semibold text-headline">
                        {t("Business details")}
                      </h3>
                      <p className="text-sh-label text-text-soft">
                        {t("Used in amounts, dates and times. They don't change how the assistant talks.")}
                      </p>
                    </div>

                    {idioma && (
                      <div className="flex flex-col gap-1 rounded-lg border border-border-soft bg-surface-2 px-3 py-2.5">
                        <span className="text-sh-label font-medium text-body">{idioma.etiqueta}</span>
                        <span className="text-sm text-headline">{etiquetaDe("language")}</span>
                        <span className="text-sh-label text-text-soft">
                          {tr("This is set when the business is created. <0>Write to us</0> if you need to change it.", {}, [(dentro) => <Link
                            href="/help/06-solucion-de-problemas/04-soporte-y-tickets"
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-2"
                          >{dentro}</Link>])}
                        </span>
                      </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-2">
                      {moneda && campo(moneda)}
                      {zonaHoraria && campo(zonaHoraria)}
                    </div>
                  </section>

                  <section aria-labelledby="zona-estado" className="border-t border-border-soft pt-6">
                    <EstadoDelAsistente
                      pausado={values.bot_paused === true}
                      puedeEditar={puedeEditar}
                      onChange={(pausado) => cambiar("bot_paused", pausado)}
                    />
                  </section>

                  {sobrantes.length > 0 && (
                    <section aria-labelledby="zona-otros" className="flex flex-col gap-4 border-t border-border-soft pt-6">
                      <h3 id="zona-otros" className="text-sm font-semibold text-headline">
                        {t("Other settings")}
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2">{sobrantes.map(campo)}</div>
                    </section>
                  )}
                </>
              ) : (
                <>
                  {seccion === "voz" && vozDeMarca && (
                    <section aria-labelledby="zona-voz-marca" className="flex flex-col gap-4">
                      <div>
                        <h3 id="zona-voz-marca" className="text-sm font-semibold text-headline">
                          {t("Your brand voice")}
                        </h3>
                        <p className="text-sh-label text-text-soft">
                          {t("Guides the style of every reply. It's used on every turn once it's written.")}
                        </p>
                        </div>
                      {identity.brand_voice_warning && !String(valores.brand_voice ?? "").trim() && (
                        <p
                          role="status"
                          className="rounded-md border border-status-warning-border bg-status-warning-bg px-2.5 py-2 text-sh-label text-status-warning-fg"
                        >
                          {t("No brand voice: the assistant will use only the tone and personality below.")}
                        </p>
                      )}
                      {campo(vozDeMarca)}
                    </section>
                  )}

                  {seccion === "voz" ? (
                    <VozYEstilo
                      identity={identity}
                      catalogo={catalogo}
                      valores={valores}
                      cambiar={cambiar}
                      irASeccion={irASeccion}
                    />
                  ) : (
                    grupos.map((id) => {
                      const grupo = GRUPOS_IDENTIDAD.find((g) => g.id === id);
                      if (!grupo) return null;
                      const opciones = opcionesDe(id);
                      if (opciones.length === 0) return null;
                      return (
                        <section
                          key={grupo.id}
                          aria-labelledby={`grupo-${grupo.id}`}
                          className={id === "respuesta" ? "flex flex-col gap-4 border-t border-border-soft pt-6" : "flex flex-col gap-4"}
                        >
                          <div>
                            <h3 id={`grupo-${grupo.id}`} className="text-sm font-semibold text-headline">
                              {grupo.titulo}
                            </h3>
                            <p className="text-sh-label text-text-soft">{grupo.descripcion}</p>
                          </div>
                          <div className="grid gap-4 md:grid-cols-2">
                            {opciones.map((opcion) => (
                              <div
                                key={opcion.clave}
                                className={
                                  ["texto_largo", "lista_de_textos", "franjas", "elegir_varias", "booleano"].includes(opcion.tipo) ||
                                  ["persona_tone", "persona_warmth"].includes(opcion.clave)
                                    ? "md:col-span-2"
                                    : undefined
                                }
                              >
                                {campo(opcion)}
                              </div>
                            ))}
                          </div>
                        </section>
                      );
                    })
                  )}
                </>
              )}
            </ControlesEditables>

            {puedeEditar ? (
              <div className="sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-border-soft bg-surface px-5 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p
                    role="status"
                    aria-live="polite"
                    className={
                      titulosConError.length > 0
                        ? "flex min-w-0 items-center gap-1.5 text-sh-label text-status-danger-fg"
                        : sucioAqui
                          ? "flex min-w-0 items-center gap-1.5 text-sh-label text-link"
                          : "flex min-w-0 items-center gap-1.5 text-sh-label text-text-soft"
                    }
                  >
                    <span
                      aria-hidden
                      className={
                        titulosConError.length > 0
                          ? "h-1.5 w-1.5 shrink-0 rounded-full bg-status-danger-fg"
                          : sucioAqui
                            ? "h-1.5 w-1.5 shrink-0 rounded-full bg-link"
                            : "h-1.5 w-1.5 shrink-0 rounded-full bg-status-success-fg"
                      }
                    />
                    {textoEstado}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={descartarCambios}
                      disabled={!sucioAqui || pending}
                      className="w-full sm:w-auto"
                    >
                      {t("Discard")}
                    </Button>
                    <Button type="submit" variant="accent" loading={pending} className="w-full sm:w-auto">
                      {t("Save changes")}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <AvisoSoloLectura />
            )}
          </form>
        </CardContent>
      </Card>
    </>
  );
}
