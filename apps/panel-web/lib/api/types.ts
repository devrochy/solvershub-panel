/**
 * Tipos del contrato `/api/v1`, derivados del OpenAPI exportado por agent-core.
 *
 * Regenerar tras cada cambio de API:
 *   npm run api:types   (requiere `python scripts/export_openapi.py` en agent-core)
 */
import type { components } from "./schema";

export type Me = components["schemas"]["MeResponse"];
export type MePlanSummary = components["schemas"]["MePlanSummary"];
export type TenantOption = components["schemas"]["TenantOption"];
export type TenantPage = components["schemas"]["Page_TenantOption_"];
export type Dashboard = components["schemas"]["DashboardResponse"];
export type Kpi = components["schemas"]["core__api__routers__dashboard__Kpi"];
export type RecentConversation = components["schemas"]["RecentConversation"];
// Resumen por agente (ADR-0171): KPIs del negocio, de cada agente y de su módulo.
export type ResumenPorAgente = components["schemas"]["ResumenPorAgente"];
export type AgenteResumen = components["schemas"]["AgenteResumen"];
export type ModuloResumen = components["schemas"]["ModuloOut"];
export type KpiResumen = components["schemas"]["KpiOut"];
export type DestinoResumen = components["schemas"]["DestinoOut"];
export type PuntoActividad = components["schemas"]["PuntoActividadOut"];
export type BillingSummary = components["schemas"]["BillingSummary"];
export type UsageMetric = components["schemas"]["UsageMetric"];

export type ConversationSummary = components["schemas"]["ConversationSummary"];
export type ConversationDetail = components["schemas"]["ConversationDetail"];
// ADR-0196/0197: campos de multimedia que llegan con devrochy/agent-core#780. Se declaran aquí
// hasta que el OpenAPI de develop los incluya; luego basta con regenerar `schema.d.ts`.
export type MessageItem = components["schemas"]["MessageItem"] & {
  media_type?: string | null;
  media_url?: string | null;
  media_transcription?: string | null;
};
export type MessagesSince = components["schemas"]["MessagesSince"];
export type ConversationConnection = components["schemas"]["ConversationConnection"];
export type ActiveEscalation = components["schemas"]["ActiveEscalation"];
export type ConversationNote = components["schemas"]["ConversationNote"];
export type ConversationPage = components["schemas"]["Page_ConversationSummary_"];

export type PluginSummary = components["schemas"]["PluginSummary"];
export type PluginConfigResponse = components["schemas"]["PluginConfigResponse"];
export type CaptarLeadsConfigResponse = components["schemas"]["CaptarLeadsConfigResponse"];
export type SubscriptionProviderSettings = components["schemas"]["SubscriptionProviderSettings"];

export type EscalationItem = components["schemas"]["EscalationItem"];
export type EscalationPage = components["schemas"]["Page_EscalationItem_"];
export type Order = components["schemas"]["OrderOut"];
/** Un pedido con el contacto del comprador de la tienda, que la lista no lleva (HU-TDA-07). */
export type OrderDetail = components["schemas"]["OrderDetailOut"];
export type LeadsResponse = components["schemas"]["LeadsResponse"];
export type LeadPerfil = components["schemas"]["LeadPerfilOut"];
export type LeadAgent = components["schemas"]["LeadAgentOut"];
export type LeadAgentData = components["schemas"]["LeadAgentData"];
export type LeadCampoPerfil = components["schemas"]["LeadCampoPerfil"];
export type LeadGeocodificacion = components["schemas"]["LeadGeocodificacion"];

export type LeadGeocodificacionInversa = components["schemas"]["LeadGeocodificacionInversa"];
export type LeadConnection = components["schemas"]["LeadConnection"];
export type LeadRow = components["schemas"]["LeadRow"] & {
  /** Conexiones por las que escribió el cliente; llega en el rediseño de Clientes. */
  conexiones?: LeadConnection[];
};
// Rediseño de Clientes (2026-11): alta manual e importación de leads. Se declaran aquí hasta que el OpenAPI de
// develop incluya las rutas nuevas; luego se regeneran con `npm run api:types`.
export type LeadCreado = { id: string; creado: boolean };
export type ImportacionLeads = {
  total: number;
  creados: number;
  actualizados: number;
  omitidos: number;
  errores: { fila: number; mensaje: string }[];
};
export type CostsResponse = components["schemas"]["CostsResponse"];
export type PlanResponse = components["schemas"]["PlanResponse"];

