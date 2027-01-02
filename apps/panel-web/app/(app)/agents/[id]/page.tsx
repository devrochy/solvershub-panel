import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AgentFilters } from "@/app/(app)/agents/_components/agent-filters";
import {
  ClientesDelAgente,
  ConsumoDelAgente,
  ConversacionesDelAgente,
  RegistrosDelAgente,
  TareasDelAgente,
} from "@/app/(app)/agents/_components/agent-tabs";
import { ArchivarAgente } from "@/components/domain/agentes/archivar-agente";
import { BotonPersonalizar } from "@/components/domain/agentes/personalizar-agente";
import { PausarAgente } from "@/components/domain/agentes/pausar-agente";
import { ConexionesDelAgente } from "@/components/domain/agentes/conexiones-del-agente";
import { IndicadoresDelAgente, type Indicador } from "@/components/domain/agentes/indicadores-del-agente";
import { NivelDeIa } from "@/components/domain/agentes/nivel-de-ia";
import { FichaDeConfiguracion } from "@/components/domain/agentes/ficha-de-configuracion";
import { HabilidadesDelAgente } from "@/components/domain/agentes/habilidades-del-agente";
import { HabilidadesFijas } from "@/components/domain/agentes/habilidades-fijas";
import { ProbarAgente } from "@/components/domain/agentes/probar-agente";
import { PruebasDelAgente } from "@/components/domain/agentes/pruebas/pruebas-del-agente";
import { SelectorDeAgentes } from "@/components/domain/agentes/selector-de-agentes";
import { SuperpoderesDelAgente } from "@/components/domain/agentes/superpoderes-del-agente";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { DetailPage } from "@/components/templates/detail-page";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TabLinks } from "@/components/ui/tab-links";
import { apiFetch, getBusinessTimezone, type ApiResult } from "@/lib/api/server";
import type {
  AgentActionPage,
  AgentConversationPage,
  AgentCustomerPage,
  AgentDetail,
  AgentPosibles,
  AgentRecordPage,
  AgentsOverview,
  AgentTaskPage,
  AgentUsage,
  ConnectionsConsole,
  EscenariosDePrueba,
  KnowledgeDocument,
  LlmModelCatalog,
  Me,
  PlanResponse,
  PluginSummary,
  PruebasEstimado,
  PruebasInforme,
  ReliabilityResponse,
  RequirementPage,
  SuperpowerPage,
  AgentSkillPage,
  AgentSummary,
  PaymentAccount,
} from "@/lib/api/types";
import {
  dondeAtiende,
  estaArchivado,
  filtrosDe,
  hrefDeAgente,
  papelDelAgente,
  PESTANAS,
  PESTANAS_SIN_FILTROS,
  puedeArchivar,
  puedeEditarAgentes,
  puedeEscribirConocimiento,
  queryDeApi,
  refValido,
  tieneConexiones,
  tieneConocimiento,
  tieneSuperpoderes,
  ubicacionDe,
  VISTAS_DE_ACTIVIDAD,
  type Pestana,
  type VistaDeActividad,
} from "@/lib/agentes";
import { estadoDesdeBorrador, MIN_FRASES_POR_DEFECTO } from "@/lib/agentes-editor";
import {
  conexionesDelAgente,
  conexionParaProbar,
  desdeHace,
  estadoDePublicacion,
  hayCambiosSinPublicar,
  instanciasDelAgente,
  nombresDeHabilidades,
  resueltasSinPersona,
  unicoEspecialistaEn,
} from "@/lib/agentes-ficha";
import { creditosPorAgenteId, puedeComprarCreditos } from "@/lib/consumo";
import { pruebasHabilitadas } from "@/lib/pruebas-del-agente";
import { incluyeAvanzado } from "@/lib/nivel-ia";
import { funcionesDelPlanActual } from "@/lib/plan-limite";
import { aunNoAtiende, esAsistentePersonal } from "@/lib/asistente-personal";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { usaConocimiento } from "@/lib/conocimiento";
import { fichaDeConfiguracion } from "@/lib/ficha-de-configuracion";
import { formasDeSeleccion } from "@/lib/formas-de-pago";
import { automaticosDe, conAutomaticos } from "@/lib/superpoderes-automaticos";
import type { SeleccionDePagos, TiposDePago } from "@/lib/tipos-de-pago";
import { localized, t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Agent") };
}

