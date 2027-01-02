"use client";

import { useEffect, useState, type ReactNode } from "react";

import { AvisoDatosCard } from "@/app/(app)/settings/_components/aviso-datos-card";
import { IdentityForm } from "@/app/(app)/settings/_components/identity-form";
import { NivelDeIa } from "@/components/domain/agentes/nivel-de-ia";
import { CuentasWompi } from "@/components/domain/pagos/cuentas-wompi";
import { TiposDePagoDelNegocio } from "@/components/domain/pagos/tipos-de-pago";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { CatalogoConfig, IdentitySettings, PaymentAccount } from "@/lib/api/types";
import type { AvisoDatos } from "@/lib/aviso-datos";
import { CambiosSinGuardarProvider, useRegistroDeCambios } from "@/lib/cambios-sin-guardar";
import type { NivelIa } from "@/lib/nivel-ia";
import type { SeleccionDePagos, TiposDePago } from "@/lib/tipos-de-pago";
import { localized, t } from "@/lib/i18n";

/** Los ajustes que el recorrido abre en un panel lateral sin salir de la pantalla (HU-UX-34, parte 2). */
export type Ajuste = "pagos" | "horario" | "voz" | "aviso-datos" | "nivel-ia";

const TITULOS: Record<Ajuste, { titulo: string; descripcion: string }> = localized(() => ({
  pagos: { titulo: t("Payments"), descripcion: t("How your customers pay you and your online payment accounts.") },
  horario: { titulo: t("Business hours||del-negocio"), descripcion: t("When your business is open and when it hands off to a person.") },
  voz: { titulo: t("Tone of voice"), descripcion: t("It's your business's voice: all your agents use it.") },
  "aviso-datos": { titulo: t("Data processing notice"), descripcion: t("The text the agent shows before asking for personal data.") },
  "nivel-ia": { titulo: t("AI level"), descripcion: t("How much the agent spends per reply. Applies when you publish.") },
}));

type Datos =
  | { ajuste: "pagos"; tipos: TiposDePago; cuentas: PaymentAccount[]; seleccion: SeleccionDePagos | null; puedeEditar: boolean; puedeSubirQr: boolean }
  | { ajuste: "horario" | "voz"; identity: IdentitySettings; catalogo: CatalogoConfig | null; puedeEditar: boolean }
  | { ajuste: "aviso-datos"; aviso: AvisoDatos | null; error?: string; puedeEditar: boolean };

/** Pide a `/api/ajustes/{ajuste}` solo los datos de ese ajuste. */
export async function cargarAjuste(ajuste: Exclude<Ajuste, "nivel-ia">, agenteId?: string): Promise<Datos> {
  const consulta = agenteId ? `?agente=${encodeURIComponent(agenteId)}` : "";
  const res = await fetch(`/api/business-settings/${ajuste}${consulta}`, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
  if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : t("We couldn't load this setting."));
  return { ...json, ajuste } as unknown as Datos;
}

/**
 * Panel lateral de un ajuste del recorrido de Nuevo agente (HU-UX-34, parte 2). Carga solo lo suyo al abrirse y
 * reutiliza los formularios de Configuración. Al cerrarse (Cerrar, ×, Esc o tras guardar) avisa con `onCerrar`
 * para que la pantalla vuelva a leer lo que el ajuste pudo cambiar; el foco vuelve al botón que lo abrió.
 */
export function PanelDeAjuste({
  ajuste,
  agenteId,
  nivel,
  incluyeAvanzado,
  puedeEditarAgente = true,
  onNivel,
  onCerrar,
}: {
  /** El ajuste abierto; `null` = cerrado. */
  ajuste: Ajuste | null;
  agenteId?: string;
  nivel?: NivelIa;
  incluyeAvanzado?: boolean | null;
  puedeEditarAgente?: boolean;
  onNivel?: (nivel: NivelIa) => void;
  /** Se llama una vez al cerrar, con el ajuste que estaba abierto. */
  onCerrar: (ajuste: Ajuste) => void;
}) {
  const registro = useRegistroDeCambios();
  const textos = ajuste ? TITULOS[ajuste] : null;
  return (
    <CambiosSinGuardarProvider registro={registro}>
      <Sheet open={ajuste !== null} onOpenChange={(abierto) => !abierto && ajuste && onCerrar(ajuste)}>
        {ajuste && textos && (
          <SheetContent title={textos.titulo} description={textos.descripcion} className="sm:max-w-2xl">
            <div className="flex flex-col gap-6">
              <ContenidoDelAjuste
                ajuste={ajuste}
                agenteId={agenteId}
                nivel={nivel}
                incluyeAvanzado={incluyeAvanzado}
                puedeEditarAgente={puedeEditarAgente}
                onNivel={onNivel}
                onGuardado={() => onCerrar(ajuste)}
              />
            </div>
          </SheetContent>
        )}
      </Sheet>
    </CambiosSinGuardarProvider>
  );
}

