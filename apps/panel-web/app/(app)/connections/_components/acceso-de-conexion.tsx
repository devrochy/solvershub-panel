"use client";

import { useState } from "react";

import { KeyRound, Trash2, UserPlus } from "lucide-react";

import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  avisoSinRestringir,
  identificadorLegible,
  instruccionDeCodigo,
  mensajeErrorAcceso,
  modoDeAlta,
  nadiePuedeEscribir,
  vencimientoLegible,
  type ContactoDeAcceso,
} from "@/lib/acceso-conexion";
import type { TipoDeFicha } from "@/lib/conexion-ficha";
import { tiempoRelativo } from "@/lib/notificaciones/tipos";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

export type RechazoReciente = { canal: string; remitente: string; at: string };

async function llamar(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true as const, status: res.status, json };
  const error = typeof json.error === "string" ? json.error : t("Couldn't save.");
  const code = typeof json.code === "string" ? json.code : undefined;
  return { ok: false as const, status: res.status, code, error: mensajeErrorAcceso(code, error) };
}

/**
 * Pestaña Acceso de la ficha (HU-PERS-04, ADR-0228): quién puede escribir a la conexión, su lista de contactos, el
 * código de vínculo (Telegram y QR) y los últimos rechazos. Un remitente rechazado no recibe respuesta: esta pestaña es la
 * única pista de un número mal escrito.
 */
export function AccesoDeConexion({
  conexionId,
  tipo,
  acceso,
  contactos,
  rechazos,
  puedeAdministrar,
}: {
  conexionId: string;
  tipo: TipoDeFicha;
  acceso: "publico" | "restringido";
  contactos: ContactoDeAcceso[];
  rechazos: RechazoReciente[];
  puedeAdministrar: boolean;
}) {
  if (modoDeAlta(tipo) === "ninguno") {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState title={t("This connection can't be restricted")} description={avisoSinRestringir(tipo)} />
      </div>
    );
  }
  const restringida = acceso === "restringido";
  return (
    <div className="flex flex-col gap-6">
      <ModoDeAcceso conexionId={conexionId} acceso={acceso} puedeAdministrar={puedeAdministrar} />
      {restringida && (
        <ContactosAutorizados
          conexionId={conexionId}
          tipo={tipo}
          contactos={contactos}
          puedeAdministrar={puedeAdministrar}
        />
      )}
      {restringida && <RechazosRecientes rechazos={rechazos} />}
    </div>
  );
}

function ModoDeAcceso({
  conexionId,
  acceso,
  puedeAdministrar,
}: {
  conexionId: string;
  acceso: "publico" | "restringido";
  puedeAdministrar: boolean;
}) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const restringida = acceso === "restringido";

  async function cambiar() {
    const siguiente = restringida ? "publico" : "restringido";
    const ok = await confirm({
      title: restringida ? t("Make the connection public") : t("Restrict the connection"),
      description: restringida
        ? t("Anyone will be able to message it and will be served as a customer. Authorized contacts are kept in case you restrict it again.")
        : t("Only the people you authorize will be able to message it. Anyone not on the list will get no reply."),
      confirmLabel: restringida ? t("Make public") : t("Restrict"),
    });
    if (!ok) return;
    await run(async () => {
      const r = await llamar(`/api/connections/${conexionId}/access`, "PUT", { acceso: siguiente });
      return r.ok
        ? { ok: true, success: restringida ? t("The connection is public again.") : t("The connection is restricted.") }
        : r;
    });
  }

  return (
    <section
      aria-labelledby="acceso-modo"
      className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border bg-surface p-4"
    >
      <div className="max-w-2xl">
        <div className="flex items-center gap-2">
          <h3 id="acceso-modo" className="text-sm font-medium text-headline">
            {t("Who can write")}
          </h3>
          <Badge variant={restringida ? "accent" : "neutral"}>{restringida ? t("Restricted") : t("Public")}</Badge>
        </div>
        <p className="mt-1 text-sm text-body">
          {restringida
            ? t("Only people on the list can write. Others get no reply and no customer is created.")
            : t("Anyone can message it and is served as a customer. Restrict it for a personal assistant or internal use.")}
        </p>
      </div>
      {puedeAdministrar && (
        <Button
          type="button"
          variant={restringida ? "outline" : "default"}
          disabled={pending}
          onClick={() => void cambiar()}
        >
          {restringida ? t("Make public") : t("Restrict access")}
        </Button>
      )}
    </section>
  );
}

