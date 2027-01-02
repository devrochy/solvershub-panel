import Link from "next/link";
import { notFound } from "next/navigation";

import { OpcionesDelCoordinador } from "@/components/domain/agentes/opciones-del-coordinador";
import { EditorDeAgente } from "@/components/domain/agentes/recorrido/editor-de-agente";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { pasoDesdeParametro } from "@/lib/agentes-editor";
import { AvisoAlSalir } from "@/lib/cambios-sin-guardar";
import { cargarOpcionesDelCoordinador } from "@/lib/coordinador-opciones";
import { cargarEditorDeAgente } from "@/lib/editor-de-agente-datos";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Customize agent") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Personalizar un agente especialista con el recorrido común (HU-AOS-24, HU-AOS-78). Ruta canónica
 * desde HU-AOS-80 (D-SPEC-47-3); `/agentes/[id]/editar` redirige aquí.
 */
export default async function PersonalizarAgentePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paso?: string; modo?: string }>;
}) {
  const { id } = await params;
  const { paso, modo } = await searchParams;
  // `?modo=crear` (HU-AOS-77): la continuación de Nuevo agente, con los pasos en orden.
  const creando = modo === "crear";
  // `?paso=` abre en ese paso (el asistente de HU-AOS-54 deja al dueño en «Publicar»); los ids del
  // editor anterior se traducen al paso que los contiene.
  const pasoInicial = pasoDesdeParametro(paso);
  if (!UUID.test(id)) notFound();
  const carga = await cargarEditorDeAgente(id);
  if (carga.estado === "no_existe") notFound();
  if (carga.estado === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Customize agent")} breadcrumbs={[{ label: t("Agents"), href: "/agents" }, { label: t("Customize") }]} tabs={false} />
        <ErrorDeCarga titulo={t("We couldn't open Customize")} detalle={carga.detalle} />
      </div>
    );
  }
  const titulo = creando ? t("New agent: {nombre}", { nombre: carga.nombre }) : t("Customize {nombre}", { nombre: carga.nombre });
  const deCoordinador = carga.estado === "no_especialista" && carga.coordinador;
  const migas = creando
    ? [{ label: t("Agents"), href: "/agents" }, { label: t("New agent") }]
    : [{ label: t("Agents"), href: "/agents" }, deCoordinador ? { label: carga.nombre } : { label: carga.nombre, href: `/agents/${id}` }, { label: t("Customize") }];
  const volver = deCoordinador ? (
    <Button asChild variant="outline">
      <Link href="/agents">{t("Back to Agents")}</Link>
    </Button>
  ) : (
    <Button asChild variant="outline">
      <Link href={`/agents/${id}`}>{creando ? t("Finish later") : t("Back to {nombre}", { nombre: carga.nombre })}</Link>
    </Button>
  );
  if (deCoordinador) {
    // HU-AOS-98 (ADR-0211): las opciones propias del Coordinador, sin borrador ni recorrido por pasos.
    const opciones = await cargarOpcionesDelCoordinador();
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={titulo} breadcrumbs={migas} tabs={false} actions={volver} />
        {opciones.estado === "ok" ? (
          <OpcionesDelCoordinador inicial={opciones.opciones} agenteId={id} puedeEditar={opciones.puedeEditar} />
        ) : (
          <ErrorDeCarga titulo={t("We couldn't open the Coordinator options")} detalle={opciones.detalle} />
        )}
      </div>
    );
  }
  if (carga.estado === "no_especialista") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={titulo} breadcrumbs={migas} tabs={false} actions={volver} />
        <p className="text-sm text-body">
          {t("This agent is managed by the system (Coordinator or back office): the step-by-step editor is for specialists.")}
        </p>
      </div>
    );
  }

  // HU-AOS-78: con cambios sin guardar, salir del editor (o cerrar la pestaña) pide confirmar.
  if (creando) {
    // HU-AOS-86: Nuevo agente en la ruta de lanzamiento. Arriba solo las migas; el `h1` es la pregunta de la
    // estación y «Terminar después» va junto a la ruta (lo pone el editor).
    return (
      <AvisoAlSalir>
        <div className="flex flex-col gap-4">
          <Breadcrumbs items={migas} />
          <EditorDeAgente {...carga.datos} pasoInicial={pasoInicial} modo="crear" />
        </div>
      </AvisoAlSalir>
    );
  }
  return (
    <AvisoAlSalir>
      <div className="flex flex-col gap-6">
        {/* AGT-11: una tarea enfocada, sin las pestañas de la sección y con una salida a la ficha. */}
        <PageHeader
          title={titulo}
          description={t("Go to any step, save whenever you like, and publish the new version at the end.")}
          breadcrumbs={migas}
          tabs={false}
          actions={volver}
        />
        <EditorDeAgente {...carga.datos} pasoInicial={pasoInicial} modo="editar" />
      </div>
    </AvisoAlSalir>
  );
}
