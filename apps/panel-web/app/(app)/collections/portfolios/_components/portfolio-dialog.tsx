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
import { t } from "@/lib/i18n";

export type Gestor = { id: string; nombre: string };

export type Cartera = {
  id: string;
  nombre: string;
  descripcion: string | null;
  gestor: string | null;
  gestor_id: string | null;
  tipo_interes: number;
  num_cuotas: number;
  moneda: string;
  estatus: string;
  costo_cobro: number;
};

/** Alta y edición de una cartera (mismos campos que el panel clásico). */
export function PortfolioFormDialog({
  gestores,
  cartera,
  trigger,
  abierto,
  onAbiertoChange,
}: {
  gestores: Gestor[];
  cartera?: Cartera;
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
  const editando = Boolean(cartera);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(
      editando ? `/api/pack/cobranza/portfolios/${cartera?.id}` : "/api/pack/cobranza/portfolios",
      {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: String(data.get("nombre") ?? ""),
          descripcion: String(data.get("descripcion") ?? ""),
          gestor_id: String(data.get("gestor_id") ?? "") || null,
          tipo_interes: Number(data.get("tipo_interes") ?? 0),
          num_cuotas: Number(data.get("num_cuotas") ?? 1),
          moneda: String(data.get("moneda") ?? "COP"),
          costo_cobro: Number(data.get("costo_cobro") ?? 0),
        }),
      },
    );
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the portfolio.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={editando ? t("Edit portfolio") : t("New portfolio")}
        description={t("The collector and interest apply to loans created in the portfolio.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Name")} htmlFor="nombre">
            <Input id="nombre" name="nombre" defaultValue={cartera?.nombre} required />
          </Field>
          <Field label={t("Description")} htmlFor="descripcion">
            <Input id="descripcion" name="descripcion" defaultValue={cartera?.descripcion ?? ""} />
          </Field>
          <Field label={t("Collector")} htmlFor="gestor_id">
            <Select id="gestor_id" name="gestor_id" defaultValue={cartera?.gestor_id ?? ""}>
              <option value="">{t("No collector")}</option>
              {gestores.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("Interest (%)")} htmlFor="tipo_interes">
              <Input
                id="tipo_interes"
                name="tipo_interes"
                type="number"
                step="0.01"
                min={0}
                defaultValue={cartera?.tipo_interes ?? 0}
              />
            </Field>
            <Field label={t("Installments")} htmlFor="num_cuotas">
              <Input
                id="num_cuotas"
                name="num_cuotas"
                type="number"
                min={1}
                defaultValue={cartera?.num_cuotas ?? 12}
              />
            </Field>
            <Field label={t("Collection cost")} htmlFor="costo_cobro">
              <Input
                id="costo_cobro"
                name="costo_cobro"
                type="number"
                step="0.01"
                min={0}
                defaultValue={cartera?.costo_cobro ?? 0}
              />
            </Field>
          </div>
          <Field label={t("Currency")} htmlFor="moneda">
            <Input id="moneda" name="moneda" defaultValue={cartera?.moneda ?? "COP"} />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : editando ? t("Save changes") : t("Create portfolio")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones por fila: editar y eliminar, con confirmación. */
export function PortfolioRowActions({
  cartera,
  gestores,
}: {
  cartera: Cartera;
  gestores: Gestor[];
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string>();

  async function eliminar() {
    const ok = await confirmar({
      title: t("Delete the portfolio {nombre}?", { nombre: cartera.nombre }),
      description: t("Its customers and loans no longer show in Collections."),
      confirmLabel: t("Delete portfolio"),
      destructive: true,
    });
    if (!ok) return;
    setError(undefined);
    const res = await fetch(`/api/pack/cobranza/portfolios/${cartera.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error ?? t("Couldn't delete the portfolio."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <FormFeedback error={error} className="text-xs" />
      <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre: cartera.nombre })}>
        <DropdownMenuItem icon={<Pencil />} onSelect={() => setEditando(true)}>
          {t("Edit")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => void eliminar()}>
          {t("Delete")}
        </DropdownMenuItem>
      </MenuDeFila>
      <PortfolioFormDialog cartera={cartera} gestores={gestores} abierto={editando} onAbiertoChange={setEditando} />
    </div>
  );
}
