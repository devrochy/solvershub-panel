"use client";

import Link from "next/link";
import { useState } from "react";

import { Power, Star, UserMinus } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { type Column } from "@/components/ui/data-table";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { InputNumero } from "@/components/ui/input-numero";
import { Select } from "@/components/ui/select";
import { mensajeErrorAgentes, rolLegible } from "@/lib/conexion-ficha";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

export type FilaAgente = {
  instanceId: string;
  agentId: string;
  name: string;
  role: "core" | "specialist" | "backoffice";
  priority: number;
  isDefault: boolean;
  enabled: boolean;
  /** «v3», «v4 en la próxima versión»… (`versionDeAgente`). */
  version: string;
};

export type AgenteAsignable = { id: string; name: string };

async function llamar(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return { ok: true as const, status: res.status };
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  return { ok: false as const, status: res.status, error: mensajeErrorAgentes(json.code, json.error ?? t("Couldn't save.")) };
}

/**
 * Pestaña Agentes de la ficha (HU-UX-09): quién atiende en esta conexión, con su rol, prioridad,
 * cuál es el principal, versión y estado; cada agente lleva a su ficha. Las acciones siguen las
 * reglas de `connection_agents.py`: el Coordinador no se toca y siempre hay un principal habilitado.
 */
export function AgentesDeConexion({
  conexionId,
  filas,
  asignables,
  puedeEditar,
  tieneCoordinador,
}: {
  conexionId: string;
  filas: FilaAgente[];
  asignables: AgenteAsignable[];
  puedeEditar: boolean;
  tieneCoordinador: boolean;
}) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const base = `/api/connections/${conexionId}/agents`;

  const cambiar = (f: FilaAgente, cambio: Record<string, unknown>, exito: string) =>
    run(async () => {
      const r = await llamar(`${base}/${f.instanceId}`, "PATCH", cambio);
      return r.ok ? { ok: true, success: exito } : r;
    });

  async function quitar(f: FilaAgente) {
    const ok = await confirm({
      title: t("Remove agent"),
      description: t("“{name}” stops serving on this connection with the next version.", { name: f.name }),
      confirmLabel: t("Remove"),
    });
    if (!ok) return;
    await run(async () => {
      const r = await llamar(`${base}/${f.instanceId}`, "DELETE");
      return r.ok ? { ok: true, success: t("Agent removed.") } : r;
    });
  }

  const estado = (f: FilaAgente) =>
    !f.enabled ? (
      <Badge variant="neutral">{t("Disabled||deshabilitado")}</Badge>
    ) : f.isDefault ? (
      <Badge variant="accent">{t("Main")}</Badge>
    ) : (
      <Badge variant="success">{t("Serving")}</Badge>
    );

  const menu = (f: FilaAgente) =>
    !puedeEditar || f.role === "core" || f.isDefault ? null : (
      <MenuDeFila etiqueta={t("More actions for {name}", { name: f.name })}>
        {f.enabled && (
          <DropdownMenuItem icon={<Star />} disabled={pending} onSelect={() => void cambiar(f, { is_default: true }, t("Main agent changed."))}>
            {t("Make it the main one||hacerlo-el")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          icon={<Power />}
          disabled={pending}
          onSelect={() => void cambiar(f, { enabled: !f.enabled }, f.enabled ? t("Agent disabled.") : t("Agent enabled."))}
        >
          {f.enabled ? t("Disable") : t("Enable")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<UserMinus />} tone="danger" disabled={pending} onSelect={() => void quitar(f)}>
          {t("Remove from connection")}
        </DropdownMenuItem>
      </MenuDeFila>
    );

  const columnas: Column<FilaAgente>[] = [
    {
      key: "agente",
      header: t("Agent"),
      cell: (f) => (
        <div className="flex flex-col">
          <Link href={`/agents/${f.agentId}`} className="font-medium text-link underline-offset-2 hover:underline">
            {f.name}
          </Link>
          <span className="text-xs text-text-soft">{rolLegible(f.role)}</span>
        </div>
      ),
    },
    { key: "estado", header: t("Status"), info: t("The main one serves when no specialist applies."), cell: estado },
    {
      key: "prioridad",
      header: t("Priority"),
      align: "right",
      className: "max-lg:hidden",
      info: t("With several specialists, the lowest number is tried first."),
      cell: (f) => <span className="tabular-nums text-body">{f.priority}</span>,
    },
    { key: "version", header: t("Version"), className: "max-lg:hidden", cell: (f) => <span className="text-body">{f.version}</span> },
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      className: "w-10",
      cell: (f) => menu(f) ?? (f.role === "core" && puedeEditar ? <span className="sr-only">{t("Managed by the system")}</span> : null),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {puedeEditar && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-body">{t("Changes apply with the connection's next version.")}</p>
          <AsignarAgente base={base} asignables={asignables} deshabilitado={!tieneCoordinador} />
        </div>
      )}
      <TablaResponsiva
        etiqueta={t("Connection agents")}
        caption={t("Connection agents")}
        columns={columnas}
        rows={filas}
        getRowKey={(f) => f.instanceId}
        emptyTitle={t("No agents on this connection")}
        emptyDescription={t("Assign a published agent to serve here.")}
        filaCelular={(f) => ({
          titulo: f.name,
          detalle: !f.enabled ? t("{rolLegible} · Disabled · {version}", { rolLegible: rolLegible(f.role), version: f.version }) : f.isDefault ? t("{rolLegible} · Main · {version}", { rolLegible: rolLegible(f.role), version: f.version }) : t("{rolLegible} · Serving · {version}", { rolLegible: rolLegible(f.role), version: f.version }),
          href: `/agents/${f.agentId}`,
          accion: menu(f),
        })}
      />
    </div>
  );
}

function AsignarAgente({
  base,
  asignables,
  deshabilitado,
}: {
  base: string;
  asignables: AgenteAsignable[];
  deshabilitado: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [agente, setAgente] = useState("");
  const [prioridad, setPrioridad] = useState(100);
  const { run, pending } = useAction();

  async function asignar() {
    const ok = await run(async () => {
      const r = await llamar(base, "POST", { agent_id: agente, priority: prioridad });
      return r.ok ? { ok: true, success: t("Agent assigned.") } : r;
    });
    if (ok) {
      setAbierto(false);
      setAgente("");
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="accent" disabled={deshabilitado || asignables.length === 0}>
          {t("Assign agent")}
        </Button>
      </DialogTrigger>
      <DialogContent title={t("Assign agent")} description={t("Choose a published specialist to serve on this connection.")}>
        <div className="flex flex-col gap-4">
          <Field label={t("Agent")} htmlFor="asignar-agente">
            <Select id="asignar-agente" value={agente} onChange={(e) => setAgente(e.target.value)}>
              <option value="">{t("Choose an agent…")}</option>
              {asignables.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Priority")} htmlFor="asignar-prioridad" help={t("From 0 to 1000; the lowest number is tried first.")}>
            <InputNumero id="asignar-prioridad" min={0} max={1000} value={prioridad} onValueChange={setPrioridad} className="w-32" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAbierto(false)}>
              {t("Cancel")}
            </Button>
            <Button variant="accent" loading={pending} disabled={!agente || pending} onClick={() => void asignar()}>
              {t("Assign")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
