"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Plus, X } from "lucide-react";

import { pedir, subirLogo, subirManual } from "@/app/(app)/commerce/store/_components/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/ui/dropzone";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { abrirManual, ManualIlegible, MAX_BYTES_MANUAL, MAX_PAGINAS, paginasDe, recortar, type Manual, type Modo, type Preparado, type Recuadro } from "@/lib/manual-pdf";
import { COLORES_BASE, TIPOGRAFIAS } from "@/lib/tienda";
import { MAX_COLORES, motivoDeFalla } from "@/lib/tienda-ia";
import { borradorDe, costoDe, leyendo, motivoDelManual, type DatosMarca, type Lectura, type Letra, type MarcaConfirmada } from "@/lib/tienda-marca";
import { useAction } from "@/lib/use-action";

const CADA_MS = 2000;
const mensajeDe = (e: unknown) => motivoDelManual(e instanceof ManualIlegible ? e.motivo : "danado");

/** Elegir el PDF, ver qué se envía y cuánto cuesta, esperar y revisar. El archivo no sale de este equipo. */
export function LeerManual({ inicial, alGastar, alUsar, alVolver }: {
  inicial: DatosMarca;
  /** La lectura terminó: el saldo que muestran las preguntas ya es otro. */
  alGastar: () => void;
  alUsar: (marca: MarcaConfirmada) => void;
  alVolver: () => void;
}) {
  const [datos, setDatos] = useState(inicial);
  const [manual, setManual] = useState<Manual | null>(null);
  const [nombre, setNombre] = useState("");
  const [trabajando, setTrabajando] = useState<string | null>(null);
  // Pudo fallar con la ventana cerrada: se dice al volver.
  const [error, setError] = useState<string | null>(() => (inicial.ultima?.status === "fallida" ? motivoDeFalla(inicial.ultima.error_code) : null));
  const [rango, setRango] = useState(`1-${MAX_PAGINAS}`);
  const [listo, setListo] = useState<Preparado | null>(null);
  // La última sin confirmar se retoma: ya se cobró.
  const [lectura, setLectura] = useState<Lectura | null>(() => {
    const u = inicial.ultima;
    return u && (leyendo(u) || (u.status === "lista" && !u.confirmada)) ? u : null;
  });
  const abierto = useRef<Manual | null>(null);
  const turno = useRef(0);
  const clave = useRef<string | null>(null);
  const { run, pending } = useAction({ refresh: false, exitoSilencioso: true });

  useEffect(() => () => {
    turno.current++;
    abierto.current?.cerrar();
  }, []);

  const activa = leyendo(lectura) ? lectura!.id : null;
  const gastar = useRef(alGastar);
  useEffect(() => { gastar.current = alGastar; });
  useEffect(() => {
    if (!activa) return;
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout>;
    const mirar = async () => {
      const r = await pedir<Lectura>("GET", `/marca/${activa}`);
      if (!vivo) return;
      if (r.ok && !leyendo(r.data)) {
        // El cupo se pide antes: al mostrar el resultado este efecto termina.
        const d = await pedir<DatosMarca>("GET", "/marca");
        if (!vivo) return;
        if (d.ok) setDatos(d.data);
        if (r.data.status === "lista") setLectura(r.data);
        else {
          setLectura(null);
          setError(motivoDeFalla(r.data.error_code));
        }
        gastar.current();
      } else if (r.ok || ![401, 403, 404].includes(r.status)) reloj = setTimeout(mirar, CADA_MS);
      else {
        setLectura(null);
        setError(r.error);
      }
    };
    reloj = setTimeout(mirar, CADA_MS);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
  }, [activa]);

  async function preparar(m: Manual, paginas: number[], modo?: Modo) {
    const mio = ++turno.current;
    setError(null);
    setTrabajando(t("Preparing the pages…"));
    try {
      const p = await m.preparar(paginas, modo);
      if (mio !== turno.current) return;
      clave.current = null;
      setLectura(null);
      setListo(p);
    } catch (e) {
      if (mio === turno.current) setError(mensajeDe(e));
    }
    if (mio === turno.current) setTrabajando(null);
  }

  async function abrir([archivo]: File[]) {
    if (!archivo) return;
    const mio = ++turno.current;
    // Con una lectura a la vista, el archivo solo hace falta para recortar el logo.
    const paraElLogo = lectura;
    setError(null);
    setListo(null);
    setTrabajando(t("Opening your manual…"));
    let m: Manual;
    try {
      m = await abrirManual(archivo);
    } catch (e) {
      if (mio !== turno.current) return;
      setTrabajando(null);
      return setError(mensajeDe(e));
    }
    if (mio !== turno.current) return m.cerrar();
    const r = await pedir<DatosMarca>("GET", `/marca?huella=${m.huella}`);
    if (mio !== turno.current) return m.cerrar();
    setTrabajando(null);
    if (!r.ok) {
      m.cerrar();
      return setError(r.error);
    }
    abierto.current?.cerrar();
    abierto.current = m;
    setManual(m);
    setNombre(archivo.name);
    setDatos(r.data);
    setRango(`1-${Math.min(m.total, MAX_PAGINAS)}`);
    if (r.data.ya_leida) return setLectura(r.data.ya_leida);
    if (paraElLogo) setLectura(null);
    if (m.total <= MAX_PAGINAS) await preparar(m, paginasDe(`1-${m.total}`, m.total)!);
  }

  const leer = (costo: number) => run(async () => {
    clave.current ??= crypto.randomUUID();
    const r = await subirManual<Lectura>(manual!.huella, listo!, clave.current, costo);
    if (r.ok || (r.status > 0 && r.status < 500)) clave.current = null;
    if (r.ok) {
      setListo(null);
      // Sin worker se cierra al pedirla: no llega a leerse.
      if (r.data.status === "fallida") setError(motivoDeFalla(r.data.error_code));
      else setLectura(r.data);
    } else if (r.code) {
      const d = await pedir<DatosMarca>("GET", "/marca");
      if (d.ok) setDatos(d.data);
    }
    return r;
  });

  const avance = (texto: string) => (
    <p role="status" className="flex items-center gap-3 text-sm text-headline">
      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-text-soft motion-reduce:animate-none" aria-hidden />
      {texto}
    </p>
  );
  // Con una lectura a la vista se sigue mostrando: desmontarla borraría lo que el dueño ya corrigió.
  const revisando = lectura?.status === "lista";
  if (activa || (trabajando && !revisando)) {
    return (
      <div className="flex flex-col gap-4">
        {avance(trabajando ?? t("Reading your manual. It usually takes a few seconds; you can close this and come back."))}
        <Button type="button" variant="ghost" className="self-start" onClick={alVolver}>{t("Back to the questions")}</Button>
      </div>
    );
  }

  if (lectura && revisando) {
    const sinColores = !lectura.encontrada?.colores?.length;
    const faltan = lectura.encontrada?.sin_leer ?? [];
    return (
      <div className="flex flex-col gap-5">
        {faltan.length > 0 && (
          <p role="status" className="text-sm text-headline">{t("The AI couldn't read these pages: {paginas}. You were only charged for the others.", { paginas: faltan.join(", ") })}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {manual && lectura.modo === "texto" && sinColores && datos.estimado.creditos_hojas.length > 0 && (
            <Button type="button" variant="outline" disabled={!!trabajando} onClick={() => void preparar(manual, lectura.paginas, "imagen")}>{t("Look for the colors in the images")}</Button>
          )}
          {manual && faltan.length > 0 && <Button type="button" variant="outline" disabled={!!trabajando} onClick={() => void preparar(manual, lectura.paginas, lectura.modo)}>{t("Read it again")}</Button>}
          <Button type="button" variant="ghost" size="sm" disabled={!!trabajando} onClick={() => setLectura(null)}>{t("Read another manual or other pages")}</Button>
        </div>
        {manual && trabajando && avance(trabajando)}
        {manual && <FormFeedback error={error ?? undefined} />}
        <Revision key={lectura.id} lectura={lectura} manual={manual} alUsar={alUsar} alVolver={alVolver}>
          {!manual && (
            <>
              <p className="text-sm text-body">{t("To crop the logo, choose the same PDF again. It won't be charged.")}</p>
              {trabajando ? avance(trabajando) : <ElegirPdf alElegir={abrir} alRechazar={setError} />}
              <FormFeedback error={error ?? undefined} />
            </>
          )}
        </Revision>
      </div>
    );
  }

  const { disponibles, restantes_hoy } = datos.estimado;
  const costo = listo && costoDe(datos, listo);
  const paginas = manual && paginasDe(rango, manual.total);
  const alcanza = costo == null || disponibles == null || costo <= disponibles;
  return (
    <div className="flex flex-col gap-5">
      {manual && (
        <p className="flex items-center gap-2 text-sm text-headline">
          <FileText className="h-4 w-4 shrink-0 text-text-soft" aria-hidden />
          <span className="min-w-0 break-words">{manual.total === 1 ? t("{nombre}, 1 page", { nombre }) : t("{nombre}, {total} pages", { nombre, total: manual.total })}</span>
        </p>
      )}
      <ElegirPdf otro={!!manual} alElegir={abrir} alRechazar={setError} />
      <FormFeedback error={error ?? undefined} />
      {manual && (manual.total > MAX_PAGINAS || !listo) && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (paginas) void preparar(manual, paginas); }}>
          <Field
            label={t("Which pages do we read?")}
            htmlFor="manual-paginas"
            className="min-w-0 flex-1 basis-60"
            help={t("Up to {max}. For example: 1-12, 15", { max: MAX_PAGINAS })}
            error={paginas ? undefined : t("Write up to {max} pages between 1 and {total}.", { max: MAX_PAGINAS, total: manual.total })}
          >
            <Input id="manual-paginas" value={rango} onChange={(e) => { setRango(e.target.value); setListo(null); }} />
          </Field>
          {!listo && <Button type="submit" variant="outline" disabled={!paginas}>{t("Prepare these pages")}</Button>}
        </form>
      )}
      {listo && (
        <div className="flex flex-col gap-2 text-sm text-body">
          <p className="text-headline">
            {listo.modo === "texto"
              ? t("We'll send the AI the text of the pages: {n} in total. The PDF stays on your device.", { n: listo.paginas.length })
              : t("We'll send the AI these pages as images: {n} in total. The PDF stays on your device.", { n: listo.paginas.length })}
          </p>
          <p>{t("The text and the images are deleted when it finishes. We keep the brand it finds.")}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
        <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-sm text-body">
          {listo && (costo == null
            ? <p role="status">{t("We can't read scanned manuals right now. Continue with your logo and the questions.")}</p>
            : <p>{disponibles == null ? t("It costs about {creditos} credits.", { creditos: costo }) : t("It costs about {creditos} credits. You have {disponibles} left.", { creditos: costo, disponibles: formatNumber(disponibles) })}</p>)}
          {!alcanza && <p>{t("Your credits aren't enough.")}</p>}
          <p>{restantes_hoy === 0 ? t("You've read today's manuals. You can read another one tomorrow.") : restantes_hoy === 1 ? t("You can read 1 more manual today.") : t("You can read {veces} more manuals today.", { veces: restantes_hoy })}</p>
        </div>
        <Button type="button" variant="ghost" disabled={pending} onClick={alVolver}>{t("Back to the questions")}</Button>
        {listo && costo != null && <Button type="button" variant="accent" loading={pending} disabled={!alcanza || restantes_hoy === 0} onClick={() => void leer(costo)}>{t("Read the manual")}</Button>}
      </div>
    </div>
  );
}

function ElegirPdf({ otro, alElegir, alRechazar }: { otro?: boolean; alElegir: (f: File[]) => void; alRechazar: (motivo: string) => void }) {
  return (
    <Dropzone
      accept={["application/pdf"]}
      maxBytes={MAX_BYTES_MANUAL}
      icono={<FileText className="h-5 w-5" aria-hidden />}
      label={otro ? t("Choose another PDF") : t("Drag or choose your manual")}
      hint={t("PDF up to 20 MB. It opens on your device: the file isn't uploaded.")}
      onFiles={(f) => void alElegir(f)}
      onReject={alRechazar}
    />
  );
}

/** «Página 4» y, si hay duda, «Revísalo». */
function Origen({ pagina, revisar }: { pagina?: number; revisar?: boolean }) {
  if (!pagina) return null;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm text-text-soft">
      {t("Page {n}", { n: pagina })}
      {revisar && <Badge variant="warning">{t("Check it")}</Badge>}
    </span>
  );
}

