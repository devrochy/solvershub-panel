"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Copy, ExternalLink, KeyRound, RefreshCw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import type { QaDatos, QaDatosAgentOS, QaDatosCuenta, QaEscenarios, QaItem, QaMisDatos } from "@/lib/api/types";
import { esEscenario } from "@/lib/qa/escenarios";
import { habilidadLabel } from "@/lib/labels";
import { toast } from "@/lib/toast-store";

import { llamarQa } from "./api";
import { Escenarios } from "./escenarios";
import { t, tr } from "@/lib/i18n";

function copiar(texto: string, que: string) {
  void navigator.clipboard.writeText(texto).then(
    () => toast.success(t("{que} copied.", { que })),
    () => toast.error(t("Couldn't copy it: select it and copy it by hand.")),
  );
}

/**
 * Datos de prueba (HU-QA-07): «Preparar mis datos» crea el negocio de prueba del tester con sus
 * cuentas; las contraseñas viven solo en el estado de esta vista (se muestran una vez y no se
 * guardan en ningún lado). Debajo, la guía de los datos externos agrupada como en el catálogo.
 * Con los datos listos, «Actualizar mis datos» vuelve a pulsar «Preparar» (HU-QA-09): el backend
 * responde 200 sin contraseñas y pone al día los agentes y el chat web.
 */
