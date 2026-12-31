import { InvitacionForm } from "@/app/invitation/_components/invitacion-form";
import { TarjetaDeAcceso } from "@/components/domain/tarjeta-de-acceso";
import { SCRIPT_QUE_GUARDA_EL_TOKEN } from "@/lib/acceso";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Activate your tester account"), referrer: "no-referrer" };
}

/**
 * Enlace de la invitación de un tester (SPEC-30, HU-QA-04): `/invitacion-tester#<token>`. El
 * token va en el fragmento, que el navegador no manda al servidor. Al guardar entra directo a
 * Pruebas.
 */
export default function InvitacionTesterPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_QUE_GUARDA_EL_TOKEN }} />
      <TarjetaDeAcceso
        titulo={t("Activate your tester account")}
        descripcion={t("Set your password to try SolversHub in the test environment.")}
      >
        <InvitacionForm endpoint="/api/tester-invitation" destino="/testing" />
      </TarjetaDeAcceso>
    </>
  );
}