export type CollaboratorItem = components["schemas"]["CollaboratorItem"];
export type PackProfile = components["schemas"]["PackProfile"];
export type ConnectionItem = components["schemas"]["ConnectionItem"];
export type ConnectionsResponse = components["schemas"]["ConnectionsResponse"];
export type ConnectionsConsole = components["schemas"]["ConnectionsConsole"];
export type WawebState = components["schemas"]["WawebState"];
export type PlatformTenant = components["schemas"]["PlatformTenant"];
export type PlatformTenantPage = components["schemas"]["Page_PlatformTenant_"];
export type TenantCreated = components["schemas"]["TenantCreated"];
export type TenantOwnerInvitation = components["schemas"]["TenantOwnerInvitation"];
// Referencias retiradas en agentes y releases (HU-AOS-59): solo lectura.
export type RetiredReferencesReport = components["schemas"]["RetiredReferencesReport"];
export type RetiredReferenceRow = components["schemas"]["RetiredReferenceRow"];
export type RetiredAsideConnection = components["schemas"]["RetiredAsideConnection"];
export type RetiredReferencesOut = components["schemas"]["RetiredReferencesOut"];
export type AgentRetiredNotices = components["schemas"]["AgentRetiredNotices"];
export type RetiredNotice = components["schemas"]["RetiredNotice"];

export type SettingsResponse = components["schemas"]["SettingsResponse"];
export type WebChatSettings = components["schemas"]["WebChatSettings"];
export type IdentitySettings = components["schemas"]["IdentitySettings"];
// Catálogo de opciones de configuración (SPEC-37, ADR-0166). Alias con sufijo `Config`: el panel ya
// tiene tipos y componentes locales llamados `Opcion` y `Catalogo`.
export type CatalogoConfig = components["schemas"]["Catalogo"];
export type OpcionConfig = components["schemas"]["Opcion"];
export type ValorPosibleConfig = components["schemas"]["ValorPosible"];
// Asistente por preguntas de Configuración (HU-CFG-10/11, ADR-0182). El guion viaja en el catálogo.
export type GuionAsistente = components["schemas"]["Guion"];
export type PreguntaAsistente = components["schemas"]["Pregunta"];
export type RespuestaPosibleAsistente = components["schemas"]["RespuestaPosible"];
export type PropuestaAsistente = components["schemas"]["Propuesta"];
export type CambioAsistente = components["schemas"]["Cambio"];
export type OmitidoAsistente = components["schemas"]["Omitido"];
export type BajasSettings = components["schemas"]["BajasSettings"];
export type WawebPolitica = components["schemas"]["WaWebPolicySettings"];
export type BotPausedUpdate = components["schemas"]["BotPausedUpdate"];
export type BotPausedState = components["schemas"]["BotPausedState"];
export type BrainSettings = components["schemas"]["BrainSettings"];

// Multimedia entrante (SPEC-04, ADR-0151). Tipos locales hasta que el backend
// con los endpoints de media esté en `origin/develop` y se regenere el schema.
export type MediaCatalogModel = {
  id: string;
  label: string;
  /** 1–5, definida por capacidad; el panel la muestra como barras + palabra. */
  quality?: number;
  /** Identidad de la opción para el panel; no es el nombre del modelo. */
  tier?: string;
  /** Válido para configuraciones guardadas, pero no se ofrece como opción nueva. */
  legacy?: boolean;
  /** Se ofrece en el panel; un modelo vigente pero dominado puede quedar fuera. */
  offered?: boolean;
  /** Costo de referencia por minuto de audio o por imagen estimada. */
  cost_usd?: number;
  cost_unit?: "minute" | "image";
};
export type MediaCatalogProvider = {
  key: string;
  label: string;
  default_model: string;
  models: MediaCatalogModel[];
};
export type MediaAudioSettings = {
  enabled: boolean;
  provider: string;
  model: string;
  has_api_key: boolean;
  using_platform_key: boolean;
};
export type MediaVisionSettings = MediaAudioSettings & { mode: string };
export type MediaSettings = {
  audio: MediaAudioSettings;
  vision: MediaVisionSettings;
  catalog: { audio: MediaCatalogProvider[]; vision: MediaCatalogProvider[] };
};

