"use client";

import { useState } from "react";

import { AvisoSinCanal } from "@/components/domain/agentes/aviso-sin-canal";
import { useConfirm } from "@/components/ui/confirm";
import type {
  EscenariosDePrueba,
  EscenariosPropuestos,
  PruebasInforme,
} from "@/lib/api/types";
import { creditos } from "@/lib/consumo";
import { formatNumber } from "@/lib/format";
import { corridaEnCurso } from "@/lib/pruebas-del-agente";
import { useAction } from "@/lib/use-action";

import { CorridaDePruebas } from "./corrida-de-pruebas";
import { ListaDeEscenarios } from "./lista-de-escenarios";
import { llamar, rutaDePruebas } from "./llamar";
import { ProbarDialog, type QueProbar } from "./probar-dialog";
import { t } from "@/lib/i18n";

type Vista = { tipo: "lista" } | { tipo: "corrida"; informe: PruebasInforme };

/**
 * Pestaña «Pruebas» de la ficha del agente (SPEC-53, HU-AOS-105): proponer o escribir escenarios, aprobar el
 * costo, correr y ver el resultado en un solo lugar. Los datos vienen del servidor; aquí solo vive qué pantalla
 * se mira y el diálogo abierto.
 */
export function PruebasDelAgente({
  agenteId,
  nombre,
  datos,
  ultimoInforme,
  cuotaGratisRestante,
  puedeEditar,
  puedeComprar,
  verCosto,
  sinCanal = false,
  publicarHref,
}: {
  agenteId: string;
  nombre: string;
  datos: EscenariosDePrueba;
  ultimoInforme: PruebasInforme | null;
  /** Créditos gratis de pruebas que le quedan al negocio en el ciclo; `null` si no se pudo saber. */
  cuotaGratisRestante: number | null;
  puedeEditar: boolean;
  puedeComprar: boolean;
  verCosto: boolean;
  /** Un asistente personal que aún no atiende por ningún canal (HU-PERS-09): se prueba igual, con un aviso. */
  sinCanal?: boolean;
  /** Adónde publicarlo; sin él (quien solo mira) el aviso va sin enlace. */
  publicarHref?: string;
}) {
  const confirm = useConfirm();
  const { run, pending: proponiendo } = useAction();
  // Una corrida en marcha se abre sola: el dueño vuelve y ve dónde va.
  const [vista, setVista] = useState<Vista>(
    ultimoInforme && corridaEnCurso(ultimoInforme.estado)
      ? { tipo: "corrida", informe: ultimoInforme }
      : { tipo: "lista" },
  );
  const [probar, setProbar] = useState<QueProbar | null>(null);

  async function proponer() {
    const ok = await confirm({
      title: t("Ask the AI for tests?"),
      description:
        t("The AI reads how your agent is set up and suggests up to 10 draft scenarios. It costs a few credits, like one agent reply: your free test quota is used first."),
      confirmLabel: t("Suggest tests"),
      destructive: false,
    });
    if (!ok) return;
    await run(async () => {
      const res = await llamar<EscenariosPropuestos>(
        rutaDePruebas(agenteId, "/suggest"),
        "POST",
      );
      if (!res.ok)
        return {
          ok: false,
          status: res.status,
          error: res.error,
          code: res.code,
        };
      const n = res.data.escenarios.length;
      return {
        ok: true,
        success:
          n === 0
            ? t("The AI found no new scenarios to suggest.")
            : (n === 1 ? t("We suggested {number} draft scenario{value}.", { number: formatNumber(n), value: res.data.creditos ? ` (${creditos(res.data.creditos)})` : "" }) : t("We suggested {number} draft scenarios{value}.", { number: formatNumber(n), value: res.data.creditos ? ` (${creditos(res.data.creditos)})` : "" })),
      };
    });
  }

  async function abrirUltima() {
    if (ultimoInforme) setVista({ tipo: "corrida", informe: ultimoInforme });
  }

  return (
    <div className="flex flex-col gap-6">
      {sinCanal && <AvisoSinCanal publicarHref={publicarHref} />}
      {vista.tipo === "corrida" ? (
        <CorridaDePruebas
          key={vista.informe.id}
          agenteId={agenteId}
          nombre={nombre}
          inicial={vista.informe}
          puedeEditar={puedeEditar}
          onVolver={() => setVista({ tipo: "lista" })}
          onVolverAProbar={(runId, cuantas) =>
            setProbar({ tipo: "fallidas", runId, cuantas })
          }
        />
      ) : (
        <>
          {/* Sin escenarios, el estado vacío ya es la bienvenida: no se repite el título. */}
          {datos.escenarios.length > 0 && (
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="flex flex-1 flex-col gap-1 rounded-lg border border-border-soft bg-surface p-5">
                <h2 className="font-display text-lg font-semibold text-headline">
                  {t("Put your agent to the test")}
                </h2>
                <p className="text-sm text-body">
                  {t("We simulate real customers in a test environment. Nothing is sent to anyone or touches your data. You see what fails and how to fix it.")}
                </p>
                {ultimoInforme && (
                  <p className="mt-2 text-sm">
                    <button
                      type="button"
                      onClick={() => void abrirUltima()}
                      className="text-link underline underline-offset-2"
                    >
                      {corridaEnCurso(ultimoInforme.estado)
                        ? t("View the run's progress")
                        : t("View the last run's report")}
                    </button>
                  </p>
                )}
              </div>
              {cuotaGratisRestante !== null && (
                <div className="flex flex-col gap-1 rounded-lg border border-border-soft bg-surface p-5 lg:w-80">
                  <span className="text-xs font-medium uppercase tracking-wide text-text-soft">
                    {t("Free quota this cycle")}
                  </span>
                  <span className="font-display text-3xl font-bold tabular-nums text-headline">
                    {formatNumber(cuotaGratisRestante)}{" "}
                    <span className="text-sm font-normal text-body">
                      {t("credits")}
                    </span>
                  </span>
                  <span className="text-xs text-text-soft">
                    {t("Shared with the test chat. After that, it comes out of your balance.")}
                  </span>
                </div>
              )}
            </div>
          )}
          <ListaDeEscenarios
            agenteId={agenteId}
            escenarios={datos.escenarios}
            tope={datos.tope}
            ultimoInforme={ultimoInforme}
            puedeEditar={puedeEditar}
            proponiendo={proponiendo}
            onProponer={() => void proponer()}
            onProbar={(caseIds) => setProbar({ tipo: "escenarios", caseIds })}
          />
        </>
      )}

      {probar && (
        <ProbarDialog
          agenteId={agenteId}
          que={probar}
          open
          onOpenChange={(o) => !o && setProbar(null)}
          verCosto={verCosto}
          puedeComprar={puedeComprar}
          onLanzada={async (corrida) => {
            const res = await llamar<PruebasInforme>(
              rutaDePruebas(agenteId, `/runs/${corrida.id}`),
            );
            if (res.ok) setVista({ tipo: "corrida", informe: res.data });
          }}
        />
      )}
    </div>
  );
}
