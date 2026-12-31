"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { mensajeAcceso, type MensajeAcceso } from "@/lib/acceso-dueno";
import type { TenantCreated } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/** Alta de negocio (tenant) desde plataforma. */
export function NewTenantDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});
  // Resultado del acceso del dueño: no se cierra en silencio, así se ve si el correo salió.
  const [acceso, setAcceso] = useState<MensajeAcceso | null>(null);

  function cerrar(abierto: boolean) {
    setOpen(abierto);
    if (!abierto) {
      setAcceso(null);
      setStatus({});
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    // SPEC-55 (HU-REF-12): código de referido opcional; sin él, el alta es la de siempre.
    const codigoReferido = String(data.get("codigo_referido") ?? "").trim().toUpperCase();
    const res = await fetch("/api/platform/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(data.get("name") ?? ""),
        slug: String(data.get("slug") ?? ""),
        business: String(data.get("business") ?? ""),
        tone: String(data.get("tone") ?? "cercano"),
        admin_email: String(data.get("admin_email") ?? ""),
        ...(codigoReferido ? { codigo_referido: codigoReferido } : {}),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string } & Partial<TenantCreated>;
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't create the business.") });
      return;
    }
    setStatus({});
    router.refresh();
    const creado = json as Partial<TenantCreated>;
    if (creado.invitation) {
      setAcceso(mensajeAcceso(creado.invitation));
      return;
    }
    cerrar(false);
  }

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogTrigger asChild>
        <Button variant="accent">{t("New business")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t("New business")}
        description={
          acceso
            ? t("Sign-up result.")
            : t("Sign up a business with its assistant. The owner gets an email to set their password.")
        }
        className="max-w-xl"
      >
        {acceso ? (
          <div className="flex flex-col gap-4">
            <p
              role={acceso.tono === "aviso" ? "alert" : "status"}
              className={acceso.tono === "aviso" ? "text-sm text-status-warning-fg" : "text-sm text-status-success-fg"}
            >
              {acceso.texto}
            </p>
            <div className="flex justify-end">
              <Button type="button" variant="accent" onClick={() => cerrar(false)}>
                {t("Done")}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Name")} htmlFor="t-name" required>
                <Input id="t-name" name="name" required />
              </Field>
              <Field label="Slug" htmlFor="t-slug" help={t("Empty = derived from the name.")}>
                <Input id="t-slug" name="slug" autoComplete="off" />
              </Field>
            </div>
            <Field label={t("Business description")} htmlFor="t-business">
              <Input id="t-business" name="business" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Tone")} htmlFor="t-tone">
                <Select id="t-tone" name="tone" defaultValue="cercano">
                  <option value="cercano">{t("Friendly")}</option>
                  <option value="formal">Formal</option>
                  <option value="neutral">Neutral</option>
                  <option value="informal">Informal</option>
                </Select>
              </Field>
              <Field
                label={t("Owner's email")}
                htmlFor="t-email"
                help={t("They'll get a link to set their password. Empty = no owner.")}
              >
                <Input id="t-email" name="admin_email" type="email" autoComplete="off" />
              </Field>
            </div>

            <Field
              label={t("Referral code (optional)")}
              htmlFor="t-referido"
              help={t("If the business was referred by another one, enter the code. A code that doesn't exist won't block the sign-up.")}
            >
              <Input id="t-referido" name="codigo_referido" autoComplete="off" maxLength={64} className="font-mono uppercase" />
            </Field>

            <FormFeedback error={status.error} />

            <div className="mt-2 flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost">{t("Cancel")}</Button>
              </DialogClose>
              <Button type="submit" variant="accent" disabled={status.loading}>
                {status.loading ? t("Creating…") : t("Create business")}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
