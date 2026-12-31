import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { interpretarRetorno } from "@/lib/instagram-alta";

import { RetornoDeInstagram } from "../_components/retorno-de-instagram";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Connect Instagram") };
}

type Params = { code?: string; state?: string; error?: string; error_reason?: string; error_description?: string };

/** A donde Instagram devuelve a la persona tras autorizar (o cancelar) la conexión (`INSTAGRAM_LOGIN_REDIRECT_URI`). */
export default async function RetornoDeInstagramPage({ searchParams }: { searchParams: Promise<Params> }) {
  const retorno = interpretarRetorno(await searchParams);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("Connect Instagram")} description={t("We're finishing connecting your account.")} />
      {retorno.tipo === "listo" ? (
        <RetornoDeInstagram code={retorno.code} state={retorno.state} />
      ) : (
        <div className="flex flex-col gap-4">
          <p role={retorno.tipo === "invalido" ? "alert" : "status"} className="text-sm text-body">
            {retorno.tipo === "cancelado"
              ? retorno.motivo
              : t("This address doesn't include the Instagram authorization. Start again from the connection screen.")}
          </p>
          <div>
            <Button asChild variant="accent">
              <Link href="/connections/instagram">{t("Back to Instagram")}</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
