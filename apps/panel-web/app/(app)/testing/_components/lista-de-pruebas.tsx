"use client";

import { useState, type KeyboardEvent } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import type { QaItem } from "@/lib/api/types";
import { agrupar, areas, entornos, subsecciones, type Filtros } from "@/lib/qa/lista";
import { cn } from "@/lib/utils";

import { IconoEstado } from "./icono-estado";
import { localizedList, t } from "@/lib/i18n";

const ESTADOS_A_LA_VISTA = localizedList(() => [
  { value: "pendientes", label: t("Unfinished") },
  { value: "falla", label: t("Failed||con-falla") },
  { value: "todas", label: t("All||todas") },
]);

/**
 * Lista lateral de pruebas (HU-QA-03 y HU-QA-08): buscador, filtros y las pruebas agrupadas
 * por entorno (Panel, APK, WhatsApp, Web, API), por sección y por subsección, con lo que llevo
 * terminado de cada nivel. Cada prueba es un botón (la elegida con `aria-current`); con el foco
 * en la lista, ↑ y ↓ cambian de prueba e Inicio y Fin van a los extremos.
 */
export function ListaDePruebas({
  items,
  visibles,
  filtros,
  onFiltros,
  seleccion,
  onElegir,
  estadoDe,
}: {
  items: QaItem[];
  visibles: QaItem[];
  filtros: Filtros;
  onFiltros: (f: Filtros) => void;
  seleccion: string | null;
  onElegir: (slug: string) => void;
  estadoDe: (slug: string) => string;
}) {
  const [plegados, setPlegados] = useState<Set<string>>(new Set());
  const grupos = agrupar(visibles, estadoDe);
  const ordenVisible = grupos
    .filter((g) => !plegados.has(g.id))
    .flatMap((g) =>
      g.areas
        .filter((a) => !plegados.has(a.id))
        .flatMap((a) => a.subsecciones.filter((s) => !plegados.has(s.id)).flatMap((s) => s.items)),
    );

  function alternar(id: string) {
    setPlegados((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });
  }

  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    if (ordenVisible.length === 0) return;
    const i = ordenVisible.findIndex((x) => x.slug === seleccion);
    let destino: number | null = null;
    if (e.key === "ArrowDown") destino = Math.min(i + 1, ordenVisible.length - 1);
    if (e.key === "ArrowUp") destino = Math.max(i - 1, 0);
    if (e.key === "Home") destino = 0;
    if (e.key === "End") destino = ordenVisible.length - 1;
    if (destino === null) return;
    e.preventDefault();
    const slug = ordenVisible[destino].slug;
    onElegir(slug);
    const boton = document.getElementById(`prueba-${slug}`);
    boton?.focus();
    boton?.scrollIntoView({ block: "nearest" });
  }

  const opcionesDeArea = areas(items, filtros.entorno);
  const activos = [filtros.entorno, filtros.area, filtros.subseccion, filtros.soloHumo].filter(Boolean).length;
  const opcionesDeSubseccion = subsecciones(items, filtros.entorno, filtros.area);

  function renderPrueba(item: QaItem) {
    const activo = item.slug === seleccion;
    return (
      <button
        type="button"
        key={item.slug}
        id={`prueba-${item.slug}`}
        aria-current={activo ? "true" : undefined}
        onClick={() => onElegir(item.slug)}
        className={cn(
          "flex items-start gap-2 rounded-md border-l-2 px-2 py-1.5 text-left text-sm",
          activo
            ? "border-focus bg-surface-2 text-headline"
            : "border-transparent text-body hover:bg-hover hover:text-headline",
        )}
      >
        <IconoEstado estado={estadoDe(item.slug)} className="mt-0.5" />
        <span className="min-w-0 flex-1 leading-snug">{item.titulo}</span>
        {item.prioridad === "P0" && (
          <span className="shrink-0 rounded-sm bg-hover px-1 text-sh-caption font-medium text-body" title={t("Must-have")}>
            {t("Must-have")}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <SearchInput
        label={t("Search tests")}
        placeholder={t("Search by title, section, or HU")}
        value={filtros.texto}
        onChange={(texto) => onFiltros({ ...filtros, texto })}
      />
      {/* PRU-02: el estado a la vista; entorno, sección y subsección en un menú «Filtros». */}
      <SegmentedControl
        label={t("Which tests to show")}
        value={ESTADOS_A_LA_VISTA.some((e) => e.value === filtros.estado) ? filtros.estado : ""}
        onChange={(estado) => onFiltros({ ...filtros, estado: estado as Filtros["estado"] })}
        options={ESTADOS_A_LA_VISTA}
        className="grid w-full grid-cols-3"
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-text-soft" aria-live="polite">
          {visibles.length === items.length ? t("{length} tests", { length: items.length }) : t("{length} of {length2} tests", { length: visibles.length, length2: items.length })}
        </p>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" aria-label={activos ? t("Filters, {activos} active", { activos }) : t("Filters")}>
              <SlidersHorizontal aria-hidden className="h-4 w-4" />
              {activos ? t("Filters · {activos}", { activos }) : t("Filters")}
            </Button>
          </PopoverTrigger>
          <PopoverContent label={t("List filters")} align="end" className="flex w-72 flex-col gap-3 p-4">
            <Field label={t("Surroundings")} htmlFor="filtro-entorno">
              <Select
                id="filtro-entorno"
                value={filtros.entorno}
                // Cambiar de entorno limpia la sección y la subsección: pueden no existir en el nuevo.
                onChange={(e) => onFiltros({ ...filtros, entorno: e.target.value, area: "", subseccion: "" })}
              >
                <option value="">{t("All")}</option>
                {entornos(items).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.titulo}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Section")} htmlFor="filtro-seccion">
              <Select
                id="filtro-seccion"
                value={filtros.area}
                onChange={(e) => onFiltros({ ...filtros, area: e.target.value, subseccion: "" })}
              >
                <option value="">{t("All||todas")}</option>
                {opcionesDeArea.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </Field>
            {opcionesDeSubseccion.length > 0 && (
              <Field label={t("Subsection")} htmlFor="filtro-subseccion">
                <Select
                  id="filtro-subseccion"
                  value={filtros.subseccion}
                  onChange={(e) => onFiltros({ ...filtros, subseccion: e.target.value })}
                >
                  <option value="">{t("All||todas")}</option>
                  {opcionesDeSubseccion.map((s) => (
                    <option key={s} value={s}>
                      {s || t("No subsection")}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label={t("Status")} htmlFor="filtro-estado">
              <Select
                id="filtro-estado"
                value={filtros.estado}
                onChange={(e) => onFiltros({ ...filtros, estado: e.target.value as Filtros["estado"] })}
              >
                <option value="todas">{t("All||todas")}</option>
                <option value="pendientes">{t("Unfinished")}</option>
                <option value="terminadas">{t("Finished||terminadas")}</option>
                <option value="falla">{t("Failed||con-falla")}</option>
                <option value="bloqueada">{t("Blocked||bloqueadas")}</option>
              </Select>
            </Field>
            <Checkbox
              id="filtro-humo"
              label={t("Essential only")}
              checked={filtros.soloHumo}
              onCheckedChange={(v) => onFiltros({ ...filtros, soloHumo: v })}
            />
            {activos > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => onFiltros({ ...filtros, entorno: "", area: "", subseccion: "", soloHumo: false })}
              >
                {t("Remove filters")}
              </Button>
            )}
          </PopoverContent>
        </Popover>
      </div>
      <nav
        aria-label={t("Catalog tests")}
        onKeyDown={teclas}
        className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-2"
      >
        {grupos.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-body">{t("No tests match the filters.")}</p>
        )}
        {grupos.map((entorno) => {
          const plegado = plegados.has(entorno.id);
          return (
            <section key={entorno.id} aria-label={t("Environment {titulo}", { titulo: entorno.titulo })} className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => alternar(entorno.id)}
                aria-expanded={!plegado}
                className="flex flex-col gap-1.5 rounded-md px-2 py-1.5 text-left hover:bg-hover"
              >
                <span className="flex items-center gap-2">
                  <ChevronDown
                    aria-hidden
                    className={cn("h-4 w-4 shrink-0 text-text-soft transition-transform", plegado && "-rotate-90")}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-headline">{entorno.titulo}</span>
                  <span className="shrink-0 text-xs tabular-nums text-text-soft">
                    {entorno.terminadas}/{entorno.items.length}
                  </span>
                </span>
                <Progress
                  size="sm"
                  value={entorno.terminadas}
                  max={entorno.items.length}
                  label={t("Progress in {titulo}", { titulo: entorno.titulo })}
                  valueText={t("{terminadas} of {length} finished", { terminadas: entorno.terminadas, length: entorno.items.length })}
                />
              </button>
              {!plegado &&
                entorno.areas.map((area) => {
                  const areaPlegada = plegados.has(area.id);
                  const subseccionesDeArea = area.subsecciones.filter((s) => s.subseccion !== "");
                  const sinSubseccion = area.subsecciones.find((s) => s.subseccion === "");
                  return (
                    <div key={area.id} className="flex flex-col gap-0.5 pl-2">
                      <button
                        type="button"
                        onClick={() => alternar(area.id)}
                        aria-expanded={!areaPlegada}
                        className="flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs font-medium text-body hover:bg-hover"
                      >
                        <ChevronDown
                          aria-hidden
                          className={cn("h-3.5 w-3.5 shrink-0 transition-transform", areaPlegada && "-rotate-90")}
                        />
                        <span className="min-w-0 flex-1 truncate">{area.titulo}</span>
                        <span className="shrink-0 tabular-nums text-text-soft">
                          {area.terminadas}/{area.items.length}
                        </span>
                      </button>
                      {!areaPlegada && (
                        <>
                          {sinSubseccion?.items.map((item) => renderPrueba(item))}
                          {subseccionesDeArea.map((subseccion) => {
                            const subPlegada = plegados.has(subseccion.id);
                            return (
                              <div key={subseccion.id} className="flex flex-col gap-0.5 pl-3">
                                <button
                                  type="button"
                                  onClick={() => alternar(subseccion.id)}
                                  aria-expanded={!subPlegada}
                                  className="flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs text-body hover:bg-hover"
                                >
                                  <ChevronDown
                                    aria-hidden
                                    className={cn("h-3 w-3 shrink-0 transition-transform", subPlegada && "-rotate-90")}
                                  />
                                  <span className="min-w-0 flex-1 truncate">{subseccion.titulo}</span>
                                  <span className="shrink-0 tabular-nums text-text-soft">
                                    {subseccion.terminadas}/{subseccion.items.length}
                                  </span>
                                </button>
                                {!subPlegada && subseccion.items.map((item) => renderPrueba(item))}
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })}
            </section>
          );
        })}
      </nav>
    </div>
  );
}