// Plantillas por evento (HU-ARCH-13, ADR-0108).
export type MessageTemplatesSettings = components["schemas"]["MessageTemplatesSettings"];
export type EventTemplateEntry = components["schemas"]["EventTemplateEntry"];
export type TenantTemplateItem = components["schemas"]["TenantTemplateItem"];
export type MissingTemplates = components["schemas"]["MissingTemplates"];
export type ApprovedTemplate = components["schemas"]["ApprovedTemplate"];

// Plantillas con opciones que ejecutan una tool (SPEC-40, ADR-0172, HU-OPC-06).
export type OpcionesDefinicion = components["schemas"]["Definicion"];
export type OpcionesOpcion = components["schemas"]["OpcionDeLaPlantilla"];
export type OpcionesAccion = components["schemas"]["Accion"];
export type OpcionesAccionDelCatalogo = components["schemas"]["AccionDelCatalogoOut"];
export type OpcionesVariable = components["schemas"]["OpcionesVariableOut"];
export type OpcionesDirectasBandera = components["schemas"]["OpcionesDirectasBandera"];
export type AvisosPorCanalBandera = components["schemas"]["AvisosPorCanalBandera"];
export type OpcionesHallazgo = components["schemas"]["OpcionesHallazgoOut"];
export type OpcionesPlantillaResumen = components["schemas"]["OpcionesPlantillaResumen"];
export type OpcionesPlantilla = components["schemas"]["OpcionesPlantillaOut"];
export type OpcionesVersion = components["schemas"]["OpcionesVersionOut"];
export type OpcionesValidacion = components["schemas"]["OpcionesValidacionOut"];
export type OpcionesVistaPrevia = components["schemas"]["VistaPreviaOpcionesOut"];
export type OpcionesPublicada = components["schemas"]["OpcionesPublicadaOut"];
export type OpcionesPrueba = components["schemas"]["OpcionesPruebaOut"];
export type OpcionesMetaEstado = components["schemas"]["OpcionesMetaEstadoOut"];
export type OpcionesMetaResultado = components["schemas"]["OpcionesMetaOut"];
export type OpcionesMetaPedido = components["schemas"]["OpcionesMetaIn"];
// Probar una plantilla con opciones en el playground, sin Meta (SPEC-40, ADR-0172, pista B).
export type PlaygroundMensaje = components["schemas"]["PlaygroundMensajeOut"];
export type PlaygroundOpcionesResultado = components["schemas"]["PlaygroundOpcionesOut"];
export type PlaygroundToque = components["schemas"]["PlaygroundToqueOut"];
/** Conexión de `GET /admin/meta/health` (la que el diálogo de publicar en Meta ofrece). */
export type HealthConnectionMeta = components["schemas"]["HealthConnection"];

// Onboarding autoservicio (HU-SH-06, ADR-0124 de agent-core).
export type PrimerosPasos = components["schemas"]["PrimerosPasosResponse"];
export type PasoPrimerosPasos = components["schemas"]["PasoOut"];
export type AcceptInvitationResponse = components["schemas"]["AcceptInvitationResponse"];
export type InvitationItem = components["schemas"]["InvitationItem"];
export type PendingInvitations = components["schemas"]["PendingResponse"];

// Alta automática: interruptor, documentos legales y altas en revisión (HU-SH-07, ADR-0125 de agent-core).
export type VendedorAltas = components["schemas"]["VendedorAltas"];
export type DocumentoLegal = components["schemas"]["DocumentoLegalOut"];
export type AltaAutomatica = components["schemas"]["AltaOut"];
// Checklist de producción real (HU-CONN-07 de agent-core).
export type ReadinessItem = components["schemas"]["ReadinessItem"];
export type ConnectionProduction = components["schemas"]["ConnectionProduction"];
export type PlatformMetaApp = components["schemas"]["PlatformMetaApp"];

