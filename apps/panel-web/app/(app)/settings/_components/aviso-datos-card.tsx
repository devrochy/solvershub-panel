"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  cuerpoDelAviso,
  MAX_TEXTO_AVISO,
  mensajeDeErrorAviso,
  puedeActivar,
  type AvisoDatos,
} from "@/lib/aviso-datos";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/**
 * Aviso de tratamiento de datos (HU-CRM-16): el texto que el asistente le muestra al cliente en el chat y
 * el interruptor para activarlo. Activarlo exige confirmar que el texto pasó por revisión legal; el
 * borrador que trae el sistema NO está validado legalmente.
 */
export function AvisoDatosCard({
  aviso,
  error,
  puedeEditar,
}: {
  /** Lo que devolvió el servidor; `null` si no se pudo cargar (se muestra `error`). */
  aviso: AvisoDatos | null;
  error?: string;
  puedeEditar: boolean;
}) {
  if (!aviso) {
    return (
      <Card>
        <CardContent role="alert" className="pt-5 text-sm text-status-danger-fg">
          {t("Couldn't load the data notice{value} Reload the page to try again.", { value: error ? `: ${error}` : "." })}
        </CardContent>
      </Card>
    );
  }
  return <Editor aviso={aviso} puedeEditar={puedeEditar} />;
}

function Editor({ aviso, puedeEditar }: { aviso: AvisoDatos; puedeEditar: boolean }) {
  // Si no hay texto propio, se parte del borrador para que el dueño lo vea y lo edite.
  const [texto, setTexto] = useState(aviso.texto_propio || aviso.texto);
  const [activo, setActivo] = useState(aviso.activo);
  const [confirmo, setConfirmo] = useState(false);
  const [vista, setVista] = useState(aviso);
  if (vista !== aviso) {
    setVista(aviso);
    setTexto(aviso.texto_propio || aviso.texto);
    setActivo(aviso.activo);
    setConfirmo(false);
  }
  const { run, pending } = useAction();

  const sinGuardar = texto.trim() !== (aviso.texto_propio || aviso.texto).trim() || activo !== aviso.activo;
  useAvisarCambios("aviso-datos", sinGuardar);
  // Dejar el borrador tal cual no cuenta como texto propio: sigue siendo borrador.
  const sigueBorrador = texto.trim() === aviso.texto.trim() && aviso.es_borrador && !aviso.texto_propio;
  // El servidor pide la confirmación cada vez que se guarda encendido: al activarlo y al cambiar el texto (A-42).
  const pideConfirmar = activo && sinGuardar;
  const faltaConfirmar = pideConfirmar && !puedeActivar(texto, confirmo, false);

  async function guardar() {
    await run(async () => {
      const res = await fetch("/api/customer-data/notice", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpoDelAviso(activo, sigueBorrador ? "" : texto, confirmo)),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: unknown };
      if (!res.ok) {
        const mensaje = typeof json.error === "string" ? json.error : undefined;
        return { ok: false, status: res.status, error: mensajeDeErrorAviso(res.status, mensaje) };
      }
      return { ok: true, success: activo ? t("Data notice saved.") : t("Data notice turned off.") };
    });
  }

  return (
    <section aria-labelledby="aviso-datos-titulo" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="aviso-datos-titulo" className="text-sm font-semibold text-headline">
          {t("Data processing notice")}
        </h3>
        <Badge variant={aviso.activo ? "success" : "neutral"}>{aviso.activo ? t("Active||activo") : t("Off||apagado")}</Badge>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <p className="max-w-2xl text-sm text-text-soft">
            {t("When it's on, the assistant shows this notice to the customer in the chat (once for each version of the text) and only saves what's essential until they reply “acepto”. If the customer says “no”, they aren't pushed. When off, everything works as usual.")}
          </p>
          {aviso.es_borrador && !aviso.texto_propio && (
            <p role="note" className="flex items-start gap-2 text-sm text-status-warning-fg">
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              {t("This text is a draft and hasn't been legally validated. Run it by whoever advises the business on legal matters before turning it on.")}
            </p>
          )}
          <Field label={t("Notice text")} htmlFor="aviso-texto" help={t("{length} of {MAX_TEXTO_AVISO} characters", { length: texto.length, MAX_TEXTO_AVISO })}>
            <Textarea
              id="aviso-texto"
              value={texto}
              rows={5}
              maxLength={MAX_TEXTO_AVISO}
              disabled={!puedeEditar || pending}
              onChange={(e) => setTexto(e.target.value)}
            />
          </Field>
          {puedeEditar ? (
            <>
              <label htmlFor="aviso-activo" className="flex items-center justify-between gap-4 text-sm text-headline">
                {t("Show the notice in the chat")}
                <Switch id="aviso-activo" checked={activo} disabled={pending} onCheckedChange={setActivo} />
              </label>
              {pideConfirmar && (
                <Checkbox
                  id="aviso-revision-legal"
                  label={t("I confirm this text was legally reviewed.")}
                  checked={confirmo}
                  disabled={pending}
                  onCheckedChange={setConfirmo}
                />
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="accent" disabled={pending || !sinGuardar || faltaConfirmar} onClick={guardar}>
                  {pending ? t("Saving…") : t("Save notice")}
                </Button>
                {sinGuardar && !pending && <span className="text-sm text-text-soft">{t("You have unsaved changes.")}</span>}
              </div>
            </>
          ) : (
            <p role="note" className="text-sm text-text-soft">
              {t("You can only view these settings. To change them, ask whoever manages the business for access.")}
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
