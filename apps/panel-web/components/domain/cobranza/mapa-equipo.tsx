"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map } from "leaflet";

import { COLOR_ESTADO, ETIQUETA_ESTADO, iniciales, type GestorEnElMapa } from "@/lib/cobranza/en-campo";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/** Centro de respaldo cuando todavía no hay nadie en campo (Colombia). */
const CENTRO_POR_DEFECTO: [number, number] = [4.65, -74.1];

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Mapa del equipo en campo (HU-COB-11): un pin por gestor con la jornada abierta, verde si reporta y gris
 * si dejó de reportar. El mapa se crea una vez; con cada sondeo solo se mueven los pines, así no se pierde
 * el zoom del usuario. El encuadre automático se hace la primera vez que hay alguien en el mapa.
 */
export function MapaEquipo({
  gestores,
  alto = 480,
  className,
}: {
  gestores: GestorEnElMapa[];
  alto?: number;
  className?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<{ mapa: Map; pines: LayerGroup; L: typeof import("leaflet"); encuadrado: boolean } | null>(null);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelado = false;
    async function iniciar() {
      try {
        const modulo = await import("leaflet");
        const L = (modulo.default ?? modulo) as typeof import("leaflet");
        if (cancelado || !contenedor.current) return;
        const mapa = L.map(contenedor.current, { zoomControl: true }).setView(CENTRO_POR_DEFECTO, 11);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap",
        }).addTo(mapa);
        mapaRef.current = { mapa, pines: L.layerGroup().addTo(mapa), L, encuadrado: false };
        setListo(true);
      } catch {
        if (!cancelado) setError(true);
      }
    }
    void iniciar();
    return () => {
      cancelado = true;
      mapaRef.current?.mapa.remove();
      mapaRef.current = null;
    };
  }, []);

  useEffect(() => {
    const actual = mapaRef.current;
    if (!listo || !actual) return;
    const { L, mapa, pines } = actual;
    pines.clearLayers();
    for (const g of gestores) {
      const color = COLOR_ESTADO[g.estado];
      const icono = L.divIcon({
        className: "",
        html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${color};color:#fff;font:600 12px/1 system-ui;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)">${escapar(iniciales(g.nombre))}</span>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const detalle = [g.cartera_nombre, ETIQUETA_ESTADO[g.estado]].filter(Boolean).join(" · ");
      L.marker([g.lat, g.lng], { icon: icono, title: `${g.nombre}: ${ETIQUETA_ESTADO[g.estado]}` })
        .bindTooltip(`<strong>${escapar(g.nombre)}</strong><br>${escapar(detalle)}`)
        .addTo(pines);
    }
    if (!actual.encuadrado && gestores.length > 0) {
      mapa.fitBounds(L.latLngBounds(gestores.map((g) => [g.lat, g.lng] as [number, number])), {
        padding: [48, 48],
        maxZoom: 15,
      });
      actual.encuadrado = true;
    }
  }, [gestores, listo]);

  if (error) {
    return (
      <div className={cn("rounded-md border border-border-soft bg-surface-2 p-4 text-sm text-text-soft", className)}>
        {t("Couldn't load the map. The list shows each collector with their status.")}
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden rounded-md border border-border-soft", className)}>
      <div ref={contenedor} role="application" aria-label={t("Map of collectors in the field")} style={{ height: alto }} />
      {!listo && (
        <div className="absolute inset-0 flex items-center justify-center bg-surface-2 text-sm text-text-soft">
          {t("Loading map…")}
        </div>
      )}
    </div>
  );
}
