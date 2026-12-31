"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { InputPassword } from "@/components/ui/input-password";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Elimina (archiva) una conexión. Exige confirmación explícita y la contraseña actual;
 * el backend hace el soft-delete, revoca los tokens y deja la auditoría.
 */
export function EliminarCuentaDialog({
  connectionId,
  label,
  kind = "channel_connection",
  redirectTo,
  trigger,
  open,
  onOpenChange,
}: {
  connectionId: string;
  label: string;
  kind?: "channel_connection" | "meta_connection";
  /** A dónde volver después de eliminar (p. ej. `/conexiones` desde el hub). */
  redirectTo?: string;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (abierto: boolean) => void;
}) {
  const router = useRouter();
  const [interno, setInterno] = useState(false);
  const abierto = open ?? interno;
  const cambiar = onOpenChange ?? setInterno;
  const [confirmo, setConfirmo] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function alCambiar(next: boolean) {
    if (!next) {
      setConfirmo(false);
      setPassword("");
      setError(null);
    }
    cambiar(next);
  }

  async function eliminar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEnviando(true);
    setError(null);
    const res = await fetch(`/api/connections/${encodeURIComponent(connectionId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", kind, password }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setEnviando(false);
    if (!res.ok) {
      setError(json.error ?? t("Couldn't delete the account."));
      return;
    }
    toast.success(t("Account deleted."));
    alCambiar(false);
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
  }

  return (
    <Dialog open={abierto} onOpenChange={alCambiar}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent title={kind === "meta_connection" ? t("Delete the Meta account") : t("Delete the connection")} description={label} className="max-w-md">
        <form onSubmit={eliminar} className="flex flex-col gap-4">
          <p className="text-sm text-body">
            {kind === "meta_connection"
              ? t("The Meta account is disconnected with all its numbers and loses its access. You can connect it again.")
              : t("The business will stop receiving messages through this connection. The history is kept.")}
          </p>
          <Checkbox
            id={`eliminar-confirmo-${connectionId}`}
            label={t("I understand the connection will be disconnected and lose its access.")}
            checked={confirmo}
            onCheckedChange={setConfirmo}
          />
          <Field label={t("Current password")} htmlFor={`eliminar-${connectionId}`} required>
            <InputPassword
              id={`eliminar-${connectionId}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <FormFeedback error={error} />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="sm">
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              loading={enviando}
              disabled={!confirmo || !password}
            >
              {t("Delete")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