/** Búsqueda global (`GET /search`, ADR-0096): la usa la paleta de comandos (HU-DS-05). */
export type SearchResponse = components["schemas"]["SearchResponse"];
export type SearchSection = components["schemas"]["ResultadoSeccion"];
export type SearchItem = components["schemas"]["ItemBusqueda"];

// Centro de pruebas (SPEC-30, HU-QA-03/04)
export type QaCatalogo = components["schemas"]["QaCatalogo"];
export type QaItem = components["schemas"]["QaItem"];
export type QaPaso = components["schemas"]["QaPaso"];
export type QaProgreso = components["schemas"]["QaProgreso"];
export type QaEjecucion = components["schemas"]["QaEjecucion"];
export type QaResultadoPrueba = components["schemas"]["QaResultadoPrueba"];
export type QaAdjunto = components["schemas"]["QaAdjunto"];
export type QaEvento = components["schemas"]["QaEvento"];
export type QaCiclo = components["schemas"]["QaCiclo"];
export type QaConfig = components["schemas"]["QaConfig"];
export type QaEvolucion = components["schemas"]["QaEvolucion"];
export type QaVersionEvo = components["schemas"]["QaVersionEvo"];
export type QaSeccionEvo = components["schemas"]["QaSeccionEvo"];
export type QaAreaEvo = components["schemas"]["QaAreaEvo"];
export type QaSubseccionEvo = components["schemas"]["QaSubseccionEvo"];
export type QaTestersOut = components["schemas"]["QaTestersOut"];
export type QaTesterOut = components["schemas"]["QaTesterOut"];
export type QaTesterInvitado = components["schemas"]["QaTesterInvitado"];
export type QaMisDatos = components["schemas"]["QaMisDatos"];
export type QaDatos = components["schemas"]["QaDatos"];
export type QaDatosCuenta = components["schemas"]["QaDatosCuenta"];
export type QaDatosAgentOS = components["schemas"]["QaDatosAgentOS"];
export type QaEscenarios = components["schemas"]["QaEscenarios"];
export type QaEscenario = components["schemas"]["QaEscenario"];
export type QaEscenarioCreado = components["schemas"]["QaEscenarioCreado"];
export type QaEscenarioResultado = components["schemas"]["QaEscenarioResultado"];
export type AcceptTesterInvitationResponse = components["schemas"]["AcceptTesterInvitationResponse"];

// Mi agente y su data (HU-AOS-47)
export type AgentsOverview = components["schemas"]["AgentsOverview"];
export type AgentOverviewItem = components["schemas"]["AgentOverviewItem"];
export type AgentConversationPage = components["schemas"]["Page_AgentConversation_"];
export type AgentCustomerPage = components["schemas"]["Page_AgentCustomer_"];
export type AgentTaskPage = components["schemas"]["Page_AgentTask_"];
export type AgentRecordPage = components["schemas"]["Page_AgentRecordItem_"];
export type AgentUsage = components["schemas"]["AgentUsage"];

// Editor de agentes desde plantillas (HU-AOS-24).
export type AgentDetail = components["schemas"]["AgentDetail"];
export type AgentDraft = components["schemas"]["AgentDraft"];
export type Requirement = components["schemas"]["Requirement"];
export type RequirementPage = components["schemas"]["Page_Requirement_"];
/** Catálogo de tipos de agente (HU-AOS-94): el Coordinador y los tipos, cada uno con todo lo de la plantilla. */
export type AgentTypesOut = components["schemas"]["AgentTypesOut"];
export type AgentType = components["schemas"]["AgentType"];
/** La plantilla de un tipo: lo que traía `agent-templates` (retirada), sin lo que suma el manifiesto. */
export type AgentTemplate = Omit<AgentType, "mandatory_skills" | "transversal_skills" | "customer_data_operations" | "default_flow_sections">;
export type Superpower = components["schemas"]["Superpower"];
export type SuperpowerPage = components["schemas"]["Page_Superpower_"];
export type LlmModel = components["schemas"]["LlmModel"];
export type LlmModelCatalog = components["schemas"]["LlmModelCatalog"];
export type PublishTarget = components["schemas"]["PublishTarget"];
export type PublishTargetPage = components["schemas"]["Page_PublishTarget_"];
export type FromTemplateOut = components["schemas"]["FromTemplateOut"];
// Asistente de creación (HU-AOS-48/54, SPEC-39).
export type Question = components["schemas"]["Question"];
export type FromScriptOut = components["schemas"]["FromScriptOut"];
export type EditorPublishOut = components["schemas"]["EditorPublishOut"];

