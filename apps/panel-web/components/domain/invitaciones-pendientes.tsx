"use client";

import { useId, useState } from "react";
import { MailOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import type { InvitationItem } from "@/lib/api/types";
import { rolLabel } from "@/lib/labels";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

async function resolver(id: string, action: "accept" | "reject", tenantId?: string) {
  const res = await fetch(`/api/invitations/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, tenantId }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: unknown };
  return { ok: res.ok, error: typeof json.error === "string" ? json.error : undefined };
}

/**
 * Invitaciones que esperan respuesta, al entrar al panel (HU-SH-06). Una cuenta que ya existía
 * recibe la invitación en la app (ADR-0081/0121): aceptar la deja dentro del negocio y lo pone
 * como activo; rechazar pide confirmación porque no se puede deshacer.
 */
export function InvitacionesPendientes({ items }: { items: InvitationItem[] }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [enCurso, setEnCurso] = useState<{ id: string; accion: "accept" | "reject" } | null>(null);
  const tituloId = useId();

  if (items.length === 0) return null;

  async function aceptar(invitacion: InvitationItem) {
    setEnCurso({ id: invitacion.id, accion: "accept" });
    await run(async () => {
      const r = await resolver(invitacion.id, "accept", invitacion.tenantId);
      return { ...r, success: t("You're now part of {nombre}.", { nombre: invitacion.nombre }) };
    });
    setEnCurso(null);
  }

  async function rechazar(invitacion: InvitationItem) {
    const confirmado = await confirm({
      title: t("Decline the invitation from {nombre}?", { nombre: invitacion.nombre }),
      description: t("You won't be able to access that business unless you're invited again."),
      confirmLabel: t("Decline invitation"),
      destructive: true,
    });
    if (!confirmado) return;
    setEnCurso({ id: invitacion.id, accion: "reject" });
    await run(async () => {
      const r = await resolver(invitacion.id, "reject");
      return { ...r, success: t("Invitation declined.") };
    });
    setEnCurso(null);
  }

  return (
    <section aria-labelledby={tituloId} className="mb-6 rounded-lg border border-accent/40 bg-accent/12 p-4">
      <h2 id={tituloId} className="flex items-center gap-2 text-sm font-semibold text-headline">
        <MailOpen className="h-4 w-4 text-link" aria-hidden />
        {items.length === 1 ? t("You have a pending invitation") : t("You have {length} pending invitations", { length: items.length })}
      </h2>
      <ul className="mt-3 flex flex-col gap-3">
        {items.map((invitacion) => (
          <li key={invitacion.id} className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-body">
              {tr("<0>{nombre}</0> invited you as {rolLabel}.", { nombre: invitacion.nombre, rolLabel: rolLabel(invitacion.rol).toLowerCase() }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>])}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                type="button"
                disabled={enCurso !== null}
                onClick={() => rechazar(invitacion)}
                aria-label={t("Decline the invitation from {nombre}", { nombre: invitacion.nombre })}
              >
                {enCurso?.id === invitacion.id && enCurso.accion === "reject" ? t("Declining…") : t("Decline")}
              </Button>
              <Button
                size="sm"
                variant="default"
                type="button"
                disabled={enCurso !== null}
                onClick={() => aceptar(invitacion)}
                aria-label={t("Accept the invitation from {nombre}", { nombre: invitacion.nombre })}
              >
                {enCurso?.id === invitacion.id && enCurso.accion === "accept" ? t("Accepting…") : t("Accept")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
