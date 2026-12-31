"use client";

import { useState, type FormEvent } from "react";
import { Download, FileCheck2, RefreshCw, Search, Send, Trash2, UserRoundCheck, UserRoundPen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CAMPOS_DEL_CLIENTE, MENSAJE_DE_ERROR_409, nombresDeFaltantes } from "@/lib/facturacion";
import { useAction, type ActionResult } from "@/lib/use-action";

const BASE = "/api/pack/invoicing/invoices";

type Cuerpo = Record<string, unknown> | undefined;

async function llamar(id: string, ruta: string, cuerpo: Cuerpo, exito: string): Promise<ActionResult> {
  const res = await fetch(`${BASE}/${id}/${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo ?? {}),
  });
  if (res.ok) return { ok: true, success: exito };
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: false, status: res.status, error: res.status === 409 ? MENSAJE_DE_ERROR_409 : (json.error ?? "No se pudo completar la acción.") };
}

/**
 * Acciones de un comprobante (HU-FAC-05). El servidor dice cuáles aplican (`acciones`) según el estado y el
 * permiso; aquí solo se dibujan. Un 409 (otra persona ya actuó) pide recargar, no reintenta solo.
 */
export function AccionesDeComprobante({
  id,
  acciones,
  faltantes,
  cliente,
}: {
  id: string;
  acciones: string[];
  faltantes: string[];
  cliente: string;
}) {
  const { run, pending } = useAction();
  const [descartando, setDescartando] = useState(false);
  const [completando, setCompletando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [datos, setDatos] = useState<Record<string, string>>({});
  const tiene = (accion: string) => acciones.includes(accion);

  async function descargar() {
    await run(async () => {
      const res = await fetch(`${BASE}/${id}/download`);
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) return { ok: false, status: res.status, error: json.error ?? "El archivo no está disponible." };
      window.open(json.url, "_blank", "noopener,noreferrer");
      return { ok: true };
    });
  }

  async function descartar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await run(() => llamar(id, "discard", { reason: motivo.trim() }, "Comprobante descartado."));
    if (ok) {
      setDescartando(false);
      setMotivo("");
    }
  }

  async function completar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cuerpo = Object.fromEntries(Object.entries(datos).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
    const ok = await run(() => llamar(id, "data", cuerpo, "Datos guardados."));
    if (ok) {
      setCompletando(false);
      setDatos({});
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tiene("approve") && (
        <Button type="button" disabled={pending} onClick={() => run(() => llamar(id, "approve", undefined, "Aprobado: se está emitiendo."))}>
          <FileCheck2 aria-hidden className="h-4 w-4" />
          Aprobar y emitir
        </Button>
      )}
      {tiene("verify") && (
        <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => llamar(id, "verify", undefined, "Consulta hecha."))}>
          <Search aria-hidden className="h-4 w-4" />
          Consultar al proveedor
        </Button>
      )}
      {tiene("retry") && (
        <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => llamar(id, "retry", undefined, "Reintentando la emisión."))}>
          <RefreshCw aria-hidden className="h-4 w-4" />
          Reintentar
        </Button>
      )}
      {tiene("complete_data") && (
        <Button type="button" variant="outline" disabled={pending} onClick={() => setCompletando(true)}>
          <UserRoundPen aria-hidden className="h-4 w-4" />
          Completar datos
        </Button>
      )}
      {tiene("final_consumer") && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => run(() => llamar(id, "final-consumer", undefined, "Se emitirá a consumidor final."))}
        >
          <UserRoundCheck aria-hidden className="h-4 w-4" />
          Emitir a consumidor final
        </Button>
      )}
      {tiene("resend") && (
        <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => llamar(id, "resend", undefined, "Se enviará de nuevo al cliente."))}>
          <Send aria-hidden className="h-4 w-4" />
          Reenviar al cliente
        </Button>
      )}
      {tiene("download") && (
        <Button type="button" variant="outline" disabled={pending} onClick={descargar}>
          <Download aria-hidden className="h-4 w-4" />
          Descargar PDF
        </Button>
      )}
      {tiene("discard") && (
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setDescartando(true)}>
          <Trash2 aria-hidden className="h-4 w-4" />
          Descartar
        </Button>
      )}

      <Dialog open={descartando} onOpenChange={setDescartando}>
        <DialogContent title="Descartar comprobante" description={`No se emitirá nada para ${cliente}. Esto no se puede deshacer.`}>
          <form onSubmit={descartar} className="flex flex-col gap-4">
            <Field label="Motivo" htmlFor="descartar-motivo" help="Mínimo 3 caracteres. Queda en el historial." required>
              <Input id="descartar-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} autoComplete="off" required />
            </Field>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={motivo.trim().length < 3 || pending}>
                {pending ? "Descartando…" : "Descartar"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setDescartando(false)} disabled={pending}>
                Cancelar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={completando} onOpenChange={setCompletando}>
        <DialogContent
          title="Completar datos del cliente"
          description={faltantes.length ? `Para emitir este comprobante falta: ${nombresDeFaltantes(faltantes)}.` : "Corrige los datos del cliente."}
        >
          <form onSubmit={completar} className="flex flex-col gap-4">
            {CAMPOS_DEL_CLIENTE.map((campo) => (
              <Field key={campo.clave} label={campo.etiqueta} htmlFor={`dato-${campo.clave}`}>
                {campo.opciones ? (
                  <Select
                    id={`dato-${campo.clave}`}
                    value={datos[campo.clave] ?? ""}
                    onChange={(e) => setDatos({ ...datos, [campo.clave]: e.target.value })}
                  >
                    <option value="">Elige un tipo</option>
                    {campo.opciones.map((o) => (
                      <option key={o.valor} value={o.valor}>
                        {o.etiqueta}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={`dato-${campo.clave}`}
                    value={datos[campo.clave] ?? ""}
                    onChange={(e) => setDatos({ ...datos, [campo.clave]: e.target.value })}
                    maxLength={300}
                    autoComplete="off"
                  />
                )}
              </Field>
            ))}
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={pending || Object.values(datos).every((v) => !v.trim())}>
                {pending ? "Guardando…" : "Guardar datos"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setCompletando(false)} disabled={pending}>
                Cancelar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