function ContactosAutorizados({
  conexionId,
  tipo,
  contactos,
  puedeAdministrar,
}: {
  conexionId: string;
  tipo: TipoDeFicha;
  contactos: ContactoDeAcceso[];
  puedeAdministrar: boolean;
}) {
  const modo = modoDeAlta(tipo);
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [numero, setNumero] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [error, setError] = useState<string>();
  const [codigo, setCodigo] = useState<{ valor: string; expira: number } | null>(null);
  const base = `/api/connections/${conexionId}/access`;

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const ok = await run(async () => {
      const r = await llamar(`${base}/contacts`, "POST", { numero, ...(etiqueta.trim() ? { etiqueta } : {}) });
      if (!r.ok) {
        setError(r.error);
        return r;
      }
      return { ok: true, success: t("Contact authorized.") };
    });
    if (ok) {
      setNumero("");
      setEtiqueta("");
    }
  }

  async function quitar(c: ContactoDeAcceso) {
    const ok = await confirm({
      title: t("Remove contact"),
      description: t("{identificadorLegible} won't be able to write from their next message.", { identificadorLegible: identificadorLegible(c.canal, c.external_id) }),
      confirmLabel: t("Remove"),
    });
    if (!ok) return;
    await run(async () => {
      const r = await llamar(`${base}/contacts/${c.id}`, "DELETE");
      return r.ok ? { ok: true, success: t("Contact removed.") } : r;
    });
  }

  async function generarCodigo() {
    await run(async () => {
      const r = await llamar(`${base}/link-code`, "POST");
      if (!r.ok) return r;
      const valor = typeof r.json.codigo === "string" ? r.json.codigo : "";
      const expira = typeof r.json.expira_en_s === "number" ? r.json.expira_en_s : 600;
      setCodigo({ valor, expira });
      return { ok: true, success: t("Code generated.") };
    });
  }

  return (
    <section
      aria-labelledby="acceso-contactos"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <h3 id="acceso-contactos" className="text-sm font-medium text-headline">
        {t("Authorized contacts")}
      </h3>

      {nadiePuedeEscribir("restringido", contactos) && (
        <div
          role="status"
          className="rounded-md border border-status-warning-fg/40 bg-status-warning-bg p-3 text-sm text-body"
        >
          {modo === "numero" ? t("No one can message this connection yet. Add the first number below.") : t("No one can message this connection yet. Generate a code below and ask the person to send it.")}
        </div>
      )}

      {contactos.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {contactos.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm text-headline">{identificadorLegible(c.canal, c.external_id)}</p>
                {c.etiqueta && <p className="truncate text-xs text-text-soft">{c.etiqueta}</p>}
              </div>
              {puedeAdministrar && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  aria-label={t("Remove {identificadorLegible}", { identificadorLegible: identificadorLegible(c.canal, c.external_id) })}
                  onClick={() => void quitar(c)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {puedeAdministrar && modo === "numero" && (
        <form onSubmit={(e) => void agregar(e)} className="flex flex-wrap items-end gap-3">
          <Field label={t("Number with country code")} htmlFor="acceso-numero" error={error} className="min-w-56 flex-1">
            <Input
              id="acceso-numero"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="+57 300 123 4567"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              required
            />
          </Field>
          <Field label={t("Label (optional)")} htmlFor="acceso-etiqueta" className="min-w-40 flex-1">
            <Input
              id="acceso-etiqueta"
              maxLength={80}
              placeholder={t("Me, my partner…")}
              value={etiqueta}
              onChange={(e) => setEtiqueta(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={pending || !numero.trim()}>
            <UserPlus className="h-4 w-4" aria-hidden />
            {t("Add")}
          </Button>
        </form>
      )}

      {puedeAdministrar && modo === "codigo" && (
        <div className="flex flex-col gap-3">
          <div>
            <Button type="button" variant="outline" disabled={pending} onClick={() => void generarCodigo()}>
              <KeyRound className="h-4 w-4" aria-hidden />
              {t("Generate link code")}
            </Button>
          </div>
          {codigo && (
            <div role="status" className="flex flex-col gap-2 rounded-md border border-border bg-bg-deep p-3">
              <div className="flex flex-wrap items-center gap-3">
                <code className="font-mono text-lg tracking-widest text-headline" data-testid="acceso-codigo">
                  {codigo.valor}
                </code>
                <BotonCopiar texto={codigo.valor} etiqueta={t("Copy code")} />
                <span className="text-xs text-text-soft">{vencimientoLegible(codigo.expira)}</span>
              </div>
              <p className="text-sm text-body">{instruccionDeCodigo(tipo)}</p>
              <p className="text-xs text-text-soft">{t("It's used only once. If you generate another, this one stops working.")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function RechazosRecientes({ rechazos }: { rechazos: RechazoReciente[] }) {
  return (
    <section
      aria-labelledby="acceso-rechazos"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
    >
      <h3 id="acceso-rechazos" className="text-sm font-medium text-headline">
        {t("Recent rejected attempts")}
      </h3>
      <p className="text-sm text-body">
        {t("Anyone not on the list gets no reply. If a person says they aren't getting answers, look for their number here: you may have typed it differently. What they wrote isn't saved.")}
      </p>
      {rechazos.length === 0 ? (
        <p className="text-sm text-text-soft">{t("No attempts in the last 30 days.")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {rechazos.map((r) => (
            <li key={`${r.remitente}-${r.at}`} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="truncate text-sm text-headline">{identificadorLegible(r.canal, r.remitente)}</span>
              <time dateTime={r.at} className="shrink-0 text-xs text-text-soft">
                {tiempoRelativo(r.at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
