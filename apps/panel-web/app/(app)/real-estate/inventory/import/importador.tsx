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
import { t } from "@/lib/i18n";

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
    const res = await fetch(`/api/real-estate/import?modo=${modo}`, { method: "POST", body: cuerpo });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setEstado({ error: mensajeDeError(json, t("Couldn't read the file.")) });
      return null;
    }
    return json as ReporteImportacion;
  }

  async function elegir(archivos: File[]) {
    const [archivo] = archivos;
    if (!archivo) return;
    if (!esExcel(archivo) && !esCsv(archivo)) {
      setEstado({ error: t("Choose an Excel (.xlsx) or CSV file.") });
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
      setEstado({ error: t("Couldn't read the file. Check that it isn't damaged or password protected.") });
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
      <a href="/api/real-estate/import/template" download>
        <Download className="h-4 w-4" aria-hidden /> {t("Download the template")}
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
          label={estado.cargando ? t("Reading the file…") : t("Drag your Excel or CSV here, or choose it")}
          hint={t("Up to 500 rows per file. The “código” column identifies each property: reimporting updates, it doesn't duplicate.")}
          onFiles={elegir}
          onReject={(m) => setEstado({ error: m })}
        />
        <FormFeedback error={estado.error} />
        <div className="flex flex-wrap items-center gap-3 text-sm text-text-soft">
          {t("Not sure how to put it together?")} {plantilla}
        </div>
      </div>
    );
  }

  const r = paso.reporte;
  const hecho = paso.fase === "hecho";
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label={hecho ? t("Created||creados") : t("Would be created")} value={String(r.nuevos)} />
        <KpiTile label={hecho ? t("Updated||actualizados") : t("Would be updated")} value={String(r.actualizados)} />
        <KpiTile label={t("No changes")} value={String(r.sin_cambios)} />
        <KpiTile label={t("Rows with problems")} value={String(r.invalidas)} />
      </div>
      {r.columnas_ignoradas.length > 0 && (
        <p className="text-sm text-text-soft">{t("Unused columns: {columnas_ignoradas}.", { columnas_ignoradas: r.columnas_ignoradas.join(", ") })}</p>
      )}

      {r.errores.length > 0 && (
        <section aria-label={t("Rows with problems")} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">
            {hecho ? t("These rows weren't imported") : t("These rows won't be imported")}
          </h2>
          <div className="overflow-x-auto rounded-lg border border-border-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs text-text-soft">
                <tr>
                  <th className="px-3 py-2">{t("Row")}</th>
                  <th className="px-3 py-2">{t("Code")}</th>
                  <th className="px-3 py-2">{t("Column")}</th>
                  <th className="px-3 py-2">{t("What to fix")}</th>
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
          {r.errores_omitidos > 0 && <p className="text-xs text-text-soft">{t("And {errores_omitidos} more problems.", { errores_omitidos: r.errores_omitidos })}</p>}
        </section>
      )}

      {(r.advertencias ?? []).length > 0 && (
        <section aria-label={t("Prices to review")} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">{t("Prices to review")}</h2>
          <p className="text-xs text-text-soft">{t("These rows are imported anyway; their price per m² is outside what's usual for their area and type.")}</p>
          <div className="overflow-x-auto rounded-lg border border-border-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs text-text-soft">
                <tr>
                  <th className="px-3 py-2">{t("Row")}</th>
                  <th className="px-3 py-2">{t("Code")}</th>
                  <th className="px-3 py-2">{t("Operations")}</th>
                  <th className="px-3 py-2">{t("What to review")}</th>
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
        success={hecho ? t("Done: {nuevos} created and {actualizados} updated. New ones stay as drafts for you to review and publish; updated ones keep their status.", { nuevos: r.nuevos, actualizados: r.actualizados }) : undefined}
      />
      <div className="flex flex-wrap items-center gap-3">
        {hecho ? (
          <>
            <Button asChild>
              <Link href="/real-estate/inventory">{t("View the inventory")}</Link>
            </Button>
            <Button variant="outline" onClick={() => setPaso({ fase: "elegir" })}>
              {t("Import another file")}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={confirmar} disabled={estado.cargando || r.nuevos + r.actualizados === 0}>
              {estado.cargando ? t("Importing…") : t("Import {nuevos} properties", { nuevos: r.nuevos + r.actualizados })}
            </Button>
            <Button variant="outline" onClick={() => setPaso({ fase: "elegir" })} disabled={estado.cargando}>
              {t("Choose another file")}
            </Button>
            {r.invalidas > 0 && <Badge variant="warning">{t("Rows with problems are skipped")}</Badge>}
          </>
        )}
      </div>
    </div>
  );
}
