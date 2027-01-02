import { RecuperarForm } from "@/app/recover/_components/recuperar-form";
import { TarjetaDeAcceso } from "@/components/domain/tarjeta-de-acceso";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Recover password") };
}

export default function RecuperarPage() {
  return (
    <TarjetaDeAcceso
      titulo={t("Recover your password")}
      descripcion={t("We'll send a code to your email so you can set a new password.")}
    >
      <RecuperarForm />
    </TarjetaDeAcceso>
  );
}
