"use client";

import { useEffect, useId, useState } from "react";

import { CodigoQrDeLaCuenta } from "@/components/domain/pagos/codigo-qr";
import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { PaymentAccount } from "@/lib/api/types";
import { toast } from "@/lib/toast-store";
import {
  CATALOGO_DE_RESPALDO,
  configDe,
  DESCRIPCION_DE_KIND,
  entidadesSugeridas,
  formularioDesde,
  formularioVacio,
  NOMBRE_DE_KIND,
  problemaDelFormulario,
  subirQr,
  topeAlcanzado,
  usoEnPalabras,
  type CatalogoDeEntidades,
  type FormularioDeTipo,
  type Kind,
  type TipoDePago,
  type TiposDePago,
} from "@/lib/tipos-de-pago";
import { t as texto } from "@/lib/i18n";

const RUTA = "/api/pack/payments/types";

type Edicion = { id: string | "nuevo"; kind: Kind };

/**
 * Tipos de pago del negocio (ADR-0220): lo que los agentes pueden ofrecer. Cada tipo se enciende, se apaga, se edita
 * con su formulario según el `kind` y se borra; el pago en línea predeterminado es el que usa un agente sin selección.
 * Apagar no libera cupo del plan: solo borrar lo hace.
 */
export function TiposDePagoDelNegocio({
  inicial,
  cuentas,
  puedeEditar,
  puedeSubirQr = false,
}: {
  inicial: TiposDePago;
  cuentas: PaymentAccount[];
  puedeEditar: boolean;
  /** Subir o quitar el QR es del propietario o del admin de plataforma: el resto solo lo ve. */
  puedeSubirQr?: boolean;
}) {
  const [datos, setDatos] = useState(inicial);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [form, setForm] = useState<FormularioDeTipo>(formularioVacio());
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<{ mensaje: string; code: string | null } | null>(null);
  const confirmar = useConfirm();
  const [catalogo, setCatalogo] = useState<CatalogoDeEntidades | null>(null);
  const [qrPendiente, setQrPendiente] = useState<File | null>(null);
  const [avisoQr, setAvisoQr] = useState<string | null>(null);
  const idListas = useId();
  const pideCatalogo = edicion?.kind === "transferencia";

  // Sugerencias de banco, tipo de cuenta y documento: de la API; si falla, un respaldo corto (el campo admite texto libre).
  useEffect(() => {
    if (!pideCatalogo || catalogo) return;
    let vivo = true;
    void (async () => {
      let lista: CatalogoDeEntidades = CATALOGO_DE_RESPALDO;
      try {
        const res = await fetch(`${RUTA}/catalogo`);
        const d = res.ok ? ((await res.json()) as Partial<CatalogoDeEntidades>) : null;
        if (d && [d.bancos, d.billeteras, d.tipos_de_cuenta, d.tipos_de_documento].every(Array.isArray)) lista = d as CatalogoDeEntidades;
      } catch {
        // Se queda el respaldo.
      }
      if (vivo) setCatalogo(lista);
    })();
    return () => {
      vivo = false;
    };
  }, [pideCatalogo, catalogo]);
  const sugerencias = catalogo ?? CATALOGO_DE_RESPALDO;

  const tipos = datos.items;
  const topeLleno = topeAlcanzado(datos.uso);

  async function recargar() {
    const res = await fetch(RUTA);
    if (res.ok) setDatos((await res.json()) as TiposDePago);
  }

  /** Devuelve el cuerpo de la respuesta o `null` si falló (el error queda a la vista). */
  async function llamar(url: string, method: string, body?: unknown): Promise<unknown | null> {
    setOcupado(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const data = res.status === 204 ? {} : await res.json().catch(() => null);
      if (!res.ok) {
        setError({ mensaje: typeof data?.error === "string" && data.error ? data.error : texto("Couldn't save the payment type."), code: data?.code ?? null });
        return null;
      }
      return data ?? {};
    } finally {
      setOcupado(false);
    }
  }

  function nuevo(kind: Kind) {
    setError(null);
    setQrPendiente(null);
    setAvisoQr(null);
    setEdicion({ id: "nuevo", kind });
    setForm({ ...formularioVacio(), nombre: kind === "contra_entrega" ? texto("Cash on delivery") : "" });
  }

  function editar(t: TipoDePago) {
    setError(null);
    setQrPendiente(null);
    setAvisoQr(null);
    setEdicion({ id: t.id, kind: t.kind });
    setForm(formularioDesde(t));
  }

  async function guardar() {
    if (!edicion) return;
    const problema = problemaDelFormulario(edicion.kind, form);
    if (problema) return setError({ mensaje: problema, code: null });
    const config = configDe(edicion.kind, form);
    const cuerpo =
      edicion.id === "nuevo"
        ? { kind: edicion.kind, nombre: form.nombre.trim(), instructions: form.instructions, config }
        : { nombre: form.nombre.trim(), instructions: form.instructions, ...(edicion.kind === "contra_entrega" ? {} : { config }) };
    const ok = await llamar(edicion.id === "nuevo" ? RUTA : `${RUTA}/${edicion.id}`, edicion.id === "nuevo" ? "POST" : "PATCH", cuerpo);
    if (ok === null) return;
    // El QR necesita el id de la cuenta: se sube después de crearla. Si falla, la cuenta ya existe: se pasa a
    // editarla (sin crear un duplicado al reintentar) y se dice qué pasó con el QR.
    if (edicion.id === "nuevo" && qrPendiente) {
      const creado = ok as { id?: string };
      if (creado.id) {
        setOcupado(true);
        const r = await subirQr(creado.id, qrPendiente);
        setOcupado(false);
        await recargar();
        if (!r.ok) {
          setQrPendiente(null);
          setAvisoQr(texto("The account was saved, but the QR code didn't upload: {mensaje} Upload it again here.", { mensaje: r.mensaje }));
          setEdicion({ id: creado.id, kind: edicion.kind });
          return;
        }
        setQrPendiente(null);
        setEdicion(null);
        toast.success(texto("Payment type added with its QR code."));
        return;
      }
    }
    await recargar();
    setEdicion(null);
    toast.success(edicion.id === "nuevo" ? texto("Payment type added.") : texto("Payment type updated."));
  }

  async function encender(t: TipoDePago, enabled: boolean) {
    if ((await llamar(`${RUTA}/${t.id}`, "PATCH", { enabled })) !== null) await recargar();
  }

  async function predeterminar(t: TipoDePago) {
    if ((await llamar(`${RUTA}/${t.id}/default`, "POST")) !== null) {
      await recargar();
      toast.success(texto("“{nombre}” is now the default online payment.", { nombre: t.nombre }));
    }
  }

  async function borrar(t: TipoDePago) {
    const ok = await confirmar({
      title: texto("Delete “{nombre}”?", { nombre: t.nombre }),
      description: texto("Agents stop offering it and a slot in your plan is freed. Orders already placed don't change."),
      confirmLabel: texto("Delete||borrar"),
      destructive: true,
    });
    if (!ok) return;
    if ((await llamar(`${RUTA}/${t.id}`, "DELETE")) !== null) {
      await recargar();
      toast.success(texto("Payment type deleted."));
    }
  }

  const cuentaDe = (t: TipoDePago) => cuentas.find((c) => c.id === (t.config as { cuenta_id?: string }).cuenta_id);
  const detalle = (t: TipoDePago): string => {
    const c = t.config as Record<string, string>;
    if (t.kind === "transferencia") return [c.entity, c.accountType, c.accountNumber && `N° ${c.accountNumber}`].filter(Boolean).join(" · ");
    if (t.kind === "pago_en_linea") {
      const cuenta = cuentaDe(t);
      return cuenta ? (cuenta.sandbox ? texto("Wompi account “{name}” (test)", { name: cuenta.name }) : texto("Wompi account “{name}”", { name: cuenta.name })) : texto("Wompi account not found");
    }
    return DESCRIPCION_DE_KIND.contra_entrega;
  };

  const kindsNuevos = datos.kinds.filter((k) => k.kind !== "contra_entrega" || !tipos.some((t) => t.kind === "contra_entrega"));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-soft">
        {texto("{usoEnPalabras}. “Cash on delivery” doesn't count. Turning a type off doesn't free a slot: only deleting it does.", { usoEnPalabras: usoEnPalabras(datos.uso) })}
      </p>
      <ResultadoConPlan error={error?.mensaje} code={error?.code} />

      <ul className="flex flex-col gap-3">
        {tipos.map((t) => (
          <li key={t.id} className="flex flex-col gap-2 rounded-md border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-headline">{t.nombre}</span>
                <Badge variant="neutral">{NOMBRE_DE_KIND[t.kind]}</Badge>
                {t.is_default && <Badge variant="success">{texto("Default")}</Badge>}
                {!t.enabled && <Badge variant="neutral">{texto("Off||apagado")}</Badge>}
              </div>
              {puedeEditar && (
                <div className="flex items-center gap-2">
                  <Switch aria-label={texto("Offer {nombre}", { nombre: t.nombre })} checked={t.enabled} disabled={ocupado} onCheckedChange={(v) => void encender(t, v)} />
                  <Button variant="outline" size="sm" disabled={ocupado} onClick={() => editar(t)}>
                    {texto("Edit")}
                  </Button>
                  {t.kind !== "contra_entrega" && (
                    <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => void borrar(t)}>
                      {texto("Delete||borrar")}
                    </Button>
                  )}
                </div>
              )}
            </div>
            <p className="text-sm text-text-soft">{detalle(t)}</p>
            {puedeEditar && t.kind === "pago_en_linea" && !t.is_default && t.enabled && (
              <div>
                <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => void predeterminar(t)}>
                  {texto("Use as default")}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {puedeEditar && edicion === null && (
        <div className="flex flex-col gap-2">
          {topeLleno && <p className="text-sm text-text-soft">{texto("You've reached your plan's limit: delete a type to add another.")}</p>}
          <div className="flex flex-wrap gap-2">
            {kindsNuevos.map((k) => (
              <Button key={k.kind} variant="outline" onClick={() => nuevo(k.kind)} disabled={ocupado}>
                {texto("Add {nombre}", { nombre: k.nombre.toLowerCase() })}
              </Button>
            ))}
          </div>
        </div>
      )}

      {edicion !== null && (
        <form
          className="flex flex-col gap-3 rounded-md border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <h3 className="font-medium text-headline">
            {edicion.id === "nuevo" ? texto("New: {NOMBRE_DE_KIND}", { NOMBRE_DE_KIND: NOMBRE_DE_KIND[edicion.kind] }) : texto("Edit: {NOMBRE_DE_KIND}", { NOMBRE_DE_KIND: NOMBRE_DE_KIND[edicion.kind] })}
          </h3>
          <p className="text-sm text-text-soft">{DESCRIPCION_DE_KIND[edicion.kind]}</p>
          <label className="flex flex-col gap-1 text-sm font-medium text-headline">
            {texto("Name")}
            <Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          </label>

          {edicion.kind === "transferencia" && (
            <>
              <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                {texto("Bank or institution")}
                <Input list={`${idListas}-entidades`} autoComplete="off" value={form.entity} onChange={(e) => setForm({ ...form, entity: e.target.value })} />
                <datalist id={`${idListas}-entidades`}>
                  {entidadesSugeridas(sugerencias).map((e) => (
                    <option key={e} value={e} />
                  ))}
                </datalist>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                {texto("Account type")}
                <Input list={`${idListas}-cuentas`} autoComplete="off" value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })} />
                <datalist id={`${idListas}-cuentas`}>
                  {sugerencias.tipos_de_cuenta.map((e) => (
                    <option key={e} value={e} />
                  ))}
                </datalist>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                {texto("Account number")}
                <Input value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                {texto("Account holder")}
                <Input value={form.holderName} onChange={(e) => setForm({ ...form, holderName: e.target.value })} />
              </label>
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                  {texto("ID type")}
                  <Input list={`${idListas}-documentos`} autoComplete="off" value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })} />
                  <datalist id={`${idListas}-documentos`}>
                    {sugerencias.tipos_de_documento.map((e) => (
                      <option key={e} value={e} />
                    ))}
                  </datalist>
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium text-headline">
                  {texto("Account holder's ID")}
                  <Input value={form.holderDocument} onChange={(e) => setForm({ ...form, holderDocument: e.target.value })} />
                </label>
              </div>
              <CodigoQrDeLaCuenta
                key={edicion.id}
                tipoId={edicion.id === "nuevo" ? null : edicion.id}
                tieneQr={tipos.find((t) => t.id === edicion.id)?.tiene_qr ?? false}
                puedeCambiar={puedeSubirQr}
                pendiente={qrPendiente}
                onPendiente={setQrPendiente}
                onCambio={() => void recargar()}
                avisoInicial={avisoQr}
              />
              <div className="flex items-center gap-2">
                <Switch id="tp-proof" checked={form.proof_required} onCheckedChange={(v) => setForm({ ...form, proof_required: v, ocr_enabled: v && form.ocr_enabled })} />
                <label htmlFor="tp-proof" className="text-sm text-headline">
                  {texto("Ask the customer for the receipt")}
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="tp-ocr" checked={form.ocr_enabled && form.proof_required} disabled={!form.proof_required} onCheckedChange={(v) => setForm({ ...form, ocr_enabled: v })} />
                <label htmlFor="tp-ocr" className="text-sm text-headline">
                  {texto("Read the receipt automatically")}
                </label>
              </div>
            </>
          )}

          {edicion.kind === "pago_en_linea" && (
            <label className="flex flex-col gap-1 text-sm font-medium text-headline">
              {texto("Wompi account")}
              <Select value={form.cuenta_id} onChange={(e) => setForm({ ...form, cuenta_id: e.target.value })}>
                <option value="">{texto("Choose an account…")}</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.sandbox ? texto("{name} (test)", { name: c.name }) : c.name}
                  </option>
                ))}
              </Select>
              {cuentas.length === 0 && <span className="text-xs font-normal text-text-soft">{texto("First set up a Wompi account further down.")}</span>}
            </label>
          )}

          <label className="flex flex-col gap-1 text-sm font-medium text-headline">
            {texto("Instructions for the agent (optional)")}
            <Textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={ocupado}>
              {texto("Save")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setQrPendiente(null);
                setAvisoQr(null);
                setEdicion(null);
              }}
              disabled={ocupado}
            >
              {texto("Cancel")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
