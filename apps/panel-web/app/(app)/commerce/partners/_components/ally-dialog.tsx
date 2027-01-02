"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { contactoDelFormulario, type Aliado } from "@/lib/aliados";
import { useAction } from "@/lib/use-action";
import { cuantosProductos, hrefAliado } from "@/lib/ventas";
import { t } from "@/lib/i18n";

/** Alta o edición de un aliado (proveedor) del negocio (HU-CRM-03), abierta desde la URL. */
export function EditorDeAliado({ aliado, alCerrar }: { aliado?: Aliado; alCerrar: string }) {
  const router = useRouter();
  const [activo, setActivo] = useState(aliado?.active ?? true);
  const [estado, setEstado] = useState<{ guardando?: boolean; error?: string }>({});
  const cerrar = () => router.replace(alCerrar, { scroll: false });

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEstado({ guardando: true });
    const res = await fetch(aliado ? `/api/pack/commerce/allies/${aliado.id}` : "/api/pack/commerce/allies", {
      method: aliado ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(data.get("name") ?? "").trim(),
        contact_info: contactoDelFormulario(data),
        active: activo,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setEstado({ error: json.error ?? t("Couldn't save the partner.") });
      return;
    }
    setEstado({});
    cerrar();
    router.refresh();
  }

  const c = aliado?.contact_info ?? {};
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent
        title={aliado ? t("Edit {name}", { name: aliado.name }) : t("New partner")}
        description={t("A supplier whose products you sell. Used to group them and to limit promotions.")}
        className="max-w-lg"
      >
        <form onSubmit={guardar} className="flex flex-col gap-4">
          <Field label={t("Name")} htmlFor="a-name" required help={t("It's what goes in the “aliado” column of the product file.")}>
            <Input id="a-name" name="name" required maxLength={120} defaultValue={aliado?.name ?? ""} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Contact person")} htmlFor="a-contacto">
              <Input id="a-contacto" name="contacto" maxLength={120} defaultValue={c.contacto ?? ""} />
            </Field>
            <Field label={t("Phone")} htmlFor="a-telefono">
              <Input id="a-telefono" name="telefono" type="tel" maxLength={40} defaultValue={c.telefono ?? ""} />
            </Field>
          </div>
          <Field label={t("Email")} htmlFor="a-email">
            <Input id="a-email" name="email" type="email" maxLength={254} defaultValue={c.email ?? ""} />
          </Field>
          <Field label={t("Notes")} htmlFor="a-notas">
            <Input id="a-notas" name="notas" maxLength={500} defaultValue={c.notas ?? ""} />
          </Field>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-headline">{t("Active||activo")}</span>
            <Switch checked={activo} onCheckedChange={setActivo} aria-label={t("Active partner")} />
          </label>
          <FormFeedback error={estado.error} />
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={cerrar}>
              {t("Cancel")}
            </Button>
            <Button type="submit" variant="accent" loading={estado.guardando}>
              {aliado ? t("Save partner") : t("Create partner")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** «Más acciones» de un aliado: editar, ver sus productos y eliminar (sus productos quedan sin aliado). */
export function AccionesDeAliado({ aliado }: { aliado: Aliado }) {
  const { run } = useAction();
  const confirmar = useConfirm();

  async function eliminar() {
    const ok = await confirmar({
      title: t("Delete {name}?||a", { name: aliado.name }),
      description:
        aliado.products > 0
          ? t("{cuantosProductos} become yours (no partner) and their promotions are turned off.", { cuantosProductos: cuantosProductos(aliado.products) })
          : t("Their promotions are turned off."),
      confirmLabel: t("Delete partner"),
      destructive: true,
    });
    if (!ok) return;
    void run(async () => {
      const res = await fetch(`/api/pack/commerce/allies/${encodeURIComponent(aliado.id)}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return res.ok ? { ok: true, success: t("{name} deleted.||eliminado", { name: aliado.name }) } : { ok: false, status: res.status, error: json.error ?? t("Couldn't delete.") };
    });
  }

  return (
    <MenuDeFila etiqueta={t("More actions for {name}", { name: aliado.name })}>
      <DropdownMenuLinkItem href={hrefAliado(aliado.id)} scroll={false}>
        {t("Edit")}
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href={`/commerce/products?aliado=${aliado.id}`}>{t("View its products")}</DropdownMenuLinkItem>
      <DropdownMenuItem tone="danger" onSelect={() => void eliminar()}>
        {t("Delete partner")}
      </DropdownMenuItem>
    </MenuDeFila>
  );
}
