import { FormularioDeFacturacion } from "@/app/(app)/invoicing/_components/formulario";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { esPropietarioOMaster, puedeEncender, type AjustesDeFacturacion } from "@/lib/facturacion";
import { localized, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Invoicing settings") };
}

const cabecera = localized(() => ({ title: t("Invoicing settings"), helpSection: "facturacion" }));

/** Solo el propietario del negocio (o un admin de plataforma): lleva el NIT, el correo y las credenciales del proveedor. */
export default async function ConfiguracionDeFacturacionPage() {
  const me = await apiFetch<Me>("/admin/me");
  if (me.ok && !esPropietarioOMaster(me.data)) {
    return (
      <ListPage header={cabecera}>
        <p className="rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm text-body">
          {t("Only the business owner can change invoicing settings.")}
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
            {t("Only the business owner can change invoicing settings.")}
          </p>
        ) : (
          <ErrorDeCarga titulo={t("We couldn't load the settings")} detalle={res.error} />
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
