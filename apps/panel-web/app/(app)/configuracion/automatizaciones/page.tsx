import { redirect } from "next/navigation";

/**
 * Las automatizaciones ya no tienen pantalla propia (HU-CFG-19): las generales se abren en un cajón de
 * Configuración y las de cada módulo, en sus ajustes. Esta ruta se conserva para los enlaces antiguos.
 * El historial de cada una sigue en `/configuracion/automatizaciones/<cron>`.
 */
export default function AutomatizacionesPage() {
  redirect("/configuracion?seccion=automatizaciones");
}
