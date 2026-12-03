import { redirect } from "next/navigation";

/** Las cuentas Wompi y los tipos de pago viven en Configuración › Pagos (ADR-0220); esta ruta solo redirige los enlaces viejos. */
export default function PagosPage(): never {
  redirect("/configuracion?seccion=pagos");
}
