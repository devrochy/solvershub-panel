"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, UserPlus } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { QaTesterInvitado, QaTesterOut, QaTestersOut } from "@/lib/api/types";
import { fechaEnPalabras } from "@/lib/qa/estados";
import { toast } from "@/lib/toast-store";

import { llamarQa } from "./api";
import { localized, t as texto, tr } from "@/lib/i18n";

const ESTADO: Record<QaTesterOut["estado"], { label: string; badge: "success" | "info" | "warning" | "neutral" }> = localized(() => ({
  activo: { label: texto("Active||activo"), badge: "success" },
  invitado: { label: texto("Invited"), badge: "info" },
  vencido: { label: texto("Invitation expired"), badge: "warning" },
  revocado: { label: texto("Revoked"), badge: "neutral" },
}));

/** Cuándo vence una invitación pendiente (PRU-11): «Vence en 6 días», «Venció hace 5 días». */
export function vencimiento(t: Pick<QaTesterOut, "estado" | "expira_en">, ahora: Date = new Date()): string | null {
  if ((t.estado !== "invitado" && t.estado !== "vencido") || !t.expira_en) return null;
  const dias = Math.round((new Date(t.expira_en).getTime() - ahora.getTime()) / 86_400_000);
  if (dias > 1) return texto("Expires in {dias} days", { dias });
  if (dias === 1) return texto("Expires tomorrow");
  if (dias === 0) return t.estado === "vencido" ? texto("Expired today") : texto("Due today");
  return dias === -1 ? texto("Expired yesterday") : texto("Expired {dias} days ago", { dias: -dias });
}

function EstadoTester({ estado }: { estado: QaTesterOut["estado"] }) {
  const { label, badge } = ESTADO[estado];
  return badge === "neutral" ? <Badge>{label}</Badge> : <Badge variant={badge}>{label}</Badge>;
}

/**
 * Testers del centro de pruebas (HU-QA-04, ADR-0134). Un tester actúa como master en test y,
 * en Colaboradores, como dueño del negocio activo. Se invita por correo con un enlace de un solo uso; si el correo de
 * sistema no está configurado, el enlace se muestra aquí para compartirlo a mano.
 */
export function GestionDeTesters({ inicial }: { inicial: QaTestersOut }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enlace, setEnlace] = useState<{ email: string; url: string } | null>(null);

  async function invitar(correo: string) {
    setEnviando(true);
    const r = await llamarQa<QaTesterInvitado>("testers", { method: "POST", json: { email: correo } });
    setEnviando(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    if (r.data.enlace) {
      setEnlace({ email: correo, url: r.data.enlace });
      toast.success(texto("Invitation created. The email didn't go out: share the link yourself."));
    } else {
      setEnlace(null);
      toast.success(texto("Invitation sent to {correo}.", { correo }));
    }
    setEmail("");
    router.refresh();
  }

  async function revocar(t: QaTesterOut) {
    const ok = await confirm({
      title: texto("Revoke {email}?", { email: t.email }),
      description: texto("Their session stops working on the next request, in the panel and in the app. You can invite them again later."),
      confirmLabel: texto("Revoke access"),
      destructive: true,
    });
    if (!ok) return;
    const r = await llamarQa<QaTesterOut>(`testers/${t.id}/revoke`, { method: "POST" });
    if (!r.ok) toast.error(r.error);
    else {
      toast.success(texto("You revoked {email}'s access.", { email: t.email }));
      router.refresh();
    }
  }

  const columnas: Column<QaTesterOut>[] = [
    { key: "email", header: texto("Email"), cell: (t) => <span className="text-headline">{t.email}</span> },
    { key: "estado", header: texto("Status"), cell: (t) => <EstadoTester estado={t.estado} /> },
    {
      key: "invitado",
      header: texto("Invitation"),
      cell: (t) => (
        <span className="flex flex-col">
          <span>{t.invitado_en ? texto("Sent on {fechaEnPalabras}", { fechaEnPalabras: fechaEnPalabras(t.invitado_en) }) : "—"}</span>
          {vencimiento(t) && <span className="text-xs text-text-soft">{vencimiento(t)}</span>}
        </span>
      ),
    },
    {
      key: "acciones",
      header: <span className="sr-only">{texto("Actions")}</span>,
      align: "right",
      className: "w-14",
      cell: (t) =>
        t.estado === "revocado" && !inicial.habilitado ? null : (
          <div className="flex justify-end">
            {/* PRU-11: las acciones de la fila en «Más acciones». */}
            <MenuDeFila etiqueta={texto("More actions for {email}", { email: t.email })}>
              {t.estado !== "activo" && (
                <DropdownMenuItem disabled={enviando || !inicial.habilitado} onSelect={() => void invitar(t.email)}>
                  {t.estado === "revocado" ? texto("Invite again") : texto("Resend invitation")}
                </DropdownMenuItem>
              )}
              {t.estado !== "revocado" && (
                <DropdownMenuItem tone="danger" onSelect={() => void revocar(t)}>
                  {texto("Revoke access")}
                </DropdownMenuItem>
              )}
            </MenuDeFila>
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {!inicial.habilitado && (
        <p role="status" className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {tr("The tester role isn't enabled in this environment. It's turned on with <0>QA_TESTERS_ENABLED=true</0> in app, worker, and beat, and only in test: in production a tester would see real customer data.", {}, [(dentro) => <code className="font-mono">{dentro}</code>])}
        </p>
      )}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-sh-block text-headline">{texto("Invite a tester")}</h2>
            <p className="max-w-prose text-sm text-body">
              {texto("A tester tries the test panel as the SolversHub team: they see every business and, in Team, act as the owner of the business they have open. They can't create admins or touch the platform. Use a dedicated account, only for testing. The link works once and expires in 7 days.")}
            </p>
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) void invitar(email.trim());
            }}
          >
            <Field label={texto("Tester's email")} htmlFor="correo-tester" className="min-w-64 flex-1">
              <Input
                id="correo-tester"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!inicial.habilitado}
                required
              />
            </Field>
            <Button type="submit" variant="accent" loading={enviando} disabled={!inicial.habilitado || !email.trim()}>
              <UserPlus aria-hidden className="h-4 w-4" />
              {texto("Send invitation")}
            </Button>
          </form>
          {enlace && (
            <div className="flex flex-col gap-2 rounded-md border border-status-info-border bg-status-info-bg p-3 text-sm" role="status">
              <span className="text-headline">
                {texto("Single-use link for {email}. Share it over a private channel:", { email: enlace.email })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-sm bg-surface px-2 py-1 font-mono text-xs text-headline">
                  {enlace.url}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(enlace.url).then(
                      () => toast.success(texto("Link copied.")),
                      () => toast.error(texto("Couldn't copy it: select it and copy it by hand.")),
                    );
                  }}
                >
                  <Copy aria-hidden className="h-4 w-4" /> {texto("Copy link")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <DataTable
        caption="Testers"
        columns={columnas}
        rows={inicial.testers}
        getRowKey={(t) => t.id}
        emptyTitle={texto("You haven't invited any testers yet")}
        emptyDescription={texto("Invite someone from your team or an external tester with the form above.")}
      />
    </div>
  );
}
