import { PruebaTwilio } from "@/app/(app)/connections/_components/twilio/prueba-twilio";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { PruebaTelegram } from "@/app/(app)/connections/_components/telegram/prueba-telegram";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { puedeEscribirTelegram } from "@/lib/conexion-telegram";
import { puedeEscribirTwilio } from "@/lib/conexion-twilio";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Test") };
}

/**
 * Mensaje de prueba de un número de WhatsApp vía Twilio (HU-CONN-13): confirma que el número manda mensajes. Solo
 * el propietario o el master la envían.
 */
export default async function PruebaTwilioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "prueba");
  if (!ficha) return null;
  const me = await apiFetch<Me>("/admin/me");
  if (ficha.tipo === "telegram") {
    const escribeTelegram = me.ok && puedeEscribirTelegram(me.data);
    return (
      <SeccionFicha
        titulo={t("Send a test message")}
        descripcion={t("Send a short text from the bot. Telegram only lets you write to a chat that already messaged the bot (Start).")}
      >
        {!ficha.conexion.active ? (
          <p className="text-sm text-body">{t("The connection is paused: resume it to send a test.")}</p>
        ) : escribeTelegram ? (
          <PruebaTelegram connectionId={id} />
        ) : (
          <p className="text-sm text-body">{t("Only the business owner can send tests from this bot.")}</p>
        )}
      </SeccionFicha>
    );
  }
  const escribe = me.ok && puedeEscribirTwilio(me.data);

  return (
    <SeccionFicha
      titulo={t("Send a test message")}
      descripcion={t("Send a short text from this number. WhatsApp only lets it go out if that number messaged the business in the last 24 hours.")}
    >
      {!ficha.conexion.active ? (
        <p className="text-sm text-body">{t("The connection is paused: resume it to send a test.")}</p>
      ) : escribe ? (
        <PruebaTwilio connectionId={id} />
      ) : (
        <p className="text-sm text-body">{t("Only the business owner can send tests from this number.")}</p>
      )}
    </SeccionFicha>
  );
}
