import { FormularioDeFacturacion } from "@/app/(app)/facturacion/_components/formulario";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { esPropietarioOMaster, puedeEncender, type AjustesDeFacturacion } from "@/lib/facturacion";

export const metadata = { title: "Configuración de facturación" };

const cabecera = { title: "Configuración de facturación", helpSection: "facturacion" };

/** Solo el propietario del negocio (o un admin de plataforma): lleva el NIT, el correo y las credenciales del proveedor. */
export default async function ConfiguracionDeFacturacionPage() {
  const me = await apiFetch<Me>("/admin/me");
  if (me.ok && !esPropietarioOMaster(me.data)) {
    return (
      <ListPage header={cabecera}>
        <p className="rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm text-body">
          Solo el propietario del negocio puede cambiar la configuración de facturación.
        </p>
      </ListPage>
    );
  }
  const res = await apiFetch<AjustesDeFacturacion>("/pack/invoicing/settings");
  if (!res.ok) {
    return (
      <ListPage header={cabecera}>
        {res.status === 403 ? (
          <p className="rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm text-body">
            Solo el propietario del negocio puede cambiar la configuración de facturación.
          </p>
        ) : (
          <ErrorDeCarga titulo="No pudimos cargar la configuración" detalle={res.error} />
        )}
      </ListPage>
    );
  }
  return (
    <ListPage header={cabecera}>
      <FormularioDeFacturacion ajustes={res.data} puedeEncender={me.ok && puedeEncender(me.data)} />
    </ListPage>
  );
}
