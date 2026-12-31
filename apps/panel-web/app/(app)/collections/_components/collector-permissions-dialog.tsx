"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { localized, t } from "@/lib/i18n";

const ETIQUETAS: Record<string, string> = localized(() => ({
  registrar_prestamo: t("Record loan"),
  registrar_pago: t("Record payment"),
  registrar_abono: t("Record partial payment"),
  registrar_gasto: t("Record expense"),
  registrar_no_pago: t("Record non-payment"),
  anotar_notas_cartera: t("Add portfolio notes"),
  actualizar_cliente: t("Update customer"),
  eliminar_prestamo: t("Delete loan"),
  eliminar_pago: t("Delete payment"),
  eliminar_abono: t("Delete partial payment"),
  eliminar_gasto: t("Delete expense"),
  registrar_inyeccion: t("Record cash injection"),
  ver_cartera: t("View portfolio"),
  generar_reporte: t("Generate report"),
  actualizar_cartera: t("Edit portfolio and its settings"),
  editar_cuota: t("Edit installment"),
  eliminar_cuota: t("Delete installment"),
}));

/** Matriz de permisos del gestor para la app de campo (17 permisos). */
export function CollectorPermissionsDialog({
  collectorId,
  nombre,
  trigger,
  onSaved,
  abierto,
  onAbiertoChange,
}: {
  collectorId: string;
  nombre: string;
  trigger?: ReactNode;
  /** Se llama tras guardar (p. ej. para refrescar el conteo en Equipo). */
  onSaved?: () => void;
  /** Controlado: el diálogo se abre desde un menú, sin disparador propio. */
  abierto?: boolean;
  onAbiertoChange?: (abierto: boolean) => void;
}) {
  const [abiertoPropio, setAbiertoPropio] = useState(false);
  const open = abierto ?? abiertoPropio;
  const setOpen = onAbiertoChange ?? setAbiertoPropio;
  const [catalogo, setCatalogo] = useState<string[]>([]);
  const [activos, setActivos] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  useEffect(() => {
    if (!open) return;
    let activo = true;
    void fetch(`/api/pack/cobranza/collectors/${collectorId}/permissions`)
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          catalogo?: string[];
          activos?: string[];
          error?: string;
        };
        if (!activo) return;
        if (!res.ok) {
          setStatus({ error: json.error ?? t("Couldn't load the permissions.") });
          return;
        }
        setCatalogo(json.catalogo ?? []);
        setActivos(new Set(json.activos ?? []));
        setStatus({});
      })
      .catch(() => {
        if (activo) setStatus({ error: t("Couldn't load the permissions.") });
      });
    return () => {
      activo = false;
    };
  }, [open, collectorId]);

  // Cargando derivado (sin setState sincrónico dentro del efecto).
  const cargando = open && catalogo.length === 0 && !status.error;

  async function guardar() {
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/collectors/${collectorId}/permissions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permisos: Array.from(activos) }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the permissions.") });
      return;
    }
    setOpen(false);
    onSaved?.();
  }

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={t("{nombre}'s permissions", { nombre })}
        description={t("What this collector can do in the field app.")}
        className="max-h-[85vh] overflow-y-auto"
      >
        <div className="flex flex-col gap-3">
          {cargando && (
            <div role="status" aria-busy="true" aria-label={t("Loading permissions")} className="flex flex-col gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-5 w-9 rounded-full" />
                </div>
              ))}
            </div>
          )}
          {catalogo.map((permiso) => (
            <label key={permiso} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-body">{ETIQUETAS[permiso] ?? permiso.replaceAll("_", " ")}</span>
              <Switch
                checked={activos.has(permiso)}
                onCheckedChange={(valor) =>
                  setActivos((previo) => {
                    const siguiente = new Set(previo);
                    if (valor) siguiente.add(permiso);
                    else siguiente.delete(permiso);
                    return siguiente;
                  })
                }
              />
            </label>
          ))}
          <div className="flex items-center gap-3 pt-2">
            <Button disabled={status.loading || cargando} onClick={guardar} type="button">
              {status.loading ? t("Saving…") : t("Save permissions")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
