"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";
import type { Map } from "leaflet";

import { COLOR_ESTADO, ETIQUETA_ESTADO, iniciales, type GestorEnElMapa } from "@/lib/cobranza/en-campo";
import { colorDeTrayecto, type ParadaDelMapa } from "@/lib/cobranza/mapa-ruta";
import { cn } from "@/lib/utils";
import { t as texto } from "@/lib/i18n";

type Punto = { lat: number; lng: number };

/**
 * Mapa de la ruta del día (Leaflet + OpenStreetMap): paradas numeradas en el orden del plan, un color por
 * trayecto y, si existe, el recorrido real del gestor en línea punteada (HU-COB-04, SPEC-56). Con la
 * jornada abierta, el pin del gestor en su última posición (HU-COB-11).
 */
export function MapaRuta({
  paradas,
  recorridoReal,
  gestor,
  alto = 360,
  className,
}: {
  paradas: ParadaDelMapa[];
  recorridoReal?: Punto[];
  gestor?: GestorEnElMapa | null;
  alto?: number;
  className?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelado = false;
    let mapa: Map | null = null;
    async function iniciar() {
      try {
        const modulo = await import("leaflet");
        const L = (modulo.default ?? modulo) as typeof import("leaflet");
        if (cancelado || !contenedor.current) return;
        mapa = L.map(contenedor.current, { zoomControl: true });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap",
        }).addTo(mapa);
        const todos: [number, number][] = [];
        const trayectos = new Set(paradas.map((p) => p.trayecto));
        for (const t of trayectos) {
          const del = paradas.filter((p) => p.trayecto === t);
          const color = colorDeTrayecto(t);
          L.polyline(
            del.map((p) => [p.lat, p.lng] as [number, number]),
            { color, weight: 3, opacity: 0.8 },
          ).addTo(mapa);
          for (const p of del) {
            const icono = L.divIcon({
              className: "",
              html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${color};color:#fff;font:600 12px/1 system-ui;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)">${p.orden}</span>`,
              iconSize: [24, 24],
              iconAnchor: [12, 12],
            });
            L.marker([p.lat, p.lng], { icon: icono, title: `${p.orden}. ${p.cliente}` }).addTo(mapa);
            todos.push([p.lat, p.lng]);
          }
        }
        if (recorridoReal && recorridoReal.length > 1) {
          const linea = recorridoReal.map((p) => [p.lat, p.lng] as [number, number]);
          L.polyline(linea, { color: "#334155", weight: 3, dashArray: "6 6" }).addTo(mapa);
          todos.push(...linea);
        }
        if (gestor) {
          const icono = L.divIcon({
            className: "",
            html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${COLOR_ESTADO[gestor.estado]};color:#fff;font:600 12px/1 system-ui;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.55)">${iniciales(gestor.nombre).replace(/[&<>"']/g, "")}</span>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          });
          L.marker([gestor.lat, gestor.lng], { icon: icono, zIndexOffset: 1000, title: `${gestor.nombre}: ${ETIQUETA_ESTADO[gestor.estado]}` }).addTo(mapa);
          todos.push([gestor.lat, gestor.lng]);
        }
        if (todos.length > 0) mapa.fitBounds(L.latLngBounds(todos), { padding: [24, 24], maxZoom: 16 });
        else mapa.setView([4.65, -74.1], 11);
        setListo(true);
      } catch {
        if (!cancelado) setError(true);
      }
    }
    void iniciar();
    return () => {
      cancelado = true;
      mapa?.remove();
    };
  }, [paradas, recorridoReal, gestor]);

  if (error) {
    return (
      <div className={cn("rounded-md border border-border-soft bg-surface-2 p-4 text-sm text-text-soft", className)}>
        {texto("Couldn't load the map. The list below has the same order.")}
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden rounded-md border border-border-soft", className)}>
      <div ref={contenedor} role="application" aria-label={texto("Map of today's route")} style={{ height: alto }} />
      {!listo && (
        <div className="absolute inset-0 flex items-center justify-center bg-surface-2 text-sm text-text-soft">
          {texto("Loading map…")}
        </div>
      )}
    </div>
  );
}
