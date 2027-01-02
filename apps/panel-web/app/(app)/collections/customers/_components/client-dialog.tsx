"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { RIESGO_STATUS } from "@/lib/cobranza/presentacion";
import { ETIQUETA_GEO } from "@/lib/cobranza/ubicacion";
import { t } from "@/lib/i18n";

export type CarteraOpcion = { id: string; nombre: string };

export type Cliente = {
  id: string;
  nombre: string;
  apellido: string;
  telefono: string;
  tipo_documento: string;
  numero_documento: string;
  negocio: string;
  cartera: string;
  cartera_id: string;
  tope_maximo_deuda: number;
  color_riesgo: string;
  direccion_negocio?: string;
  direccion_domicilio?: string;
  geo_estado?: string;
};

/** Alta y edición de un cliente de la cartera (mismos campos que el clásico). */
export function ClientFormDialog({
  carteras,
  cliente,
  defaultCarteraId,
  trigger,
  abierto,
  onAbiertoChange,
}: {
  carteras: CarteraOpcion[];
  cliente?: Cliente;
  defaultCarteraId?: string;
  trigger?: ReactNode;
  /** Controlado: el diálogo se abre desde un menú, sin disparador propio. */
  abierto?: boolean;
  onAbiertoChange?: (abierto: boolean) => void;
}) {
  const router = useRouter();
  const [abiertoPropio, setAbiertoPropio] = useState(false);
  const open = abierto ?? abiertoPropio;
  const setOpen = onAbiertoChange ?? setAbiertoPropio;
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});
  const editando = Boolean(cliente);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(
      editando ? `/api/pack/cobranza/clients/${cliente?.id}` : "/api/pack/cobranza/clients",
      {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: String(data.get("nombre") ?? ""),
          apellido: String(data.get("apellido") ?? ""),
          telefono: String(data.get("telefono") ?? ""),
          tipo_documento: String(data.get("tipo_documento") ?? ""),
          numero_documento: String(data.get("numero_documento") ?? ""),
          negocio: String(data.get("negocio") ?? ""),
          cartera_id: String(data.get("cartera_id") ?? ""),
          tope_maximo_deuda: Number(data.get("tope_maximo_deuda") ?? 0),
          color_riesgo: String(data.get("color_riesgo") ?? "blanco"),
          direccion_negocio: String(data.get("direccion_negocio") ?? ""),
          direccion_domicilio: String(data.get("direccion_domicilio") ?? ""),
        }),
      },
    );
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the customer.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={editando ? t("Edit customer") : t("New customer")}
        description={t("The customer belongs to a portfolio; loans are recorded from their profile.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Name")} htmlFor="nombre">
              <Input id="nombre" name="nombre" defaultValue={cliente?.nombre} required />
            </Field>
            <Field label={t("Last name")} htmlFor="apellido">
              <Input id="apellido" name="apellido" defaultValue={cliente?.apellido ?? ""} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Phone (WhatsApp)")} htmlFor="telefono">
              <Input id="telefono" name="telefono" defaultValue={cliente?.telefono ?? ""} />
            </Field>
            <Field label={t("Business")} htmlFor="negocio">
              <Input id="negocio" name="negocio" defaultValue={cliente?.negocio ?? ""} />
            </Field>
          </div>
          <Field label={t("Portfolio")} htmlFor="cartera_id">
            <Select
              id="cartera_id"
              name="cartera_id"
              defaultValue={cliente?.cartera_id ?? defaultCarteraId ?? ""}
              required
            >
              <option value="">{t("Choose a portfolio")}</option>
              {carteras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("Business address")}
            htmlFor="direccion_negocio"
            help={
              cliente?.geo_estado
                ? t("Location: {ETIQUETA_GEO}. The address is used to calculate the collection route.", { ETIQUETA_GEO: ETIQUETA_GEO[cliente.geo_estado] ?? cliente.geo_estado })
                : t("The address is used to calculate the collection route. Include neighborhood and city.")
            }
          >
            <Input
              id="direccion_negocio"
              name="direccion_negocio"
              defaultValue={cliente?.direccion_negocio ?? ""}
              placeholder="Cra 7 #10-20, Chapinero, Bogotá"
            />
          </Field>
          <Field label={t("Home address (optional)")} htmlFor="direccion_domicilio">
            <Input
              id="direccion_domicilio"
              name="direccion_domicilio"
              defaultValue={cliente?.direccion_domicilio ?? ""}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("ID type")} htmlFor="tipo_documento">
              <Input id="tipo_documento" name="tipo_documento" defaultValue={cliente?.tipo_documento ?? ""} />
            </Field>
            <Field label={t("Document number")} htmlFor="numero_documento">
              <Input id="numero_documento" name="numero_documento" defaultValue={cliente?.numero_documento ?? ""} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Debt limit")} htmlFor="tope_maximo_deuda">
              <Input
                id="tope_maximo_deuda"
                name="tope_maximo_deuda"
                type="number"
                step="0.01"
                min={0}
                defaultValue={cliente?.tope_maximo_deuda ?? 0}
              />
            </Field>
            <Field label={t("Risk color")} htmlFor="color_riesgo">
              <Select id="color_riesgo" name="color_riesgo" defaultValue={cliente?.color_riesgo ?? "blanco"}>
                {Object.entries(RIESGO_STATUS).map(([valor, { label }]) => (
                  <option key={valor} value={valor}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : editando ? t("Save changes") : t("Create customer")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones por fila: editar y eliminar, con confirmación. */
export function ClientRowActions({
  cliente,
  carteras,
}: {
  cliente: Cliente;
  carteras: CarteraOpcion[];
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string>();
  const nombre = `${cliente.nombre} ${cliente.apellido}`.trim();

  async function eliminar() {
    const ok = await confirmar({
      title: t("Delete {nombre}?", { nombre }),
      description: t("They're removed from their portfolio and no longer show in Collections."),
      confirmLabel: t("Delete customer"),
      destructive: true,
    });
    if (!ok) return;
    setError(undefined);
    const res = await fetch(`/api/pack/cobranza/clients/${cliente.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error ?? t("Couldn't delete the customer."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <FormFeedback error={error} className="text-xs" />
      <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre })}>
        <DropdownMenuItem icon={<Pencil />} onSelect={() => setEditando(true)}>
          {t("Edit")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => void eliminar()}>
          {t("Delete")}
        </DropdownMenuItem>
      </MenuDeFila>
      <ClientFormDialog carteras={carteras} cliente={cliente} abierto={editando} onAbiertoChange={setEditando} />
    </div>
  );
}