// Conocimiento del agente (HU-AOS-49, pack_knowledge).
export type KnowledgeDocument = components["schemas"]["DocumentoOut"];

// Datos de prueba por agente (HU-QA-10, solo en test).
export type EstadoDatosDePrueba = components["schemas"]["EstadoDatosDePrueba"];
export type LoteGenerado = components["schemas"]["LoteGenerado"];
export type DatosRetirados = components["schemas"]["DatosRetirados"];
// Importar datos existentes por agente (HU-QA-12, solo en test).
export type EstadoImportacion = components["schemas"]["EstadoImportacion"];
export type VistaPreviaImportacion = components["schemas"]["VistaPreviaImportacion"];
export type ImportacionHecha = components["schemas"]["ImportacionHecha"];
// Carga de datos al crear un agente (SPEC-45): lista de lo cargado, mapeo con IA, precarga y fotos.
export type RegistrosDePrueba = components["schemas"]["RegistrosDePrueba"];
export type RegistroDePrueba = components["schemas"]["RegistroDePrueba"];
export type PlantillaImportacion = components["schemas"]["PlantillaImportacionOut"];
export type MapeoPropuesto = components["schemas"]["MapeoPropuesto"];
export type FilaPrecarga = components["schemas"]["FilaPrecarga"];
export type CotizacionFotos = components["schemas"]["CotizacionFotos"];
export type FilaDeFoto = components["schemas"]["FilaDeFoto"];
/** Estado de los datos de prueba de un módulo (local hasta que `schema.d.ts` lo traiga de develop). */
export type EstadoDatosDePruebaModulo = {
  modulo: string;
  titulo: string;
  disponible: boolean;
  motivo: string | null;
  falta_descripcion: boolean;
  lote: EstadoDatosDePrueba["lote"];
};
/** Campo de un pack editable desde la ficha (ADR-0149). Local hasta que `schema.d.ts` lo traiga de develop. */
export type LeadEditable = {
  plugin_id: string;
  key: string;
  label: string;
  tipo: "opciones" | "texto" | "fecha" | "numero";
  options?: { value: string; label: string }[];
  max_length: number;
  value?: string | null;
};
export type LeadDetail = components["schemas"]["LeadDetail"] & { editables?: LeadEditable[] };
export type LeadFact = components["schemas"]["LeadFact"];
export type LeadFilter = components["schemas"]["LeadFilter"];
export type LeadNote = components["schemas"]["LeadNote"];
export type TimelineItem = components["schemas"]["TimelineItem"];
export type TimelineResponse = components["schemas"]["TimelineResponse"];

// Acciones sobre un segmento de Clientes y consentimiento (HU-CRM-06, ADR-0150).
export type ConexionDeEnvio = components["schemas"]["ConexionDeEnvioOut"];
export type PlantillaDeEnvio = components["schemas"]["PlantillaDeEnvio"];
export type VistaPreviaEnvio = components["schemas"]["VistaPreviaOut"];
export type EnvioSegmento = components["schemas"]["EnvioOut"];
export type Consentimiento = components["schemas"]["ConsentimientoOut"];

