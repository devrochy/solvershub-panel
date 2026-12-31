"use client";

import { useState, type FormEvent } from "react";

import { CampoOpcion } from "@/app/(app)/settings/_components/campo-opcion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { CatalogoConfig, WawebPolitica } from "@/lib/api/types";
import { erroresDeRango, indexarCatalogo } from "@/lib/catalogo-config";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { igualProfundo } from "@/lib/configuracion-secciones";
import { toast } from "@/lib/toast-store";
import { useAction } from "@/lib/use-action";
import { cuerpoWaweb, erroresPorClave, exigeAceptarRiesgo, valoresDePolitica } from "@/lib/waweb";
import { t } from "@/lib/i18n";

/**
 * Política anti-baneo de WhatsApp Web (SPEC-37, HU-CFG-05). Solo la ve el master: el catálogo
 * solo trae estas opciones para él y el backend responde 403 al resto. Abrir el envío no
 * solicitado exige leer y aceptar el aviso de riesgo vigente.
 */
export function WawebCard({ politica, catalogo }: { politica: WawebPolitica; catalogo: CatalogoConfig }) {
  const indice = indexarCatalogo(catalogo);
  const opciones = [...indice.values()].filter((o) => o.grupo === "whatsapp_web");
  const [valores, setValores] = useState<Record<string, unknown>>(valoresDePolitica(politica));
  const [guardados, setGuardados] = useState<Record<string, unknown>>(valoresDePolitica(politica));
  const [acepta, setAcepta] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const { run, pending } = useAction();
  useAvisarCambios("waweb", !igualProfundo(valores, guardados) || acepta);

  const exigeRiesgo = exigeAceptarRiesgo(valores, politica);
  const cambiar = (clave: string, valor: unknown) => {
    setValores((prev) => ({ ...prev, [clave]: valor }));
    setErrores((prev) => {
      if (!(clave in prev)) return prev;
      const { [clave]: _quitado, ...resto } = prev; // eslint-disable-line @typescript-eslint/no-unused-vars
      return resto;
    });
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const locales = erroresDeRango(catalogo, valores);
    if (exigeRiesgo && !acepta) locales.acepta_riesgo = t("Accept the risk notice to allow unsolicited messages.");
    setErrores(locales);
    if (Object.keys(locales).length > 0) {
      toast.error(t("Check the highlighted fields before saving."));
      return;
    }
    await run(async () => {
      const res = await fetch("/api/settings/whatsapp-web", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpoWaweb(valores, politica, exigeRiesgo && acepta)),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (!res.ok) {
        setErrores(erroresPorClave(json.fields));
        return {
          ok: false,
          status: res.status,
          error: json.fields ? t("Check the highlighted fields before saving.") : (json.error ?? t("Couldn't save the policy.")),
        };
      }
      setGuardados(valores);
      setAcepta(false);
      return { ok: true, success: t("WhatsApp Web policy saved.") };
    });
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-semibold text-headline">{t("WhatsApp Web (SolversHub team only)")}</h3>
            <p className="text-xs text-text-soft">
              {t("Anti-ban policy for this business's unofficial channel. The business owner doesn't see it.")}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {opciones.map((opcion) => (
              <div key={opcion.clave} className={opcion.tipo === "booleano" ? "md:col-span-2" : undefined}>
                <CampoOpcion
                  opcion={opcion}
                  valores={valores}
                  onChange={cambiar}
                  error={errores[opcion.clave]}
                  etiquetaDe={(clave) => indice.get(clave)?.etiqueta}
                />
              </div>
            ))}
          </div>
          {exigeRiesgo && (
            <label className="flex flex-col gap-1 rounded-md border border-status-warning-fg p-3 text-sm text-headline">
              <span className="flex items-center gap-3">
                <Switch checked={acepta} onCheckedChange={setAcepta} aria-label={t("I accept the risk notice")} />
                {t("I understand the risk: the account may be suspended.")}
              </span>
              <span className="pl-11 text-xs text-text-soft">
                {errores.acepta_riesgo ?? indice.get("waweb_mode")?.explicacion}
              </span>
            </label>
          )}
          <div>
            <Button type="submit" variant="accent" disabled={pending}>
              {pending ? t("Saving…") : t("Save policy")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
