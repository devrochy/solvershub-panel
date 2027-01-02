"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Trash2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { CollectorPermissionsDialog } from "./collector-permissions-dialog";
import { t } from "@/lib/i18n";

export type Collector = {
  id: string;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  codigo: string | null;
  estatus: string;
};

/**
 * Alta y edición de un gestor. El alta crea además su cuenta de acceso
 * (Admin + TenantUser en el core, ADR-0066): correo y contraseña son su login.
 */
export function CollectorFormDialog({
  collector,
  trigger,
  abierto,
  onAbiertoChange,
}: {
  collector?: Collector;
  trigger?: ReactNode;
  /** Controlado: el diálogo se abre desde un menú, sin disparador propio. */
  abierto?: boolean;
  onAbiertoChange?: (abierto: boolean) => void;
}) {
  const router = useRouter();
  const [abiertoPropio, setAbiertoPropio] = useState(false);
  const open = abierto ?? abiertoPropio;
  const setOpen = onAbiertoChange ?? setAbiertoPropio;
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; success?: string }>({});
  const editando = Boolean(collector);
  const [nombre = "", apellido = ""] = (collector?.nombre ?? "").split(" ");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(
      editando ? `/api/pack/cobranza/collectors/${collector?.id}` : "/api/pack/cobranza/collectors",
      {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: String(data.get("nombre") ?? ""),
          apellido: String(data.get("apellido") ?? ""),
          correo: String(data.get("correo") ?? ""),
          telefono: String(data.get("telefono") ?? ""),
          codigo: String(data.get("codigo") ?? ""),
          password: String(data.get("password") ?? ""),
        }),
      },
    );
    setStatus({ loading: false });
    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      resultado?: string;
    };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't save the collector.") });
      return;
    }
    if (json.resultado === "invitado") {
      setStatus({
        success: t("That email already has an account: an invitation was sent to the collector."),
      });
      router.refresh();
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={editando ? t("Edit collector") : t("New collector")}
        description={
          editando
            ? t("The collector's contact details. Their access is managed in Collaborators.")
            : t("Their login account is created with the email and password (it appears in Collaborators). If the email already exists, they're sent an invitation.")
        }
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Name")} htmlFor="nombre">
              <Input id="nombre" name="nombre" defaultValue={nombre} required />
            </Field>
            <Field label={t("Last name")} htmlFor="apellido">
              <Input id="apellido" name="apellido" defaultValue={editando ? apellido : ""} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Email")} htmlFor="correo">
              <Input id="correo" name="correo" type="email" defaultValue={collector?.correo ?? ""} />
            </Field>
            <Field label={t("Phone")} htmlFor="telefono">
              <Input id="telefono" name="telefono" defaultValue={collector?.telefono ?? ""} />
            </Field>
          </div>
          <Field label={t("Internal code")} htmlFor="codigo">
            <Input id="codigo" name="codigo" defaultValue={collector?.codigo ?? ""} />
          </Field>
          {!editando && (
            <Field label={t("Password")} htmlFor="password" help={t("At least 8 characters.")}>
              <InputPassword id="password" name="password" minLength={8} required />
            </Field>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : editando ? t("Save changes") : t("Create collector")}
            </Button>
            <FormFeedback error={status.error} success={status.success} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones por fila: permisos, editar y eliminar con confirmación. */
export function CollectorRowActions({ collector }: { collector: Collector }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [editando, setEditando] = useState(false);
  const [permisos, setPermisos] = useState(false);
  const [error, setError] = useState<string>();

  async function eliminar() {
    const ok = await confirmar({
      title: t("Delete {nombre}?", { nombre: collector.nombre }),
      description: t("They stop being a collector for the business and lose access to the field app."),
      confirmLabel: t("Delete collector"),
      destructive: true,
    });
    if (!ok) return;
    setError(undefined);
    const res = await fetch(`/api/pack/cobranza/collectors/${collector.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error ?? t("Couldn't delete the collector."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <FormFeedback error={error} className="text-xs" />
      <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre: collector.nombre })}>
        <DropdownMenuItem icon={<ShieldCheck />} onSelect={() => setPermisos(true)}>
          {t("Permissions")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={<Pencil />} onSelect={() => setEditando(true)}>
          {t("Edit")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => void eliminar()}>
          {t("Delete")}
        </DropdownMenuItem>
      </MenuDeFila>
      <CollectorPermissionsDialog collectorId={collector.id} nombre={collector.nombre} abierto={permisos} onAbiertoChange={setPermisos} />
      <CollectorFormDialog collector={collector} abierto={editando} onAbiertoChange={setEditando} />
    </div>
  );
}