// Administración de suscripciones (SPEC-35, pack_subscriptions).
export type SuscripcionItem = components["schemas"]["SuscripcionItem"];
export type SuscripcionDetalle = components["schemas"]["SuscripcionDetalle"];
export type SuscripcionesPage = components["schemas"]["Page_SuscripcionItem_"];
export type CargoSuscripcion = components["schemas"]["CargoItem"];
export type CargosSuscripcionPage = components["schemas"]["Page_CargoItem_"];
export type ClienteConSuscripcion = components["schemas"]["ClienteConSuscripcion"];
export type ClientesConSuscripcionPage = components["schemas"]["Page_ClienteConSuscripcion_"];
export type MetricasSuscripciones = components["schemas"]["Metricas"];
export type HistorialSuscripcion = components["schemas"]["HistorialItem"];
export type AccionSuscripcionOut = components["schemas"]["AccionOut"];
export type ReenvioLinkOut = components["schemas"]["ReenvioOut"];
export type PagoRegistradoOut = components["schemas"]["PagoRegistradoOut"];
// Planes e inscripción (SPEC-43, HU-SUB-31).
export type PlanOut = components["schemas"]["PlanOut"];
export type PlanBody = components["schemas"]["PlanBody"];
// Promociones de plan (HU-SUB-34).
export type PromocionOut = components["schemas"]["PromocionOut"];
export type PromocionBody = components["schemas"]["PromocionBody"];
export type CanjeDePromocion = components["schemas"]["CanjeOut"];
export type CanjesDePromocionPage = components["schemas"]["Page_CanjeOut_"];
export type PagoConfirmadoOut = components["schemas"]["PagoConfirmadoOut"];
export type MinimoPagoEnLineaOut = components["schemas"]["MinimoPagoEnLineaOut"];
export type AvisoDeCargo = components["schemas"]["AvisoOut"];
export type CohorteSuscripciones = components["schemas"]["CohorteFila"];

// Colaboración entre agentes (HU-AOS-18/26).
export type Link = components["schemas"]["Link"];
export type Graph = components["schemas"]["Graph"];
export type GraphOut = components["schemas"]["GraphOut"];
export type RoutePreview = components["schemas"]["RoutePreview"];
export type AgentSummary = components["schemas"]["AgentSummary"];

// Centro de notificaciones (ADR-0167).
export type NotificacionItem = components["schemas"]["NotificationItem"];
export type NotificacionPagina = components["schemas"]["NotificationPage"];
export type NotificacionDestino = components["schemas"]["NotificationTarget"];
export type NotificacionPreferencias = components["schemas"]["NotificationPreferences"];

// Versiones de una conexión (HU-AOS-14/21/27).
export type ReleaseSummary = components["schemas"]["ReleaseSummary"];
export type ReleaseDiff = components["schemas"]["ReleaseDiff"];
export type Evaluation = components["schemas"]["Evaluation"];
export type EvaluationRequested = components["schemas"]["EvaluationRequested"];
// Prueba con una parte de los clientes (canary, HU-AOS-32).
export type CanaryState = components["schemas"]["CanaryState"];
export type CanaryLane = components["schemas"]["CanaryLane"];
export type CanarySignal = components["schemas"]["CanarySignal"];
export type CanaryIn = components["schemas"]["CanaryIn"];

// Tablero de fiabilidad (HU-AOS-29).
export type ReliabilityResponse = components["schemas"]["ReliabilityResponse"];
export type AgentReliability = components["schemas"]["AgentReliability"];
export type VerifierRejections = components["schemas"]["VerifierRejections"];
export type VerifierRejection = components["schemas"]["VerifierRejection"];
export type ReliabilityUsage = components["schemas"]["UsageResponse"];
export type ReliabilityEvalRuns = components["schemas"]["EvalRunsResponse"];

// Depurador del turno y «En curso» (HU-AOS-28).
export type TurnDetail = components["schemas"]["TurnDetail"];
export type TurnStep = components["schemas"]["TurnStep"];
export type TurnTaskEvent = components["schemas"]["TurnTaskEvent"];
export type InProgress = components["schemas"]["InProgress"];
export type InProgressTask = components["schemas"]["InProgressTask"];
export type InProgressMissing = components["schemas"]["InProgressMissing"];

/** Agenda del módulo de agendamiento (HU-CAL-08, ADR-0170). */
export type AgendaCalendario = components["schemas"]["CalendarOut"];
export type ListaDeAgendas = components["schemas"]["CalendarListOut"];

