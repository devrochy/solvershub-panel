"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";

import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/**
 * «Conectar con Instagram» (Instagram Login, HU-CHAN-04 ruta b): no hace falta una Página de Facebook. El backend da la
 * dirección de autorización de Instagram (con un `state` de un solo uso atado a este negocio y a quien la pidió); aquí solo
 * se manda el navegador allí. Instagram devuelve a `/conexiones/instagram/callback`.
 */
export function InstagramLogin() {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<{ error: string; code?: string }>();

  async function empezar() {
    setCargando(true);
    setError(undefined);
    const res = await fetch("/api/meta/instagram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_start" }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string; url?: string };
    if (!res.ok || !json.url) {
      // El plan puede no incluir Instagram (`plan_channel_not_included`): sale con «Mejorar mi plan».
      setError({ error: json.error ?? t("Couldn't start the Instagram connection."), code: json.code });
      setCargando(false);
      return;
    }
    // Se sale del panel hacia Instagram: no se vuelve a habilitar el botón (la página se descarga).
    window.location.assign(json.url);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-prose text-sm text-body">
        {t("Sign in with the business's own Instagram account and authorize SolversHub to read and reply to its direct messages. You don't need a Facebook Page. The account must be professional (business or creator).")}
      </p>
      <ResultadoConPlan error={error?.error} code={error?.code} />
      <div>
        <Button variant="accent" disabled={cargando} onClick={() => void empezar()}>
          <ExternalLink className="h-4 w-4" aria-hidden />
          {cargando ? t("Opening Instagram…") : t("Connect with Instagram")}
        </Button>
      </div>
    </div>
  );
}
