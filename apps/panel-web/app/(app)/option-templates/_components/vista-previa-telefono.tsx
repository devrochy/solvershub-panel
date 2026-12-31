"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";

import { BotonDeMensaje, BurbujaDeMensaje } from "@/components/domain/mensaje-interactivo";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { OpcionesVistaPrevia } from "@/lib/api/types";
import { MAX_BOTONES } from "@/lib/plantillas-opciones";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

type Interactivo = {
  type?: string;
  body?: string;
  footer?: string;
  button?: string;
  buttons?: { id?: string; title?: string }[];
  rows?: { id?: string; title?: string }[];
};

type ComponenteMeta = { type?: string; text?: string; buttons?: { type?: string; text?: string }[] };

function leerInteractivo(vista: OpcionesVistaPrevia): Interactivo {
  return (vista.interactivo ?? {}) as Interactivo;
}

const Burbuja = BurbujaDeMensaje;
const Boton = BotonDeMensaje;

/**
 * Vista previa viva (HU-OPC-06): un teléfono con lo que verá el cliente según la vía (mensaje interactivo,
 * plantilla de Meta o el texto de respaldo). Sale de `POST /vista-previa`: lo que se ve es lo que armaría el backend.
 */
export function VistaPreviaTelefono({
  vista,
  cargando,
  desactualizada,
  motivoSinVista,
}: {
  vista: OpcionesVistaPrevia | null;
  cargando: boolean;
  /** Hay errores: se muestra la última vista sin errores. */
  desactualizada: boolean;
  motivoSinVista?: string;
}) {
  const [pestana, setPestana] = useState("interactivo");

  return (
    <section aria-label={t("Preview")} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-headline">{t("Preview")}</h2>
        {cargando && <span className="text-xs text-text-soft" role="status">{t("Updating…")}</span>}
      </div>
      <SegmentedControl
        label={t("How the message looks")}
        options={[
          { value: "interactivo", label: t("Interactive") },
          { value: "plantilla", label: t("Meta template") },
          { value: "respaldo", label: t("Text") },
        ]}
        value={pestana}
        onChange={setPestana}
      />
      <div
        className={cn(
          "mx-auto flex min-h-[320px] w-full max-w-[320px] flex-col overflow-hidden rounded-[28px] border-2 border-border bg-bg-deep shadow-elev-2",
          desactualizada && "opacity-70",
        )}
      >
        <div className="border-b border-border-soft bg-surface px-4 py-2.5 text-center text-xs font-medium text-body">{t("Your business")}</div>
        <div className="flex flex-1 flex-col gap-1 p-3" aria-live="polite">
          {vista ? (
            pestana === "interactivo" ? (
              <PanelInteractivo vista={vista} />
            ) : pestana === "plantilla" ? (
              <PanelPlantilla vista={vista} />
            ) : (
              <PanelRespaldo vista={vista} />
            )
          ) : (
            <p className="m-auto max-w-[230px] text-center text-sm text-text-soft">
              {motivoSinVista ?? (cargando ? t("Building the preview…") : t("Fill in the body and the options to see the preview."))}
            </p>
          )}
        </div>
      </div>
      {desactualizada && vista && (
        <p className="text-center text-xs text-status-warning-fg">
          <TriangleAlert className="mr-1 inline h-3.5 w-3.5" aria-hidden />
          {t("There are errors: the last view without errors is shown.")}
        </p>
      )}
    </section>
  );
}

function PanelInteractivo({ vista }: { vista: OpcionesVistaPrevia }) {
  const m = leerInteractivo(vista);
  const lista = m.type === "list";
  const filas = lista ? (m.rows ?? []) : (m.buttons ?? []);
  return (
    <>
      <Burbuja>
        <p className="whitespace-pre-wrap break-words">{m.body}</p>
        {m.footer && <p className="mt-2 text-xs text-text-soft">{m.footer}</p>}
      </Burbuja>
      {lista ? (
        <>
          <Boton icono>{m.button ?? t("View options")}</Boton>
          <ul className="mt-2 max-w-[92%] divide-y divide-border-soft rounded-lg border border-border-soft bg-surface text-sm" aria-label={t("List options")}>
            {filas.map((f, i) => (
              <li key={i} className="px-3 py-2 text-headline">
                {f.title}
              </li>
            ))}
          </ul>
        </>
      ) : (
        filas.map((f, i) => <Boton key={i}>{f.title}</Boton>)
      )}
      <p className="mt-auto pt-3 text-center text-xs text-text-soft">
        {lista ? t("List of {length} options", { length: filas.length }) : (filas.length === 1 ? t("{length} button (up to {MAX_BOTONES}; with more, a list is sent)", { length: filas.length, MAX_BOTONES }) : t("{length} buttons (up to {MAX_BOTONES}; with more, a list is sent)", { length: filas.length, MAX_BOTONES }))}
      </p>
      {!vista.cabe_en_whatsapp && (
        <p role="status" className="text-center text-xs text-status-warning-fg">
          {t("It doesn't fit in a WhatsApp interactive message: it would go out as text with numbered options.")}
        </p>
      )}
    </>
  );
}

function PanelPlantilla({ vista }: { vista: OpcionesVistaPrevia }) {
  const componentes = (vista.componentes_meta ?? []) as ComponenteMeta[];
  const pie = componentes.find((c) => c.type === "FOOTER")?.text;
  const botones = componentes.find((c) => c.type === "BUTTONS")?.buttons ?? [];
  return (
    <>
      <Burbuja>
        <p className="whitespace-pre-wrap break-words">{vista.cuerpo_meta_renderizado}</p>
        {pie && <p className="mt-2 text-xs text-text-soft">{pie}</p>}
      </Burbuja>
      {botones.map((b, i) => (
        <Boton key={i}>{b.text}</Boton>
      ))}
      <p className="mt-auto pt-3 text-center text-xs text-text-soft">{t("This is how it would look outside the 24 hours, once Meta approves the template.")}</p>
    </>
  );
}

function PanelRespaldo({ vista }: { vista: OpcionesVistaPrevia }) {
  return (
    <>
      <Burbuja>
        <p className="whitespace-pre-wrap break-words">{vista.texto_de_respaldo}</p>
      </Burbuja>
      <p className="mt-auto pt-3 text-center text-xs text-text-soft">
        {t("In channels without buttons the customer replies with the number, and tapping runs nothing.")}
      </p>
    </>
  );
}