// Catálogo unificado de mensajes, de solo lectura (ADR-0178, pista D0).
export type CatalogoDeMensajes = components["schemas"]["CatalogoDeMensajesOut"];
export type MensajeDelCatalogo = components["schemas"]["MensajeDelCatalogo"];
export type FuenteDeMensaje = components["schemas"]["FuenteDeMensaje"];
export type MensajeOmitido = components["schemas"]["MensajeOmitido"];

// Gestión de crons de la plataforma (ADR-0183 de agent-core, solo master).
export type Cron = components["schemas"]["CronOut"];
export type CronEjecucion = components["schemas"]["CronRunOut"];
export type CronListado = components["schemas"]["CronList"];
export type CronResumen = components["schemas"]["CronSummary"];
export type CronEjecucionesPage = components["schemas"]["Page_CronRunOut_"];
// Bandeja de reportes de clientes para el equipo (SPEC-54, ADR-0213, HU-FB-06).
export type FeedbackBandeja = components["schemas"]["FeedbackBandeja"];
export type FeedbackBandejaItem = components["schemas"]["FeedbackBandejaItem"];
export type FeedbackReporteMaster = components["schemas"]["FeedbackReporteMaster"];
export type FeedbackAdjuntoMaster = components["schemas"]["FeedbackAdjuntoMaster"];
export type FeedbackPersona = components["schemas"]["FeedbackPersona"];
export type FeedbackAprobarIn = components["schemas"]["FeedbackAprobarIn"];
export type FeedbackRechazarIn = components["schemas"]["FeedbackRechazarIn"];

// ADR-0190 (HU-AOS-64/66): habilidades del agente y cuentas Wompi del negocio.
export type AgentSkill = components["schemas"]["AgentSkill"];
export type AgentSkillPage = components["schemas"]["Page_AgentSkill_"];
export type AgentAction = components["schemas"]["AgentAction"];
// Las habilidades que admite el tipo del agente, con sus acciones (HU-AOS-94/95).
export type AgentPosibles = components["schemas"]["AgentPosibles"];
export type AgentFlowOut = components["schemas"]["AgentFlowOut"];
export type AgentFlowOptionsOut = components["schemas"]["AgentFlowOptionsOut"];
export type AgentActionPage = components["schemas"]["Page_AgentAction_"];
export type PaymentAccount = components["schemas"]["PaymentAccount"];

// Automatizaciones del negocio (ADR-0200). Se declaran aquí hasta que el OpenAPI de develop
// las incluya; luego basta con regenerar `schema.d.ts`.
export type VentanaAutomatizacion = { desde: string; hasta: string; dias: number[] };
export type AccionAutomatizacion = "enable" | "disable" | "hora" | "ventana";
export type Automatizacion = {
  name: string;
  module: string;
  label: string;
  description: string;
  pack: string | null;
  sensitive: boolean;
  configurable: boolean;
  admite_hora_local: boolean;
  admite_ventana: boolean;
  parametros: string[];
  habilitada: boolean;
  hora_local: number | null;
  hora_local_por_defecto: number | null;
  hora_local_personalizada: boolean;
  ventana: VentanaAutomatizacion | null;
  next_run_at: string | null;
  last_run_at: string | null;
  last_status: "success" | "failed" | "skipped" | null;
  last_resumen: string | null;
  last_acciones: number | null;
  acciones: AccionAutomatizacion[];
  /** Ajuste donde se muestra: un pack, `captar_leads` o `plataforma` (HU-CFG-19). */
  ajuste?: string | null;
};
export type AutomatizacionesResumen = {
  total: number;
  habilitadas: number;
  apagadas: number;
  con_fallo: number;
};
export type AutomatizacionesResponse = {
  items: Automatizacion[];
  resumen: AutomatizacionesResumen;
};

// Historial y vista master de automatizaciones (ADR-0200).
export type CronNegocioEjecucion = components["schemas"]["CronNegocioRunOut"];
export type CronNegocioEjecucionesPage = components["schemas"]["Page_CronNegocioRunOut_"];
export type NegocioDeCron = components["schemas"]["CronNegocioResumenOut"];

