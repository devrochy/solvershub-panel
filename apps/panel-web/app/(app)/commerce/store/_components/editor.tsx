"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { Ajustar, useAjustes } from "@/app/(app)/commerce/store/_components/ajustar";
import { Ajustes } from "@/app/(app)/commerce/store/_components/ajustes";
import { Anteriores } from "@/app/(app)/commerce/store/_components/anteriores";
import { pedir, type Respuesta } from "@/app/(app)/commerce/store/_components/api";
import { DialogoDireccion, DialogoPublicar } from "@/app/(app)/commerce/store/_components/dialogos";
import { DialogoPreguntas, DialogoPropuestas, TarjetaIA, useGeneraciones } from "@/app/(app)/commerce/store/_components/ia";
import { Marca } from "@/app/(app)/commerce/store/_components/marca";
import { Secciones } from "@/app/(app)/commerce/store/_components/secciones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { formatFecha, formatFechaHora } from "@/lib/fechas";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import {
  coloresPropuestos, erroresPorCampo, estadoEnPalabras, hayCambios, paraGuardar, parteDelError,
  type Color, type Config, type Errores, type Parte, type Tienda, type Version, type Versiones, type VistaPrevia,
} from "@/lib/tienda";
import { AJUSTE_VIEJO, type Ajustes as DatosDeAjustes } from "@/lib/tienda-ajustes";
import { enMarcha, propuestaEnUso, type Generaciones, type TextosDeLaIA } from "@/lib/tienda-ia";
import { useAction } from "@/lib/use-action";
import { localizedList, t as texto } from "@/lib/i18n";

export interface ParteProps {
  config: Config;
  cambiar: (config: Config) => void;
  errores: Errores;
  /** Lo que escribió la IA en el borrador. */
  textosIA: TextosDeLaIA;
  soloLectura: boolean;
}

const PARTES: { value: Parte; label: string }[] = localizedList(() => [
  { value: "marca", label: texto("Brand") }, { value: "secciones", label: texto("Sections") },
  { value: "ajustes", label: texto("Settings||ajustes") }, { value: "anteriores", label: texto("Previous||anteriores") },
]);
const DIAS_DE_GRACIA = 30;
const CADA_MS = 3000;

