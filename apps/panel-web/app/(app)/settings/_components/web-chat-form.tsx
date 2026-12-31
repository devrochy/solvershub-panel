"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";

import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/settings/_components/solo-lectura";
import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { CatalogoConfig, WebChatSettings } from "@/lib/api/types";
import { ayudaDelCatalogo, indexarCatalogo } from "@/lib/catalogo-config";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/** Chat web embebible: habilita el widget, dominios permitidos y Turnstile. */
export function WebChatForm({
  webChat,
  catalogo = null,
  puedeEditar = true,
  conFragmento = true,
}: {
  webChat: WebChatSettings;
  catalogo?: CatalogoConfig | null;
  puedeEditar?: boolean;
  /** La ficha de la conexión (HU-UX-09) muestra el fragmento en su pestaña Instalación. */
  conFragmento?: boolean;
}) {
  const indice = useMemo(() => indexarCatalogo(catalogo), [catalogo]);
  const [enabled, setEnabled] = useState(webChat.enabled);
  const [originsText, setOriginsText] = useState(webChat.allowed_origins.join("\n"));
  // Lo último guardado, para saber si hay cambios sin guardar.
  const [guardado, setGuardado] = useState({
    enabled: webChat.enabled,
    originsText: webChat.allowed_origins.join("\n"),
    turnstileSiteKey: webChat.turnstile_site_key || "",
  });
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(webChat.turnstile_site_key || "");
  const [turnstileConfigured, setTurnstileConfigured] = useState(webChat.turnstile_configured);
  const [turnstile, setTurnstile] = useState("");
  const [quitarTurnstile, setQuitarTurnstile] = useState(false);
  const [rotateKey, setRotateKey] = useState(false);
  const [avanzado, setAvanzado] = useState(false);
  const [snippet, setSnippet] = useState(webChat.snippet);
  const { run, pending } = useAction();
  useAvisarCambios(
    "chat-web",
    enabled !== guardado.enabled ||
      originsText !== guardado.originsText ||
      turnstileSiteKey !== guardado.turnstileSiteKey ||
      turnstile.trim() !== "" ||
      quitarTurnstile ||
      rotateKey,
  );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const allowed_origins = originsText
      .split(/[\n,]/)
      .map((o) => o.trim())
      .filter(Boolean);
    const siteKey = turnstileSiteKey.trim();
    // undefined = no tocar. Solo se manda si cambió (o si se quita la protección): así un
    // negocio con una configuración vieja puede guardar otros cambios sin tocar Turnstile.
    let turnstile_site_key: string | undefined;
    if (quitarTurnstile) turnstile_site_key = "";
    else if (siteKey !== guardado.turnstileSiteKey) turnstile_site_key = siteKey;
    const turnstile_secret = quitarTurnstile ? "" : turnstile.trim() || undefined;
    await run(async () => {
      const res = await fetch("/api/settings/web-chat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          allowed_origins,
          turnstile_site_key,
          // La secret key solo se manda si el usuario escribe una nueva.
          turnstile_secret,
          rotate_key: rotateKey,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as Partial<WebChatSettings> & { error?: string; code?: string };
      // Prender el chat web es un alta de conexión: con el tope del plan lleno, el toast ofrece mejorarlo (HU-BILL-19).
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? t("Couldn't save the web chat."), code: json.code };
      const siteKeyGuardada = json.turnstile_site_key ?? (quitarTurnstile ? "" : turnstileSiteKey.trim());
      setGuardado({ enabled, originsText, turnstileSiteKey: siteKeyGuardada });
      setTurnstileSiteKey(siteKeyGuardada);
      setTurnstileConfigured(Boolean(json.turnstile_configured));
      setSnippet(json.snippet ?? "");
      setRotateKey(false);
      setTurnstile("");
      setQuitarTurnstile(false);
      return { ok: true, success: t("Web chat saved.") };
    });
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-headline">{t("Show the chat on my site")}</p>
              <p className="text-xs text-text-soft">{t("Your visitors talk to the same agent that serves your other channels.")}</p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label={t("Show the chat on my site")} />
          </div>

          <Field
            label={t("Sites where it appears")}
            htmlFor="allowed_origins"
            help={ayudaDelCatalogo(indice, "web_chat_allowed_origins", t("One per line, starting with https://. The chat only appears on these sites."))}
          >
            <Textarea
              id="allowed_origins"
              rows={4}
              value={originsText}
              onChange={(e) => setOriginsText(e.target.value)}
              placeholder="https://tunegocio.com"
            />
          </Field>

          <button
            type="button"
            aria-expanded={avanzado}
            aria-controls="chat-web-avanzado"
            onClick={() => setAvanzado((v) => !v)}
            className="flex items-center justify-between rounded-md border border-dashed border-border px-3 py-2.5 text-left text-sm text-body hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
          >
            {t("Advanced: bot protection and chat key")}
            <ChevronDown aria-hidden className={`h-4 w-4 text-text-soft transition-transform duration-150 ${avanzado ? "rotate-180" : ""}`} />
          </button>
          {avanzado && (
            <div id="chat-web-avanzado" className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-md border border-border/60 p-3">
                <div>
                  <p className="text-sm font-medium text-headline">{t("Bot protection (Turnstile)")}</p>
                  <p className="text-xs text-text-soft">
                    {t("Create a Turnstile widget in Cloudflare for the site where the chat lives and paste its two keys. The chat will ask for verification before sending.")}
                  </p>
                </div>
                <Field
                  label={t("Site key (public)")}
                  htmlFor="turnstile_site_key"
                  help={t("Cloudflare → Turnstile → your widget → Site key. It can be shown; it isn't secret.")}
                >
                  <Input
                    id="turnstile_site_key"
                    value={turnstileSiteKey}
                    onChange={(e) => setTurnstileSiteKey(e.target.value)}
                    placeholder="0x4AAAAAAA…"
                    autoComplete="off"
                    disabled={quitarTurnstile}
                  />
                </Field>
                <Field
                  label={t("Secret key (private)")}
                  htmlFor="turnstile_secret"
                  help={
                    turnstileConfigured
                      ? t("Already set up. Enter a new one only if you want to change it.")
                      : t("The secret key of the same widget. It isn't shown again after saving.")
                  }
                >
                  <InputPassword
                    etiqueta={t("secret key")}
                    id="turnstile_secret"
                    value={turnstile}
                    onChange={(e) => setTurnstile(e.target.value)}
                    autoComplete="off"
                    disabled={quitarTurnstile}
                  />
                </Field>
                {turnstileConfigured || turnstileSiteKey ? (
                  <Checkbox
                    id="quitar-turnstile"
                    label={t("Remove anti-bot protection")}
                    checked={quitarTurnstile}
                    onCheckedChange={setQuitarTurnstile}
                  />
                ) : null}
                {quitarTurnstile ? (
                  <p className="text-xs text-text-soft">
                    {t("Saving deletes the site key and the secret key; the chat will stop asking for verification.")}
                  </p>
                ) : null}
              </div>
              <Checkbox
                id="rotar-clave-chat-web"
                label={t("Change the chat key (the snippet you already pasted will stop working)")}
                checked={rotateKey}
                onCheckedChange={setRotateKey}
              />
            </div>
          )}
          </ControlesEditables>

          {conFragmento && snippet ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-headline">{t("Snippet for your site")}</p>
                <BotonCopiar texto={snippet} etiqueta={t("Copy snippet")} />
              </div>
              <pre className="overflow-x-auto rounded-md bg-bg-deep px-3 py-3 font-mono text-xs text-body">
                <code>{snippet}</code>
              </pre>
            </div>
          ) : null}

          {puedeEditar ? (
            <div>
              <Button type="submit" variant="accent" loading={pending}>
                {t("Save")}
              </Button>
            </div>
          ) : (
            <AvisoSoloLectura />
          )}
        </form>
      </CardContent>
    </Card>
  );
}
