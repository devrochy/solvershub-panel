"use client";

import { useState, type FormEvent } from "react";
import { Check, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { useFormato } from "@/components/shell/formato";
import { fechaHoraDeApi } from "@/lib/cobranza/presentacion";
import { t } from "@/lib/i18n";

type Nota = { id: string; nota: string; fecha: string; autor: string };

/** Notas de la cartera: agregar y eliminar (con confirmación). */
export function NotesCard({ portfolioId, notes, puedeEditar }: { portfolioId: string; notes: Nota[]; puedeEditar: boolean }) {
  const { timeZone } = useFormato();
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; success?: string }>({});
  const [confirmando, setConfirmando] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nota: String(data.get("nota") ?? "") }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the note.") });
      return;
    }
    form.reset();
    setStatus({ success: t("Note saved.") });
    router.refresh();
  }

  async function eliminar(id: string) {
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/notes/${id}`, { method: "DELETE" });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't delete the note.") });
      return;
    }
    setConfirmando(undefined);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t("Portfolio notes")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0">
        {puedeEditar && (<form onSubmit={onSubmit} className="flex flex-col gap-3">
          <Textarea name="nota" rows={2} placeholder={t("E.g., review customer X's limit")} required />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : t("Save note")}
            </Button>
            <FormFeedback error={status.error} success={status.success} />
          </div>
        </form>)}

        {notes.length === 0 ? (
          <p className="text-sm text-text-soft">{t("No notes.")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {notes.map((n) => (
              <li
                key={n.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border-soft px-3 py-2"
              >
                <div>
                  <p className="text-sm text-body whitespace-pre-wrap">{n.nota}</p>
                  <p className="text-xs text-text-soft">
                    {fechaHoraDeApi(n.fecha, timeZone)} · {n.autor || "—"}
                  </p>
                </div>
                {!puedeEditar ? null : confirmando === n.id ? (
                  <div className="flex items-center gap-1">
                    <Button
                      aria-label={t("Confirm deletion")}
                      className="text-status-danger-fg"
                      disabled={status.loading}
                      onClick={() => eliminar(n.id)}
                      size="icon"
                      title={t("Confirm deletion")}
                      variant="outline"
                    >
                      <Check className="h-4 w-4" aria-hidden />
                    </Button>
                    <Button
                      aria-label={t("Cancel")}
                      onClick={() => setConfirmando(undefined)}
                      size="icon"
                      title={t("Cancel")}
                      variant="ghost"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                ) : (
                  <Button
                    aria-label={t("Delete note")}
                    onClick={() => setConfirmando(n.id)}
                    size="icon"
                    title={t("Delete note")}
                    variant="ghost"
                    className="pointer-coarse:h-11 pointer-coarse:w-11"
                  >
                    <Trash2 className="h-4 w-4 text-status-danger-fg" aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
