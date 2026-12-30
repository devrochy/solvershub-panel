"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { Ajustes } from "@/app/(app)/comercio/tienda/_components/ajustes";
import { Anteriores } from "@/app/(app)/comercio/tienda/_components/anteriores";
import { pedir, type Respuesta } from "@/app/(app)/comercio/tienda/_components/api";
import { DialogoDireccion, DialogoPublicar } from "@/app/(app)/comercio/tienda/_components/dialogos";
import { Marca } from "@/app/(app)/comercio/tienda/_components/marca";
import { Secciones } from "@/app/(app)/comercio/tienda/_components/secciones";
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
import { useAction } from "@/lib/use-action";

export interface ParteProps {
  config: Config;
  cambiar: (config: Config) => void;
  errores: Errores;
  soloLectura: boolean;
}

const PARTES: { value: Parte; label: string }[] = [
  { value: "marca", label: "Marca" }, { value: "secciones", label: "Secciones" },
  { value: "ajustes", label: "Ajustes" }, { value: "anteriores", label: "Anteriores" },
];
const DIAS_DE_GRACIA = 30;

/** El editor trabaja sobre lo guardado sin publicar; si no hay, sobre lo publicado. Guardar nunca cambia lo público. */
export function EditorDeTienda({ inicial, versiones, puedeEditar, zona }: { inicial: Tienda; versiones: Versiones | null; puedeEditar: boolean; zona: string }) {
  const [tienda, setTienda] = useState(inicial);
  const base = (tienda.draft ?? tienda.published)!;
  const [config, setConfig] = useState(base.config);
  const [errores, setErrores] = useState<Errores>({});
  const [propuestos, setPropuestos] = useState<Partial<Record<Color, string>>>({});
  const [choque, setChoque] = useState(false);
  const [previaBloqueada, setPreviaBloqueada] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<"publicar" | "direccion" | null>(null);
  const pedida = useSearchParams().get("parte");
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
      ? Object.fromEntries(camposDeColor(r.details).map((c) => [c, "No se lee bien. Elige otro color."]))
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
    return r.ok ? { ok: true, success: "Guardado. El público no ve estos cambios hasta que publiques." } : r;
  });

  /** Una escritura que devuelve la tienda. `base` puede cambiar: por eso no se llama con cambios sin guardar. */
  const escribir = (metodo: "POST" | "PUT", ruta: string, cuerpo: object, exito: string) => accion.run(async () => {
    const r = await pedir<Tienda>(metodo, ruta, { ...cuerpo, lock_version: tienda.lock_version });
    if (!r.ok) return anotar(r);
    recibir(r.data);
    setDialogo(null);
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

  async function pausar() {
    const si = await confirm({ title: "¿Pausar la tienda?", description: "El público dejará de verla y no podrá comprar. Los pedidos que ya entraron siguen su curso.", confirmLabel: "Pausar" });
    if (si) void escribir("POST", "/pausar", {}, "Tienda pausada.");
  }

  async function volver(v: Version) {
    const si = await confirm({
      title: "¿Volver a esta publicación?",
      description: `${tienda.status === "pausada" ? "Quedará publicada cuando reanudes la tienda" : "El público verá la tienda como estaba"} (${formatFechaHora(v.first_published_at, zona)}).${tienda.draft ? " Lo que tienes sin publicar se conserva." : ""}`,
      confirmLabel: "Volver a esta",
    });
    if (si) void escribir("POST", "/publicar", { version_id: v.id }, "Listo, volviste a esa publicación.");
  }

  const cargarUltimo = () => accion.run(async () => {
    const r = await pedir<Tienda>("GET", "");
    if (!r.ok) return r;
    recibir(r.data);
    return { ok: true, success: "Ya ves lo último." };
  });

  const comunes: ParteProps = { config, cambiar: setConfig, errores, soloLectura: !puedeEditar };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4 pt-5">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={estado.tono}>{estado.nombre}</Badge>
              {tienda.published && tienda.draft && <Badge variant="neutral">Hay cambios sin publicar</Badge>}
            </div>
            <p className="text-sm text-body">{estado.detalle}</p>
            {tienda.url && <p className="break-all text-sm text-headline">{tienda.url}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {tienda.url && tienda.status === "publicada" && (
              <Button asChild variant="outline">
                <a href={tienda.url} target="_blank" rel="noopener noreferrer">Ver tienda <ExternalLink className="h-4 w-4" aria-hidden /></a>
              </Button>
            )}
            {puedeEditar && tienda.status === "publicada" && <Button type="button" variant="ghost" disabled={ocupado || sucio} onClick={() => void pausar()}>Pausar</Button>}
            {puedeEditar && tienda.status === "pausada" && conDerecho && (
              <Button type="button" variant="accent" disabled={ocupado || sucio} onClick={() => void escribir("POST", "/reanudar", {}, "Tu tienda está abierta de nuevo.")}>Reanudar</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {!conDerecho ? (
        <Aviso accion={<Button asChild size="sm" variant="outline"><Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN}</Link></Button>}>
          Tu plan no incluye la tienda. Puedes editarla, pero no publicarla.{tienda.status !== "retirada" && cierre(tienda, zona)}
        </Aviso>
      ) : (
        tienda.ineligible_since && <Aviso>Tu suscripción no está al día.{tienda.status !== "retirada" && cierre(tienda, zona)}</Aviso>
      )}

      <SegmentedControl label="Partes de la tienda" options={PARTES} value={parte} onChange={(v) => irA(v as Parte)} className="max-w-xl" />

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
                    <CardHeader><CardTitle as="h2">Dirección</CardTitle></CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3">
                      <span className="break-all text-sm text-headline">{tienda.url ?? tienda.subdominio}</span>
                      {puedeEditar && conDerecho && <Button type="button" size="sm" variant="outline" disabled={sucio} onClick={() => setDialogo("direccion")}>Cambiar dirección</Button>}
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
            <Aviso accion={<Button type="button" size="sm" variant="outline" loading={accion.pending} onClick={() => void cargarUltimo()}>Descartar lo mío y ver lo último</Button>}>
              Alguien más cambió la tienda mientras la editabas. Copia lo que quieras conservar antes de seguir.
            </Aviso>
          )}
          {previaBloqueada && (
            <Aviso accion={<Button asChild size="sm" variant="outline"><a href={previaBloqueada} target="_blank" rel="noopener noreferrer" onClick={() => setPreviaBloqueada(null)}>Abrir vista previa</a></Button>}>
              Tu navegador no dejó abrir otra pestaña.
            </Aviso>
          )}
          <div className="mr-auto text-sm text-body" aria-live="polite">
            {Object.keys(errores).length > 0 ? <FormFeedback error="Hay campos por corregir." /> : sucio ? "Tienes cambios sin guardar." : ""}
          </div>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => verPrevia()}>Vista previa</Button>
          <Button type="button" variant={sucio ? "accent" : "outline"} disabled={!sucio || ocupado} loading={guardar.pending} onClick={() => void alGuardar()}>Guardar</Button>
          {conDerecho && (sucio || tienda.draft) && <Button type="button" variant={sucio ? "outline" : "accent"} disabled={ocupado} onClick={() => void publicar()}>Publicar</Button>}
        </div>
      )}

      {dialogo === "publicar" && (
        <DialogoPublicar
          tienda={tienda}
          pendiente={accion.pending}
          marca={config.marca.nombre}
          alCerrar={() => setDialogo(null)}
          alVerPrevia={() => verPrevia()}
          alPublicar={(subdominio) => void escribir("POST", "/publicar", { version_id: base.id, ...(subdominio ? { subdominio } : {}) }, tienda.status === "pausada" ? "Cambios publicados. La tienda sigue pausada." : "Tu tienda está publicada.")}
        />
      )}
      {dialogo === "direccion" && (
        <DialogoDireccion tienda={tienda} pendiente={accion.pending} alCerrar={() => setDialogo(null)} alCambiar={(subdominio) => void escribir("PUT", "/subdominio", { subdominio }, "Dirección cambiada.")} />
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
  return ` Si no cambia, se cierra al público el ${formatFecha(dia, zona)}.`;
}

function Aviso({ children, accion }: { children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div role="status" className="flex w-full flex-wrap items-center justify-between gap-3 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
      <p className="min-w-0 flex-1">{children}</p>
      {accion}
    </div>
  );
}
