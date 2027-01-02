import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { CLAVE_VALIDA, esBanderaApagada, puedeEscribirOpciones } from "@/lib/plantillas-opciones";
import { ChatPrueba } from "./_components/chat-prueba";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Test assistant") };
}

export default async function AsistentePage({ searchParams }: { searchParams: Promise<{ plantilla?: string | string[] }> }) {
  const { plantilla } = await searchParams;
  const inicial = typeof plantilla === "string" && CLAVE_VALIDA.test(plantilla) ? plantilla : undefined;
  // «Probar plantilla con opciones» ejecuta tools de verdad: solo para quien puede escribir (dueño o master), como el editor.
  const me = await apiFetch<Me>("/admin/me");
  const escribe = me.ok && puedeEscribirOpciones(me.data);
  // Con la función apagada no se ofrece: el navegador la pedía igual y dejaba un 404 en la consola.
  const opciones = escribe ? await apiFetch<unknown>("/plantillas-opciones") : null;
  const puedeProbarOpciones = opciones !== null && (opciones.ok || !esBanderaApagada({ status: opciones.status, code: opciones.code }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Test assistant")}
        description={t("Write as a customer and see how your assistant replies. It's a test: nothing is sent, it doesn't count in your metrics, and actions are simulated without creating data. To test an agent on a connection, use “Test” on its profile.")}
        helpSection="connections"
      />
      <ChatPrueba probarOpciones={puedeProbarOpciones ? { plantillaInicial: inicial } : undefined} />
    </div>
  );
}
