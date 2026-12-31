"use client";

import { useAtajos } from "@/components/shell/atajos-context";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Switch } from "@/components/ui/switch";
import { t } from "@/lib/i18n";

/**
 * Preferencias de accesibilidad de quien usa el panel (HU-DS-05). No son del negocio:
 * se guardan en este navegador y no afectan a los demás colaboradores.
 */
export function AccesibilidadPanel() {
  const atajos = useAtajos();
  if (!atajos) return null;

  return (
    <section className="flex max-w-2xl flex-col gap-4 rounded-lg border border-border-soft bg-surface p-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-headline">{t("Accessibility")}</h2>
        <p className="mt-1 text-sh-dense text-body">{t("Only for you and in this browser.")}</p>
      </div>
      <div className="flex items-start justify-between gap-6">
        <div>
          <label htmlFor="pref-atajos" className="text-sh-dense font-medium text-headline">
            {t("Single-key shortcuts")}
          </label>
          <p className="mt-1 text-sh-caption text-text-soft">
            <Kbd keys={["/"]} />, <Kbd keys={["["]} />, <Kbd keys={["?"]} /> {t("and")} <Kbd keys={["g"]} /> {t("followed by a letter. Turn them off if you use a screen reader or voice dictation and they fire by accident. Ctrl K still opens the palette.")}
          </p>
        </div>
        <Switch id="pref-atajos" checked={atajos.atajosActivos} onCheckedChange={atajos.cambiarAtajos} />
      </div>
      <div>
        <Button variant="outline" size="sm" onClick={atajos.abrirAyuda}>
          {t("View all shortcuts")}
        </Button>
      </div>
    </section>
  );
}
