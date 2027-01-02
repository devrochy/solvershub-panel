import { InvitacionForm } from "@/app/invitation/_components/invitacion-form";
import { TarjetaDeAcceso } from "@/components/domain/tarjeta-de-acceso";
import { SCRIPT_QUE_GUARDA_EL_TOKEN } from "@/lib/acceso";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Activate your account"), referrer: "no-referrer" };
}

/**
 * Enlace de la invitación del dueño (HU-SH-06, ADR-0121): `/invitacion#<token>`. El token va
 * en el fragmento, que el navegador no manda al servidor: lo lee el formulario.
 */
export default function InvitacionPage() {
  return (
    <>
      {/* Guarda el token y lo borra de la URL antes de hidratar (ver `lib/acceso.ts`). */}
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_QUE_GUARDA_EL_TOKEN }} />
      <TarjetaDeAcceso
        titulo={t("Activate your account")}
        descripcion={t("Set your password to sign in to your business on SolversHub.")}
      >
        <InvitacionForm />
      </TarjetaDeAcceso>
    </>
  );
}