export function DatosDePrueba({
  inicial,
  guia,
  escenarios = null,
}: {
  inicial: QaMisDatos;
  guia: QaItem[];
  escenarios?: QaEscenarios | null;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [datos, setDatos] = useState<QaDatos | null>(inicial.datos ?? null);
  const [contrasenas, setContrasenas] = useState<Record<string, string> | null>(null);
  const [trabajando, setTrabajando] = useState<"preparar" | "contrasenas" | "negocio" | null>(null);

  useEffect(() => {
    // Los enlaces de cada prueba llegan con `#<ficha>`: el panel hace scroll dentro de su propio
    // contenedor, así que se lleva la ficha a la vista a mano (al cargar y al cambiar el `#`).
    function irALaFicha() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    }
    irALaFicha();
    window.addEventListener("hashchange", irALaFicha);
    return () => window.removeEventListener("hashchange", irALaFicha);
  }, []);

  async function preparar() {
    setTrabajando("preparar");
    const r = await llamarQa<QaDatos>("datos", { method: "POST" });
    setTrabajando(null);
    if (!r.ok) {
      toast.error(r.error);
      router.refresh();
      return;
    }
    setDatos(r.data);
    // Al volver a preparar no llegan contraseñas: se conservan las que ya estuvieran a la vista.
    if (r.data.contrasenas) {
      setContrasenas(r.data.contrasenas);
      toast.success(t("Your test data is ready."));
    } else {
      toast.success(t("Your test data is up to date."));
    }
  }

  async function actualizar() {
    const ok = await confirmar({
      title: t("Update your test data?"),
      description:
        t("New items (agents and web chat) are added without deleting what you already created. Your passwords stay the same and aren't shown again."),
      confirmLabel: t("Update my data"),
      destructive: false,
    });
    if (ok) await preparar();
  }

  async function contrasenasNuevas() {
    const ok = await confirmar({
      title: t("Generate new passwords?"),
      description:
        t("The current passwords of your test owner, collector, and collaborator stop working and their panel sessions are closed."),
      confirmLabel: t("Generate new passwords"),
    });
    if (!ok) return;
    setTrabajando("contrasenas");
    const r = await llamarQa<QaDatos>("datos/contrasenas", { method: "POST" });
    setTrabajando(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setDatos(r.data);
    setContrasenas(r.data.contrasenas ?? null);
    toast.success(t("New passwords generated."));
  }

  async function irAMiNegocio(tenantId: string) {
    setTrabajando("negocio");
    try {
      await fetch("/api/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      router.refresh();
      toast.success(t("You're now in your test business."));
    } catch {
      toast.error(t("Couldn't switch businesses. Choose it in the selector above."));
    } finally {
      setTrabajando(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("Your test business")}</CardTitle>
          <CardDescription>
            {t("Your own business with Commerce, Scheduling, and Collections and three accounts: owner, collector, and collaborator. Tests that say “your test owner” or “your test business” use this data, and nobody else touches it.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {!inicial.disponible ? (
            <p className="rounded-md border border-status-warning-border bg-status-warning-bg p-3 text-sm text-headline" role="status">
              {t("Test data only exists in the test environment. Here you can read the data guide.")}
            </p>
          ) : (
            <EstadoDeMisDatos
              datos={datos}
              contrasenas={contrasenas}
              trabajando={trabajando}
              onPreparar={preparar}
              onActualizarDatos={actualizar}
              onContrasenas={contrasenasNuevas}
              onIrAMiNegocio={irAMiNegocio}
              onActualizar={() => router.refresh()}
            />
          )}
          <Contenido contenido={datos?.contenido ?? inicial.contenido} />
        </CardContent>
      </Card>

      {escenarios && (
        <Escenarios
          inicial={escenarios}
          datosListos={datos?.estado === "listo"}
          negocioId={datos?.estado === "listo" ? datos.negocio.id : null}
        />
      )}

      <GuiaDeDatos guia={guia.filter((item) => !esEscenario(item.slug))} />
    </div>
  );
}

function EstadoDeMisDatos({
  datos,
  contrasenas,
  trabajando,
  onPreparar,
  onActualizarDatos,
  onContrasenas,
  onIrAMiNegocio,
  onActualizar,
}: {
  datos: QaDatos | null;
  contrasenas: Record<string, string> | null;
  trabajando: string | null;
  onPreparar: () => void;
  onActualizarDatos: () => void;
  onContrasenas: () => void;
  onIrAMiNegocio: (tenantId: string) => void;
  onActualizar: () => void;
}) {
  const botonPreparar = (texto: string) => (
    <Button variant="accent" className="self-start" loading={trabajando === "preparar"} onClick={onPreparar}>
      <Sparkles aria-hidden className="h-4 w-4" />
      {trabajando === "preparar" ? t("Preparing your data…") : texto}
    </Button>
  );

  if (!datos) {
    return (
      <div className="flex flex-col gap-3">
        <p className="max-w-prose text-sm text-body">
          {tr("You don't have test data yet. When you prepare it you'll see the passwords of your three accounts <0>only once</0>: be ready to copy them.", {}, [(dentro) => <strong className="font-semibold text-headline">{dentro}</strong>])}
        </p>
        {botonPreparar(t("Prepare my data"))}
      </div>
    );
  }
  if (datos.estado === "creando") {
    return (
      <div className="flex flex-col gap-3" role="status">
        <p className="text-sm text-body">{t("Your test data is being prepared. It takes a few seconds.")}</p>
        <Button variant="outline" className="self-start" onClick={onActualizar}>
          <RefreshCw aria-hidden className="h-4 w-4" /> {t("Refresh")}
        </Button>
      </div>
    );
  }
  if (datos.estado === "error") {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-headline" role="alert">
          {t("Your data wasn't fully prepared: {error}", { error: datos.error ?? t("try again.") })}
        </p>
        {botonPreparar(t("Retry"))}
      </div>
    );
  }
  if (datos.estado === "purgado") {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-md border border-status-info-border bg-status-info-bg p-3 text-sm text-headline" role="status">
          {t("Your test business was deleted. Prepare it again: it's recreated with your same accounts.")}
        </p>
        {botonPreparar(t("Prepare again"))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sh-label text-headline">{datos.negocio.nombre ?? t("Your test business")}</span>
          <span className="text-xs text-text-soft">{t("Only you use it: nobody else touches this data.")}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* PRU-10: una acción principal; las otras dos, secundarias. */}
          <Button variant="accent" loading={trabajando === "negocio"} onClick={() => onIrAMiNegocio(datos.negocio.id)}>
            <ArrowRightLeft aria-hidden className="h-4 w-4" /> {t("Go to my test business")}
          </Button>
          <Button variant="outline" loading={trabajando === "contrasenas"} onClick={onContrasenas}>
            <KeyRound aria-hidden className="h-4 w-4" /> {t("New passwords")}
          </Button>
          <Button variant="outline" loading={trabajando === "preparar"} onClick={onActualizarDatos}>
            <RefreshCw aria-hidden className="h-4 w-4" />
            {trabajando === "preparar" ? t("Updating…") : t("Update my data")}
          </Button>
        </div>
      </div>
      {contrasenas && (
        <p className="rounded-md border border-status-warning-border bg-status-warning-bg p-3 text-sm text-headline" role="status">
          {t("Copy the passwords now: they aren't shown again. If you lose them, request new passwords.")}
        </p>
      )}
      <p className="rounded-md border border-status-info-border bg-status-info-bg px-3 py-2 text-sm text-headline">
        {t("These emails don't receive messages (they use the pruebas.solvershub.test domain). To test an email, create a collaborator with your own email and an alias.")}
      </p>
      <TablaDeCuentas cuentas={datos.cuentas} contrasenas={contrasenas} />
      {datos.agent_os && (
        <AgentOs agentOs={datos.agent_os} reintentando={trabajando === "preparar"} onReintentar={onPreparar} />
      )}
    </div>
  );
}

/** Agent OS del negocio de prueba (HU-QA-09): chat web para conversar como cliente y sus agentes. */
function AgentOs({
  agentOs,
  reintentando,
  onReintentar,
}: {
  agentOs: QaDatosAgentOS;
  reintentando: boolean;
  onReintentar: () => void;
}) {
  const chat = agentOs.chat_web;
  const enlace = chat?.enlace;
  const agentes = agentOs.agentes ?? [];
  return (
    <section aria-labelledby="datos-agent-os" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="datos-agent-os" className="text-sh-label text-headline">
          {t("Agents")}
        </h3>
        {agentOs.estado === "listo" ? (
          <Badge variant="success">{t("Ready")}</Badge>
        ) : agentOs.estado === "pendiente" ? (
          <Badge variant="warning">{t("Pending")}</Badge>
        ) : (
          <Badge variant="danger">{t("With error")}</Badge>
        )}
      </div>
      {agentOs.estado !== "listo" && (
        <div
          className={
            agentOs.estado === "error"
              ? "flex flex-col gap-3 rounded-md border border-status-danger-border bg-status-danger-bg p-3"
              : "flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-3"
          }
          role={agentOs.estado === "error" ? "alert" : "status"}
        >
          <p className="text-sm text-headline">
            {agentOs.estado === "error" ? t("The agents weren't set up{value}", { value: agentOs.motivo ? `: ${agentOs.motivo}` : "." }) : t("The agents aren't ready yet{value}", { value: agentOs.motivo ? `: ${agentOs.motivo}` : "." })}
          </p>
          <Button variant="outline" className="self-start" loading={reintentando} onClick={onReintentar}>
            <RefreshCw aria-hidden className="h-4 w-4" /> {reintentando ? t("Retrying…") : t("Retry")}
          </Button>
        </div>
      )}
      {chat && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-text-soft">{t("Web chat (talk as a customer)")}</span>
          {enlace ? (
            <div className="flex items-center gap-1">
              <a
                href={enlace}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1 break-all font-mono text-xs text-link underline-offset-2 hover:underline"
              >
                {enlace}
                <ExternalLink aria-hidden className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only">{`(${t("opens in a new tab)")}`}</span>
              </a>
              <Button size="icon" variant="ghost" aria-label={t("Copy the web chat link")} onClick={() => copiar(enlace, t("Link||enlace"))}>
                <Copy aria-hidden className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <span className="font-mono text-xs text-headline">{t("Key {clave}", { clave: chat.clave })}</span>
          )}
          {!chat.activo && <span className="text-xs text-text-soft">{t("Web chat is turned off.")}</span>}
        </div>
      )}
      {agentes.length > 0 && (
        <ul aria-label={t("Web chat agents")} className="flex flex-col gap-1.5 text-sm">
          {agentes.map((a) => (
            <li key={a.key} className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-headline">{a.nombre}</span>
              <span className="text-xs text-text-soft">{a.rol}</span>
              {a.por_defecto && <Badge variant="accent">{t("Default||por-defecto")}</Badge>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TablaDeCuentas({ cuentas, contrasenas }: { cuentas: QaDatosCuenta[]; contrasenas: Record<string, string> | null }) {
  // Tarjetas y no tabla: en el celular el correo y la contraseña quedan a la vista sin scroll lateral.
  return (
    <ul aria-label={t("Test accounts")} className="grid gap-3 md:grid-cols-3">
      {cuentas.map((c) => {
        const clave = contrasenas?.[c.rol];
        return (
          <li key={c.rol}>
            <section aria-label={c.titulo} className="flex h-full flex-col gap-3 rounded-md border border-border bg-surface-2 p-3">
              <div className="flex flex-col gap-0.5">
                <h4 className="font-medium text-headline">{c.titulo}</h4>
                <p className="text-xs text-body">{c.uso}</p>
              </div>
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-text-soft">{t("Email")}</dt>
                  <dd className="flex items-center gap-1">
                    <span className="min-w-0 flex-1 break-all font-mono text-xs text-headline">{c.email}</span>
                    <Button size="icon" variant="ghost" aria-label={t("Copy the email of {titulo}", { titulo: c.titulo })} onClick={() => copiar(c.email, t("Email"))}>
                      <Copy aria-hidden className="h-4 w-4" />
                    </Button>
                  </dd>
                </div>
                {contrasenas && (
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs text-text-soft">{t("Password")}</dt>
                    <dd className="flex items-center gap-1">
                      {clave ? (
                        <>
                          <code className="min-w-0 flex-1 break-all rounded-sm bg-surface px-1.5 py-0.5 font-mono text-xs text-headline">
                            {clave}
                          </code>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={t("Copy the password of {titulo}", { titulo: c.titulo })}
                            onClick={() => copiar(clave, t("Password"))}
                          >
                            <Copy aria-hidden className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-text-soft">{t("No change")}</span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          </li>
        );
      })}
    </ul>
  );
}

function Contenido({ contenido }: { contenido: QaMisDatos["contenido"] }) {
  if (contenido.length === 0) return null;
  return (
    <section aria-labelledby="datos-contenido" className="flex flex-col gap-3">
      <h3 id="datos-contenido" className="text-sh-label text-headline">
        {t("What your test business includes")}
      </h3>
      <div className="grid gap-4 md:grid-cols-3">
        {contenido.map((c) => (
          <div key={c.habilidad} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-headline">{habilidadLabel(c.habilidad)}</span>
            <ul className="list-disc space-y-0.5 pl-4 text-sm text-body">
              {c.detalle.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function GuiaDeDatos({ guia }: { guia: QaItem[] }) {
  if (guia.length === 0) return null;
  const grupos = new Map<string, QaItem[]>();
  for (const item of guia) grupos.set(item.grupo, [...(grupos.get(item.grupo) ?? []), item]);
  return (
    <section aria-labelledby="guia-de-datos" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="guia-de-datos" className="font-display text-sh-block text-headline">
          {t("Data guide")}
        </h2>
        <p className="max-w-prose text-sm text-body">
          {t("What can't be prepared with a button: what each piece of data is, what it's for, and how to get it. Each test links here to the data it needs.")}
        </p>
      </div>
      {[...grupos.entries()].map(([grupo, items]) => (
        <div key={grupo} className="flex flex-col gap-3">
          <h3 className="text-sh-label text-text-soft">{grupo}</h3>
          <div className="grid gap-3 lg:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.slug}
                id={item.slug}
                className="flex scroll-mt-24 flex-col gap-2 rounded-lg border border-border bg-surface p-4 target:border-focus target:ring-2 target:ring-focus/30"
              >
                <h4 className="font-medium text-headline">{item.titulo}</h4>
                {item.resumen && <p className="text-sm text-body">{item.resumen}</p>}
                <dl className="flex flex-col gap-2 text-sm">
                  {item.porque && (
                    <div>
                      <dt className="text-xs font-medium text-text-soft">{t("What it's for")}</dt>
                      <dd className="text-body">{item.porque}</dd>
                    </div>
                  )}
                  {item.como && (
                    <div>
                      <dt className="text-xs font-medium text-text-soft">{t("How to get it")}</dt>
                      <dd className="text-body">{item.como}</dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
