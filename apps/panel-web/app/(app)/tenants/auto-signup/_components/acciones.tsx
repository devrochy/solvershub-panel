"use client";

import { useState, type FormEvent } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import type { VendedorAltas } from "@/lib/api/types";
import { toast } from "@/lib/toast-store";
import { localizedList, t as texto } from "@/lib/i18n";

type Estado = { loading?: boolean; error?: string };

/** POST al BFF del vendedor. Devuelve el error del core, o null si salió bien. */
async function enviar(vendedor: string, payload: Record<string, unknown>): Promise<string | null> {
  const res = await fetch(`/api/platform/auto-signups/${vendedor}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) return null;
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return json.error ?? texto("Couldn't complete the action.");
}

/** Interruptor del alta automática: pausar (con motivo) o reanudar. */
export function Interruptor({ vendedor }: { vendedor: VendedorAltas }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [estado, setEstado] = useState<Estado>({});
  const pausado = vendedor.interruptor.pausado;

  async function pausar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const motivo = String(new FormData(event.currentTarget).get("motivo") ?? "").trim();
    setEstado({ loading: true });
    const error = await enviar(vendedor.id, { action: "interruptor", pausado: true, motivo });
    if (error) {
      setEstado({ error });
      return;
    }
    setEstado({});
    setOpen(false);
    toast.success(texto("Auto sign-up paused: new sign-ups stay in review."));
    router.refresh();
  }

  async function reanudar() {
    const ok = await confirm({
      title: texto("Resume auto sign-up"),
      description:
        texto("New sign-ups will create the business automatically again. Those left in review are still there: approve or discard them one by one."),
      confirmLabel: texto("Resume"),
    });
    if (!ok) return;
    const error = await enviar(vendedor.id, { action: "interruptor", pausado: false });
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(texto("Auto sign-up resumed."));
    router.refresh();
  }

  if (pausado) {
    return (
      <Button variant="outline" size="sm" onClick={() => void reanudar()}>
        {texto("Resume")}
      </Button>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {texto("Pause auto sign-up")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={texto("Pause auto sign-up||el")}
        description={texto("Use it during an attack. Orders keep coming in, but every new sign-up stays in review until someone approves or discards it.")}
      >
        <form onSubmit={(e) => void pausar(e)} className="flex flex-col gap-4">
          <Field label={texto("Reason")} htmlFor={`motivo-${vendedor.id}`} help={texto("It's recorded in the audit log.")}>
            <Textarea id={`motivo-${vendedor.id}`} name="motivo" required maxLength={300} rows={3} />
          </Field>
          <FormFeedback error={estado.error} />
          <div className="flex justify-end">
            <Button type="submit" variant="danger" disabled={estado.loading}>
              {texto("Pause")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const TIPOS = localizedList(() => [
  { id: "terminos", nombre: texto("Terms and conditions") },
  { id: "privacidad", nombre: texto("Privacy notice") },
  { id: "dpa", nombre: texto("Data processing agreement (DPA)") },
] as const);

/** Publica una versión nueva de un documento legal (no edita las anteriores). */
export function PublicarDocumento({ vendedor, tipo }: { vendedor: string; tipo?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [estado, setEstado] = useState<Estado>({});

  async function publicar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEstado({ loading: true });
    const error = await enviar(vendedor, {
      action: "documento",
      tipo: String(data.get("tipo") ?? ""),
      version: String(data.get("version") ?? "").trim(),
      url: String(data.get("url") ?? "").trim(),
    });
    if (error) {
      setEstado({ error });
      return;
    }
    setEstado({});
    setOpen(false);
    toast.success(texto("Version published: it applies to sign-ups requested from now on."));
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {texto("Publish version")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={texto("Publish a version of a legal document")}
        description={texto("Takes effect now. Earlier acceptances keep the version they saw. It's best to use a link specific to the version.")}
      >
        <form onSubmit={(e) => void publicar(e)} className="flex flex-col gap-4">
          <Field label={texto("Document")} htmlFor={`tipo-${vendedor}`}>
            <Select id={`tipo-${vendedor}`} name="tipo" defaultValue={tipo ?? "terminos"}>
              {TIPOS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={texto("Version")} htmlFor={`version-${vendedor}`} help={texto("Letters, numbers, period or hyphen. E.g.: 2026-10.")}>
            <Input
              id={`version-${vendedor}`}
              name="version"
              required
              maxLength={40}
              pattern="[A-Za-z0-9][A-Za-z0-9._\-]*"
            />
          </Field>
          <Field label={texto("Link||enlace")} htmlFor={`url-${vendedor}`} help={texto("https://… The buyer opens it from the chat.")}>
            <Input id={`url-${vendedor}`} name="url" type="url" required maxLength={500} placeholder="https://" />
          </Field>
          <FormFeedback error={estado.error} />
          <div className="flex justify-end">
            <Button type="submit" disabled={estado.loading}>
              {texto("Publish")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Aprobar o descartar un alta en revisión. */
export function AccionesDeAlta({ vendedor, referencia }: { vendedor: string; referencia: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [estado, setEstado] = useState<Estado>({});

  async function aprobar() {
    const ok = await confirm({
      title: texto("Approve sign-up {referencia}", { referencia }),
      description:
        texto("The business is created without the risk checks that stopped it (kill switch, terms, repeated Free, signals). It's recorded in the audit log under your user."),
      confirmLabel: texto("Approve"),
    });
    if (!ok) return;
    setEstado({ loading: true });
    const error = await enviar(vendedor, { action: "aprobar", referencia });
    setEstado({});
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(texto("Sign-up {referencia} approved: the business will be created in a few seconds.", { referencia }));
    router.refresh();
  }

  async function descartar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const motivo = String(new FormData(event.currentTarget).get("motivo") ?? "").trim();
    setEstado({ loading: true });
    const error = await enviar(vendedor, { action: "descartar", referencia, motivo });
    if (error) {
      setEstado({ error });
      return;
    }
    setEstado({});
    setOpen(false);
    toast.success(texto("Sign-up {referencia} discarded.", { referencia }));
    router.refresh();
  }

  return (
    <span className="flex items-center justify-end gap-1">
      <Button size="sm" variant="accent" onClick={() => void aprobar()} disabled={estado.loading}>
        {texto("Approve")}
      </Button>
      {/* PLT-06: descartar es la acción secundaria; va en «Más acciones» y pide el motivo. */}
      <MenuDeFila etiqueta={texto("More actions for sign-up {referencia}", { referencia })}>
        <DropdownMenuItem tone="danger" disabled={estado.loading} onSelect={() => setOpen(true)}>
          {texto("Discard sign-up")}
        </DropdownMenuItem>
      </MenuDeFila>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={texto("Discard sign-up {referencia}", { referencia })}
          description={texto("The business isn't created and the payment isn't charged again. It's a good idea to write to the customer: they were already told their access would arrive by email.")}
        >
          <form onSubmit={(e) => void descartar(e)} className="flex flex-col gap-4">
            <Field label={texto("Reason")} htmlFor={`descartar-${referencia}`} help={texto("It's recorded on the sign-up and in the audit log.")}>
              <Textarea id={`descartar-${referencia}`} name="motivo" required minLength={3} maxLength={300} rows={3} />
            </Field>
            <FormFeedback error={estado.error} />
            <div className="flex justify-end">
              <Button type="submit" variant="danger" disabled={estado.loading}>
                {texto("Discard sign-up")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </span>
  );
}
