"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, FileText, Loader2, Plus, Sparkles, X } from "lucide-react";

import { pedir, subirLogo } from "@/app/(app)/commerce/store/_components/api";
import { LeerManual } from "@/app/(app)/commerce/store/_components/manual";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Dropzone } from "@/components/ui/dropzone";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format";
import { joinList, t } from "@/lib/i18n";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { COLORES_BASE, TIPOGRAFIAS } from "@/lib/tienda";
import {
  enMarcha, ESTILOS, MAX_COLORES, motivoDeFalla, nombresDeCampos, propuestaEnUso,
  type Estilo, type Generacion, type Generaciones, type Propuesta,
} from "@/lib/tienda-ia";
import { fijaDe, leyendo, muyClaro, type DatosMarca, type MarcaConfirmada, type MarcaFija } from "@/lib/tienda-marca";
import { toast } from "@/lib/toast-store";
import { useAction } from "@/lib/use-action";

const CADA_MS = 3000;
/** Rechazos que dejan viejo lo que muestra el diálogo: el costo, el saldo, lo que queda hoy o la que está en marcha. */
const CAMBIO_EL_ESTADO = new Set(["estimado_cambio", "generaciones_al_tope", "plan_limit_creditos", "generacion_en_curso"]);

/** En qué va la IA. Mientras trabaja se consulta sola; salir de la página no la detiene. */
export function useGeneraciones(inicial: Generaciones | null) {
  const [datos, setDatos] = useState(inicial);
  const recargar = useCallback(async () => {
    const r = await pedir<Generaciones>("GET", "/generaciones");
    if (r.ok) setDatos(r.data);
  }, []);
  const ponerUltima = useCallback((ultima: Generacion) => setDatos((d) => d && { ...d, ultima }), []);
  const activa = enMarcha(datos?.ultima) ? datos!.ultima!.id : null;

  useEffect(() => {
    if (!activa) return;
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout>;
    const mirar = async () => {
      const r = await pedir<Generacion>("GET", `/generaciones/${activa}`);
      if (!vivo) return;
      if (r.ok && !enMarcha(r.data)) {
        if (r.data.status === "lista") toast.success(t("Your two proposals are ready."));
        ponerUltima(r.data);
        void recargar();
      } else if (r.ok || ![401, 403, 404].includes(r.status)) reloj = setTimeout(mirar, CADA_MS);
    };
    reloj = setTimeout(mirar, CADA_MS);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
  }, [activa, ponerUltima, recargar]);

  return { datos, recargar, ponerUltima };
}