type Paginada = { total: number; page: number; has_more: boolean };

/** Tope de páginas de la consola (100 conexiones cada una): un negocio real tiene unas pocas. */
const MAX_PAGINAS_CONSOLA = 5;

/** Todas las conexiones de la consola, en una llamada por página (no una por conexión). */
async function cargarConsola(): Promise<{ items: ConnectionsConsole["items"] } | { error: string }> {
  const items: ConnectionsConsole["items"] = [];
  for (let pagina = 1; pagina <= MAX_PAGINAS_CONSOLA; pagina++) {
    const res = await apiFetch<ConnectionsConsole>(`/admin/connections/console?page=${pagina}&page_size=100`);
    if (!res.ok) return { error: res.error };
    items.push(...res.data.items);
    if (!res.data.has_more) break;
  }
  return { items };
}

function indicador<T, R>(res: ApiResult<T> | null, valor: (data: T) => R): Indicador<R> {
  if (!res) return null;
  return res.ok ? { valor: valor(res.data) } : { error: t("No data for now.") };
}

/** Una parte de la ficha que no cargó: la cabecera y las pestañas siguen en pie (AGT-15). */
function NoCargo({ que, res }: { que: string; res: ApiResult<unknown> }) {
  return <ErrorDeCarga titulo={t("We couldn't load {que}", { que })} detalle={res.ok ? undefined : res.error} />;
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-sh-block text-headline">{titulo}</h2>
      {children}
    </section>
  );
}

const PLURAL: Record<string, string> = localized(() => ({ conversaciones: t("conversations"), tareas: t("tasks"), clientes: t("customers"), registros: t("records") }));
const SINGULAR: Record<string, string> = localized(() => ({ conversaciones: t("conversation"), tareas: t("task"), clientes: t("customer"), registros: t("record") }));

