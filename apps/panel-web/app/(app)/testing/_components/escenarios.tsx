"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { QaEscenario, QaEscenarioCreado, QaEscenarioResultado, QaEscenarios } from "@/lib/api/types";
import { useFormato } from "@/components/shell/formato";
import { anclaDe, rutaDeAbrir, textoDelBoton } from "@/lib/qa/escenarios";
import { toast } from "@/lib/toast-store";

import { llamarQa } from "./api";
import { t, tr } from "@/lib/i18n";

/**
 * Escenarios de datos de prueba (HU-QA-13): una tarjeta por escenario con qué crea, qué necesita y
 * dónde se ve; «Crear» (o «Crear otro») crea un caso nuevo en el negocio de prueba, sin LLM y sin
 * borrar nada, y «Abrir» cambia a ese negocio y lleva a la página donde se ve.
 */
export function Escenarios({
  inicial,
  datosListos,
  negocioId,
}: {
  inicial: QaEscenarios;
  datosListos: boolean;
  negocioId: string | null;
}) {
  const router = useRouter();
  const [escenarios, setEscenarios] = useState<QaEscenario[]>(inicial.escenarios);
  const [creando, setCreando] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState<string | null>(null);

  async function crear(slug: string) {
    setCreando(slug);
    const r = await llamarQa<QaEscenarioResultado>(`datos/escenarios/${slug}`, { method: "POST" });
    setCreando(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setEscenarios((lista) => lista.map((e) => (e.slug === slug ? { ...e, ultimo: r.data.creado } : e)));
    toast.success(t("Done: “{titulo}” was created.", { titulo: r.data.titulo }));
  }

  async function abrir(slug: string, ruta: string) {
    if (!negocioId) return;
    setAbriendo(slug);
    try {
      // Lo creado está en el negocio de prueba: primero se cambia a él.
      const res = await fetch("/api/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: negocioId }),
      });
      if (!res.ok) throw new Error("tenant");
      router.push(ruta);
    } catch {
      toast.error(t("Couldn't switch to your test business. Choose it in the selector above."));
      setAbriendo(null);
    }
  }

  return (
    <section aria-labelledby="escenarios-de-datos" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="escenarios-de-datos" className="font-display text-sh-block text-headline">
          {t("Scenarios")}
        </h2>
        <p className="max-w-prose text-sm text-body">
          {t("Data ready in one click to test each module, in your test business and without using AI. Each click creates a new case and keeps the previous ones. To talk end to end, use web chat.")}
        </p>
      </div>
      {!datosListos && (
        <p className="rounded-md border border-status-info-border bg-status-info-bg p-3 text-sm text-headline" role="status">
          {t("Prepare your data first: scenarios are created in your test business.")}
        </p>
      )}
      <ul aria-label={t("Test data scenarios")} className="grid gap-3 lg:grid-cols-2">
        {escenarios.map((e) => (
          <li key={e.slug}>
            <TarjetaDeEscenario
              escenario={e}
              habilitado={datosListos}
              creando={creando === e.slug}
              abriendo={abriendo === e.slug}
              ocupado={creando !== null}
              puedeAbrir={negocioId !== null}
              onCrear={() => crear(e.slug)}
              onAbrir={(ruta) => abrir(e.slug, ruta)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function TarjetaDeEscenario({
  escenario,
  habilitado,
  creando,
  abriendo,
  ocupado,
  puedeAbrir,
  onCrear,
  onAbrir,
}: {
  escenario: QaEscenario;
  habilitado: boolean;
  creando: boolean;
  abriendo: boolean;
  ocupado: boolean;
  puedeAbrir: boolean;
  onCrear: () => void;
  onAbrir: (ruta: string) => void;
}) {
  const ultimo = escenario.ultimo ?? null;
  return (
    <article
      id={anclaDe(escenario.slug)}
      aria-labelledby={`${anclaDe(escenario.slug)}-titulo`}
      className="flex h-full scroll-mt-24 flex-col gap-3 rounded-lg border border-border bg-surface p-4 target:border-focus target:ring-2 target:ring-focus/30"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`${anclaDe(escenario.slug)}-titulo`} className="font-medium text-headline">
          {escenario.titulo}
        </h3>
        {escenario.agent_os && <Badge>{t("Use the agents")}</Badge>}
      </div>
      <p className="text-sm text-body">{escenario.crea}</p>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="text-xs font-medium text-text-soft">{t("Where to see it")}</dt>
          <dd className="text-body">{escenario.donde}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-text-soft">{t("It needs")}</dt>
          <dd className="text-body">{escenario.requiere}</dd>
        </div>
      </dl>
      {ultimo && <UltimoCaso ultimo={ultimo} />}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <Button variant="accent" loading={creando} disabled={!habilitado || (ocupado && !creando)} onClick={onCrear}>
          <Plus aria-hidden className="h-4 w-4" />
          {creando ? t("Creating…") : textoDelBoton(escenario)}
        </Button>
        {ultimo && rutaDeAbrir(ultimo.ruta) && puedeAbrir && (
          <Button variant="outline" loading={abriendo} onClick={() => onAbrir(rutaDeAbrir(ultimo.ruta) as string)}>
            <ExternalLink aria-hidden className="h-4 w-4" /> {tr("Open<0> {titulo} in your test business</0>", { titulo: escenario.titulo }, [(dentro) => <span className="sr-only">{dentro}</span>])}
          </Button>
        )}
      </div>
    </article>
  );
}

function UltimoCaso({ ultimo }: { ultimo: QaEscenarioCreado }) {
  const { fechaHora } = useFormato();
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border-soft bg-surface-2 p-3" role="status">
      <p className="text-xs text-text-soft">
        {tr("Latest case{value} · <0>{sufijo}</0>", { value: ultimo.creado_en ? ` · ${fechaHora(ultimo.creado_en)}` : "", sufijo: ultimo.sufijo }, [(dentro) => <span className="font-mono">{dentro}</span>])}
      </p>
      <ul className="list-disc space-y-0.5 pl-4 text-sm text-body">
        {ultimo.detalle.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </div>
  );
}
