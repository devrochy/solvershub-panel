"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/ui/dropzone";
import { FormFeedback } from "@/components/ui/form-feedback";
import { KpiTile } from "@/components/ui/kpi-tile";
import { esCsv, esExcel, filasACsv, mensajeDeError, type ReporteImportacion } from "@/lib/inmobiliario";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = [
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

/** El archivo como CSV: el servidor solo lee CSV, así que el Excel se convierte aquí, en el navegador. */
async function comoCsv(archivo: File): Promise<File> {
  if (!esExcel(archivo)) return archivo;
  const { readSheet } = await import("read-excel-file/browser");
  const filas = (await readSheet(archivo)) as unknown[][];
  return new File([filasACsv(filas)], archivo.name.replace(/\.xlsx$/i, ".csv"), { type: "text/csv" });
}

type Paso = { fase: "elegir" } | { fase: "previa"; csv: File; reporte: ReporteImportacion } | { fase: "hecho"; reporte: ReporteImportacion };

/** Importación con vista previa (HU-INMO-11): elegir archivo → ver qué pasaría, fila por fila → confirmar. */
export function Importador() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>({ fase: "elegir" });
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function llamar(csv: File, modo: "vista-previa" | "importar"): Promise<ReporteImportacion | null> {
    const cuerpo = new FormData();
    cuerpo.set("file", csv);
    const res = await fetch(`/api/inmobiliario/importacion?modo=${modo}`, { method: "POST", body: cuerpo });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setEstado({ error: mensajeDeError(json, "No se pudo leer el archivo.") });
      return null;
    }
    return json as ReporteImportacion;
  }

  async function elegir(archivos: File[]) {
    const [archivo] = archivos;
    if (!archivo) return;
    if (!esExcel(archivo) && !esCsv(archivo)) {
      setEstado({ error: "Elige un archivo de Excel (.xlsx) o CSV." });
      return;
    }
    setEstado({ cargando: true });
    try {
      const csv = await comoCsv(archivo);
      const reporte = await llamar(csv, "vista-previa");
      if (reporte) {
        setEstado({});
        setPaso({ fase: "previa", csv, reporte });
      }
    } catch {
      setEstado({ error: "No se pudo leer el archivo. Revisa que no esté dañado ni protegido con contraseña." });
    }
  }

  async function confirmar() {
    if (paso.fase !== "previa") return;
    setEstado({ cargando: true });
    const reporte = await llamar(paso.csv, "importar");
    if (reporte) {
      setEstado({});
      setPaso({ fase: "hecho", reporte });
      router.refresh();
    }
  }

  const plantilla = (
    <Button asChild variant="outline" size="sm">
      <a href="/api/inmobiliario/importacion/plantilla" download>
        <Download className="h-4 w-4" aria-hidden /> Descargar la plantilla
      </a>
    </Button>
  );

  if (paso.fase === "elegir") {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <Dropzone
          accept={ACCEPT}
          esAdmitido={(a) => esExcel(a) || esCsv(a)}
          maxBytes={MAX_BYTES}
          disabled={estado.cargando}
          icono={<FileSpreadsheet className="h-6 w-6" aria-hidden />}
          label={estado.cargando ? "Leyendo el archivo…" : "Arrastra tu Excel o CSV, o elígelo"}
          hint="Hasta 500 filas por archivo. La columna «código» identifica cada inmueble: reimportar actualiza, no duplica."
          onFiles={elegir}
          onReject={(m) => setEstado({ error: m })}
        />
        <FormFeedback error={estado.error} />
        <div className="flex flex-wrap items-center gap-3 text-sm text-text-soft">
          ¿No sabes cómo armarlo? {plantilla}
        </div>
      </div>
    );
  }

  const r = paso.reporte;
  const hecho = paso.fase === "hecho";
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label={hecho ? "Creados" : "Se crearían"} value={String(r.nuevos)} />
        <KpiTile label={hecho ? "Actualizados" : "Se actualizarían"} value={String(r.actualizados)} />
        <KpiTile label="Sin cambios" value={String(r.sin_cambios)} />
        <KpiTile label="Filas con problemas" value={String(r.invalidas)} />
      </div>
      {r.columnas_ignoradas.length > 0 && (
        <p className="text-sm text-text-soft">Columnas que no se usan: {r.columnas_ignoradas.join(", ")}.</p>
      )}

      {r.errores.length > 0 && (
        <section aria-label="Filas con problemas" className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">
            {hecho ? "No se importaron estas filas" : "Estas filas no se importarán"}
          </h2>
          <div className="overflow-x-auto rounded-lg border border-border-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs text-text-soft">
                <tr>
                  <th className="px-3 py-2">Fila</th>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Columna</th>
                  <th className="px-3 py-2">Qué corregir</th>
                </tr>
              </thead>
              <tbody>
                {r.errores.map((e, i) => (
                  <tr key={`${e.fila}-${i}`} className="border-t border-border-soft">
                    <td className="px-3 py-2 tabular-nums">{e.fila}</td>
                    <td className="px-3 py-2">{e.codigo ?? "—"}</td>
                    <td className="px-3 py-2">{e.columna ?? "—"}</td>
                    <td className="px-3 py-2 text-body">{e.mensaje}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.errores_omitidos > 0 && <p className="text-xs text-text-soft">Y {r.errores_omitidos} problemas más.</p>}
        </section>
      )}

      {(r.advertencias ?? []).length > 0 && (
        <section aria-label="Precios por revisar" className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">Precios por revisar</h2>
          <p className="text-xs text-text-soft">Estas filas se importan igual; su precio por m² se sale de lo habitual en su zona y tipo.</p>
          <div className="overflow-x-auto rounded-lg border border-border-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs text-text-soft">
                <tr>
                  <th className="px-3 py-2">Fila</th>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Operación</th>
                  <th className="px-3 py-2">Qué revisar</th>
                </tr>
              </thead>
              <tbody>
                {(r.advertencias ?? []).map((a) => (
                  <tr key={`${a.fila}-${a.operacion}`} className="border-t border-border-soft">
                    <td className="px-3 py-2 tabular-nums">{a.fila}</td>
                    <td className="px-3 py-2">{a.codigo}</td>
                    <td className="px-3 py-2">{a.operacion}</td>
                    <td className="px-3 py-2 text-body">{a.mensaje}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <FormFeedback
        error={estado.error}
        success={hecho ? `Listo: ${r.nuevos} creados y ${r.actualizados} actualizados. Los nuevos quedan en borrador para que los revises y publiques; los actualizados conservan su estado.` : undefined}
      />
      <div className="flex flex-wrap items-center gap-3">
        {hecho ? (
          <>
            <Button asChild>
              <Link href="/inmobiliario/inventario">Ver el inventario</Link>
            </Button>
            <Button variant="outline" onClick={() => setPaso({ fase: "elegir" })}>
              Importar otro archivo
            </Button>
          </>
        ) : (
          <>
            <Button onClick={confirmar} disabled={estado.cargando || r.nuevos + r.actualizados === 0}>
              {estado.cargando ? "Importando…" : `Importar ${r.nuevos + r.actualizados} inmuebles`}
            </Button>
            <Button variant="outline" onClick={() => setPaso({ fase: "elegir" })} disabled={estado.cargando}>
              Elegir otro archivo
            </Button>
            {r.invalidas > 0 && <Badge variant="warning">Las filas con problemas se omiten</Badge>}
          </>
        )}
      </div>
    </div>
  );
}