/** Lo que se ve en el editor: pedir, esperar, comparar o deshacer. */
export function TarjetaIA({ datos, conDerecho, ocupado, ajustando, sucio, alPedir, alComparar, alVolver }: {
  datos: Generaciones;
  conDerecho: boolean;
  ocupado: boolean;
  /** La IA está haciendo un ajuste: solo trabaja en una cosa a la vez. */
  ajustando: boolean;
  sucio: boolean;
  alPedir: () => void;
  alComparar: () => void;
  alVolver: (generacion: Generacion) => void;
}) {
  const { ultima, en_uso } = datos;
  const usada = propuestaEnUso(datos);
  const lista = ultima?.status === "lista";
  const esperando = enMarcha(ultima);
  if (!conDerecho && !usada) return null;

  let titulo = t("Let AI propose how your store looks");
  let detalle = t("Answer four questions and compare two proposals. Your store doesn't change until you choose one.");
  if (esperando) {
    titulo = t("Preparing your two proposals");
    detalle = t("You can keep editing or leave this page. You'll find them here.");
  } else if (usada) {
    titulo = t("You're using the proposal {nombre}", { nombre: usada.nombre });
    detalle = t("Check it, change whatever you want and publish it when it's ready.");
  } else if (ultima?.status === "fallida") {
    titulo = t("The proposals didn't come out");
    detalle = motivoDeFalla(ultima.error_code);
  } else if (lista && !ultima.elegida) {
    titulo = t("You have two proposals to compare");
    detalle = t("Choose one or keep what you have.");
  }
  const comparable = lista && !esperando && (usada ? ultima.id === en_uso?.id : true);
  const porElegir = lista && !ultima.elegida;
  // Con ajustes encima, lo primero que se deshace es el último ajuste, en su tarjeta.
  const deshacible = usada && en_uso && datos.deshacer?.id === en_uso.id;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
        <div className="flex min-w-0 flex-1 basis-72 items-start gap-3" role="status">
          {esperando
            ? <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-text-soft motion-reduce:animate-none" aria-hidden />
            : <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-text-soft" aria-hidden />}
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-medium text-headline">{titulo}</p>
            <p className="text-sm text-body">{detalle}</p>
            {deshacible && sucio && <p className="text-sm text-text-soft">{t("To go back to what you had, save or undo your changes first.")}</p>}
          </div>
        </div>
        {!esperando && (
          <div className="flex flex-wrap gap-2">
            {comparable && <Button type="button" variant={porElegir ? "accent" : "outline"} disabled={ocupado} onClick={alComparar}>{t("View the proposals")}</Button>}
            {conDerecho && <Button type="button" variant={comparable || usada ? "ghost" : "outline"} disabled={ocupado || ajustando} onClick={alPedir}>{ultima?.status === "fallida" ? t("Try again") : ultima ? t("Ask for others") : t("Propose with AI")}</Button>}
            {deshacible && <Button type="button" variant="ghost" disabled={ocupado || sucio} onClick={() => alVolver(en_uso)}>{t("Go back to what I had")}</Button>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Las cuatro preguntas, la marca y el costo. Nada se gasta hasta el último botón. */
export function DialogoPreguntas({ datos, conLogo, alCerrar, alEmpezar, alCambiarCosto }: {
  datos: Generaciones;
  conLogo: boolean;
  alCerrar: () => void;
  alEmpezar: (generacion: Generacion) => void;
  alCambiarCosto: () => Promise<void>;
}) {
  const antes = datos.ultima?.respuestas ?? null;
  const [queVende, setQueVende] = useState((antes?.que_vende || datos.que_vende).slice(0, 500));
  const [aQuien, setAQuien] = useState(antes?.a_quien ?? "");
  const [estilo, setEstilo] = useState<Estilo>(antes?.estilo ?? "sobrio");
  const [destacar, setDestacar] = useState(antes?.destacar ?? "");
  const [colores, setColores] = useState<string[]>(antes?.colores?.length ? antes.colores : datos.colores);
  const [logo, setLogo] = useState<string | null>(!conLogo && !datos.ultima?.elegida ? (antes?.logo ?? null) : null);
  const [fija, setFija] = useState<MarcaFija | null>(antes && (antes.principal_fijo || antes.letra_titulos || antes.letra_textos || antes.tono)
    ? { letra_titulos: antes.letra_titulos ?? null, letra_textos: antes.letra_textos ?? null, tono: antes.tono ?? "", principal_fijo: !!antes.principal_fijo } : null);
  // Sin respuesta (una API anterior) no se ofrece leer el manual.
  const [manual, setManual] = useState<DatosMarca | null>(null);
  const [leerManual, setLeerManual] = useState(false);
  const [subida, setSubida] = useState<{ subiendo?: boolean; error?: string }>({});
  const [error, setError] = useState<string | null>(null);
  // Una por intento: si se corta la red, repetir el clic no cobra otra vez. Con otras respuestas ya es otro pedido.
  const intento = useRef<{ clave: string; respuestas: string } | null>(null);
  const { run, pending } = useAction({ refresh: false, exitoSilencioso: true });
  const { creditos, disponibles, alcanza, restantes_hoy } = datos.estimado;
  const puede = alcanza && restantes_hoy > 0;

  const usarMarca = useCallback((m: MarcaConfirmada) => {
    setFija(fijaDe(m));
    if (m.colores?.length) setColores(m.colores);
    if (m.logo) setLogo(m.logo);
  }, []);
  // La marca confirmada después de las últimas propuestas aparece puesta, salvo que ya se esté cambiando a mano.
  const tocada = useRef(false);
  const ultimas = datos.ultima?.created_at;
  const leerMarca = useCallback(async (poner: boolean) => {
    const r = await pedir<DatosMarca>("GET", "/marca");
    if (!r.ok || !r.data?.estimado) return;
    setManual(r.data);
    const c = r.data.confirmada;
    if (poner && c?.confirmada && !tocada.current && (!ultimas || Date.parse(c.confirmada_at ?? c.created_at) > Date.parse(ultimas))) usarMarca(c.confirmada);
  }, [ultimas, usarMarca]);
  const leidaAlAbrir = useRef(false);
  useEffect(() => {
    if (leidaAlAbrir.current) return;
    leidaAlAbrir.current = true;
    void leerMarca(true);
  }, [leerMarca]);
  const cambiarColores = (c: string[]) => {
    tocada.current = true;
    setColores(c);
  };

  async function subir([archivo]: File[]) {
    if (!archivo) return;
    tocada.current = true;
    setSubida({ subiendo: true });
    const r = await subirLogo(archivo);
    if (!r.ok) return setSubida({ error: r.error });
    setSubida({});
    setLogo(r.data.logo);
    // Los colores del manual mandan sobre los del logo.
    if (r.data.colores.length && !fija?.principal_fijo) setColores(r.data.colores);
  }

  const generar = () => run(async () => {
    if (!queVende.trim()) {
      setError(t("Tell us what you sell."));
      document.getElementById("ia-vende")?.focus();
      return { ok: false, error: t("Tell us what you sell.") };
    }
    const respuestas = { que_vende: queVende.trim(), a_quien: aQuien.trim(), estilo, destacar: destacar.trim(), logo, colores, ...fija };
    const texto = JSON.stringify(respuestas);
    if (intento.current?.respuestas !== texto) intento.current = { clave: crypto.randomUUID(), respuestas: texto };
    const r = await pedir<Generacion>("POST", "/generaciones", {
      respuestas,
      clave: intento.current.clave,
      confirmo_creditos: creditos,
    });
    // Un 5xx puede llegar con el pedido ya aceptado: se conserva la clave.
    if (r.ok || (r.status > 0 && r.status < 500)) intento.current = null;
    if (r.ok) alEmpezar(r.data);
    else if (r.code && CAMBIO_EL_ESTADO.has(r.code)) await alCambiarCosto();
    return r;
  });

  if (leerManual && manual) {
    return (
      <Dialog open onOpenChange={(si) => !si && alCerrar()}>
        <DialogContent className="max-w-2xl" title={t("Read my brand manual")} description={t("The AI looks for your colors, lettering, tone and logo. You check everything before using it.")}>
          <LeerManual
            inicial={manual}
            alGastar={() => void alCambiarCosto()}
            alUsar={(m) => {
              usarMarca(m);
              setLeerManual(false);
              void leerMarca(false);
            }}
            alVolver={() => {
              setLeerManual(false);
              void leerMarca(false);
            }}
          />
        </DialogContent>
      </Dialog>
    );
  }
  const porRevisar = manual?.ultima?.status === "lista" && !manual.ultima.confirmada;

  return (
    <Dialog open onOpenChange={(si) => !si && alCerrar()}>
      <DialogContent className="max-w-2xl" title={t("Create with AI")} description={t("You'll get two proposals to compare. Prices, stock and policies aren't touched.")}>
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void generar(); }}>
          <Field label={t("What do you sell?||tienda")} htmlFor="ia-vende" required error={error ?? undefined}>
            <Textarea id="ia-vende" maxLength={500} value={queVende} onChange={(e) => { setQueVende(e.target.value); setError(null); }} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Who do you sell to?")} htmlFor="ia-quien">
              <Input id="ia-quien" maxLength={300} value={aQuien} onChange={(e) => setAQuien(e.target.value)} />
            </Field>
            <Field label={t("What do you want to stand out?")} htmlFor="ia-destacar">
              <Input id="ia-destacar" maxLength={300} value={destacar} onChange={(e) => setDestacar(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-col gap-2">
            <span aria-hidden className="text-sh-label text-body">{t("Style")}</span>
            <RadioGroup label={t("Style")} name="ia-estilo" options={ESTILOS} value={estilo} onValueChange={(v) => setEstilo(v as Estilo)} className="grid gap-3 sm:grid-cols-2" />
          </div>
          {(manual || fija) && (
            <div className="flex flex-col gap-2">
              <span className="text-sh-label text-body">{t("Brand manual (optional)")}</span>
              {fija && <MarcaDelManual fija={fija} principal={colores[0]} alQuitar={() => setFija(null)} />}
              {manual && (
                <Button type="button" variant="outline" className="self-start" onClick={() => setLeerManual(true)}>
                  <FileText className="h-4 w-4" aria-hidden />
                  {leyendo(manual.ultima) ? t("See how the reading is going") : porRevisar ? t("Check what we found in your manual") : fija ? t("Read another manual") : t("Read my brand manual")}
                </Button>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <span className="text-sh-label text-body">{t("Logo")}</span>
            {logo && (
              <div className="flex items-center gap-2 text-sm text-headline">
                {t("Logo uploaded")}
                <Button type="button" size="sm" variant="ghost" onClick={() => setLogo(null)}>{t("Remove logo")}</Button>
              </div>
            )}
            <Dropzone
              accept={["image/png", "image/jpeg", "image/webp"]}
              maxBytes={2 * 1024 * 1024}
              disabled={subida.subiendo}
              label={subida.subiendo ? t("Uploading logo…") : logo || conLogo ? t("Change the logo: drag or choose an image") : t("Drag or choose your logo")}
              hint={conLogo && !logo ? t("If you don't change it, we use your store's logo.") : t("PNG, JPG or WebP up to 2 MB")}
              onFiles={(f) => void subir(f)}
              onReject={(motivo) => setSubida({ error: motivo })}
            />
            <FormFeedback error={subida.error} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sh-label text-body">{t("Brand colors")}</legend>
            <div className="flex flex-wrap items-center gap-3">
              {colores.map((c, i) => (
                <span key={i} className="flex items-center gap-1">
                  <input
                    type="color"
                    aria-label={t("Color {n}", { n: i + 1 })}
                    value={c}
                    onChange={(e) => cambiarColores(colores.map((x, j) => (j === i ? e.target.value : x)))}
                    className="h-9 w-14 cursor-pointer rounded-md border border-control-border bg-bg-deep p-1"
                  />
                  <Button type="button" size="icon" variant="ghost" aria-label={t("Remove color {n}", { n: i + 1 })} onClick={() => cambiarColores(colores.filter((_, j) => j !== i))}><X className="h-4 w-4" aria-hidden /></Button>
                </span>
              ))}
              {colores.length < MAX_COLORES && <Button type="button" size="sm" variant="outline" onClick={() => cambiarColores([...colores, COLORES_BASE.primario])}><Plus className="h-4 w-4" aria-hidden /> {t("Add color")}</Button>}
            </div>
            <p className="text-sh-label text-text-soft">{colores.length ? t("The first one is the main color.") : t("Without colors, we use ones that match the style.")}</p>
          </fieldset>
          {datos.deshacer?.kind === "ajustar" && <p className="text-sm text-body">{t("If you choose a new proposal, it replaces the changes you applied to the look, the hero and the catalog sections. You'll be able to go back.")}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
            <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-sm text-body">
              <p>{disponibles == null ? t("It costs about {creditos} credits.", { creditos }) : t("It costs about {creditos} credits. You have {disponibles} left.", { creditos, disponibles: formatNumber(disponibles) })}</p>
              <p>{restantes_hoy === 0 ? t("You've used today's proposals. You can ask for more tomorrow.") : !alcanza ? t("Your credits aren't enough.") : restantes_hoy === 1 ? t("You can ask for proposals 1 more time today.") : t("You can ask for proposals {veces} more times today.", { veces: restantes_hoy })}</p>
            </div>
            {!alcanza && restantes_hoy > 0
              ? <Button asChild variant="outline"><Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN()}</Link></Button>
              : <Button type="submit" variant="accent" loading={pending} disabled={!puede || subida.subiendo}>{t("Generate the proposals")}</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Lo que las dos propuestas van a respetar. */
function MarcaDelManual({ fija, principal, alQuitar }: { fija: MarcaFija; principal?: string; alQuitar: () => void }) {
  const partes = [
    fija.principal_fijo && principal && t("your main color"),
    fija.letra_titulos && t("{letra} for titles", { letra: TIPOGRAFIAS[fija.letra_titulos] }),
    fija.letra_textos && t("{letra} for texts", { letra: TIPOGRAFIAS[fija.letra_textos] }),
  ].filter((x): x is string => !!x);
  return (
    <div role="status" className="flex flex-wrap items-start justify-between gap-2 text-sm text-body">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <p className="text-headline">{partes.length ? t("Both proposals will keep: {partes}.", { partes: joinList(partes) }) : t("We'll use your manual's brand.")}</p>
        {fija.principal_fijo && principal && muyClaro(principal) && <p>{t("Your main color is very light. On light backgrounds, buttons will use another color from your brand.")}</p>}
        {fija.tono && <p className="break-words">{t("Tone: {tono}", { tono: fija.tono })}</p>}
      </div>
      <Button type="button" size="sm" variant="ghost" onClick={alQuitar}>{t("Don't use it")}</Button>
    </div>
  );
}

/** Las dos propuestas, lado a lado. Elegir ninguna es cerrar. */
export function DialogoPropuestas({ generacion, enUso, conAjustes, sucio, ocupado, alCerrar, alVer, alElegir, alGuardar, alDescartar }: {
  generacion: Generacion;
  enUso: string | null;
  /** Hay ajustes aplicados sobre una de estas: cambiar a la otra perdería el punto al que volver. */
  conAjustes: boolean;
  sucio: boolean;
  ocupado: boolean;
  alCerrar: () => void;
  alVer: (version: string) => void;
  alElegir: (propuesta: Propuesta) => void;
  alGuardar: () => void;
  alDescartar: () => void;
}) {
  return (
    <Dialog open onOpenChange={(si) => !si && alCerrar()}>
      <DialogContent className="max-w-4xl" title={t("Compare the proposals")} description={t("When you choose one, the look, the cover and the slogan change. Your contact, policies, deliveries and what you wrote about your business are kept.")}>
        <div className="flex flex-col gap-5">
          {sucio && (
            <CambiosSinGuardar ocupado={ocupado} alGuardar={alGuardar} alDescartar={alDescartar}>{t("You have unsaved changes. Save or discard them before choosing.")}</CambiosSinGuardar>
          )}
          {conAjustes && <p role="status" className="text-sm text-headline">{t("To switch to the other proposal, first undo the changes you applied on top of this one.")}</p>}
          <ul className="grid gap-6 md:grid-cols-2">
            {generacion.propuestas.map((p) => (
              <li key={p.version_id} className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-headline">{p.nombre}</h3>
                  {p.version_id === enUso && <Badge variant="success">{t("In use")}</Badge>}
                </div>
                <Muestra propuesta={p} />
                <Cambiados campos={p.reemplazos} />
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={ocupado} aria-label={t("Preview {nombre}", { nombre: p.nombre })} onClick={() => alVer(p.version_id)}><Eye className="h-4 w-4" aria-hidden /> {t("Preview")}</Button>
                  {p.version_id !== enUso && <Button type="button" variant="accent" disabled={ocupado || sucio || conAjustes} aria-label={t("Use {nombre}", { nombre: p.nombre })} onClick={() => alElegir(p)}>{t("Use this one")}</Button>}
                </div>
              </li>
            ))}
          </ul>
          {!enUso && <Button type="button" variant="ghost" className="self-end" onClick={alCerrar}>{t("Keep what I have")}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Lo que hace la IA parte de lo guardado: antes hay que decidir qué pasa con lo que no lo está. */
export function CambiosSinGuardar({ children, ocupado, alGuardar, alDescartar }: { children: React.ReactNode; ocupado: boolean; alGuardar: () => void; alDescartar: () => void }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
      <p className="min-w-0 flex-1 basis-60">{children}</p>
      <span className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={ocupado} onClick={alGuardar}>{t("Save")}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={ocupado} onClick={alDescartar}>{t("Discard")}</Button>
      </span>
    </div>
  );
}

/** Un vistazo a sus colores y su portada. Cómo queda de verdad se ve en la vista previa. */
function Muestra({ propuesta: { config } }: { propuesta: Propuesta }) {
  const c = { ...COLORES_BASE, ...config.tema?.colores };
  const portada = config.bloques.find((b) => b.tipo === "portada");
  const radio = { rectos: 0, suaves: 8, redondos: 20 }[config.tema?.bordes ?? "suaves"];
  const letras = [config.tema?.tipografia_titulos ?? "sistema", config.tema?.tipografia_textos ?? "sistema"].map((l) => TIPOGRAFIAS[l]);
  return (
    <>
      <div className="flex min-h-60 flex-col border border-border-soft" style={{ background: c.fondo, color: c.texto }}>
        <span className="px-5 py-3 text-sm font-medium">{config.marca.nombre}</span>
        <div className="flex flex-1 flex-col items-start justify-end gap-3 px-5 pb-5 pt-6" style={{ background: c.primario, color: c.texto_primario }}>
          <p className="max-w-full break-words text-xl font-semibold">{portada?.titulo ?? config.marca.nombre}</p>
          {portada?.texto && <p className="max-w-full break-words text-sm">{portada.texto}</p>}
          {portada?.boton && <span className="px-4 py-2 text-sm" style={{ background: c.texto_primario, color: c.primario, borderRadius: radio }}>{portada.boton.texto}</span>}
        </div>
        <div className="px-5 py-3 text-sm">
          <span className="inline-block px-3 py-2" style={{ background: c.superficie, borderRadius: radio }}><strong style={{ color: c.acento }}>$ 21.000</strong></span>
        </div>
      </div>
      <p className="text-sm text-text-soft">{letras[0] === letras[1] ? t("Lettering: {letra}", { letra: letras[0] }) : t("Lettering: {titulos} for titles and {textos} for texts", { titulos: letras[0], textos: letras[1] })}</p>
    </>
  );
}

function Cambiados({ campos }: { campos: readonly string[] }) {
  const nombres = nombresDeCampos(campos);
  if (!nombres.length) return null;
  return <p className="text-sm text-body">{t("We left the template's text, or none, where the AI claimed something no one has checked: {campos}.", { campos: joinList(nombres) })}</p>;
}