/** Se monta al abrir el panel y se desmonta al cerrarlo: cada apertura vuelve a leer sus datos. */
function ContenidoDelAjuste({
  ajuste,
  agenteId,
  nivel,
  incluyeAvanzado,
  puedeEditarAgente,
  onNivel,
  onGuardado,
}: {
  ajuste: Ajuste;
  agenteId?: string;
  nivel?: NivelIa;
  incluyeAvanzado?: boolean | null;
  puedeEditarAgente: boolean;
  onNivel?: (nivel: NivelIa) => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cuentas, setCuentas] = useState<PaymentAccount[]>([]);

  useEffect(() => {
    if (ajuste === "nivel-ia") return;
    let vigente = true;
    cargarAjuste(ajuste, agenteId)
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        if (d.ajuste === "pagos") setCuentas(d.cuentas);
      })
      .catch((e: unknown) => vigente && setError(e instanceof Error ? e.message : t("We couldn't load this setting.")));
    return () => {
      vigente = false;
    };
  }, [ajuste, agenteId]);

  if (ajuste === "nivel-ia" && agenteId) {
    return (
      <NivelDeIa
        agenteId={agenteId}
        inicial={nivel ?? "estandar"}
        incluyeAvanzado={incluyeAvanzado ?? null}
        puedeEditar={puedeEditarAgente}
        onCambio={onNivel}
      />
    );
  }
  if (error) {
    return (
      <p role="alert" className="text-status-danger-fg">
        {error}
      </p>
    );
  }
  if (!datos) {
    return (
      <p role="status" className="text-sm text-text-soft">
        {t("Loading…")}
      </p>
    );
  }
  if (datos.ajuste === "pagos") {
    return (
      <>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-body">
          <li>{t("Save your Wompi account keys.")}</li>
          <li>{t("Paste the account's “events URL” in the Wompi dashboard.")}</li>
          <li>{t("Choose that account in the “Online payment” payment type.")}</li>
        </ol>
        <TiposDePagoDelNegocio inicial={datos.tipos} cuentas={cuentas} puedeEditar={datos.puedeEditar} puedeSubirQr={datos.puedeSubirQr} />
        <section aria-labelledby="panel-cuentas-wompi" className="flex flex-col gap-3">
          <h3 id="panel-cuentas-wompi" className="font-display text-sh-block text-headline">
            {t("Wompi accounts")}
          </h3>
          <p className="text-sm text-text-soft">{t("The keys for each online payment account. An online payment type charges with one of them.")}</p>
          <CuentasWompi inicial={cuentas} puedeEditar={datos.puedeEditar} onCambio={setCuentas} />
        </section>
      </>
    );
  }
  if (datos.ajuste === "aviso-datos") {
    return <AvisoDatosCard aviso={datos.aviso} error={datos.error} puedeEditar={datos.puedeEditar} />;
  }
  return (
    <IdentityForm
      identity={datos.identity}
      catalogo={datos.catalogo}
      seccion={datos.ajuste}
      puedeEditar={datos.puedeEditar}
      onGuardado={onGuardado}
    />
  );
}

/** El botón que abre un ajuste: se ve como un enlace, pero no saca al dueño de la pantalla. */
export function BotonDeAjuste({
  onClick,
  children,
  ariaLabel,
}: {
  onClick: () => void;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      className="rounded-sm text-link underline underline-offset-2 hover:no-underline"
    >
      {children}
    </button>
  );
}
