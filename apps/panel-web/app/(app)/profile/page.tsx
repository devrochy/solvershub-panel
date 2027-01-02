import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";

import { PerfilForm } from "./_components/perfil-form";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Profile") };
}

/** Perfil propio (SPEC-34): datos, foto, usuario y contraseña. */
export default async function PerfilPage() {
  const res = await apiFetch<Me>("/admin/me");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Profile")}
        description={t("Your account: name, contact, photo, username and password.")}
        breadcrumbs={[{ label: t("Account") }, { label: t("Profile") }]}
      />
      {res.ok ? <PerfilForm me={res.data} /> : <ErrorDeCarga titulo={t("We couldn't load your profile")} detalle={res.error} />}
    </div>
  );
}
