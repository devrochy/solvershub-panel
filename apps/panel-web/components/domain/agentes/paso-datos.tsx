"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, FileSpreadsheet, Sparkles } from "lucide-react";

import { ImportarCatalogo } from "@/components/domain/importar-catalogo";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FormFeedback } from "@/components/ui/form-feedback";
import type {
  EstadoDatosDePrueba,
  EstadoImportacion,
  ImportacionHecha,
  LoteGenerado,
  RegistroDePrueba,
} from "@/lib/api/types";
import { leerJson, registrosDesdeFilas, resumenDeImportacionDelCatalogo, type FilaEditable } from "@/lib/carga-de-datos";
import { IR_A_IDENTIDAD, llamarDatosDePrueba, resumenDelLote } from "@/lib/datos-de-prueba";
import { toast } from "@/lib/toast-store";
import { t, tr } from "@/lib/i18n";

type Modo = "generar" | "csv" | "fotos" | null;

/** Lo que el paso le entrega a «Lo cargado»: la lista local, por si la API de registros no existe (producción). */
export type Cargado = { registros: RegistroDePrueba[]; resumen: string };

/**
 * Paso «Datos» del asistente (SPEC-45): con el borrador ya creado, el dueño genera datos de prueba (solo en test,
 * HU-QA-16), importa su catálogo desde un CSV cualquiera (HU-COM-19) o desde fotos (HU-COM-20), u omite. Cada
 * opción aparece solo si la API la ofrece para este agente y este entorno.
 */
export function PasoDatos({
  agenteId,
  onCargado,
  onSeguirSinDatos,
}: {
  agenteId: string;
  onCargado: (c: Cargado) => void;
  /**
   * Nuevo agente (HU-AOS-86): sin ninguna forma de carga (fuera de test, todo tipo salvo Ventas), el paso
   * muestra un estado vacío con «Seguir sin datos», que pasa a la estación siguiente.
   */
  onSeguirSinDatos?: () => void;
}) {
  const [prueba, setPrueba] = useState<EstadoDatosDePrueba | null>(null);
  const [importacion, setImportacion] = useState<EstadoImportacion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [modo, setModo] = useState<Modo>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void Promise.all([
      leerJson<EstadoDatosDePrueba>(`/api/agents/${agenteId}/test-data`),
      leerJson<EstadoImportacion>(`/api/agents/${agenteId}/import-data`),
    ]).then(([p, i]) => {
      if (!vivo) return;
      // Un 404 quiere decir que la opción no existe aquí (p. ej. generar fuera de test): se oculta.
      setPrueba(p.ok && p.data?.disponible ? p.data : null);
      setImportacion(i.ok && i.data?.disponible && i.data.plantilla ? i.data : null);
      setCargando(false);
    });
    return () => {
      vivo = false;
    };
  }, [agenteId]);

  const plantilla = importacion?.plantilla ?? null;

  async function generar() {
    setError(null);
    setTrabajando(true);
    const r = await llamarDatosDePrueba<LoteGenerado>(agenteId, "POST");
    setTrabajando(false);
    if (!r.ok) {
      setError(
        r.code === "descripcion_requerida"
          ? t("Your business description is missing: write it in Settings › Identity and try again.")
          : r.error,
      );
      return;
    }
    onCargado({ registros: [], resumen: resumenDelLote(r.data) });
  }

  function importado(hecha: ImportacionHecha, confirmadas: FilaEditable[]) {
    const resumen = resumenDeImportacionDelCatalogo(hecha);
    toast.success(resumen);
    onCargado({ registros: registrosDesdeFilas(confirmadas, hecha.plantilla), resumen });
  }

  if (cargando) return <p className="text-sm text-text-soft">{t("Checking what you can load…")}</p>;

  const opciones: { id: Exclude<Modo, null>; titulo: string; texto: string; icono: React.ReactNode }[] = [];
  if (prueba) {
    opciones.push({
      id: "generar",
      titulo: t("Generate test data"),
      texto: t("AI creates sample data based on your business description. Only in the test environment."),
      icono: <Sparkles aria-hidden />,
    });
  }
  if (plantilla) {
    opciones.push({
      id: "csv",
      titulo: t("Import from a file (CSV)"),
      texto: t("Upload your list with your own columns: we recognize them and AI suggests the ones we don't. You review before loading."),
      icono: <FileSpreadsheet aria-hidden />,
    });
  }
  if (plantilla?.importa_fotos) {
    opciones.push({
      id: "fotos",
      titulo: t("Import from photos"),
      texto: t("One photo per product: AI suggests name, category and price if visible. It costs credits and we tell you how many beforehand."),
      icono: <Camera aria-hidden />,
    });
  }

  if (opciones.length === 0 && onSeguirSinDatos) {
    return (
      <EmptyState
        className="rounded-lg border border-dashed border-border-soft"
        title={t("There's no data to load for this type for now")}
        description={t("You can still test it at the next stop and load data into it later, when it's available.")}
        action={
          <Button variant="outline" onClick={onSeguirSinDatos}>
            {t("Continue without data")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">
        {t("Your agent was created as a draft. Load data into it to test it, or continue without loading anything and do it later.")}
      </p>

      {opciones.length === 0 ? (
        <p className="text-sm text-body">{t("This agent has no data to load from here.")}</p>
      ) : (
        <div role="radiogroup" aria-label={t("How to load the data")} className="grid gap-3 sm:grid-cols-2">
          {opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={modo === o.id}
              disabled={trabajando}
              onClick={() => {
                setModo(o.id);
                setError(null);
              }}
              className={`flex flex-col gap-1 rounded-lg border p-3 text-left ${
                modo === o.id ? "border-border-strong bg-surface-muted" : "border-border-soft bg-surface"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-headline [&_svg]:size-4">
                {o.icono} {o.titulo}
              </span>
              <span className="text-xs text-text-soft">{o.texto}</span>
            </button>
          ))}
        </div>
      )}

      {modo === "generar" && prueba && (
        <div className="flex flex-col gap-2">
          {prueba.falta_descripcion ? (
            <p className="text-sm text-body">
              {tr("Generating needs your business description. <0>Write it in Settings › Identity</0> and try again.", {}, [(dentro) => <Link className="text-link underline" href={IR_A_IDENTIDAD} target="_blank">{dentro}</Link>])}
            </p>
          ) : (
            prueba.lote && (
              <p className="text-sm text-text-soft">{t("It already had test data: it's replaced with the new data.")}</p>
            )
          )}
          <div>
            <Button variant="accent" onClick={() => void generar()} loading={trabajando} disabled={trabajando}>
              <Sparkles aria-hidden /> {trabajando ? t("Generating…") : t("Generate test data")}
            </Button>
          </div>
          <FormFeedback error={error} />
        </div>
      )}

      {(modo === "csv" || modo === "fotos") && plantilla && (
        // `key`: al cambiar de CSV a fotos (o al revés) se empieza una precarga nueva.
        <ImportarCatalogo key={modo} agenteId={agenteId} plantilla={plantilla} modo={modo} onImportado={importado} />
      )}
    </div>
  );
}
