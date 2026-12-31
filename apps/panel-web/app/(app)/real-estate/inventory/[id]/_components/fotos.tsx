"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dropzone } from "@/components/ui/dropzone";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, mensajeDeError, type InmuebleDetalle } from "@/lib/inmobiliario";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;

/** Fotos del inmueble (HU-INMO-11 con el almacenamiento de HU-MEDIA-02): subir varias, elegir la portada y quitar. */
export function Fotos({ inmueble }: { inmueble: InmuebleDetalle }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function subir(archivos: File[]) {
    setEstado({ cargando: true });
    for (const archivo of archivos) {
      const cuerpo = new FormData();
      cuerpo.set("file", archivo);
      const res = await fetch(`/api/real-estate/properties/${inmueble.id}/photos`, { method: "POST", body: cuerpo });
      if (!res.ok) {
        setEstado({ error: mensajeDeError(await res.json().catch(() => null), `No se pudo subir «${archivo.name}».`) });
        router.refresh();
        return;
      }
    }
    setEstado({});
    router.refresh();
  }

  async function accion(url: string, method: "PUT" | "DELETE") {
    setEstado({ cargando: true });
    const res = await fetch(url, { method });
    if (!res.ok) {
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), "No se pudo completar la acción.") });
      return;
    }
    setEstado({});
    router.refresh();
  }

  async function quitar(id: string) {
    const ok = await confirmar({
      title: "¿Quitar esta foto?",
      description: "Deja de mostrarse en el inmueble. El archivo se conserva.",
      confirmLabel: "Quitar foto",
      destructive: true,
    });
    if (ok) await accion(`${BFF}/inmuebles/${inmueble.id}/fotos/${id}`, "DELETE");
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Fotos">
      <h2 className="text-base font-semibold text-headline">Fotos</h2>
      {inmueble.fotos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {inmueble.fotos.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 rounded-lg border border-border-soft p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada del servidor de archivos */}
              <img src={f.url} alt={`Foto ${f.orden + 1} de ${inmueble.codigo}`} className="aspect-[4/3] w-full rounded object-cover" />
              <div className="flex items-center justify-between gap-2">
                {f.es_portada ? (
                  <span className="flex items-center gap-1 text-xs font-medium text-headline">
                    <Star className="h-3.5 w-3.5" aria-hidden /> Portada
                  </span>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => accion(`${BFF}/inmuebles/${inmueble.id}/fotos/${f.id}/portada`, "PUT")}>
                    Hacer portada
                  </Button>
                )}
                <Button size="sm" variant="ghost" aria-label="Quitar foto" onClick={() => quitar(f.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dropzone
        accept={TIPOS}
        maxBytes={MAX_BYTES}
        disabled={estado.cargando}
        onFiles={subir}
        onReject={(motivo) => setEstado({ error: motivo })}
        label={estado.cargando ? "Subiendo…" : "Arrastra las fotos o elígelas"}
        hint="JPG, PNG o WebP, hasta 8 MB cada una"
      />
      <FormFeedback error={estado.error} />
    </section>
  );
}