/** El editor trabaja sobre lo guardado sin publicar; si no hay, sobre lo publicado. Guardar nunca cambia lo público. */
export function EditorDeTienda({ inicial, versiones, generaciones, ajustes: ajustesIniciales, puedeEditar, zona }: { inicial: Tienda; versiones: Versiones | null; generaciones: Generaciones | null; ajustes: DatosDeAjustes | null; puedeEditar: boolean; zona: string }) {
  const [tienda, setTienda] = useState(inicial);
  const base = (tienda.draft ?? tienda.published)!;
  const [config, setConfig] = useState(base.config);
  const [errores, setErrores] = useState<Errores>({});
  const [propuestos, setPropuestos] = useState<Partial<Record<Color, string>>>({});
  const [choque, setChoque] = useState(false);
  const [previaBloqueada, setPreviaBloqueada] = useState<string | null>(null);
  const ia = useGeneraciones(puedeEditar ? generaciones : null);
  const ajustes = useAjustes(puedeEditar ? ajustesIniciales : null, tienda.lock_version);
  const direccionDeLaPagina = useSearchParams();
  const [dialogo, setDialogo] = useState<"publicar" | "direccion" | "preguntas" | "propuestas" | null>(
    direccionDeLaPagina.has("ia") && ia.datos && inicial.included_in_plan ? "preguntas" : null,
  );
  const pedida = direccionDeLaPagina.get("parte");
  const [parte, setParte] = useState<Parte>(PARTES.find((p) => p.value === pedida)?.value ?? "marca");
  const guardar = useAction({ refresh: false });
  const accion = useAction();
  const abrir = useAction({ refresh: false, exitoSilencioso: true });
  const confirm = useConfirm();

  const sucio = hayCambios(base.config, config);
  useAvisarCambios("tienda", sucio);
  const ocupado = guardar.pending || accion.pending || abrir.pending;
  const estado = estadoEnPalabras(tienda);
  const conDerecho = tienda.included_in_plan;

  function irA(p: Parte) {
    setParte(p);
    window.history.replaceState(null, "", `?parte=${p}`);
  }

  function recibir(t: Tienda) {
    setTienda(t);
    setConfig((t.draft ?? t.published)!.config);
    setErrores({});
    setPropuestos({});
    setChoque(false);
    setPreviaBloqueada(null);
  }

  /** Un rechazo: lo que se puede corregir queda junto a su campo; el resto lo dice el aviso. */
  function anotar(r: Extract<Respuesta<unknown>, { ok: false }>) {
    if (r.code === "tienda_cambio") setChoque(true);
    const colores = coloresPropuestos(r.details);
    const nuevos = r.code === "contraste_insuficiente"
      ? Object.fromEntries(camposDeColor(r.details).map((c) => [c, texto("It's hard to read. Choose another color.")]))
      : erroresPorCampo(r.fields);
    setErrores(nuevos);
    setPropuestos(colores);
    const donde = parteDelError(nuevos);
    if (donde) irA(donde);
    return r;
  }

  async function guardado(): Promise<Respuesta<Tienda>> {
    const r = await pedir<Tienda>("PUT", "/borrador", { config: paraGuardar(config), lock_version: tienda.lock_version });
    if (r.ok) recibir(r.data);
    else anotar(r);
    return r;
  }

  const alGuardar = () => guardar.run(async () => {
    const r = await guardado();
    return r.ok ? { ok: true, success: texto("Saved. The public won't see these changes until you publish.") } : r;
  });

  /** Las propuestas y los ajustes comparten la cola y lo que se puede deshacer: se leen juntos. */
  const releerIA = async () => {
    await Promise.all([ia.datos && ia.recargar(), ajustes.datos && ajustes.recargar()]);
  };

  /** Una escritura que devuelve la tienda. `base` puede cambiar: por eso no se llama con cambios sin guardar. */
  const escribir = (metodo: "POST" | "PUT", ruta: string, cuerpo: object, exito: string) => accion.run(async () => {
    const r = await pedir<Tienda>(metodo, ruta, { ...cuerpo, lock_version: tienda.lock_version });
    if (!r.ok) {
      if (r.code && AJUSTE_VIEJO.has(r.code)) void releerIA();
      return anotar(r);
    }
    recibir(r.data);
    setDialogo(null);
    if (ia.datos) void ia.recargar();
    return { ok: true, success: exito };
  });

  /** Abre la pestaña dentro del clic (después el navegador la bloquea) y la lleva al enlace cuando llega. */
  function verPrevia(version?: string) {
    const pestana = window.open("", "_blank");
    if (pestana) pestana.opener = null;
    void abrir.run(async () => {
      let id = version ?? base.id;
      if (!version && sucio) {
        const g = await guardado();
        if (!g.ok) {
          pestana?.close();
          return g;
        }
        id = (g.data.draft ?? g.data.published)!.id;
      }
      const r = await pedir<VistaPrevia>("POST", `/versiones/${id}/vista-previa`);
      if (!r.ok) {
        pestana?.close();
        return r;
      }
      if (pestana) pestana.location.href = r.data.url;
      setPreviaBloqueada(pestana ? null : r.data.url);
      if (!pestana) setDialogo(null);
      return { ok: true };
    });
  }

  async function publicar() {
    if (sucio && !(await alGuardar())) return;
    setDialogo("publicar");
  }

  // La vista previa se abre en otra pestaña: aquí se espera a que el servidor diga que ya se vio.
  const esperandoVista = dialogo === "publicar" && !!tienda.draft?.falta_ver;
  useEffect(() => {
    if (!esperandoVista) return;
    const reloj = setInterval(async () => {
      const r = await pedir<Tienda>("GET", "");
      if (r.ok) setTienda((t) => (r.data.lock_version === t.lock_version ? r.data : t));
    }, CADA_MS);
    return () => clearInterval(reloj);
  }, [esperandoVista]);

  function cerrarPreguntas() {
    setDialogo(null);
    irA(parte);
  }

  async function deshacer(id: string, ajuste = false) {
    const si = await confirm(ajuste ? {
      title: texto("Undo the last change?"),
      description: texto("Your store goes back to how it was before applying it. What you edited by hand afterwards is undone too."),
      confirmLabel: texto("Undo"),
    } : {
      title: texto("Go back to what you had?"),
      description: texto("Your store goes back to how it was before choosing the proposal. What you changed afterwards is undone."),
      confirmLabel: texto("Go back"),
    });
    if (si) void escribir("POST", `/generaciones/${id}/volver`, {}, texto("Done, you're back to what you had."));
  }

  async function pausar() {
    const si = await confirm({ title: texto("Pause the store?"), description: texto("The public will stop seeing it and won't be able to buy. Orders already received carry on."), confirmLabel: texto("Pause") });
    if (si) void escribir("POST", "/pausar", {}, texto("Store paused."));
  }

  async function volver(v: Version) {
    const si = await confirm({
      title: texto("Go back to this publication?"),
      description: tienda.status === "pausada" ? tienda.draft ? texto("It'll be published when you resume the store ({fechaHora}). Your unpublished changes are kept.", { fechaHora: formatFechaHora(v.first_published_at, zona) }) : texto("It'll be published when you resume the store ({fechaHora}).", { fechaHora: formatFechaHora(v.first_published_at, zona) }) : tienda.draft ? texto("The public will see the store as it was ({fechaHora}). Your unpublished changes are kept.", { fechaHora: formatFechaHora(v.first_published_at, zona) }) : texto("The public will see the store as it was ({fechaHora}).", { fechaHora: formatFechaHora(v.first_published_at, zona) }),
      confirmLabel: texto("Go back to this one"),
    });
    if (si) void escribir("POST", "/publicar", { version_id: v.id }, texto("Done, you're back to that publication."));
  }

  const cargarUltimo = () => accion.run(async () => {
    const r = await pedir<Tienda>("GET", "");
    if (!r.ok) return r;
    recibir(r.data);
    void releerIA();
    return { ok: true, success: texto("You're seeing the latest now.") };
  });

  const usada = propuestaEnUso(ia.datos);
  const ultimoAjuste = ia.datos?.deshacer?.kind === "ajustar" ? ia.datos.deshacer.id : null;
  const comunes: ParteProps = { config, cambiar: setConfig, errores, textosIA: ia.datos?.textos ?? {}, soloLectura: !puedeEditar };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4 pt-5">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={estado.tono}>{estado.nombre}</Badge>
              {tienda.published && tienda.draft && <Badge variant="neutral">{texto("There are unpublished changes")}</Badge>}
            </div>
            <p className="text-sm text-body">{estado.detalle}</p>
            {tienda.url && <p className="break-all text-sm text-headline">{tienda.url}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {tienda.url && tienda.status === "publicada" && (
              <Button asChild variant="outline">
                <a href={tienda.url} target="_blank" rel="noopener noreferrer">{texto("View store")} <ExternalLink className="h-4 w-4" aria-hidden /></a>
              </Button>
            )}
            {puedeEditar && tienda.status === "publicada" && <Button type="button" variant="ghost" disabled={ocupado || sucio} onClick={() => void pausar()}>{texto("Pause")}</Button>}
            {puedeEditar && tienda.status === "pausada" && conDerecho && (
              <Button type="button" variant="accent" disabled={ocupado || sucio} onClick={() => void escribir("POST", "/reanudar", {}, texto("Your store is open again."))}>{texto("Resume")}</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {!conDerecho ? (
        <Aviso accion={<Button asChild size="sm" variant="outline"><Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN()}</Link></Button>}>
          {texto("Your plan doesn't include the store. You can edit it, but not publish it.{status}", { status: tienda.status !== "retirada" && cierre(tienda, zona) })}
        </Aviso>
      ) : (
        tienda.ineligible_since && <Aviso>{texto("Your subscription isn't up to date.{status}", { status: tienda.status !== "retirada" && cierre(tienda, zona) })}</Aviso>
      )}

      {ia.datos && (
        <TarjetaIA
          datos={ia.datos}
          conDerecho={conDerecho}
          ocupado={ocupado}
          ajustando={ajustes.activo}
          sucio={sucio}
          alPedir={() => setDialogo("preguntas")}
          alComparar={() => setDialogo("propuestas")}
          alVolver={(g) => void deshacer(g.id)}
        />
      )}

      {ajustes.datos && conDerecho && (
        <Ajustar
          datos={ajustes.datos}
          sucio={sucio}
          ocupado={ocupado}
          esperandoPropuestas={enMarcha(ia.datos?.ultima)}
          recargar={releerIA}
          alCambiar={ajustes.ponerUltimo}
          alAplicar={async (a) => {
            const si = await escribir("POST", `/ajustes/${a.id}/aplicar`, { huella: a.huella }, texto("Applied. No one sees it until you publish."));
            // Sin esperar la recarga: mientras llega no se puede aplicar otra vez.
            if (si) ajustes.ponerUltimo({ ...a, situacion: "aplicado", huella: null });
          }}
          alDeshacer={ultimoAjuste ? () => void deshacer(ultimoAjuste, true) : undefined}
          alGuardar={() => void alGuardar()}
          alDescartarCambios={() => recibir(tienda)}
        />
      )}

      <SegmentedControl label={texto("Store parts")} options={PARTES} value={parte} onChange={(v) => irA(v as Parte)} className="max-w-xl" />

      {parte === "anteriores" ? (
        <Anteriores
          key={versiones?.items.map((v) => v.id).join() ?? "sin"}
          versiones={versiones}
          publicada={tienda.published?.id ?? null}
          zona={zona}
          alVer={puedeEditar ? verPrevia : undefined}
          alVolver={puedeEditar && conDerecho && !sucio && !ocupado ? (v) => void volver(v) : undefined}
        />
      ) : (
        <fieldset disabled={!puedeEditar || ocupado} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">{PARTES.find((p) => p.value === parte)?.label}</legend>
          {parte === "marca" && <Marca {...comunes} propuestos={propuestos} alCorregir={(campo) => setErrores((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== campo)))} version={base.id} logoGuardado={base.config.marca.logo ?? null} />}
          {parte === "secciones" && <Secciones {...comunes} />}
          {parte === "ajustes" && (
            <Ajustes
              {...comunes}
              chatSinAbrir={tienda.status === "publicada" && !!tienda.published?.config.asistente?.activo && !tienda.asistente_visible}
              direccion={
                tienda.subdominio ? (
                  <Card>
                    <CardHeader><CardTitle as="h2">{texto("Address")}</CardTitle></CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3">
                      <span className="break-all text-sm text-headline">{tienda.url ?? tienda.subdominio}</span>
                      {puedeEditar && conDerecho && <Button type="button" size="sm" variant="outline" disabled={sucio} onClick={() => setDialogo("direccion")}>{texto("Change address")}</Button>}
                    </CardContent>
                  </Card>
                ) : null
              }
            />
          )}
        </fieldset>
      )}

      {puedeEditar && (
        <div className="sticky -bottom-6 z-10 -mx-4 -mb-6 flex flex-wrap items-center justify-end gap-2 border-t border-border-soft bg-bg px-4 py-3 md:-bottom-8 md:-mx-6 md:-mb-8 md:px-6">
          {choque && (
            <Aviso accion={<Button type="button" size="sm" variant="outline" loading={accion.pending} onClick={() => void cargarUltimo()}>{texto("Discard mine and see the latest")}</Button>}>
              {texto("Someone else changed the store while you were editing it. Copy what you want to keep before continuing.")}
            </Aviso>
          )}
          {previaBloqueada && (
            <Aviso accion={<Button asChild size="sm" variant="outline"><a href={previaBloqueada} target="_blank" rel="noopener noreferrer" onClick={() => setPreviaBloqueada(null)}>{texto("Open preview")}</a></Button>}>
              {texto("Your browser didn't let another tab open.")}
            </Aviso>
          )}
          <div className="mr-auto text-sm text-body" aria-live="polite">
            {Object.keys(errores).length > 0 ? <FormFeedback error={texto("There are fields to fix.")} /> : sucio ? texto("You have unsaved changes.") : ""}
          </div>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => verPrevia()}>{texto("Preview")}</Button>
          <Button type="button" variant={sucio ? "accent" : "outline"} disabled={!sucio || ocupado} loading={guardar.pending} onClick={() => void alGuardar()}>{texto("Save")}</Button>
          {conDerecho && (sucio || tienda.draft) && <Button type="button" variant={sucio ? "outline" : "accent"} disabled={ocupado} onClick={() => void publicar()}>{texto("Publish")}</Button>}
        </div>
      )}

      {dialogo === "publicar" && (
        <DialogoPublicar
          tienda={tienda}
          pendiente={accion.pending}
          marca={config.marca.nombre}
          sinDatosPersonales={!config.politicas?.datos_personales?.trim()}
          alCerrar={() => setDialogo(null)}
          alVerPrevia={() => verPrevia()}
          alPublicar={(subdominio, confirmo) => void escribir("POST", "/publicar", { version_id: base.id, ...(subdominio ? { subdominio } : {}), ...(confirmo ? { confirmo_revision: true } : {}) }, tienda.status === "pausada" ? texto("Changes published. The store is still paused.") : texto("Your store is published."))}
        />
      )}
      {dialogo === "preguntas" && ia.datos && (
        <DialogoPreguntas
          datos={ia.datos}
          conLogo={!!base.config.marca.logo}
          alCerrar={cerrarPreguntas}
          alCambiarCosto={releerIA}
          alEmpezar={(g) => {
            ia.ponerUltima(g);
            cerrarPreguntas();
          }}
        />
      )}
      {dialogo === "propuestas" && ia.datos?.ultima && (
        <DialogoPropuestas
          generacion={ia.datos.ultima}
          enUso={usada?.version_id ?? null}
          conAjustes={!!ultimoAjuste && ia.datos.en_uso?.id === ia.datos.ultima.id}
          sucio={sucio}
          ocupado={ocupado}
          alCerrar={() => setDialogo(null)}
          alVer={verPrevia}
          alGuardar={() => void alGuardar()}
          alDescartar={() => recibir(tienda)}
          alElegir={(p) => void escribir("POST", `/generaciones/${ia.datos!.ultima!.id}/elegir`, { version_id: p.version_id }, texto("Done. Check your store: no one sees it until you publish."))}
        />
      )}
      {dialogo === "direccion" && (
        <DialogoDireccion tienda={tienda} pendiente={accion.pending} alCerrar={() => setDialogo(null)} alCambiar={(subdominio) => void escribir("PUT", "/subdominio", { subdominio }, texto("Address changed."))} />
      )}
    </div>
  );
}

const camposDeColor = (details: unknown) =>
  ((details as { colores?: { campo: string }[] } | null)?.colores ?? []).map((c) => c.campo.replace(/^config\./, ""));

/** Cuándo se cierra una tienda que perdió el derecho (`ineligible_since` + 30 días). */
function cierre(tienda: Tienda, zona: string): string {
  if (!tienda.ineligible_since) return "";
  const dia = new Date(new Date(tienda.ineligible_since).getTime() + DIAS_DE_GRACIA * 86_400_000);
  return ` ${texto("If it doesn't change, it closes to the public on {fecha}.", { fecha: formatFecha(dia, zona) })}`;
}

function Aviso({ children, accion }: { children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div role="status" className="flex w-full flex-wrap items-center justify-between gap-3 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
      <p className="min-w-0 flex-1">{children}</p>
      {accion}
    </div>
  );
}
