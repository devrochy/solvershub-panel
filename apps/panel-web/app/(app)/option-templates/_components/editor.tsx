"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Eye, Plus } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenuExternalLinkItem, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Switch } from "@/components/ui/switch";
import type {
  HealthConnectionMeta,
  OpcionesAccionDelCatalogo,
  OpcionesDefinicion,
  OpcionesHallazgo,
  OpcionesOpcion,
  OpcionesPlantilla,
  OpcionesVariable,
  OpcionesVistaPrevia,
} from "@/lib/api/types";
import { estadoPlantillaOpcionesLabel } from "@/lib/labels";
import {
  MAX_CUERPO,
  MAX_OPCIONES,
  MAX_PIE,
  MAX_TTL_HORAS,
  agruparHallazgos,
  contar,
  definicionVacia,
  esBanderaApagada,
  esSinCambios,
  hayErrores,
  moverOpcion,
  opcionNueva,
  sePuedePublicar,
  sincronizarVariables,
} from "@/lib/plantillas-opciones";
import { opcionesApi } from "@/lib/plantillas-opciones-cliente";
import { nombreEnMeta } from "@/lib/plantillas-opciones-meta";
import { toast } from "@/lib/toast-store";
import { cn } from "@/lib/utils";

import { EnviarPrueba } from "./enviar-prueba";
import { MensajesDeCampo } from "./mensajes-de-campo";
import { SinBandera } from "./sin-bandera";
import { TarjetaOpcion } from "./tarjeta-opcion";
import { VersionesYMeta } from "./meta/versiones-y-meta";
import { TextoConChips } from "./texto-con-chips";
import { VistaPreviaTelefono } from "./vista-previa-telefono";
import { t, tr } from "@/lib/i18n";

const firma = (nombre: string, def: OpcionesDefinicion) => JSON.stringify({ nombre, def });

type Ocupado = null | "guardando" | "publicando" | "retirando" | "eliminando";

const esAborto = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/**
 * Editor de una plantilla con opciones (HU-OPC-06): cuerpo y pie con variables, opciones reordenables con su
 * acción y su formulario de argumentos, y una vista previa viva. Valida en vivo con `POST /validar`: los
 * hallazgos salen junto al campo de su `path` y mientras haya errores no se puede publicar.
 *
 * Rediseño A (PLA-01 a PLA-04): Publicar es la acción principal y lo demás va en «Más acciones»; las opciones
 * se pliegan y se abren de a una; la vista previa queda fija al lado (en el celular, «Ver cómo queda»); la
 * clave y los nombres en Meta quedan en «Avanzado».
 */