function Revision({ lectura, manual, alUsar, alVolver, children }: {
  lectura: Lectura;
  manual: Manual | null;
  alUsar: (marca: MarcaConfirmada) => void;
  alVolver: () => void;
  children: React.ReactNode;
}) {
  const encontrada = lectura.encontrada;
  const [marca, setMarca] = useState(() => borradorDe(lectura));
  const [errorTono, setErrorTono] = useState<string>();
  const { run, pending } = useAction({ refresh: false, exitoSilencioso: true });
  const colores = marca.colores ?? [];
  const poner = (c: Partial<MarcaConfirmada>) => setMarca((m) => ({ ...m, ...c }));
  const nada = !encontrada?.colores?.length && !encontrada?.letra_titulos && !encontrada?.letra_textos && !encontrada?.tono && !encontrada?.logo_pagina;

  const usar = () => run(async () => {
    const r = await pedir<Lectura>("PUT", `/marca/${lectura.id}/confirmada`, { ...marca, tono: marca.tono.trim() });
    setErrorTono(r.ok ? undefined : r.fields?.tono);
    if (r.ok) alUsar(r.data.confirmada ?? marca);
    return r;
  });
  const letra = (campo: "letra_titulos" | "letra_textos", id: string, label: string) => {
    const leida = encontrada?.[campo];
    return (
      <div className="flex flex-col gap-2">
        <Field label={label} htmlFor={id} help={leida && !leida.es_la_misma ? t("Your manual asks for {pedida}. The closest one we have is {letra}.", { pedida: leida.pedida, letra: TIPOGRAFIAS[leida.tipografia] }) : undefined}>
          <Select id={id} value={marca[campo] ?? ""} onChange={(e) => poner({ [campo]: (e.target.value || null) as Letra | null })}>
            <option value="">{t("Let the AI choose")}</option>
            {Object.entries(TIPOGRAFIAS).filter(([v]) => v !== "sistema").map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Select>
        </Field>
        <Origen pagina={leida?.pagina} revisar={leida?.revisar} />
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-body">{nada ? t("We didn't find the brand in those pages. You can fill it in here or go back to the questions.") : t("This is what we found. Correct or remove anything before using it: your store doesn't change yet.")}</p>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sh-label text-body">{t("Brand colors")}</legend>
        {colores.map((c, i) => {
          const leido = encontrada?.colores?.find((x) => x.color === c);
          return (
            <div key={i} className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                aria-label={t("Color {n}", { n: i + 1 })}
                value={c}
                onChange={(e) => poner({ colores: colores.map((x, j) => (j === i ? e.target.value : x)) })}
                className="h-9 w-14 cursor-pointer rounded-md border border-control-border bg-bg-deep p-1"
              />
              <span className="text-sm text-headline">{c}</span>
              {i === 0 && <Badge>{t("Main color")}</Badge>}
              <Origen pagina={leido?.pagina} revisar={leido?.revisar} />
              <span className="ml-auto flex items-center">
                {i > 0 && <Button type="button" size="sm" variant="ghost" aria-label={t("Make color {n} the main one", { n: i + 1 })} onClick={() => poner({ colores: [c, ...colores.filter((_, j) => j !== i)] })}>{t("Make it main")}</Button>}
                <Button type="button" size="icon" variant="ghost" aria-label={t("Remove color {n}", { n: i + 1 })} onClick={() => poner({ colores: colores.filter((_, j) => j !== i) })}><X className="h-4 w-4" aria-hidden /></Button>
              </span>
            </div>
          );
        })}
        {colores.length < MAX_COLORES && <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => poner({ colores: [...colores, COLORES_BASE.primario] })}><Plus className="h-4 w-4" aria-hidden /> {t("Add color")}</Button>}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {letra("letra_titulos", "manual-titulos", t("Lettering for titles"))}
        {letra("letra_textos", "manual-textos", t("Lettering for texts"))}
      </div>
      <div className="flex flex-col gap-2">
        <Field label={t("Tone")} htmlFor="manual-tono" help={t("It guides your store's texts. It doesn't change how your agent talks.")} error={errorTono}>
          <Textarea id="manual-tono" maxLength={300} value={marca.tono} onChange={(e) => { setErrorTono(undefined); poner({ tono: e.target.value }); }} />
        </Field>
        {encontrada?.tono && <p className="break-words text-sm text-text-soft">{t("Your manual says: “{cita}”", { cita: encontrada.tono.cita })}</p>}
        <Origen pagina={encontrada?.tono?.pagina} revisar={encontrada?.tono?.revisar} />
      </div>
      <div className="flex flex-col gap-3">
        <span className="text-sh-label text-body">{t("Logo")}</span>
        {marca.logo
          ? (
            <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-headline">
              {t("Logo ready")}
              <Button type="button" size="sm" variant="ghost" onClick={() => poner({ logo: null })}>{t("Remove logo")}</Button>
            </div>
          )
          : manual && <Recorte manual={manual} inicial={encontrada?.logo_pagina ?? null} alRecortar={(logo) => poner({ logo })} />}
        {!marca.logo && !manual && encontrada?.logo_pagina && <p className="text-sm text-body">{t("It's on page {n}.", { n: encontrada.logo_pagina })}</p>}
        {!marca.logo && children}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-border-soft pt-4">
        <Button type="button" variant="ghost" disabled={pending} onClick={alVolver}>{t("Back to the questions")}</Button>
        <Button type="button" variant="accent" loading={pending} onClick={() => void usar()}>{t("Use this brand")}</Button>
      </div>
    </div>
  );
}

const MINIMO = 0.02;
const PASO = 0.01;
const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** La página y el recuadro del logo: se dibuja con el dedo o el ratón, o se mueve con las flechas. */
function Recorte({ manual, inicial, alRecortar }: { manual: Manual; inicial: number | null; alRecortar: (logo: string) => void }) {
  const [pagina, setPagina] = useState(inicial ?? 1);
  const [abierto, setAbierto] = useState(inicial !== null);
  const [recuadro, setRecuadro] = useState<Recuadro>({ x: 0.25, y: 0.25, ancho: 0.5, alto: 0.5 });
  const [estado, setEstado] = useState<{ subiendo?: boolean; error?: string }>({});
  const marco = useRef<HTMLDivElement>(null);
  const desde = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!abierto) return;
    let vivo = true;
    marco.current?.replaceChildren();
    manual.dibujar(pagina, 1200).then(
      (c) => {
        if (!vivo) return;
        c.style.cssText = "display:block;width:100%;height:auto";
        marco.current?.replaceChildren(c);
      },
      (e) => vivo && setEstado({ error: mensajeDe(e) }),
    );
    return () => {
      vivo = false;
    };
  }, [abierto, manual, pagina]);

  if (!abierto) return <Button type="button" variant="outline" className="self-start" onClick={() => setAbierto(true)}>{t("Crop it from the manual")}</Button>;

  const punto = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: acotar((e.clientX - r.left) / (r.width || 1), 0, 1), y: acotar((e.clientY - r.top) / (r.height || 1), 0, 1) };
  };
  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = desde.current;
    if (!a) return;
    const b = punto(e);
    const [ancho, alto] = [Math.max(MINIMO, Math.abs(b.x - a.x)), Math.max(MINIMO, Math.abs(b.y - a.y))];
    setRecuadro({ x: acotar(Math.min(a.x, b.x), 0, 1 - ancho), y: acotar(Math.min(a.y, b.y), 0, 1 - alto), ancho, alto });
  };
  const teclas = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-PASO, 0], ArrowRight: [PASO, 0], ArrowUp: [0, -PASO], ArrowDown: [0, PASO] }[e.key];
    if (!d) return;
    e.preventDefault();
    setRecuadro((r) => e.shiftKey
      ? { ...r, ancho: acotar(r.ancho + d[0], MINIMO, 1 - r.x), alto: acotar(r.alto + d[1], MINIMO, 1 - r.y) }
      : { ...r, x: acotar(r.x + d[0], 0, 1 - r.ancho), y: acotar(r.y + d[1], 0, 1 - r.alto) });
  };
  const usar = async () => {
    setEstado({ subiendo: true });
    try {
      const r = await subirLogo(await recortar(manual, pagina, recuadro));
      if (!r.ok) return setEstado({ error: r.error });
      alRecortar(r.data.logo);
    } catch (e) {
      setEstado({ error: mensajeDe(e) });
    }
  };
  const pct = (v: number) => `${v * 100}%`;

  return (
    <div className="flex flex-col gap-3">
      <Field label={t("Page with the logo")} htmlFor="manual-logo" className="max-w-40">
        <Select id="manual-logo" value={pagina} onChange={(e) => { setPagina(Number(e.target.value)); setEstado({}); }}>
          {Array.from({ length: manual.total }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </Select>
      </Field>
      <p id="manual-recorte-ayuda" className="text-sm text-body">{t("Draw a box around the logo. With the keyboard: arrows to move it, Shift and arrows to resize it.")}</p>
      <div
        className="relative w-full touch-none select-none overflow-hidden border border-border bg-white"
        onPointerDown={(e) => { desde.current = punto(e); e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerMove={mover}
        onPointerUp={(e) => { mover(e); desde.current = null; }}
        onPointerCancel={() => { desde.current = null; }}
      >
        <div ref={marco} className="min-h-40" />
        <div
          role="group"
          tabIndex={0}
          aria-label={t("Box around the logo")}
          aria-describedby="manual-recorte-ayuda"
          onKeyDown={teclas}
          className="absolute cursor-crosshair border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
          style={{ left: pct(recuadro.x), top: pct(recuadro.y), width: pct(recuadro.ancho), height: pct(recuadro.alto) }}
        />
      </div>
      <FormFeedback error={estado.error} />
      <Button type="button" variant="outline" className="self-start" loading={estado.subiendo} onClick={() => void usar()}>{t("Use this crop as the logo")}</Button>
    </div>
  );
}
