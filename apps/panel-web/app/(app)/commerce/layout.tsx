import type { ReactNode } from "react";

import { PestanasOpcionales } from "@/components/shell/pestanas-opcionales";
import type { ModulosComercio } from "@/lib/aliados";
import { apiFetch } from "@/lib/api/server";
import type { Tienda } from "@/lib/tienda";

/** Ventas (VEN-14): Aliados y Tienda (HU-TDA-11) salen como pestaña solo si están encendidos. */
export default async function VentasLayout({ children }: { children: ReactNode }) {
  const [modulos, tienda] = await Promise.all([
    apiFetch<ModulosComercio>("/pack/commerce/modulos"),
    apiFetch<Tienda>("/pack/commerce/tienda"),
  ]);
  const encendidos = [
    ...(modulos.ok && modulos.data.aliados ? ["aliados"] : []),
    ...(tienda.ok && tienda.data.enabled ? ["tienda"] : []),
  ];
  return <PestanasOpcionales modulos={encendidos}>{children}</PestanasOpcionales>;
}
