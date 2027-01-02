"use client";

import { useState } from "react";
import { ImageOff, Package } from "lucide-react";

import { esFotoValida } from "@/lib/foto-producto";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

const TAMANO = { sm: "h-10 w-10", lg: "h-28 w-28", vitrina: "aspect-[4/3] w-full rounded-lg" } as const;

/**
 * Miniatura de la foto del producto (HU-CRM-01). Sin foto o con un link roto, un ícono. `vitrina`
 * ocupa el ancho de la tarjeta (VEN-06, vista «Vitrina»).
 */
export function FotoProducto({
  url,
  nombre,
  size = "sm",
}: {
  url: string | null | undefined;
  nombre: string;
  size?: keyof typeof TAMANO;
}) {
  const [rota, setRota] = useState<string | null>(null);
  const valida = !!url && esFotoValida(url);
  const marco = cn(
    "flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-raised text-text-soft",
    TAMANO[size],
  );
  if (!valida || rota === url) {
    const Icono = valida ? ImageOff : Package;
    return (
      <span className={marco} role="img" aria-label={valida ? t("Couldn't load the photo of {nombre}", { nombre }) : t("{nombre} without a photo", { nombre })}>
        <Icono className={size === "vitrina" ? "h-8 w-8" : "h-4 w-4"} aria-hidden />
      </span>
    );
  }
  return (
    <span className={marco}>
      {/* eslint-disable-next-line @next/next/no-img-element -- fotos externas del dueño, sin optimizar */}
      <img
        src={url.trim()}
        alt={t("Photo of {nombre}", { nombre })}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
        onError={() => setRota(url)}
      />
    </span>
  );
}
