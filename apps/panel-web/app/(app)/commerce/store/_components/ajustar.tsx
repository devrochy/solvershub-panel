"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";

import { pedir } from "@/app/(app)/commerce/store/_components/api";
import { CambiosSinGuardar } from "@/app/(app)/commerce/store/_components/ia";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format";
import { joinList, t } from "@/lib/i18n";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import {
  AJUSTE_VIEJO, MAX_PEDIDO, nombreDelCampo, nombreDeSeccion, porSeccion, valorEnPalabras,
  type Ajuste, type Ajustes, type Diferencia,
} from "@/lib/tienda-ajustes";
import { motivoDeFalla, nombresDeCampos } from "@/lib/tienda-ia";
import { useAction } from "@/lib/use-action";

const CADA_MS = 2000;

/** En qué va el último ajuste. Se vuelve a leer cuando cambia la tienda: la diferencia se mide contra el borrador de ese momento. */
export function useAjustes(inicial: Ajustes | null, edicion: number) {
  const [datos, setDatos] = useState(inicial);
  const recargar = useCallback(async () => {
    const r = await pedir<Ajustes>("GET", "/ajustes");
    if (r.ok) setDatos(r.data);
  }, []);
  const ponerUltimo = useCallback((ultimo: Ajuste) => setDatos((d) => d && { ...d, ultimo }), []);
  const hay = !!inicial;
  const leida = useRef(edicion);
  useEffect(() => {
    if (!hay || leida.current === edicion) return;
    leida.current = edicion;
    void recargar();
  }, [hay, edicion, recargar]);

  const activo = datos?.ultimo?.situacion === "en_marcha" ? datos.ultimo.id : null;
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout>;
    const mirar = async () => {
      const r = await pedir<Ajuste>("GET", `/ajustes/${activo}`);
      if (!vivo) return;
      if (r.ok && r.data.situacion !== "en_marcha") {
        ponerUltimo(r.data);
        void recargar();
      } else if (r.ok || ![401, 403, 404].includes(r.status)) reloj = setTimeout(mirar, CADA_MS);
    };
    reloj = setTimeout(mirar, CADA_MS);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
  }, [activo, ponerUltimo, recargar]);

  return { datos, recargar, ponerUltimo, activo: !!activo };
}

interface Props {
  datos: Ajustes;
  sucio: boolean;
  ocupado: boolean;
  /** La IA está haciendo las propuestas: solo trabaja en una cosa a la vez. */
  esperandoPropuestas: boolean;
  recargar: () => Promise<void>;
  alCambiar: (ajuste: Ajuste) => void;
  alAplicar: (ajuste: Ajuste) => Promise<void>;
  /** Vacío: lo último que se aplicó no fue un ajuste. */
  alDeshacer?: () => void;
  alGuardar: () => void;
  alDescartarCambios: () => void;
}

