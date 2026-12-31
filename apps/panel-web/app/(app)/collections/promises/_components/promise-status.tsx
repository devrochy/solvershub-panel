"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FormFeedback } from "@/components/ui/form-feedback";
import { localized, t } from "@/lib/i18n";

const OTROS_ESTADOS: Record<string, { estado: string; label: string }[]> = localized(() => ({
  cumplida: [
    { estado: "pendiente", label: t("Back to pending") },
    { estado: "incumplida", label: t("Mark as broken") },
  ],
  incumplida: [
    { estado: "pendiente", label: t("Back to pending") },
    { estado: "cumplida", label: t("Mark as kept") },
  ],
}));

/** Decide una promesa de un toque; una ya decidida se corrige desde su menú. */
export function PromiseStatus({ promiseId, estado, cliente }: { promiseId: string; estado: string; cliente: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ loading?: string; error?: string }>({});

  async function guardar(nuevo: string) {
    setState({ loading: nuevo });
    const res = await fetch(`/api/pack/cobranza/promises/${promiseId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevo }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setState({ error: json.error ?? t("Couldn't change the status.") });
      return;
    }
    setState({});
    router.refresh();
  }

  if (estado !== "pendiente") {
    return (
      <div className="flex items-center gap-2">
        <FormFeedback error={state.error} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="pointer-coarse:h-11 pointer-coarse:w-11"
              aria-label={t("Change the status of {cliente}'s promise", { cliente })}
              title={t("Change status")}
              disabled={Boolean(state.loading)}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {(OTROS_ESTADOS[estado] ?? []).map((o) => (
              <DropdownMenuItem key={o.estado} onSelect={() => void guardar(o.estado)}>
                {o.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <FormFeedback error={state.error} />
      <Button
        variant="ghost"
        className="pointer-coarse:h-11"
        disabled={Boolean(state.loading)}
        aria-label={t("{cliente} broke the promise", { cliente })}
        onClick={() => void guardar("incumplida")}
      >
        {state.loading === "incumplida" ? t("Saving…") : t("Broke it")}
      </Button>
      <Button
        variant="outline"
        className="pointer-coarse:h-11"
        disabled={Boolean(state.loading)}
        aria-label={t("{cliente} kept the promise", { cliente })}
        onClick={() => void guardar("cumplida")}
      >
        {state.loading === "cumplida" ? t("Saving…") : t("Kept it")}
      </Button>
    </div>
  );
}