export function EditorDePlantilla({
  inicial,
  acciones,
  variables,
  conexiones = [],
  puedeEscribir,
  enlaceActivar,
}: {
  inicial: OpcionesPlantilla;
  acciones: OpcionesAccionDelCatalogo[];
  variables: OpcionesVariable[];
  /** Conexiones de Meta del negocio (`GET /admin/meta/health`): las que ofrece «Publicar en Meta». */
  conexiones?: HealthConnectionMeta[];
  puedeEscribir: boolean;
  /** Enlace al interruptor del negocio, solo para el master: se ofrece si la función no está activada. */
  enlaceActivar?: string | null;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const clave = inicial.clave;

  const [plantilla, setPlantilla] = useState(inicial);
  const [nombre, setNombre] = useState(inicial.nombre);
  const [def, setDef] = useState<OpcionesDefinicion>(() =>
    sincronizarVariables(inicial.borrador ?? inicial.definicion_vigente ?? definicionVacia()),
  );
  const [guardada, setGuardada] = useState(() => firma(inicial.nombre, def));
  const [ocupado, setOcupado] = useState<Ocupado>(null);
  const [banderaApagada, setBanderaApagada] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(() => def.opciones[0]?.id ?? null);
  const [probando, setProbando] = useState(false);
  const [verVista, setVerVista] = useState(false);
  const [avanzado, setAvanzado] = useState(false);

  // Validación y vista previa en vivo.
  const [hallazgos, setHallazgos] = useState<OpcionesHallazgo[]>([]);
  const [validada, setValidada] = useState<{ def: OpcionesDefinicion; fallo: boolean } | null>(null);
  const [vista, setVista] = useState<OpcionesVistaPrevia | null>(null);
  const [vistaVieja, setVistaVieja] = useState(false);
  const [cargandoVista, setCargandoVista] = useState(false);
  const primera = useRef(true);

  // Errores de campos JSON que todavía no son JSON válido: no se publica con ellos.
  const [erroresLocales, setErroresLocales] = useState<Record<string, string>>({});
  const reportarError = useCallback((k: string, mensaje: string | null) => {
    setErroresLocales((prev) => {
      if (mensaje === null) {
        if (!(k in prev)) return prev;
        const siguiente = { ...prev };
        delete siguiente[k];
        return siguiente;
      }
      return prev[k] === mensaje ? prev : { ...prev, [k]: mensaje };
    });
  }, []);

  const dirty = firma(nombre, def) !== guardada;
  const validando = validada?.def !== def;

  useEffect(() => {
    const control = new AbortController();
    const espera = setTimeout(
      async () => {
        try {
          setCargandoVista(true);
          const v = await opcionesApi.validar(def, control.signal);
          if (!v.ok) {
            if (esBanderaApagada(v)) setBanderaApagada(true);
            setValidada({ def, fallo: true });
            return;
          }
          setHallazgos(v.data.hallazgos);
          setValidada({ def, fallo: false });
          if (!v.data.valida) {
            setVistaVieja(true);
            return;
          }
          const p = await opcionesApi.vistaPrevia(def, control.signal);
          if (p.ok) {
            setVista(p.data);
            setVistaVieja(false);
          } else {
            setVistaVieja(true);
          }
        } catch (e) {
          if (!esAborto(e)) throw e;
        } finally {
          if (!control.signal.aborted) setCargandoVista(false);
        }
      },
      primera.current ? 0 : 450,
    );
    primera.current = false;
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [def]);

  useEffect(() => {
    if (!dirty) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, [dirty]);

  const cambiarDef = (cambio: (d: OpcionesDefinicion) => OpcionesDefinicion) => setDef((prev) => sincronizarVariables(cambio(prev)));
  const cambiarOpcion = (i: number, opcion: OpcionesOpcion) =>
    cambiarDef((d) => ({ ...d, opciones: d.opciones.map((o, j) => (j === i ? opcion : o)) }));

  const grupos = agruparHallazgos(hallazgos);
  const errores = hayErrores(hallazgos);
  const hayErroresLocales = Object.keys(erroresLocales).length > 0;
  const valida = !validando && validada?.fallo === false;

  const hayAlgoQuePublicar = dirty || sePuedePublicar(plantilla);
  const motivoNoPublicar = !puedeEscribir
    ? null
    : validando
      ? t("Checking the draft…")
      : validada?.fallo
        ? t("Couldn't check the draft. Try again.")
        : errores
          ? t("Fix the marked errors to publish.")
          : hayErroresLocales
            ? t("Some JSON fields have errors: fix them to publish.")
            : !hayAlgoQuePublicar
              ? t("Already published with no changes.")
              : null;

  async function recargar() {
    const res = await opcionesApi.obtener(clave);
    if (res.ok) setPlantilla(res.data);
  }

  async function guardar(silencioso = false): Promise<boolean> {
    const n = nombre;
    const d = def;
    setOcupado("guardando");
    const res = await opcionesApi.guardarBorrador(clave, { nombre: n.trim(), definicion: d });
    setOcupado(null);
    if (!res.ok) {
      if (esBanderaApagada(res)) setBanderaApagada(true);
      if (res.hallazgos.length > 0) setHallazgos(res.hallazgos);
      toast.error(res.mensaje);
      return false;
    }
    setPlantilla(res.data);
    setGuardada(firma(n, d));
    if (!silencioso) toast.success(t("Draft saved."));
    return true;
  }

  async function publicar() {
    if (dirty && !(await guardar(true))) return;
    setOcupado("publicando");
    const res = await opcionesApi.publicar(clave);
    setOcupado(null);
    if (res.ok) {
      toast.success(t("Version {version_n} published as an interactive message.", { version_n: res.data.version_n }));
      await recargar();
      return;
    }
    if (esSinCambios(res)) {
      // No es un fallo: el borrador es igual a lo que ya está publicado.
      toast.success(t("Already published: the draft is the same as the live version."));
      await recargar();
      return;
    }
    if (esBanderaApagada(res)) setBanderaApagada(true);
    if (res.hallazgos.length > 0) setHallazgos(res.hallazgos);
    toast.error(res.mensaje);
  }

  async function retirar() {
    const ok = await confirmar({
      title: t("Retire this template?"),
      description:
        t("It will stop being sent. Messages your customers already received will still show the buttons, but tapping them will reply “no longer available”. You can publish it again later."),
      confirmLabel: t("Retire template"),
    });
    if (!ok) return;
    setOcupado("retirando");
    const res = await opcionesApi.retirar(clave);
    setOcupado(null);
    if (!res.ok) {
      toast.error(res.mensaje);
      return;
    }
    setPlantilla(res.data);
    toast.success(t("Template retired."));
  }

  async function eliminar() {
    const ok = await confirmar({
      title: t("Delete this template?"),
      description: t("It's deleted along with its draft and its key is freed. This can't be undone."),
      confirmLabel: t("Delete template"),
    });
    if (!ok) return;
    setOcupado("eliminando");
    const res = await opcionesApi.eliminar(clave);
    setOcupado(null);
    if (!res.ok) {
      toast.error(res.mensaje);
      return;
    }
    setGuardada(firma(nombre, def));
    toast.success(t("Template deleted."));
    router.push("/option-templates");
  }

  if (banderaApagada) return <SinBandera enlaceActivar={enlaceActivar} />;

  const sinPublicar = plantilla.estado === "published" && plantilla.tiene_borrador_sin_publicar;
  const titulo = nombre.trim() || clave;
  const deshabilitado = !puedeEscribir || ocupado !== null;
  const publicada = plantilla.estado === "published";

  function agregarOpcion() {
    const nueva = opcionNueva(def.opciones);
    cambiarDef((d) => ({ ...d, opciones: [...d.opciones, nueva] }));
    setAbierta(nueva.id);
  }

  const vistaPrevia = (
    <VistaPreviaTelefono
      vista={vista}
      cargando={cargandoVista || validando}
      desactualizada={vistaVieja && errores}
      motivoSinVista={errores ? t("Fix the marked errors to see the preview.") : undefined}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={titulo}
        breadcrumbs={[
          { label: t("Messages"), href: "/messages" },
          { label: t("Templates with options"), href: "/option-templates" },
        ]}
        actions={
          puedeEscribir ? (
            <>
              <MenuDeFila etiqueta={t("More actions")}>
                {publicada && <DropdownMenuItem onSelect={() => setProbando(true)}>{t("Send a test")}</DropdownMenuItem>}
                {publicada && (
                  // Pestaña nueva: no se pierden los cambios sin guardar. Prueba la versión publicada, como «Enviar una prueba».
                  <DropdownMenuExternalLinkItem href={`/assistant?plantilla=${encodeURIComponent(clave)}`} avisoNuevaPestana={t("opens in a new tab")}>
                    {t("Try it with the assistant")}
                  </DropdownMenuExternalLinkItem>
                )}
                {publicada && <DropdownMenuSeparator />}
                {publicada ? (
                  <DropdownMenuItem tone="danger" disabled={deshabilitado} onSelect={() => void retirar()}>
                    {t("Retire the template")}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem tone="danger" disabled={deshabilitado} onSelect={() => void eliminar()}>
                    {t("Delete the template")}
                  </DropdownMenuItem>
                )}
              </MenuDeFila>
              <Button type="button" variant="outline" loading={ocupado === "guardando"} disabled={deshabilitado || !dirty} onClick={() => guardar()}>
                {t("Save draft")}
              </Button>
              <Button
                type="button"
                variant="accent"
                loading={ocupado === "publicando"}
                disabled={deshabilitado || motivoNoPublicar !== null}
                onClick={publicar}
              >
                {t("Publish")}
              </Button>
            </>
          ) : undefined
        }
      />
      {probando && (
        <EnviarPrueba clave={clave} version={plantilla.version_vigente} hayCambiosSinPublicar={sinPublicar || dirty} onCerrar={() => setProbando(false)} />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={plantilla.estado === "published" ? "success" : plantilla.estado === "retired" ? "warning" : "neutral"}>
          {estadoPlantillaOpcionesLabel(plantilla.estado)}
        </Badge>
        {plantilla.version_vigente !== null && <Badge variant="neutral">{t("Version {version_vigente}", { version_vigente: plantilla.version_vigente })}</Badge>}
        {dirty ? <Badge variant="info">{t("Unsaved changes")}</Badge> : sinPublicar && <Badge variant="info">{t("Unpublished changes")}</Badge>}
        {!puedeEscribir && <Badge variant="neutral">{t("Read only")}</Badge>}
        {motivoNoPublicar && puedeEscribir && (
          <p role="status" className="text-xs text-text-soft">
            {motivoNoPublicar}
          </p>
        )}
        <Button type="button" variant="outline" size="sm" className="ml-auto lg:hidden" onClick={() => setVerVista(true)}>
          <Eye className="h-4 w-4" aria-hidden />
          {t("Preview it")}
        </Button>
      </div>
      <Dialog open={verVista} onOpenChange={setVerVista}>
        <DialogContent title={t("Preview||como-queda")} description={t("This is how the customer will see it.")}>
          {vistaPrevia}
        </DialogContent>
      </Dialog>

      {!puedeEscribir && (
        <p className="rounded-md bg-surface-2 p-3 text-sm text-body">
          {t("You can view this template, but only the business owner can change it, publish it or send tests.")}
        </p>
      )}
      {plantilla.estado === "retired" && (
        <p className="rounded-md bg-status-warning-bg p-3 text-sm text-status-warning-fg">
          {t("This template is retired and isn't sent. You can adjust it and publish it again.")}
        </p>
      )}
      {grupos.general.length > 0 && <MensajesDeCampo hallazgos={grupos.general} />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardContent className="flex flex-col gap-5 pt-5">
              <Field label={t("Name")} htmlFor="nombre-plantilla" help={t("It's for you: your customers don't see it.")}>
                <Input
                  id="nombre-plantilla"
                  value={nombre}
                  maxLength={120}
                  disabled={!puedeEscribir}
                  placeholder={t("E.g.: Confirm appointment")}
                  onChange={(e) => setNombre(e.target.value)}
                />
              </Field>

              <TextoConChips
                label={t("Message")}
                value={def.body}
                onChange={(body) => cambiarDef((d) => ({ ...d, body }))}
                max={MAX_CUERPO}
                rows={5}
                disabled={!puedeEscribir}
                chips={variables.map((v) => ({ etiqueta: v.descripcion, texto: `{${v.ruta}}`, ayuda: t("Replaced with: {descripcion}", { descripcion: v.descripcion }) }))}
                chipsLabel={t("Add a detail")}
                hallazgos={[...grupos.cuerpo, ...grupos.variables]}
                placeholder={t("E.g.: Hi {cliente.nombre}, can you confirm your appointment tomorrow?")}
                help={t("Tap a detail to put it where the cursor is; the preview shows it with an example.")}
              />

              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="pie-plantilla" className="text-sh-label font-medium text-body">
                    {t("Footer (optional)")}
                  </label>
                  <span
                    className={cn("text-xs tabular-nums", contar(def.footer ?? "") > MAX_PIE ? "font-medium text-status-danger-fg" : "text-text-soft")}
                  >
                    {contar(def.footer ?? "")}/{MAX_PIE}
                    <span className="sr-only"> {t("characters")}</span>
                  </span>
                </div>
                <Input
                  id="pie-plantilla"
                  value={def.footer ?? ""}
                  disabled={!puedeEscribir}
                  aria-invalid={grupos.pie.some((h) => h.severity === "error") || undefined}
                  onChange={(e) => cambiarDef((d) => ({ ...d, footer: e.target.value === "" ? null : e.target.value }))}
                />
                <MensajesDeCampo hallazgos={grupos.pie} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Field
                    label={t("Hours the options can be tapped")}
                    htmlFor="vigencia-plantilla"
                    help={t("From 1 to {MAX_TTL_HORAS} hours after it's sent. After that, the customer gets “expired”.", { MAX_TTL_HORAS })}
                  >
                    <Input
                      id="vigencia-plantilla"
                      type="number"
                      min={1}
                      max={MAX_TTL_HORAS}
                      value={def.ttl_horas}
                      disabled={!puedeEscribir}
                      aria-invalid={grupos.vigencia.some((h) => h.severity === "error") || undefined}
                      onChange={(e) => cambiarDef((d) => ({ ...d, ttl_horas: Number(e.target.value) || 0 }))}
                    />
                  </Field>
                  <MensajesDeCampo hallazgos={grupos.vigencia} />
                </div>
                <div className="flex items-start justify-between gap-3 rounded-md bg-surface-2 p-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="exclusivo-plantilla" className="text-sh-label font-medium text-body">
                      {t("Only one option per message")}
                    </label>
                    <p className="text-xs text-text-soft">
                      {def.exclusivo
                        ? t("When an option is tapped, the others stop working.")
                        : t("The customer can tap several options in the same message.")}
                    </p>
                  </div>
                  <Switch
                    id="exclusivo-plantilla"
                    checked={def.exclusivo}
                    disabled={!puedeEscribir}
                    onCheckedChange={(exclusivo) => cambiarDef((d) => ({ ...d, exclusivo }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <section aria-label={t("Options")} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-display text-sh-block text-headline">
                {tr("Options <0>{length} of {MAX_OPCIONES}</0>", { length: def.opciones.length, MAX_OPCIONES }, [(dentro) => <span className="font-sans text-sm font-normal text-text-soft tabular-nums">{dentro}</span>])}
              </h2>
              <p className="text-xs text-text-soft">{t("Up to 3 show as buttons; 4 to 10, as a list. Tap one to edit it.")}</p>
            </div>
            <MensajesDeCampo hallazgos={grupos.lista} />
            {def.opciones.map((opcion, i) => (
              <TarjetaOpcion
                key={opcion.id}
                indice={i}
                total={def.opciones.length}
                opcion={opcion}
                acciones={acciones}
                variables={variables}
                hallazgos={grupos.porOpcion.get(i) ?? []}
                disabled={!puedeEscribir}
                reportarError={reportarError}
                onChange={(o) => cambiarOpcion(i, o)}
                onMover={(dir) => cambiarDef((d) => ({ ...d, opciones: moverOpcion(d.opciones, i, i + dir) }))}
                onQuitar={() => cambiarDef((d) => ({ ...d, opciones: d.opciones.filter((_, j) => j !== i) }))}
                abierta={abierta === opcion.id}
                onAlternar={() => setAbierta((actual) => (actual === opcion.id ? null : opcion.id))}
              />
            ))}
            {puedeEscribir && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={def.opciones.length >= MAX_OPCIONES}
                  onClick={agregarOpcion}
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("Add option")}
                </Button>
                {def.opciones.length >= MAX_OPCIONES && <p className="mt-1 text-xs text-text-soft">{t("You've reached the maximum of {MAX_OPCIONES} options.", { MAX_OPCIONES })}</p>}
              </div>
            )}
          </section>

          <VersionesYMeta
            plantilla={plantilla}
            conexiones={conexiones}
            puedeEscribir={puedeEscribir}
            onActualizar={recargar}
            onBanderaApagada={() => setBanderaApagada(true)}
            etiquetasDeDatos={Object.fromEntries(variables.map((v) => [v.ruta, v.descripcion]))}
          />

          <section className="flex flex-col gap-3">
            <button
              type="button"
              aria-expanded={avanzado}
              aria-controls="avanzado-plantilla"
              onClick={() => setAvanzado((v) => !v)}
              className="flex items-center justify-between rounded-md border border-dashed border-border px-3 py-2.5 text-left text-sm text-body hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
            >
              {t("Advanced: key and names in Meta")}
              <ChevronDown aria-hidden className={cn("h-4 w-4 text-text-soft transition-transform duration-150", avanzado && "rotate-180")} />
            </button>
            {avanzado && (
              <dl id="avanzado-plantilla" className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                <dt className="text-text-soft">{t("Key")}</dt>
                <dd className="m-0 font-mono text-body">{clave}</dd>
                <dt className="text-text-soft">{t("Names in Meta")}</dt>
                <dd className="m-0 text-body">
                  {plantilla.versiones.length === 0 ? (
                    <>{tr("Each version will have its own, like <0>{nombreEnMeta}</0>.", { nombreEnMeta: nombreEnMeta(clave, 1) }, [(dentro) => <span className="font-mono">{dentro}</span>])}</>
                  ) : (
                    plantilla.versiones.map((v) => (
                      <span key={v.version_n} className="block">
                        {tr("Version {version_n}: <0>{nombre}</0>", { version_n: v.version_n, nombre: v.meta?.nombre ?? nombreEnMeta(clave, v.version_n) }, [(dentro) => <span className="font-mono">{dentro}</span>])}
                      </span>
                    ))
                  )}
                </dd>
              </dl>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-3 max-lg:hidden lg:sticky lg:top-4" aria-label={t("Preview")}>
          {vistaPrevia}
          <p className="text-xs text-text-soft">
            {t("It goes out with buttons to people who wrote in the last 24 hours. For everyone else you need the Meta template: it's under “Outside the 24 hours”.")}
          </p>
          {valida && !errores && hallazgos.length === 0 && (
            <p role="status" className="text-xs text-status-success-fg">
              {t("No errors or warnings.")}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