// Pruebas del agente (SPEC-53, HU-AOS-101 a 105, ADR-0212).
export type EscenarioDePrueba = components["schemas"]["EscenarioDePrueba"];
export type EscenariosDePrueba = components["schemas"]["EscenariosDePrueba"];
export type EscenarioDePruebaIn = components["schemas"]["EscenarioDePruebaIn"];
export type EscenarioDePruebaPatch = components["schemas"]["EscenarioDePruebaPatch"];
export type EscenariosPropuestos = components["schemas"]["EscenariosPropuestos"];
export type PruebasEstimado = components["schemas"]["PruebasEstimadoOut"];
export type PruebasEstimadoDeK = components["schemas"]["PruebasEstimadoDeKOut"];
export type PruebasCorrida = components["schemas"]["PruebasCorridaOut"];
export type PruebasCorridaCancelada = components["schemas"]["PruebasCorridaCanceladaOut"];
export type PruebasInforme = components["schemas"]["PruebasInformeOut"];
export type PruebasEscenarioInforme = components["schemas"]["PruebasEscenarioInformeOut"];
export type PruebasIntento = components["schemas"]["PruebasIntentoOut"];
export type PruebasArreglo = components["schemas"]["PruebasArregloOut"];
export type PruebasArregloVista = components["schemas"]["PruebasArregloVistaOut"];
export type PruebasAplicado = components["schemas"]["PruebasAplicadoOut"];
export type PruebasCambio = components["schemas"]["PruebasCambioOut"];

// Reportes de clientes (SPEC-54, ADR-0213, HU-FB-05).
/* Chat de ayuda (SPEC-64, ADR-0240). */
export type AyudaInicio = components["schemas"]["AyudaInicio"];
export type AyudaRespuesta = components["schemas"]["AyudaRespuesta"];
export type AyudaConversacion = components["schemas"]["AyudaConversacion"];
export type AyudaCalificacion = components["schemas"]["AyudaCalificacion"];
export type AyudaConsultaRecibida = components["schemas"]["AyudaConsultaRecibida"];
export type AyudaConsultasRecibidas = components["schemas"]["AyudaConsultasRecibidas"];
export type AyudaResumen = components["schemas"]["AyudaResumen"];
export type FeedbackCatalogo = components["schemas"]["FeedbackCatalogo"];
export type FeedbackLimites = components["schemas"]["FeedbackLimites"];
export type FeedbackOpcion = components["schemas"]["FeedbackOpcion"];
export type FeedbackPagina = components["schemas"]["FeedbackPagina"];
export type FeedbackReporte = components["schemas"]["FeedbackReporte"];
export type FeedbackReporteResumen = components["schemas"]["FeedbackReporteResumen"];
export type FeedbackAdjunto = components["schemas"]["FeedbackAdjunto"];

// Programa de referidos (SPEC-55, ADR-0214, HU-REF-11): lo que ve el owner del negocio.
export type ReferidosMiCodigo = components["schemas"]["ReferidosMiCodigo"];
export type ReferidosPrograma = components["schemas"]["ReferidosPrograma"];
export type ReferidosRecompensa = components["schemas"]["ReferidosRecompensa"];
export type ReferidosPagina = components["schemas"]["ReferidosPagina"];
export type ReferidosReferido = components["schemas"]["ReferidosReferido"];
export type ReferidosResumen = components["schemas"]["ReferidosResumen"];

// Programa de referidos para el master (SPEC-55, HU-REF-04, HU-REF-09 y HU-REF-12).
export type ReferidosProgramaOut = components["schemas"]["ReferidosProgramaOut"];
export type ReferidosProgramaIn = components["schemas"]["ReferidosProgramaIn"];
export type ReferidosBandeja = components["schemas"]["ReferidosBandeja"];
export type ReferidoFila = components["schemas"]["ReferidoFila"];

/** Validaciones de un módulo que el dueño puede apagar (HU-CFG-14). */
export type ValidacionDeModulo = components["schemas"]["ValidacionItem"];
export type ValidacionesDeModulo = components["schemas"]["ValidacionesState"];