/** Escribir qué cambiar, ver la diferencia y decidir. Nada toca la tienda hasta «Aplicar». */
export function Ajustar(props: Props) {
  const { datos, sucio, ocupado, alCambiar, alAplicar, alDeshacer, alGuardar, alDescartarCambios, recargar } = props;
  const { ultimo } = datos;
  const accion = useAction({ refresh: false, exitoSilencioso: true });
  const situacion = ultimo?.situacion;
  const quieto = ocupado || accion.pending;

  const descartar = (a: Ajuste) => accion.run(async () => {
    const r = await pedir<Ajuste>("POST", `/ajustes/${a.id}/descartar`);
    if (r.ok) alCambiar(r.data);
    else if (r.code && AJUSTE_VIEJO.has(r.code)) await recargar();
    return r;
  });

  return (
    <Card>
      <CardHeader><CardTitle as="h2">{t("Ask for a change in your own words")}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {sucio && situacion !== "en_marcha" && <CambiosSinGuardar ocupado={quieto} alGuardar={alGuardar} alDescartar={alDescartarCambios}>{t("You have unsaved changes. Save or discard them to continue with AI.")}</CambiosSinGuardar>}
        <div role="status" className="flex flex-col gap-3 empty:hidden">
          {situacion === "en_marcha" && (
            <p className="flex items-start gap-3 text-sm text-body">
              <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-text-soft motion-reduce:animate-none" aria-hidden />
              <span><strong className="block font-medium text-headline">{t("Working on your change")}</strong>{t("It takes a few seconds. You can keep editing.")}</span>
            </p>
          )}
          {situacion === "fallido" && <p className="text-sm text-headline">{motivoDeFalla(ultimo?.error_code)}</p>}
          {situacion === "no_aplica" && <p className="text-sm text-headline">{t("You edited the part this change was going to touch. Ask for it again.")}</p>}
          {situacion === "sin_cambios" && <p className="text-sm text-headline">{t("Your store stays the same.")}</p>}
          {situacion === "pendiente" && <p className="text-sm text-headline">{t("This is what would change. Your store stays the same until you apply it.")}</p>}
        </div>
        {ultimo && (situacion === "pendiente" || situacion === "sin_cambios") && <NoSeHizo ajuste={ultimo} />}
        {ultimo && situacion === "pendiente" ? (
          <>
            <blockquote className="border-l-2 border-border-soft pl-3 text-sm text-body">{ultimo.pedido}</blockquote>
            <Cambios diferencia={ultimo.diferencia} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="accent" disabled={quieto || sucio} onClick={() => void alAplicar(ultimo)}>{t("Apply||ajuste")}</Button>
              <Button type="button" variant="ghost" disabled={quieto} onClick={() => void descartar(ultimo)}>{t("Discard")}</Button>
            </div>
          </>
        ) : situacion !== "en_marcha" && <Pedir {...props} ocupado={quieto} key={`${ultimo?.id}${situacion}`} />}
        {alDeshacer && situacion !== "en_marcha" && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
            <p className="min-w-0 flex-1 basis-60 text-sm text-body">{sucio ? t("To undo the last change, save or discard yours first.") : t("Didn't like the last change you applied?")}</p>
            <Button type="button" variant="outline" disabled={quieto || sucio} onClick={alDeshacer}>{t("Undo the last change")}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Pedir({ datos, sucio, ocupado, esperandoPropuestas, recargar, alCambiar }: Props) {
  const { ultimo, estimado: { creditos, disponibles, alcanza, restantes_hoy } } = datos;
  const repetir = ultimo && ["fallido", "no_aplica", "sin_cambios", "descartado"].includes(ultimo.situacion);
  const [pedido, setPedido] = useState(repetir ? ultimo.pedido : "");
  const [error, setError] = useState<string>();
  // Una por intento: si se corta la red, repetir el clic no cobra otra vez.
  const clave = useRef<string | null>(null);
  const { run, pending } = useAction({ refresh: false, exitoSilencioso: true });
  const ejemplos = [t("A more understated hero, and desserts first"), t("Dark background and red buttons"), t("Hide the announcement and change the slogan")];

  const enviar = () => run(async () => {
    if (!pedido.trim()) {
      setError(t("Tell us what you want to change."));
      document.getElementById("ajuste-pedido")?.focus();
      return { ok: false, error: t("Tell us what you want to change.") };
    }
    clave.current ??= crypto.randomUUID();
    const r = await pedir<Ajuste>("POST", "/ajustes", { pedido: pedido.trim(), clave: clave.current, confirmo_creditos: creditos });
    // Un 5xx puede llegar con el pedido ya aceptado: se conserva la clave.
    if (r.ok || (r.status > 0 && r.status < 500)) clave.current = null;
    if (!r.ok && r.fields?.pedido) setError(r.fields.pedido);
    if (r.ok) alCambiar(r.data);
    else if (r.code && AJUSTE_VIEJO.has(r.code)) await recargar();
    return r;
  });
  const escribir = (texto: string) => {
    setPedido(texto);
    setError(undefined);
    clave.current = null;
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <Field label={t("What do you want to change?")} htmlFor="ajuste-pedido" error={error} help={t("Look, texts and order of the sections. Prices, stock and policies aren't touched.")}>
        <Textarea id="ajuste-pedido" maxLength={MAX_PEDIDO} value={pedido} onChange={(e) => escribir(e.target.value)} />
      </Field>
      <div role="group" aria-label={t("Examples")} className="flex flex-wrap gap-2">
        {ejemplos.map((e) => <Button key={e} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-2 text-left" onClick={() => { escribir(e); document.getElementById("ajuste-pedido")?.focus(); }}>{e}</Button>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-sm text-body">
          <p>{disponibles == null ? t("It costs about {creditos} credits.", { creditos }) : t("It costs about {creditos} credits. You have {disponibles} left.", { creditos, disponibles: formatNumber(disponibles) })}</p>
          <p>{esperandoPropuestas ? t("The AI is preparing your proposals. You can ask for changes when it finishes.") : restantes_hoy === 0 ? t("You've used today's changes. You can ask for more tomorrow.") : !alcanza ? t("Your credits aren't enough.") : restantes_hoy === 1 ? t("You can ask for 1 more change today.") : t("You can ask for {veces} more changes today.", { veces: restantes_hoy })}</p>
        </div>
        {!alcanza && restantes_hoy > 0
          ? <Button asChild variant="outline"><Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN()}</Link></Button>
          : <Button type="submit" variant="outline" loading={pending} disabled={ocupado || sucio || esperandoPropuestas || restantes_hoy === 0}>{t("See what would change")}</Button>}
      </div>
    </form>
  );
}

/** Lo que se pidió y no se hizo: dónde se cambia, o qué texto se quedó como estaba. */
function NoSeHizo({ ajuste }: { ajuste: Ajuste }) {
  const rechazados = nombresDeCampos(ajuste.rechazados);
  if (!ajuste.no_se_puede.length && !ajuste.rechazados.length) return null;
  return (
    <div className="flex flex-col gap-2 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
      <p className="font-medium">{t("This part wasn't done")}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {ajuste.no_se_puede.map((m) => <li key={m.codigo}>{m.mensaje}</li>)}
        {ajuste.rechazados.length > 0 && (
          <li>{rechazados.length ? t("We kept the text you had where the AI claimed something no one has checked: {campos}. If it's true, write it word for word in your request.", { campos: joinList(rechazados) }) : t("We kept the text you had where the AI claimed something no one has checked.")}</li>
        )}
      </ul>
    </div>
  );
}

function Cambios({ diferencia }: { diferencia: readonly Diferencia[] }) {
  return (
    <ul aria-label={t("What would change")} className="flex flex-col divide-y divide-border-soft border-y border-border-soft">
      {porSeccion(diferencia).map(({ nombre, filas }, i) => {
        const orden = filas.find((f) => f.campo === "orden");
        const suelta = filas.find((f) => f.campo === "agregada" || f.campo === "quitada");
        const campos = filas.filter((f) => f !== orden && f !== suelta);
        return (
          <li key={i} className="flex flex-col gap-3 py-4">
            <p className="text-sm font-medium text-headline">
              {nombre ?? t("The whole page")}
              {suelta && <span className="font-normal text-body"> {suelta.campo === "agregada" ? t("(new section)") : t("(removed)||seccion")}</span>}
            </p>
            {campos.length > 0 && (
              <dl className="flex flex-col gap-3">
                {campos.map((d) => (
                  <div key={d.campo} className="grid gap-1 text-sm sm:grid-cols-[12rem_1fr] sm:gap-4">
                    <dt className="text-text-soft">{nombreDelCampo(d)}</dt>
                    <dd className="flex min-w-0 flex-col gap-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-2">
                        {!suelta && <><Valor d={d} valores={d.antes} antes /><ArrowRight className="h-4 w-4 shrink-0 text-text-soft" aria-hidden /></>}
                        <Valor d={d} valores={d.despues} />
                      </span>
                      {d.dictado && <strong className="font-medium text-headline">{t("You wrote this yourself. Confirm it's true.")}</strong>}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {orden && (
              <div className="flex flex-col gap-1 text-sm">
                <p className="text-text-soft">{t("The sections would go in this order")}</p>
                <ol className="flex list-decimal flex-col gap-1 pl-5 text-headline">{(orden.orden_despues ?? []).map((s, n) => <li key={n}>{nombreDeSeccion(s)}</li>)}</ol>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Valor({ d, valores, antes = false }: { d: Diferencia; valores: Diferencia["antes"]; antes?: boolean }) {
  const color = d.campo.startsWith("tema.colores.") ? valores[0] : null;
  return (
    <span className={`flex min-w-0 items-center gap-2 ${antes ? "text-body" : "font-medium text-headline"}`}>
      <span className="sr-only">{antes ? t("Before:") : t("After:")}</span>
      {color && <span aria-hidden className="h-5 w-5 shrink-0 rounded border border-control-border" style={{ background: color }} />}
      <span className="min-w-0 break-words">{color ?? valorEnPalabras(d.campo, valores)}</span>
    </span>
  );
}
