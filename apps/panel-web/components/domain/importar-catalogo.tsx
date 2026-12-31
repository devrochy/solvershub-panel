"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import { PrecargaDeCatalogo } from "@/components/domain/precarga-de-catalogo";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/ui/dropzone";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import type { CotizacionFotos, ImportacionHecha, PlantillaImportacion } from "@/lib/api/types";
import {
  MAX_BYTES_FOTO,
  MAX_FOTOS,
  TIPOS_DE_FOTO,
  avisoDeIa,
  cotizarFotos,
  filasDesdeMapeo,
  mapearArchivo,
  reconocerFotos,
  textoDeCotizacion,
  type FilaEditable,
} from "@/lib/carga-de-datos";
import { t, tr } from "@/lib/i18n";

/**
 * Importar el catálogo desde un CSV cualquiera (HU-COM-19) o desde fotos (HU-COM-20), con la precarga editable.
 * Lo usan el paso «Datos» del asistente y Comercio › Productos (SPEC-45): el CSV se mapea con la IA y las fotos
 * se cotizan antes y se reconocen una por una, parando si se acaba el crédito sin perder lo reconocido.
 */
export function ImportarCatalogo({
  agenteId,
  plantilla,
  modo,
  onImportado,
}: {
  agenteId: string;
  plantilla: PlantillaImportacion;
  modo: "csv" | "fotos";
  onImportado: (hecha: ImportacionHecha, filas: FilaEditable[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [filas, setFilas] = useState<FilaEditable[]>([]);
  const [avisoIa, setAvisoIa] = useState<string | null>(null);
  const [fotos, setFotos] = useState<File[]>([]);
  const [cotizacion, setCotizacion] = useState<CotizacionFotos | null>(null);
  const [avance, setAvance] = useState<{ hechas: number; total: number } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  async function alElegirCsv(archivo: File | null) {
    setError(null);
    setFilas([]);
    setAvisoIa(null);
    if (!archivo) return;
    setTrabajando(true);
    const r = await mapearArchivo(agenteId, archivo);
    setTrabajando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (r.data.columnas_faltantes.length > 0) {
      setError(
        t("We didn't find in your file: {columnas_faltantes}. Add those columns or fill in the cells before confirming.", { columnas_faltantes: r.data.columnas_faltantes.join(", ") }),
      );
    }
    setAvisoIa(avisoDeIa(r.data));
    setFilas(filasDesdeMapeo(r.data));
  }

  async function alElegirFotos(elegidas: File[]) {
    setError(null);
    const todas = [...fotos, ...elegidas].slice(0, MAX_FOTOS);
    if (fotos.length + elegidas.length > MAX_FOTOS) setError(t("The first {MAX_FOTOS} photos of this batch are taken.", { MAX_FOTOS }));
    setFotos(todas);
    setCotizacion(null);
    const r = await cotizarFotos(agenteId, todas.length);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setCotizacion(r.data);
  }

  async function reconocer() {
    setError(null);
    setTrabajando(true);
    setAvance({ hechas: 0, total: fotos.length });
    const r = await reconocerFotos(agenteId, fotos, filas, (actuales, hechas) => {
      setFilas(actuales);
      setAvance({ hechas, total: fotos.length });
    });
    setError(r.error);
    setFotos([]);
    setCotizacion(null);
    setTrabajando(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {modo === "csv" && (
        <>
          <Field
            label={t("Your CSV file")}
            htmlFor={`archivo-catalogo-${agenteId}`}
            help={t("Up to {tope_filas} rows and {round} MB, separated by commas or semicolons. From Excel: “Save as” CSV.", { tope_filas: plantilla.tope_filas, round: Math.round(plantilla.tope_bytes / 1_000_000) })}
          >
            <Input
              ref={entrada}
              id={`archivo-catalogo-${agenteId}`}
              type="file"
              accept=".csv,text/csv"
              disabled={trabajando}
              onChange={(e) => void alElegirCsv(e.target.files?.[0] ?? null)}
            />
          </Field>
          {trabajando && filas.length === 0 && <p className="text-sm text-text-soft">{t("Reading your file…")}</p>}
          {avisoIa && <p className="text-sm text-body">{avisoIa}</p>}
        </>
      )}

      {modo === "fotos" && (
        <>
          <Dropzone
            accept={TIPOS_DE_FOTO}
            maxBytes={MAX_BYTES_FOTO}
            disabled={trabajando}
            label={t("Drag, paste, or choose photos of your products")}
            hint={t("PNG, JPEG, or WebP up to 5 MB. Up to {MAX_FOTOS} per batch; one photo is one product.", { MAX_FOTOS })}
            onFiles={(f) => void alElegirFotos(f)}
            onReject={(m) => setError(m)}
          />
          {fotos.length > 0 && (
            <div className="flex flex-col gap-2 rounded-md border border-border-soft p-3" aria-live="polite">
              <p className="text-sm text-headline">
                {fotos.length === 1 ? t("{length} photo selected", { length: fotos.length }) : t("{length} photos selected", { length: fotos.length })}
              </p>
              {cotizacion ? (
                <>
                  <p className="text-sm text-body">{textoDeCotizacion(cotizacion)}</p>
                  {!cotizacion.alcanza && (
                    <p className="text-sm text-status-warning-fg">
                      {tr("This month's credit isn't enough for all of them. Remove photos or check your <0>plan and usage</0>.", {}, [(dentro) => <Link className="text-link underline" href="/plan" target="_blank">{dentro}</Link>])}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-text-soft">{t("Calculating how many credits it costs…")}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="accent"
                  onClick={() => void reconocer()}
                  loading={trabajando}
                  disabled={trabajando || !cotizacion || !cotizacion.alcanza}
                >
                  {cotizacion
                    ? (fotos.length === 1 ? cotizacion.creditos === 1 ? t("Recognize {length} photo for {creditos} credit", { length: fotos.length, creditos: cotizacion.creditos }) : t("Recognize {length} photo for {creditos} credits", { length: fotos.length, creditos: cotizacion.creditos }) : cotizacion.creditos === 1 ? t("Recognize {length} photos for {creditos} credit", { length: fotos.length, creditos: cotizacion.creditos }) : t("Recognize {length} photos for {creditos} credits", { length: fotos.length, creditos: cotizacion.creditos }))
                    : t("Recognize photos")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={trabajando}
                  onClick={() => {
                    setFotos([]);
                    setCotizacion(null);
                  }}
                >
                  {t("Remove the photos")}
                </Button>
              </div>
            </div>
          )}
          {avance && trabajando && (
            <p className="text-sm text-text-soft" aria-live="polite">
              {t("Recognizing {min} of {total}…", { min: Math.min(avance.hechas + 1, avance.total), total: avance.total })}
            </p>
          )}
        </>
      )}

      <FormFeedback error={error} />

      <PrecargaDeCatalogo
        agenteId={agenteId}
        plantilla={plantilla}
        filas={filas}
        onFilas={setFilas}
        onImportado={onImportado}
        ocupado={trabajando}
      />
    </div>
  );
}