export default async function AgentePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const ref = refValido((await params).id);
  if (!ref) notFound();
  const sp = await searchParams;
  const ubicacion = ubicacionDe(sp);
  const filtros = filtrosDe(sp);

  const [overviewRes, meRes, planRes, zona] = await Promise.all([
    apiFetch<AgentsOverview>("/admin/agents/overview"),
    apiFetch<Me>("/admin/me"),
    // Créditos del mes de este agente (AGT-03): si no responde, la frase va sin ellos.
    apiFetch<PlanResponse>("/admin/plan"),
    getBusinessTimezone(),
  ]);
  if (!overviewRes.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Agent")} breadcrumbs={[{ label: t("Agents"), href: "/agents" }]} tabs={false} />
        <NoCargo que={t("the agent")} res={overviewRes} />
      </div>
    );
  }
  const agente = overviewRes.data.items.find((a) => a.ref === ref);
  if (!agente) {
    // El Coordinador no está en el resumen: su ficha son sus opciones (HU-AOS-98).
    const todos = await apiFetch<AgentSummary[]>("/admin/agents");
    if (todos.ok && todos.data.some((a) => a.id === ref && a.kind === "core")) redirect(rutaDePersonalizar(ref));
    notFound();
  }
  // Nunca un 403 por diseño: sin permiso de conversaciones, esas vistas no se muestran.
  const permisos = (meRes.ok ? meRes.data.permissions : null) ?? {};
  const esMaster = meRes.ok && meRes.data.role === "master";
  const verConversaciones = meRes.ok && (esMaster || Boolean(permisos.conversations));
  const conSabe = tieneSuperpoderes(agente) || tieneConocimiento(agente);
  // SPEC-53: «Pruebas» solo en un especialista activo y con la bandera encendida en este entorno (la API no la expone).
  const conPruebas = pruebasHabilitadas(process.env.PRUEBAS_AGENTE_ENABLED) && agente.kind === "specialist" && !estaArchivado(agente);
  const pestanas = PESTANAS.filter(
    (p) => (p.id !== "sabe" || conSabe) && (p.id !== "atiende" || tieneConexiones(agente)) && (p.id !== "pruebas" || conPruebas),
  );
  const actual: Pestana = pestanas.some((p) => p.id === ubicacion.tab) ? ubicacion.tab : "actividad";
  const vistas = VISTAS_DE_ACTIVIDAD.filter((v) => verConversaciones || (v.id !== "conversaciones" && v.id !== "clientes"));
  const ver: VistaDeActividad = vistas.some((v) => v.id === ubicacion.ver) ? ubicacion.ver : vistas[0].id;
  const vigente = { tab: actual, ver, ...filtros };
  const base = `/admin/agents/${ref}`;
  const qs = queryDeApi(filtros);
  const puedeEditar = Boolean(agente.id) && meRes.ok && puedeEditarAgentes(meRes.data);
  const asignarHref =
    puedeEditar && agente.id && agente.kind === "specialist" ? rutaDePersonalizar(agente.id, { paso: "publicar" }) : null;
  const delMes = creditosPorAgenteId(planRes.ok ? planRes.data.credit : null);
  const creditosDelMes = delMes.size > 0 && agente.id ? (delMes.get(agente.id) ?? 0) : null;

  // Cabecera (HU-UX-09): propósito, dónde atiende y lo que hizo en 7 días. Cada cifra se degrada
  // sola: si su consulta falla, la ficha abre igual.
  const desde7 = new URLSearchParams({ desde: desdeHace(7) }).toString();
  const [detalleRes, consola, fiabilidad, uso7, conversaciones7] = await Promise.all([
    agente.id ? apiFetch<AgentDetail>(`/admin/agents/${agente.id}`) : Promise.resolve(null),
    agente.id ? cargarConsola() : Promise.resolve(null),
    agente.id ? apiFetch<ReliabilityResponse>(`/admin/reliability?${desde7}`) : Promise.resolve(null),
    esMaster ? apiFetch<AgentUsage>(`${base}/usage?${desde7}`) : Promise.resolve(null),
    verConversaciones ? apiFetch<AgentConversationPage>(`${base}/conversations?${desde7}&page_size=1`) : Promise.resolve(null),
  ]);
  const detalle = detalleRes?.ok ? detalleRes.data : null;
  const consolaItems = consola && "items" in consola ? consola.items : null;
  const filasDeConexiones = agente.id && consolaItems ? conexionesDelAgente(consolaItems, agente.id) : [];
  const resueltas: Indicador<{ porcentaje: number | null; turnos: number }> = !agente.id
    ? null
    : !fiabilidad?.ok || !consolaItems
      ? { error: t("No data for now.") }
      : {
          valor: resueltasSinPersona(
            fiabilidad.data.operational.by_agent,
            instanciasDelAgente(consolaItems, agente.id),
            fiabilidad.data.minimum_sample?.turns ?? 0,
          ),
        };

  let contenido: React.ReactNode;
  let paginada: Paginada | null = null;
  let etiqueta = "";
  if (actual === "actividad" && ver === "conversaciones") {
    const res = await apiFetch<AgentConversationPage>(`${base}/conversations?${qs}`);
    if (res.ok) {
      contenido = <ConversacionesDelAgente page={res.data} nombre={agente.name} verCosto={esMaster} timezone={zona} />;
      paginada = res.data;
      etiqueta = "conversaciones";
    } else contenido = <NoCargo que={t("the conversations")} res={res} />;
  } else if (actual === "actividad" && ver === "tareas") {
    const res = await apiFetch<AgentTaskPage>(`${base}/tasks?${qs}`);
    if (res.ok) {
      contenido = (
        <div className="flex flex-col gap-4">
          <SegmentedControl
            label={t("Task status")}
            value={filtros.estado ?? "todas"}
            className="self-start"
            options={[
              { value: "todas", label: t("All||todas"), href: hrefDeAgente(ref, vigente, { estado: null }) },
              { value: "open", label: t("In progress"), href: hrefDeAgente(ref, vigente, { estado: "open" }) },
              { value: "closed", label: t("Closed||cerradas"), href: hrefDeAgente(ref, vigente, { estado: "closed" }) },
            ]}
          />
          <TareasDelAgente page={res.data} nombre={agente.name} timezone={zona} />
        </div>
      );
      paginada = res.data;
      etiqueta = "tareas";
    } else contenido = <NoCargo que={t("the tasks")} res={res} />;
  } else if (actual === "actividad" && ver === "clientes") {
    const res = await apiFetch<AgentCustomerPage>(`${base}/customers?${qs}`);
    if (res.ok) {
      contenido = <ClientesDelAgente customers={res.data} nombre={agente.name} timezone={zona} />;
      paginada = res.data;
      etiqueta = "clientes";
    } else contenido = <NoCargo que={t("the customers")} res={res} />;
  } else if (actual === "actividad") {
    const res = await apiFetch<AgentRecordPage>(`${base}/records?${qs}`);
    if (res.ok) {
      contenido = <RegistrosDelAgente records={res.data} nombre={agente.name} timezone={zona} />;
      paginada = res.data;
      etiqueta = "registros";
    } else contenido = <NoCargo que={t("the records")} res={res} />;
  } else if (actual === "atiende") {
    contenido = (
      <ConexionesDelAgente
        filas={filasDeConexiones}
        nombre={agente.name}
        publicado={agente.published}
        asignarHref={asignarHref}
        error={consola && "error" in consola ? consola.error : null}
        respaldo={agente.connections.map((c) => ({ id: c.id, label: c.label }))}
      />
    );
  } else if (actual === "sabe" && agente.id) {
    const [superpoderes, modelos, plugins, requisitos, docs, habilidades, cuentas, tiposDePago, seleccionDePagos, posibles, acciones] = await Promise.all([
      tieneSuperpoderes(agente)
        ? apiFetch<SuperpowerPage>(`/admin/agent-superpowers?agent_id=${agente.id}&page_size=100`)
        : Promise.resolve(null),
      apiFetch<LlmModelCatalog>("/admin/agent-models?page_size=100"),
      apiFetch<PluginSummary[]>("/admin/plugins"),
      apiFetch<RequirementPage>(`/admin/agents/${agente.id}/requirements?page_size=100`),
      tieneConocimiento(agente)
        ? apiFetch<KnowledgeDocument[]>(`/pack/pack_knowledge/agents/${agente.id}/documents`)
        : Promise.resolve(null),
      // ADR-0190 (HU-AOS-66): habilidades que se agregan a uno o varios agentes y las cuentas Wompi del negocio.
      agente.kind === "specialist"
        ? apiFetch<AgentSkillPage>(`/admin/agents/${agente.id}/skills?page_size=50`)
        : Promise.resolve(null),
      agente.kind === "specialist" ? apiFetch<PaymentAccount[]>("/pack/payments/accounts") : Promise.resolve(null),
      // Con qué cobra, para la ficha de configuración; sin Comercio la selección responde 404 y la sección no se muestra.
      agente.kind === "specialist" ? apiFetch<TiposDePago>("/pack/payments/types") : Promise.resolve(null),
      agente.kind === "specialist" ? apiFetch<SeleccionDePagos>(`/pack/commerce/agents/${agente.id}/payment-types`) : Promise.resolve(null),
      // HU-AOS-95: las habilidades de su tipo con sus acciones, y cuáles usa un superpoder. Sin respuesta, no se muestran.
      agente.kind === "specialist" ? apiFetch<AgentPosibles>(`/admin/agents/${agente.id}/posibles`) : Promise.resolve(null),
      agente.kind === "specialist" ? apiFetch<AgentActionPage>(`/admin/agents/${agente.id}/actions?page_size=100`) : Promise.resolve(null),
    ]);
    const lasPosibles = posibles?.ok ? posibles.data : null;
    const porSuperpoder = acciones?.ok ? acciones.data.items.filter((a) => a.by_superpower).map((a) => a.tool) : [];
    const nombre = nombresDeHabilidades(plugins.ok ? plugins.data : []);
    const borrador = detalle?.draft?.content as Record<string, unknown> | undefined;
    // Ficha de configuración: solo lectura, calculada desde lo que ya se cargó. Si algo no cargó, esa parte se omite.
    const catalogo = superpoderes?.ok ? superpoderes.data.items : null;
    const formas = tiposDePago?.ok && seleccionDePagos?.ok ? formasDeSeleccion(tiposDePago.data.items, seleccionDePagos.data) : null;
    // El servidor activa los superpoderes de pago al publicar: la ficha muestra cómo quedarán, no el borrador a secas.
    const activosEnElBorrador =
      catalogo && borrador && detalle
        ? conAutomaticos(estadoDesdeBorrador(detalle, borrador, catalogo), automaticosDe(catalogo, formas)).superpoderes
        : null;
    const ficha = fichaDeConfiguracion({
      nombre: agente.name,
      conexiones: consolaItems ? filasDeConexiones.map((f) => ({ label: f.label, atiende: f.atiende })) : null,
      superpoderes: catalogo && activosEnElBorrador ? catalogo.map((p) => ({ id: p.id, titulo: p.title, activo: activosEnElBorrador[p.id]?.activo ?? false })) : null,
      habilidades: habilidades?.ok ? habilidades.data.items : null,
      formas,
      documentos: docs?.ok ? docs.data.length : null,
      busquedaEnDocumentos: borrador ? usaConocimiento(borrador) : null,
      sinPublicar: detalle ? hayCambiosSinPublicar(detalle) : false,
    });
    contenido = (
      <div className="flex flex-col gap-6">
        {/* HU-AOS-80: los interruptores siguen aquí (decisión del dueño, 2026-11-17); el resto se ajusta en Personalizar. */}
        {puedeEditar && agente.kind === "specialist" && !estaArchivado(agente) && (
          <p className="text-sm text-soft">
            {tr("Here you turn on or off what {name} knows how to do. <0>Customize what it knows</0>", { name: agente.name }, [(dentro) => <Link className="text-link underline underline-offset-2" href={rutaDePersonalizar(agente.id ?? "", { paso: "habilidades" })}>{dentro}</Link>])}
          </p>
        )}
        <FichaDeConfiguracion ficha={ficha} puedeDescargar={esMaster} />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {/* Los superpoderes traen su propio título («Qué sabe hacer Ventas»). */}
          {superpoderes && (
            <div className="flex flex-col gap-3">
              {!superpoderes.ok ? (
                <NoCargo que={t("the superpowers")} res={superpoderes} />
              ) : !detalle ? (
                <NoCargo que={t("the superpowers")} res={detalleRes ?? superpoderes} />
              ) : (
                <SuperpoderesDelAgente
                  key={detalle.draft.lock_version}
                  agente={detalle}
                  catalogo={superpoderes.data.items}
                  minFrases={modelos.ok ? modelos.data.min_phrases : MIN_FRASES_POR_DEFECTO}
                  nombreDeHabilidad={Object.fromEntries(superpoderes.data.items.map((p) => [p.skill, nombre(p.skill)]))}
                  requisitos={requisitos.ok ? requisitos.data.items : []}
                  puedeEditar={puedeEditar}
                  cambiosSinPublicar={hayCambiosSinPublicar(detalle)}
                  formas={tiposDePago?.ok && seleccionDePagos?.ok ? formasDeSeleccion(tiposDePago.data.items, seleccionDePagos.data) : null}
                />
              )}
            </div>
          )}
          {habilidades && (
            <Seccion titulo={t("Skills")}>
              {lasPosibles && (
                <HabilidadesFijas
                  agenteId={agente.id}
                  posibles={lasPosibles}
                  contenido={borrador ?? null}
                  porSuperpoder={porSuperpoder}
                  puedeEditar={puedeEditar && !estaArchivado(agente)}
                />
              )}
              {!habilidades.ok ? (
                <NoCargo que={t("the skills")} res={habilidades} />
              ) : (
                <HabilidadesDelAgente
                  key={detalle?.draft.lock_version ?? 0}
                  agenteId={agente.id}
                  nombre={agente.name}
                  inicial={habilidades.data.items}
                  cuentas={cuentas?.ok ? cuentas.data : []}
                  puedeEditar={puedeEditar}
                  borrador={detalle && borrador ? { content: borrador, lockVersion: detalle.draft.lock_version } : null}
                  // La API no trae el contenido publicado: si no hay cambios sin publicar, lo publicado es el borrador.
                  usaPublicado={Boolean(detalle && borrador && !hayCambiosSinPublicar(detalle) && usaConocimiento(borrador))}
                  documentos={docs?.ok ? docs.data : null}
                  puedeEscribirDocumentos={meRes.ok && puedeEscribirConocimiento(meRes.data)}
                  posibles={lasPosibles}
                  porSuperpoder={porSuperpoder}
                />
              )}
            </Seccion>
          )}
        </div>
      </div>
    );
  } else if (actual === "pruebas" && agente.id) {
    const listado = await apiFetch<EscenariosDePrueba>(`${base}/pruebas`);
    if (!listado.ok) {
      contenido = <NoCargo que={t("the tests")} res={listado} />;
    } else {
      const ultima = listado.data.ultima_corrida;
      const aprobados = listado.data.escenarios.filter((e) => e.estado === "aprobado").map((e) => e.id);
      // El informe de la última corrida da el resultado de cada fila; el estimado, lo que queda de la cuota gratis.
      const [informe, estimado] = await Promise.all([
        ultima ? apiFetch<PruebasInforme>(`${base}/pruebas/corridas/${ultima.id}`) : Promise.resolve(null),
        puedeEditar && aprobados.length > 0
          ? apiFetch<PruebasEstimado>(`${base}/pruebas/estimado`, { method: "POST", body: { case_ids: aprobados.slice(0, 20) } })
          : Promise.resolve(null),
      ]);
      contenido = (
        <PruebasDelAgente
          key={ultima?.id ?? "sin-corrida"}
          agenteId={agente.id}
          nombre={agente.name}
          datos={listado.data}
          ultimoInforme={informe?.ok ? informe.data : null}
          cuotaGratisRestante={estimado?.ok ? estimado.data.cuota_gratis_restante : null}
          puedeEditar={puedeEditar}
          puedeComprar={meRes.ok && puedeComprarCreditos(meRes.data)}
          verCosto={esMaster}
          sinCanal={aunNoAtiende(esAsistentePersonal(agente.key), filasDeConexiones)}
          publicarHref={puedeEditar ? rutaDePersonalizar(agente.id, { paso: "publicar" }) : undefined}
        />
      );
    }
  } else {
    const res = await apiFetch<AgentUsage>(`${base}/usage?${queryDeApi(filtros, new Date(), false)}`);
    const consumo = res.ok ? (
      <ConsumoDelAgente usage={res.data} nombre={agente.name} creditosDelMes={creditosDelMes} verCosto={esMaster} />
    ) : (
      <NoCargo que={t("the usage")} res={res} />
    );
    // HU-BILL-24/27: el nivel de IA solo es de los especialistas (el Coordinador responde 409); nunca el modelo.
    contenido =
      detalle && agente.id && agente.kind === "specialist" && !estaArchivado(agente) ? (
        <div className="flex flex-col gap-6">
          <Seccion titulo={t("AI level")}>
            <NivelDeIa
              agenteId={agente.id}
              inicial={detalle.nivel_ia ?? "estandar"}
              incluyeAvanzado={incluyeAvanzado(funcionesDelPlanActual(planRes.ok ? planRes.data : null))}
              puedeEditar={puedeEditar}
            />
          </Seccion>
          {consumo}
        </div>
      ) : (
        consumo
      );
  }

  // Generar datos de prueba e importar ya no van en la ficha del agente (decisión del dueño 2026-11-14): se generan
  // al crear el agente (asistente y bienvenida) y el catálogo se importa en Ventas › Productos.
  // Las conexiones de la consola son las de «Dónde atiende»; sin consola, las del resumen.
  const conexiones =
    filasDeConexiones.length > 0
      ? filasDeConexiones.map((f) => ({ id: f.id, label: f.label }))
      : agente.connections.map((c) => ({ id: c.id, label: c.label }));
  const descripcion = [papelDelAgente(agente, detalle?.description), tieneConexiones(agente) ? dondeAtiende(conexiones) : null]
    .filter(Boolean)
    .join(" · ");
  const publicacion = estadoDePublicacion(agente.published, detalle?.latest_version);
  const archivado = estaArchivado(agente);
  // HU-ARCH-38: pausa por agente (estado vivo, sin publicar).
  const pausado = Boolean(detalle?.paused);
  const conFiltros = !PESTANAS_SIN_FILTROS.has(actual);

  return (
    <DetailPage
      header={{
        title: agente.name,
        description: descripcion,
        breadcrumbs: [{ label: t("Agents"), href: "/agents" }, { label: agente.name }],
        despuesDelTitulo: (
          <>
            <SelectorDeAgentes
              agentes={overviewRes.data.items.map((a) => ({ ref: a.ref, key: a.key, name: a.name, published: a.published }))}
              actual={ref}
            />
            {pausado && !archivado && <Badge variant="warning">{t("Paused||en-pausa")}</Badge>}
            {archivado ? (
              <Badge variant="neutral">{t("Archived")}</Badge>
            ) : (
              !agente.virtual &&
              (publicacion.tono === "success" ? (
                <Badge variant="success">{publicacion.label}</Badge>
              ) : (
                <Badge variant="neutral">{publicacion.label}</Badge>
              ))
            )}
          </>
        ),
        actions: (
          <>
            {tieneConexiones(agente) && (
              <ProbarAgente
                nombre={agente.name}
                agenteId={puedeEditar && agente.id && agente.kind === "specialist" && !archivado ? agente.id : undefined}
                conexiones={filasDeConexiones}
                inicial={conexionParaProbar(filasDeConexiones, filtros.conexion)}
                asignarHref={asignarHref}
                abierto={ubicacion.probar}
              />
            )}
            {/* Archivado no se edita (la API responde 409): primero se reactiva. */}
            {/* El Coordinador también se personaliza (ADR-0211): voz, nivel y reglas de la recepción. */}
            {puedeEditar && agente.id && (agente.kind === "specialist" || agente.kind === "core") && !archivado && (
              <BotonPersonalizar agenteId={agente.id} />
            )}
            {puedeEditar && agente.id && agente.kind === "specialist" && !archivado && (
              <PausarAgente agenteId={agente.id} nombre={agente.name} pausado={pausado} unicoEn={consolaItems ? unicoEspecialistaEn(consolaItems, agente.id) : null} />
            )}
            {puedeEditar && agente.id && puedeArchivar(agente) && (
              <ArchivarAgente agenteId={agente.id} nombre={agente.name} archivado={archivado} />
            )}
          </>
        ),
        tabs: (
          <div className="flex flex-col gap-4">
            <IndicadoresDelAgente
              conversaciones={indicador(conversaciones7, (d) => d.total)}
              resueltas={resueltas}
              creditosDelMes={creditosDelMes === null ? null : { valor: creditosDelMes }}
              costoUsd={indicador(uso7, (d) => d.total.cost_usd)}
            />
            <TabLinks
              label={t("{name} tabs", { name: agente.name })}
              size="compact"
              current={hrefDeAgente(ref, vigente, { tab: actual })}
              items={pestanas.map((p) => ({ label: p.label, href: hrefDeAgente(ref, vigente, { tab: p.id }) }))}
            />
          </div>
        ),
      }}
    >
      {conFiltros && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {actual === "actividad" && vistas.length > 1 ? (
            // En el celular el control se desplaza en vez de apretar las opciones.
            <div className="max-w-full overflow-x-auto">
              <SegmentedControl
                label={t("What to view")}
                value={ver}
                className="w-max"
                options={vistas.map((v) => ({ value: v.id, label: v.label, href: hrefDeAgente(ref, vigente, { ver: v.id }) }))}
              />
            </div>
          ) : (
            <span />
          )}
          <AgentFilters
            dias={filtros.dias}
            hrefDias={(dias) => hrefDeAgente(ref, vigente, { dias })}
            conexion={filtros.conexion}
            connections={conexiones}
            hrefConexion={(conexion) => hrefDeAgente(ref, vigente, { conexion })}
          />
        </div>
      )}
      {contenido}
      {paginada && paginada.total > 0 && (
        <Pagination
          page={paginada.page}
          hasMore={paginada.has_more}
          total={paginada.total}
          label={PLURAL[etiqueta] ?? ""}
          singular={SINGULAR[etiqueta]}
          makeHref={(target) => hrefDeAgente(ref, vigente, { page: target })}
        />
      )}
    </DetailPage>
  );
}
