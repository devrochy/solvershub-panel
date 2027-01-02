"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import { esLimiteDePlan, RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

export interface ActionResult {
  ok: boolean;
  error?: string;
  success?: string;
  /** Estado HTTP del BFF, si se conoce: con 401 la sesión ya no vale y se vuelve a /login. */
  status?: number;
  /** `code` del error del BFF: si es del plan (`esLimiteDePlan`), el toast ofrece «Mejorar mi plan». */
  code?: string;
}

export interface UseActionOptions {
  /** Refresca la vista del servidor (router.refresh) tras el éxito. Default true. */
  refresh?: boolean;
  /** Reversa del estado optimista si la acción falla. */
  rollback?: () => void;
  /** Sin toast de éxito: la pantalla ya muestra el resultado (p. ej. avanza al paso siguiente). El error sí avisa. */
  exitoSilencioso?: boolean;
}

export const MENSAJE_SESION_TERMINADA = () => t("Your session ended. Sign in again.");

/**
 * Ciclo de acción del panel (HU-UI-02): ejecuta el fetch al BFF, muestra el
 * toast (éxito/error), refresca la vista y revierte lo optimista si falla.
 * Reemplaza los estados locales de carga/éxito/error de las páginas.
 */
export function useAction({ refresh = true, rollback, exitoSilencioso = false }: UseActionOptions = {}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (action: () => Promise<ActionResult>): Promise<boolean> => {
      setPending(true);
      try {
        const result = await action();
        if (!result.ok) {
          rollback?.();
          if (result.status === 401) {
            // Cuenta desactivada o sesión invalidada: se cierra la sesión del navegador.
            toast.error(MENSAJE_SESION_TERMINADA());
            await fetch("/api/session", { method: "DELETE" }).catch(() => {});
            router.replace("/login");
            return false;
          }
          // `error` llega de un JSON: si no es texto (p. ej. `{code, message}`), renderizarlo
          // tumbaría la página (React #31).
          const error: unknown = result.error;
          toast.error(
            typeof error === "string" && error ? error : t("Something went wrong. Try again."),
            esLimiteDePlan(result.code) ? { href: RUTA_MEJORAR_PLAN, label: TEXTO_MEJORAR_PLAN() } : undefined,
          );
          return false;
        }
        if (!exitoSilencioso) toast.success(result.success ?? t("Done."));
        if (refresh) router.refresh();
        return true;
      } catch {
        toast.error(t("Couldn't reach the server."));
        rollback?.();
        return false;
      } finally {
        setPending(false);
      }
    },
    [exitoSilencioso, refresh, rollback, router],
  );

  return { run, pending };
}
