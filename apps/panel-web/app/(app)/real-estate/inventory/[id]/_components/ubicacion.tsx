"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { MapaDireccion } from "@/components/domain/cliente/mapa-direccion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, mensajeDeError, type InmuebleDetalle } from "@/lib/inmobiliario";
import { localized, t } from "@/lib/i18n";

const FUENTES: Record<string, string> = localized(() => ({
  panel: t("placed by an advisor in the panel"),
  import: t("imported from the file (approximate)"),
  pin: t("sent by the owner"),
}));

/** Mapa con el pin del inmueble (HU-INMO-11): el asesor lo mueve y «Confirmar ubicación» la deja con fuente «panel». */
export function Ubicacion({ inmueble }: { inmueble: InmuebleDetalle }) {
  const router = useRouter();
  const [punto, setPunto] = useState<[number, number] | null>(
    inmueble.lat != null && inmueble.lng != null ? [inmueble.lat, inmueble.lng] : null,
  );
  const [movido, setMovido] = useState(false);
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string; ok?: string }>({});

  async function confirmar() {
    if (!punto) return;
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/inmuebles/${inmueble.id}/ubicacion`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat: punto[0], lng: punto[1] }),
    });
    if (!res.ok) {
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), t("Couldn't save the location.")) });
      return;
    }
    setMovido(false);
    setEstado({ ok: t("Location confirmed.") });
    router.refresh();
  }

  const fuente = inmueble.ubicacion_fuente ? (FUENTES[inmueble.ubicacion_fuente] ?? inmueble.ubicacion_fuente) : null;
  return (
    <section className="flex flex-col gap-3" aria-label={t("Location")}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-headline">{t("Location")}</h2>
        {inmueble.ubicacion_confirmada ? <Badge variant="success">{t("Confirmed||confirmada")}</Badge> : <Badge variant="warning">{t("Unconfirmed")}</Badge>}
      </div>
      <p className="text-sm text-text-soft">
        {punto ? fuente ? t("Drag the pin or tap the map where the property is. Currently: {fuente}.", { fuente }) : t("Drag the pin or tap the map where the property is.") : fuente ? t("Tap the map to drop the pin. Currently: {fuente}.", { fuente }) : t("Tap the map to drop the pin.")}
      </p>
      <MapaDireccion
        latitud={punto?.[0]}
        longitud={punto?.[1]}
        nombre={inmueble.codigo}
        alto={280}
        onCambio={(lat, lng) => {
          setPunto([lat, lng]);
          setMovido(true);
        }}
      />
      <FormFeedback error={estado.error} success={estado.ok} />
      <div>
        <Button onClick={confirmar} disabled={!punto || estado.cargando || (inmueble.ubicacion_confirmada && !movido)}>
          {estado.cargando ? t("Saving…") : t("Confirm location")}
        </Button>
      </div>
    </section>
  );
}
