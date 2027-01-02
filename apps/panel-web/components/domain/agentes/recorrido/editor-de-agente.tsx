"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

import {
  PasoFlujo,
  PasoIdentidad,
  PasoMemoria,
  PasoPublicar,
  PasoReglas,
  PasoSuperpoderes,
  PasoVoz,
} from "@/components/domain/agentes/recorrido/pasos";
import { AccionesDelAgente } from "@/components/domain/agentes/acciones-del-agente";
import { DatosDelAgente } from "@/components/domain/agentes/datos-del-agente";
import { PasoDatos, type Cargado } from "@/components/domain/agentes/paso-datos";
import { PasoLoCargado } from "@/components/domain/agentes/paso-lo-cargado";
import { AvisoDeReferenciasRetiradas } from "@/components/domain/aviso-de-referencias-retiradas";
import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { RecorridoDelAgente, type VistaPreviaDelPaso } from "@/components/domain/agentes/recorrido/recorrido-del-agente";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import type { PasoDeLaBarra } from "@/components/ui/barra-de-pasos";
import {
  PASOS,
  pasosConCambios,
  preguntaDelPaso,
  contenidoDesdeEstado,
  erroresDelPaso,
  erroresPorSuperpoder,
  estadoDesdeBorrador,
  pasoDelCampo,
  textoDeConexionPublicada,
  type AccionDelFlujo,
  type Contenido,
  type Errores,
  type EstadoDelEditor,
  type FlujoDelAgente,
  type NegocioDelEditor,
  type PasoId,
} from "@/lib/agentes-editor";
import { erroresPorAccion, erroresSueltosDeAcciones } from "@/lib/acciones-del-agente";
import { AvisoSinCanal } from "@/components/domain/agentes/aviso-sin-canal";
import { elegidasIniciales, esAsistentePersonal } from "@/lib/asistente-personal";
import {
  conCuantoPregunta,
  conMetodo,
  conNivel,
  cuerpoParaGuardar,
  estadoInicial,
  METODOS_ENTREGA,
  operacionesEnLaRuta,
  preguntaPorEntregas,
  restablecida,
  tipoDelAgente,
  type AgenteDatos,
  type CuantoPregunta,
  type EstadoDatos,
  type MetodoEntrega,
  type NivelDato,
} from "@/lib/datos-cliente";
import type { AvisoDatos } from "@/lib/aviso-datos";
import type {
  AgentDetail,
  AgentPosibles,
  AgentRetiredNotices,
  EditorPublishOut,
  RegistroDePrueba,
  LlmModelCatalog,
  PublishTarget,
  Requirement,
  Superpower,
} from "@/lib/api/types";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { usePendientes } from "@/lib/frases-pendientes";
import { habilidadLabel } from "@/lib/labels";
import { esLimiteDePlan } from "@/lib/plan-limite";
import { avisosDelBorrador, referenciasDelError } from "@/lib/referencias-retiradas";
import { toast } from "@/lib/toast-store";
import { useAction } from "@/lib/use-action";
import { FormasDePagoDelAgente } from "@/components/domain/agentes/formas-de-pago-del-agente";
import { HorarioDelAgenteEditable } from "@/components/domain/agentes/horario-del-agente";
import { ReglasDelAgenteEditable } from "@/components/domain/agentes/reglas-del-agente";
import { ToolsHttpDelAgenteEditable } from "@/components/domain/agentes/tools-http-del-agente";
import { CelularDeVistaPrevia } from "@/components/domain/agentes/recorrido/celular-de-vista-previa";
import { OpcionesAvanzadas } from "@/components/domain/agentes/recorrido/opciones-avanzadas";
import { LineaDelHorario, preguntasDeHabilidades } from "@/components/domain/agentes/recorrido/preguntas-de-habilidades";
import { AjustesDeDatos, avanzadasDeDatos, LineaDelAviso, preguntasDeDatos } from "@/components/domain/agentes/recorrido/preguntas-de-datos";
import { useDatosParaProbar } from "@/components/domain/agentes/recorrido/preguntas-de-datos-para-probar";
import { LO_DEL_TIPO, tipoDeDatosDe } from "@/lib/carga-de-prueba";
import { faltanEn, ListaDePreguntas, textoDeFaltan } from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { ResumenDeEstaciones } from "@/components/domain/agentes/recorrido/resumen-de-estaciones";
import type { EstacionDeLaRuta } from "@/lib/ruta-de-lanzamiento";
import { TIPOS_DE_NEGOCIO } from "@/lib/onboarding";
import { MarcoDeBienvenida } from "@/components/domain/agentes/recorrido/marco-de-bienvenida";
import { ChatDelCelular, SIN_ENVIAR_NADA } from "@/components/domain/agentes/recorrido/chat-del-celular";
import {
  AVANZADAS_DE_REVISAR,
  avisoDeLaPrueba,
  frasesDeLaUltimaPrueba,
  LineaDelNivelDeIa,
  nombreDeLaConexion,
  preguntasDeRevisar,
} from "@/components/domain/agentes/recorrido/preguntas-de-revisar";
import { mensajesContestados, useChatDePrueba } from "@/lib/use-chat-de-prueba";
import { PanelDeAjuste, cargarAjuste, type Ajuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import { negocioDesdeIdentidad } from "@/lib/agentes-editor";
import { PendientesAntesDePublicar } from "@/components/domain/agentes/recorrido/pendientes-antes-de-publicar";
import { pendientesAntesDePublicar, textoDeObligatorios } from "@/lib/pendientes-antes-de-publicar";
import type { NivelIa } from "@/lib/nivel-ia";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import type { ReglasDelAgente, ToolsHttpDelAgente } from "@/lib/reglas-y-tools-del-agente";
import { automaticosAlCrear, automaticosDe, conAutomaticos, esOpcional } from "@/lib/superpoderes-automaticos";
import { formasDesde, guardarSeleccion, idsDeLasElegidas, sePuedeEncender, type FormasDePago, type Metodo } from "@/lib/formas-de-pago";
import {
  bajadaDeCobros,
  elegidasDe,
  formasCambiaron,
  type FormasElegidas,
} from "@/lib/habilidades-de-la-ruta";
import { componerGuion, conversacionDelGuion, estadosDeBloques, guionSugerido, mismoGuion } from "@/lib/guion-reglas";
import {
  conversacionDeHabilidad,
  conversacionDeVoz,
  respuestaDePrueba,
  saludoDePrueba,
  sugerenciasPorEstacion,
  tipoDeChatDe,
} from "@/lib/vista-previa";
import { quoted, joinList, localized, t as i18nT, tr } from "@/lib/i18n";

/**
 * Las estaciones que siguen a la primera en Nuevo agente y en la bienvenida (SPEC-49, HU-UX-25, HU-AOS-86): Cobros,
 * Datos del cliente, Datos para probar y Revisar y publicar. La primera («Tipo» o «Tu negocio») vive en su propia
 * página. Una estación sin nada que decidir para este agente no se muestra (dueño, 2026-12-22): ver `deLaRuta`. Lo
 * demás (voz, frases, acciones, flujo) queda para Personalizar.
 */
const PASOS_DE_LA_RUTA: PasoId[] = ["habilidades", "datos-cliente", "conocimiento", "probar"];
/** Los nombres de las estaciones de la ruta de lanzamiento (`ESTACIONES_DE_NUEVO_AGENTE`). */
const EN_LA_RUTA: Partial<Record<PasoId, { titulo: string; corto: string }>> = localized(() => ({
  habilidades: { titulo: i18nT("Collections||cobros"), corto: i18nT("Collections||cobros") },
  "datos-cliente": { titulo: i18nT("Customer details"), corto: i18nT("Customer details") },
  conocimiento: { titulo: i18nT("Test data"), corto: i18nT("Test data") },
  probar: { titulo: i18nT("Review and publish"), corto: i18nT("Review and publish") },
}));
/** La estación de la ruta de cada paso de la creación (para el chat simulado del celular). */
const ESTACION_DEL_PASO: Partial<Record<PasoId, EstacionDeLaRuta>> = {
  habilidades: "habilidades",
  "datos-cliente": "datos-cliente",
  conocimiento: "datos-probar",
  probar: "revisar",
};
/** La pregunta de cada estación en la ruta (las demás, la de `PASOS`). */
const PREGUNTA_EN_LA_RUTA: Partial<Record<PasoId, string>> = localized(() => ({
  habilidades: i18nT("How does {nombre} charge?"),
  "datos-cliente": i18nT("What details does {nombre} ask for?"),
  // «¿Con qué servicios probamos a Tomás?» (tablero `E4-M-nuevo`): `{lo}` va por tipo.
  conocimiento: i18nT("What {lo} should we test {nombre} with?"),
  probar: i18nT("Review and publish {nombre}"),
}));
/** Debajo de la pregunta de la estación 5, en los dos recorridos (tablero `E5S`). */
const BAJADA_DE_REVISAR = () => i18nT("Review, test it once, and choose where it serves.");
/** La pregunta de cada estación en la bienvenida (tableros `rb2`–`rb5`); «Datos para probar» va por tipo. */
const PREGUNTA_EN_LA_BIENVENIDA: Partial<Record<PasoId, string>> = localized(() => ({
  habilidades: i18nT("How does {nombre} charge?"),
  "datos-cliente": i18nT("What details does {nombre} ask for?"),
  probar: i18nT("Review and publish {nombre}"),
}));
const DATOS_PARA_PROBAR: Partial<Record<string, string>> = localized(() => ({
  ventas: i18nT("Give {nombre} something to sell"),
  agenda: i18nT("What appointments does {nombre} book?"),
}));
/** Debajo de la pregunta, en la bienvenida. */
const BAJADA_EN_LA_BIENVENIDA: Partial<Record<PasoId, string>> = localized(() => ({
  "datos-cliente": i18nT("What it asks each customer in order to help them. It comes with just what's needed."),
  conocimiento: i18nT("Sample data to test how it replies in the chat. You can continue without loading anything."),
  probar: BAJADA_DE_REVISAR(),
}));
const PASO_UNO_DE_LA_CREACION = localized(() => ({ id: "tipo", titulo: i18nT("Type"), corto: i18nT("Type") }));

/** Id de la lista de frases prohibidas (la del paso Identidad), el mismo que usa `pasos.tsx`. */
const ID_PROHIBIDAS = "agente-prohibidas";

type Respuesta = {
  error?: string;
  code?: string;
  fields?: Record<string, string>;
  /** El 422 `invalid_spec` trae aquí `retired_references` (HU-AOS-59). */
  details?: Record<string, unknown>;
};

/**
 * La bienvenida (HU-UX-25) usa el editor para sus estaciones 2 a 5, a pantalla completa con el celular a la
 * derecha. La 1 («Tu negocio») escribe en el negocio y vive en `/bienvenida`: aquí se ve hecha en la ruta y
 * volver a ella lo decide `volverA`.
 */
export type BienvenidaDelEditor = {
  /** La estación del negocio, para la ruta de 5 (id propio, distinto de los del editor). */
  pasosDelNegocio: PasoDeLaBarra[];
  /** Vuelve a la estación del negocio (1). */
  volverA: (numero: number) => void;
  /** Guarda en el recorrido la estación (1 a 5) a la que se llega. */
  avanzar: (numero: number) => void;
  /** «Seguir después», con el nombre del agente y cómo guardar lo de la estación antes de salir. */
  seguirDespues: (opciones: { nombre: string; guardar: () => Promise<boolean> }) => ReactNode;
  /** Vuelve a dejar el agente listo antes de «Pruébalo», con lo último configurado. Devuelve el error, si hubo. */
  prepararPrueba: () => Promise<string | null>;
  /** La conexión de pruebas donde quedó listo (`dejar-listo`): la última prueba va por ahí. `null` si aún no hay. */
  conexionDePrueba: string | null;
  /** El agente contestó en la última prueba: el recorrido lo recuerda y deja terminar. */
  onRespuesta: () => void;
  /** Ya le escribió a su agente: se puede terminar. */
  probado: boolean;
  /** Deja el agente listo con lo último y da por terminado el recorrido. */
  terminar: () => Promise<void>;
  terminando: boolean;
};

/** Lo que la API no mide como pendiente: aquí no se afirma que ya puede atender, se dice de dónde saca lo que ofrece. */
const DE_DONDE_SALE: Partial<Record<string, string>> = localized(() => ({
  suscripciones: i18nT("Offers the plans you have in Subscriptions › Plans. Check that they're created."),
  inmobiliaria: i18nT("Offers the properties you have in Real estate › Inventory. Check that they're loaded."),
}));

/**
 * Editor de un agente especialista con el recorrido común (HU-AOS-78, SPEC-47): los nueve pasos de
 * Personalizar (con «Datos del cliente», HU-AOS-85), libres, con el teléfono de la vista previa. Cambiar
 * de paso no guarda: «Guardar cambios» guarda todo lo cambiado sin publicar (también los datos del
 * cliente), y «Publicar versión» valida los nueve pasos, publica en las conexiones elegidas (D-35) y deja la versión lista para activar.
 * «Proveedor y modelo» ya no es un paso: el agente usa el modelo del negocio (HU-AOS-79).
 *
 * Con `modo="crear"` (HU-AOS-77) es la continuación de Nuevo agente: los pasos van en orden y
 * «Siguiente» valida y guarda el paso antes de avanzar; no hay «Guardar cambios» aparte.
 */
export function EditorDeAgente({
  agente,
  superpoderes,
  modelos,
  destinos,
  destinosError,
  puedeActivar,
  requisitos = [],
  pasoInicial = "identidad",
  avisosRetirados = null,
  nombresDeHabilidades = {},
  gruposDeAcciones = {},
  posibles = null,
  datosCliente = null,
  datosClienteError,
  puedeEditarDatos = true,
  avisoDeDatos: avisoInicial = null,
  formasDePago = null,
  errorDeFormasDePago = false,
  semillaDelFlujo = null,
  horarioDelAgente: horarioInicial = null,
  reglasDelAgente = null,
  toolsHttpDelAgente = null,
  flujoInicial = { sections: [] },
  flujoSeeded = false,
  accionesDelFlujo = [],
  negocio: negocioInicial = { nombre: "", voz: null, resumenDeVoz: null, horario: null, motivos: null },
  modeloEfectivo = null,
  incluyeAvanzado = null,
  puedeEditar = true,
  modo = "editar",
  bienvenida,
}: {
  agente: AgentDetail;
  superpoderes: Superpower[];
  modelos: LlmModelCatalog;
  destinos: PublishTarget[];
  destinosError: string | null;
  puedeActivar: boolean;
  /** Lo que falta configurar para este enfoque (aviso, no bloquea). */
  requisitos?: Requirement[];
  /** Paso con el que abre (el asistente de creación entra directo a publicar, HU-AOS-54). */
  pasoInicial?: PasoId;
  /** Lo que el agente nombra y ya no existe (HU-AOS-59): solo avisa, en palabras simples. */
  avisosRetirados?: AgentRetiredNotices | null;
  /** Nombre legible del pack de cada superpoder (`Superpower.skill`), para «De la habilidad …» (HU-UX-09). */
  nombresDeHabilidades?: Record<string, string>;
  /** Grupo de cada acción según la API (ADR-0190); sin respuesta se agrupan por su nombre. */
  gruposDeAcciones?: Record<string, string>;
  /** Las habilidades de su tipo con sus acciones (HU-AOS-95); `null` si no se pudieron leer. */
  posibles?: AgentPosibles | null;
  /** Política de datos de ESTE agente (HU-CRM-28): `null` si no se pudo cargar. */
  datosCliente?: AgenteDatos | null;
  datosClienteError?: string;
  /** Quien puede escribir la configuración del negocio (la política de datos la exige). */
  puedeEditarDatos?: boolean;
  /** El aviso de tratamiento de datos del negocio (HU-CRM-16), para «Opciones avanzadas» de la estación 3; `null` si no se pudo leer. */
  avisoDeDatos?: AvisoDatos | null;
  /** Formas de pago del agente (SPEC-48, HU-COM-21); `null` si el agente no tiene Comercio. */
  formasDePago?: FormasDePago | null;
  /** El agente es de Ventas pero sus formas de pago no cargaron: la estación «Cobros» lo dice en vez de desaparecer. */
  errorDeFormasDePago?: boolean;
  /** Semilla del flujo de sus habilidades, para «Restaurar guion sugerido» (HU-COM-25). */
  semillaDelFlujo?: FlujoDelAgente | null;
  /** Horario propio del agente (HU-AOS-82); `null` si no se pudo leer. */
  horarioDelAgente?: HorarioDelAgente | null;
  /** Reglas de respuesta del agente (HU-AOS-97); `null` si no se pudieron leer (no se muestra la sección). */
  reglasDelAgente?: ReglasDelAgente | null;
  /** Tools HTTP del agente con los secretos del negocio (HU-AOS-97); `null` si no se pudieron leer. */
  toolsHttpDelAgente?: ToolsHttpDelAgente | null;
  /** Flujo del agente (ADR-0195, HU-AOS-76); si la API no responde, se abre vacío. */
  flujoInicial?: FlujoDelAgente;
  flujoSeeded?: boolean;
  accionesDelFlujo?: AccionDelFlujo[];
  negocio?: NegocioDelEditor;
  /** El modelo con el que atenderá (HU-AOS-79), solo para mostrarlo en Publicar. */
  modeloEfectivo?: { nombre: string; origen: "negocio" | "agente" } | null;
  /** ¿El plan incluye el nivel de IA Avanzado? `null` si no se pudo leer (estación 5, «Opciones avanzadas»). */
  incluyeAvanzado?: boolean | null;
  /** Sin permiso de escritura: se ve todo, sin guardar ni publicar. */
  puedeEditar?: boolean;
  /** `crear`: continuación de Nuevo agente (pasos en orden, «Siguiente» guarda). `bienvenida`: estaciones 2 a 5 del primer uso. */
  modo?: "crear" | "editar" | "bienvenida";
  bienvenida?: BienvenidaDelEditor;
}) {
  // Crear y la bienvenida van en orden y «Siguiente» guarda; la bienvenida además vive fuera del shell.
  const creando = modo !== "editar";
  const enBienvenida = modo === "bienvenida" && bienvenida !== undefined;
  // HU-AOS-81: «crear» es la creación rápida de 4 pasos; la edición sigue libre con los 8.
  const creacionRapida = modo === "crear";
  // Las estaciones de la ruta de lanzamiento: Nuevo agente y la bienvenida (SPEC-49) tienen las mismas cuatro.
  const comoCreacionRapida = creacionRapida || enBienvenida;
  const [preparando, setPreparando] = useState(false);
  const [errorDeBienvenida, setErrorDeBienvenida] = useState<string | null>(null);
  const confirm = useConfirm();
  // Al crear, avanzar de estación (o ver «ya está atendiendo») ya dice que se guardó: sin un toast por cada guardado.
  const guardarAccion = useAction({ refresh: false, exitoSilencioso: comoCreacionRapida });
  const publicarAccion = useAction({ refresh: false, exitoSilencioso: comoCreacionRapida });
  const activarAccion = useAction();
  const datosAccion = useAction({ refresh: false, exitoSilencioso: comoCreacionRapida });
  const formasAccion = useAction({ refresh: false, exitoSilencioso: comoCreacionRapida });
  const chatWebAccion = useAction({ refresh: false });

  const [base, setBase] = useState<Contenido>(agente.draft.content);
  const [lock, setLock] = useState(agente.draft.lock_version);
  const [guardado, setGuardado] = useState(() => estadoDesdeBorrador(agente, agente.draft.content, superpoderes, flujoInicial));
  const [estado, setEstado] = useState<EstadoDelEditor>(guardado);
  const router = useRouter();
  const [pasoElegido, setPaso] = useState<PasoId>(() => {
    // La creación rápida y la bienvenida arrancan en uno de sus pasos aunque el enlace traiga otro
    // (un enlace viejo a «Publicar» o «Flujo» cae en el más cercano).
    if (modo === "editar" || PASOS_DE_LA_RUTA.includes(pasoInicial)) return pasoInicial;
    return pasoInicial === "publicar" ? "probar" : PASOS_DE_LA_RUTA[0];
  });
  const [vioDatosParaProbar, setVioDatosParaProbar] = useState(pasoInicial === "conocimiento");
  const [frasePrueba, setFrasePrueba] = useState<string | null>(null);
  const [pruebaDeDatosId, setPruebaDeDatosId] = useState<string | null>(null);
  // Datos cargados en «Conocimiento y datos» (SPEC-45): null = nada en esta visita.
  const [cargado, setCargado] = useState<Cargado | null>(null);
  const [cargados, setCargados] = useState<RegistroDePrueba[]>([]);
  // Estación 4 de la ruta (HU-UX-30): la carga guiada lleva su estado y lo conserva al ir y volver.
  // Se pide desde el principio: así se sabe si la estación aplica y qué tenía cargado un agente que se retoma.
  const tipoDeDatos = tipoDeDatosDe(agente.key, tipoDelAgente(agente.key, datosCliente));
  const personal = esAsistentePersonal(agente.key);
  const cargaGuiada = useDatosParaProbar({
    agenteId: agente.id,
    tipo: tipoDeDatos,
    activo: comoCreacionRapida && !personal,
    sinEnlaces: enBienvenida,
    onCargados: setCargados,
  });
  const aplica: Partial<Record<PasoId, boolean>> = {
    habilidades: formasDePago !== null || errorDeFormasDePago || superpoderes.some((p) => esOpcional(p.id)),
    // Sin la política (no cargó) la estación se queda, para decirlo.
    "datos-cliente": datosCliente === null || datosCliente.acciones.length > 0,
    // Si lo único posible es «Lo hago después», no hay nada que decidir. Una vez vista no se quita: el número de paso
    // retrocedería al salir de ella.
    conocimiento: !personal && (cargaGuiada.hayQueElegir || vioDatosParaProbar),
  };
  const deLaRuta = PASOS_DE_LA_RUTA.filter((p) => aplica[p] ?? true);
  // El paso guardado o del enlace puede ser de una estación que este agente no tiene: se sigue en la próxima.
  const paso =
    comoCreacionRapida && !deLaRuta.includes(pasoElegido)
      ? (PASOS_DE_LA_RUTA.slice(PASOS_DE_LA_RUTA.indexOf(pasoElegido)).find((p) => deLaRuta.includes(p)) ?? "probar")
      : pasoElegido;
  // Si el flujo que se ve es la semilla, se persiste en el primer guardado (aunque no se edite).
  const [flujoPersistido, setFlujoPersistido] = useState(!flujoSeeded);
  // SPEC-48, HU-COM-25: las formas de pago vigentes deciden los bloques de pago del guion.
  const [formas, setFormas] = useState(formasDePago);
  // Lo que un ajuste del panel lateral (HU-UX-34, parte 2) puede cambiar: se vuelve a leer al cerrarlo.
  const [negocio, setNegocio] = useState(negocioInicial);
  const [avisoDeDatos, setAvisoDeDatos] = useState(avisoInicial);
  const [horarioDelAgente, setHorarioDelAgente] = useState(horarioInicial);
  const [nivelIa, setNivelIa] = useState<NivelIa>(agente.nivel_ia ?? "estandar");
  const [ajuste, setAjuste] = useState<Ajuste | null>(null);
  // Estación 2 de la ruta (HU-UX-28): las formas elegidas se guardan al seguir, sin botón propio.
  const [formasElegidas, setFormasElegidas] = useState<FormasElegidas>(() => (formasDePago ? elegidasDe(formasDePago) : {}));
  const [errorDeFormas, setErrorDeFormas] = useState<string | null>(null);
  // La pregunta abierta de la estación 2: al volver a ella desde otra estación, llega todo respondido.
  const [abiertaDeHabilidades, setAbiertaDeHabilidades] = useState(() => (paso === "habilidades" ? 0 : 99));
  const [errores, setErrores] = useState<Errores>({});
  const [limite, setLimite] = useState<string | null>(null);
  // HU-PERS-09: un asistente personal solo se publica en una conexión restringida.
  // Al crear (HU-AOS-86) «Dónde atiende» llega con lo recomendado: si nada viene marcado, la primera que sirve.
  const [elegidas, setElegidas] = useState<string[]>(() => elegidasIniciales(destinos, modo === "crear" ? "crear" : "editar", personal));
  // Un chat web recién encendido llega en `destinos` tras refrescar: queda elegido sin pedir otro toque.
  const conocidas = useRef(new Set(destinos.map((d) => d.connection_id)));
  useEffect(() => {
    const nuevas = destinos.filter((d) => !conocidas.current.has(d.connection_id));
    if (nuevas.length === 0) return;
    for (const d of nuevas) conocidas.current.add(d.connection_id);
    const web = nuevas.filter((d) => d.channel === "web" && d.covers_skills).map((d) => d.connection_id);
    if (web.length > 0) setElegidas((e) => [...new Set([...e, ...web])]);
  }, [destinos]);
  async function encenderChatWeb() {
    await chatWebAccion.run(async () => {
      const res = await fetch("/api/settings/web-chat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: true, allowed_origins: [] }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!res.ok) {
        return { ok: false, status: res.status, error: json.error ?? i18nT("Couldn't turn on the web chat."), code: json.code };
      }
      router.refresh();
      return { ok: true, success: i18nT("Web chat turned on.") };
    });
  }
  const [notas, setNotas] = useState("");
  const [publicado, setPublicado] = useState<EditorPublishOut | null>(null);
  const [activadas, setActivadas] = useState<Set<string>>(new Set());
  const [retiradas, setRetiradas] = useState<AgentRetiredNotices | null>(avisosRetirados);
  const pendientes = usePendientes();
  // Avisos de texto escrito y no agregado en una lista, por id de la lista.
  const [avisos, setAvisos] = useState<Record<string, string>>({});
  const [datos, setDatos] = useState<EstadoDatos>(() => (datosCliente ? estadoInicial(datosCliente) : {}));
  const [datosGuardado, setDatosGuardado] = useState<EstadoDatos>(datos);
  // HU-UX-34: en agentes nuevos (ruta de creación) «Recuerda» arranca en Sí; lo guardado sigue siendo lo que dice la API.
  const herramientasDeLaApi = datosCliente?.herramientas_del_agente ?? false;
  const [herramientas, setHerramientas] = useState(comoCreacionRapida ? true : herramientasDeLaApi);
  // El «Sí» de fábrica no es un cambio de la persona: no se avisa por él al salir.
  const [herramientasTocadas, setHerramientasTocadas] = useState(false);
  const [herramientasGuardado, setHerramientasGuardado] = useState(herramientasDeLaApi);
  const [metodos, setMetodos] = useState<MetodoEntrega[]>(
    () => datosCliente?.metodos_entrega ?? METODOS_ENTREGA.map((m) => m.id),
  );
  const [metodosGuardado, setMetodosGuardado] = useState<MetodoEntrega[]>(metodos);
  // Estación 3 de la ruta (HU-UX-29): la pregunta abierta; `null` = aún no se llegó a la estación.
  const [abiertaDeDatos, setAbiertaDeDatos] = useState<number | null>(() => (paso === "datos-cliente" ? 0 : null));
  // Estación 5 de la ruta (HU-UX-31): la pregunta abierta, el aviso del celular y cómo quedó al publicar en Nuevo agente.
  const [abiertaDeRevisar, setAbiertaDeRevisar] = useState(0);
  const [avisoCerrado, setAvisoCerrado] = useState(false);
  const [alPublicar, setAlPublicar] = useState<{ atiende: boolean; texto: string } | null>(null);
  // La última prueba, de verdad (D-SPEC-52-7): el borrador en Nuevo agente, la conexión de pruebas en la bienvenida.
  // Una sola conversación aunque el celular se pinte dos veces (columna y panel lateral).
  const conexionDePrueba = enBienvenida ? bienvenida.conexionDePrueba : null;
  const prueba = useChatDePrueba({
    agenteId: creacionRapida ? agente.id : undefined,
    conexionId: conexionDePrueba ?? undefined,
    activo: comoCreacionRapida && paso === "probar" && (creacionRapida || Boolean(conexionDePrueba)),
    alRecibirRespuesta: () => bienvenida?.onRespuesta(),
  });

  const minFrases = modelos.min_phrases;
  const cambios = JSON.stringify(estado) !== JSON.stringify(guardado);
  const datosSinGuardar =
    JSON.stringify(datos) !== JSON.stringify(datosGuardado) ||
    ((!comoCreacionRapida || herramientasTocadas) && herramientas !== herramientasGuardado) ||
    JSON.stringify(metodos) !== JSON.stringify(metodosGuardado);
  useAvisarCambios("datos-cliente-agente", datosSinGuardar);
  useAvisarCambios("editor-de-agente", cambios);
  // Fase 3: los superpoderes de pago y «Tomar un pedido» los activa el sistema según lo que el agente cobra.
  // Al crear siguen lo marcado en «¿Cómo te pagan?», aunque aún no se haya guardado.
  const automaticos = useMemo(
    () =>
      comoCreacionRapida
        ? automaticosAlCrear(superpoderes, formas, formasElegidas, guardado.superpoderes)
        : automaticosDe(superpoderes, formas),
    [comoCreacionRapida, superpoderes, formas, formasElegidas, guardado],
  );
  const contenido = useMemo(
    () => contenidoDesdeEstado(base, conAutomaticos(estado, automaticos), superpoderes),
    [base, estado, superpoderes, automaticos],
  );
  // Lo retirado que está en el borrador se señala junto al superpoder (los índices `procedures[i]` son los del
  // contenido guardado, igual que los errores de la API); lo de versiones publicadas va solo en el aviso.
  const avisosDeBorrador = useMemo(() => avisosDelBorrador(retiradas?.notices ?? []), [retiradas]);
  const avisoPorPoder = useMemo(() => erroresPorSuperpoder(avisosDeBorrador, base), [avisosDeBorrador, base]);
  const porPoder = useMemo(
    () => ({ ...avisoPorPoder, ...erroresPorSuperpoder(errores, contenido) }),
    [avisoPorPoder, errores, contenido],
  );
  // Igual con las acciones (`tools[i]`): los avisos con el índice guardado, los errores con el del contenido.
  const porAccion = useMemo(
    () => ({ ...erroresPorAccion(avisosDeBorrador, base), ...erroresPorAccion(errores, contenido) }),
    [avisosDeBorrador, errores, base, contenido],
  );
  const erroresDeLasAcciones = useMemo(
    () => [...new Set([...erroresSueltosDeAcciones(avisosDeBorrador, base), ...erroresSueltosDeAcciones(errores, contenido)])],
    [avisosDeBorrador, errores, base, contenido],
  );
  // Lo de `tools` se muestra en Acciones; Superpoderes se queda con el resto.
  const sinAcciones = (campos: Errores) => Object.fromEntries(Object.entries(campos).filter(([campo]) => !campo.startsWith("tools")));

  function cambiar(cambio: Partial<EstadoDelEditor>) {
    setEstado((actual) => ({ ...actual, ...cambio }));
    setAvisos({});
  }

  /** Guarda la política de datos del agente si cambió. `true` = se puede continuar. */
  async function guardarDatos(herramientasNuevas: boolean = herramientas): Promise<boolean> {
    if (!datosCliente) return true;
    const sucio =
      JSON.stringify(datos) !== JSON.stringify(datosGuardado) ||
      herramientasNuevas !== herramientasGuardado ||
      JSON.stringify(metodos) !== JSON.stringify(metodosGuardado);
    if (!sucio) return true;
    const ok = await datosAccion.run(async () => {
      const res = await fetch(`/api/agent-editor/${agente.id}/customer-data`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...cuerpoParaGuardar(datosCliente, datos),
          herramientas_del_agente: herramientasNuevas,
          // En la ruta se pueden desmarcar las dos entregas; al salir con «Seguir después» se guardan las de antes.
          metodos_entrega: metodos.length > 0 ? metodos : metodosGuardado,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: unknown };
      if (!res.ok) {
        const texto = typeof json.error === "string" ? json.error : undefined;
        return { ok: false, status: res.status, error: texto ?? i18nT("Couldn't save the customer details.") };
      }
      return { ok: true, success: i18nT("Customer details saved.") };
    });
    if (ok) {
      setDatosGuardado(datos);
      setHerramientasGuardado(herramientasNuevas);
      if (metodos.length > 0) setMetodosGuardado(metodos);
    }
    return ok;
  }

  /** Como los niveles y los métodos, queda «con cambios» hasta guardar (HU-AOS-85: un solo guardado). */
  function cambiarHerramientas(activo: boolean) {
    setHerramientas(activo);
    setHerramientasTocadas(true);
  }

  /** En la ruta (HU-UX-29) se pueden desmarcar todas: la pregunta no deja seguir sin una. En Personalizar, la última no se apaga. */
  function cambiarMetodo(metodo: MetodoEntrega, activo: boolean) {
    setMetodos((actual) => conMetodo(actual, metodo, activo, comoCreacionRapida));
  }

  function cambiarNivel(accionId: string, clave: string, nivel: NivelDato) {
    if (!datosCliente) return;
    setDatos((actual) => conNivel(datosCliente, actual, accionId, clave, nivel));
  }

  function restablecerAccion(accionId: string) {
    if (!datosCliente) return;
    setDatos((actual) => restablecida(datosCliente, actual, accionId));
  }

  function elegirCuantoPregunta(nivel: CuantoPregunta) {
    if (!datosCliente) return;
    setDatos((actual) => conCuantoPregunta(datosCliente, actual, nivel));
  }

  function validar(id: PasoId, actual: EstadoDelEditor = estado): Errores {
    return erroresDelPaso(id, conAutomaticos(actual, automaticos), superpoderes, {
      minFrases,
      conexiones: elegidas,
      ...(datosCliente ? { metodosDeEntrega: metodos } : {}),
    });
  }

  /**
   * Suma a su lista el texto escrito y no agregado (frases prohibidas y frases de superpoderes) y
   * devuelve el estado completo; es el que hay que validar y guardar, porque `estado` aún no lo trae.
   * Si alguna frase no cabe (muy corta o lista llena) avisa junto al campo y devuelve null.
   */
  function plegarPendientes(): EstadoDelEditor | null {
    const dePoder = (id: string) => /^poder-(.+)-frase$/.exec(id)?.[1];
    const pendiente = pendientes.completar((id) => {
      if (id === ID_PROHIBIDAS) return estado.frasesProhibidas;
      const poder = dePoder(id);
      return poder ? estado.superpoderes[poder]?.frases : undefined;
    });
    setAvisos(pendiente.errores);
    if (Object.keys(pendiente.errores).length > 0) return null;
    let completo = estado;
    for (const [id, frases] of Object.entries(pendiente.listas)) {
      const poder = dePoder(id);
      completo = poder
        ? { ...completo, superpoderes: { ...completo.superpoderes, [poder]: { ...completo.superpoderes[poder], frases } } }
        : { ...completo, frasesProhibidas: frases };
    }
    if (completo !== estado) setEstado(completo);
    pendiente.limpiar();
    return completo;
  }

  /** Guarda nombre, descripción, borrador y flujo si cambiaron. Devuelve el `lock_version` vigente o null. */
  async function guardar(actual: EstadoDelEditor = estado): Promise<number | null> {
    if (JSON.stringify(actual) === JSON.stringify(guardado)) return lock;
    const resultado: { lock: number | null } = { lock: null };
    const flujoCambio = !flujoPersistido || JSON.stringify(actual.flujo) !== JSON.stringify(guardado.flujo);
    const ok = await guardarAccion.run(async () => {
      if (actual.nombre !== guardado.nombre || actual.descripcion !== guardado.descripcion) {
        const res = await fetch(`/api/agent-editor/${agente.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: actual.nombre, description: actual.descripcion }),
        });
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as Respuesta;
          return { ok: false, status: res.status, error: json.error ?? i18nT("Couldn't save the name.") };
        }
      }
      const res = await fetch(`/api/agent-editor/${agente.id}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: contenidoDesdeEstado(base, conAutomaticos(actual, automaticos), superpoderes), lock_version: lock }),
      });
      const json = (await res.json().catch(() => ({}))) as Respuesta & { lockVersion?: number; content?: Contenido };
      if (!res.ok) {
        if (json.fields) mostrarErrores(json.fields);
        const error =
          json.code === "stale_lock_version"
            ? i18nT("Someone else saved this agent while you were editing it. Reload the page to see their changes.")
            : (json.error ?? i18nT("Couldn't save the draft."));
        return { ok: false, status: res.status, error };
      }
      let vigente = json.lockVersion ?? lock;
      setLock(vigente);
      if (json.content) setBase(json.content);
      if (flujoCambio) {
        const flowRes = await fetch(`/api/agent-editor/${agente.id}/flow`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ flow: actual.flujo, lock_version: vigente }),
        });
        const flowJson = (await flowRes.json().catch(() => ({}))) as Respuesta & { lock_version?: number };
        if (!flowRes.ok) {
          if (flowJson.fields) mostrarErrores(flowJson.fields);
          const error =
            flowJson.code === "stale_lock_version"
              ? i18nT("Someone else saved this agent while you were editing it. Reload the page to see their changes.")
              : (flowJson.error ?? i18nT("Couldn't save the service flow."));
          return { ok: false, status: flowRes.status, error };
        }
        vigente = flowJson.lock_version ?? vigente;
        setLock(vigente);
        setFlujoPersistido(true);
      }
      resultado.lock = vigente;
      setGuardado(actual);
      void recargarAvisos();
      return { ok: true, success: i18nT("Draft saved.") };
    });
    return ok ? resultado.lock : null;
  }

  /** Vuelve a leer los avisos del agente (tras guardar el borrador): quitar lo retirado debe apagar el aviso. */
  async function recargarAvisos() {
    const res = await fetch(`/api/agent-editor/${agente.id}/retired-references`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const json = (await res.json().catch(() => null)) as AgentRetiredNotices | null;
    if (json && Array.isArray(json.notices)) setRetiradas(json);
  }

  function mostrarErrores(campos: Errores) {
    setErrores(campos);
    const primero = Object.keys(campos)[0];
    if (!primero) return;
    const destino = pasoDelCampo(primero);
    if (!comoCreacionRapida || seCorrigeEnLaRuta(destino)) return irA(destino);
    // En la ruta solo se ven sus estaciones: lo de otro paso se avisa en «Revisar y publicar».
    irA("probar");
    // Lo de las conexiones se ve en «¿Dónde atiende?»; lo de otro paso, en la revisión.
    setAbiertaDeRevisar(destino === "publicar" ? 2 : 0);
  }

  /** Los errores de «Cobros» que nombra la API son de superpoderes y acciones, que se editan en Personalizar. */
  function seCorrigeEnLaRuta(p: PasoId): boolean {
    return p !== "habilidades" && deLaRuta.includes(p);
  }

  /**
   * La primera vez que se llega a la estación 3 de la ruta hacia adelante, se abre su primera pregunta; si se llega
   * volviendo (Atrás, la barra o «Editar»), llega todo respondido, como la estación 2.
   */
  function irA(id: PasoId, haciaAdelante = false) {
    if (id === "datos-cliente") setAbiertaDeDatos((a) => a ?? (haciaAdelante ? 0 : Number.MAX_SAFE_INTEGER));
    // La estación 5 abre siempre en su primera pregunta: la revisión de lo que se acaba de cambiar.
    if (id === "probar" && paso !== "probar") setAbiertaDeRevisar(0);
    if (id === "conocimiento") setVioDatosParaProbar(true);
    setPaso(id);
  }

  /** Cambiar de paso no guarda: lo cambiado queda marcado hasta «Guardar cambios». */
  function mover(delta: 1 | -1) {
    if (comoCreacionRapida) {
      const siguiente = deLaRuta[deLaRuta.indexOf(paso) + delta];
      if (siguiente) irA(siguiente, delta > 0);
      // En la bienvenida, antes va el paso del negocio, que vive en `/bienvenida`.
      else if (enBienvenida && delta < 0) bienvenida.volverA(bienvenida.pasosDelNegocio.length);
      return;
    }
    const i = PASOS.findIndex((p) => p.id === paso);
    const destino = PASOS[i + delta];
    if (destino) irA(destino.id);
  }

  /** Número (2 a 5) de una estación en el recorrido guardado: siempre el mismo, aunque este agente se salte alguna. */
  function numeroEnBienvenida(id: PasoId): number {
    return (bienvenida?.pasosDelNegocio.length ?? 0) + PASOS_DE_LA_RUTA.indexOf(id) + 1;
  }

  /** Guarda todo lo cambiado sin publicar. Las reglas de publicación (frases mínimas) no frenan un borrador. */
  async function guardarCambios(plegado?: EstadoDelEditor): Promise<boolean> {
    const completo = plegado ?? plegarPendientes();
    if (!completo) return false;
    setErrores({});
    if (!(await guardarDatos())) return false;
    return (await guardar(completo)) !== null;
  }

  /** «Guardar como borrador» (estación 5): guarda lo que falte, sin publicar, y va a la ficha del agente. */
  async function guardarComoBorrador() {
    if (!(await guardarCambios())) return;
    toast.success(i18nT("Draft saved."));
    router.push(`/agents/${agente.id}`);
  }

  async function siguienteAlCrear() {
    let completo = plegarPendientes();
    if (!completo) return;
    // Lo que ya sabe hacer no se edita aquí: si le faltara algo (frases), se dice en «Revisar y publicar».
    const propios = paso === "habilidades" ? {} : validar(paso, completo);
    setErrores(propios);
    if (Object.keys(propios).length > 0) return;
    // Solo con Comercio (`formas`): sin formas de pago no hay nada que guardar y `guardarFormas` devuelve
    // `null`, que aquí significa «falló»; sin este filtro, Cobranza, Agenda y Suscripciones no podían seguir.
    if (paso === "habilidades" && comoCreacionRapida && formas) {
      // Las formas de pago se guardan como en Personalizar y recomponen el guion (HU-COM-25): va con el borrador.
      const nuevas = await guardarFormas();
      if (nuevas === null) return;
      if (nuevas !== formas) {
        const recompuesto = componerGuion(completo.flujo, estadosDeBloques(nuevas, completo.flujo), accionesDelFlujo);
        if (!mismoGuion(recompuesto, completo.flujo)) {
          completo = { ...completo, flujo: recompuesto };
          setEstado(completo);
        }
      }
    }
    // Los superpoderes que dependen de lo elegido quedan en el borrador: la prueba y la revisión hablan de lo mismo.
    completo = conAutomaticos(completo, automaticos);
    setEstado(completo);
    if (!(await guardarCambios(completo))) return;
    if (enBienvenida) {
      const destino = deLaRuta[deLaRuta.indexOf(paso) + 1];
      if (!destino) return;
      if (destino === "probar") {
        // La prueba tiene que hablar con lo que el dueño acaba de configurar.
        setPreparando(true);
        const error = await bienvenida.prepararPrueba();
        setPreparando(false);
        setErrorDeBienvenida(error);
        if (error) return;
      }
      bienvenida.avanzar(numeroEnBienvenida(destino));
    }
    mover(1);
  }

  /**
   * Estación 2 de la ruta: guarda lo que el agente ofrece (`payment-types`, como Personalizar) si cambió. Devuelve
   * las formas vigentes, o `null` si no se pudieron guardar.
   */
  async function guardarFormas(): Promise<FormasDePago | null> {
    if (!formas || !formasCambiaron(formas, formasElegidas)) return formas;
    setErrorDeFormas(null);
    let resultado: FormasDePago | null = null;
    await formasAccion.run(async () => {
      const guardado = await guardarSeleccion(agente.id, formas.tipos, idsDeLasElegidas(formas, formasElegidas));
      if (!guardado.ok) {
        setErrorDeFormas(guardado.error);
        return { ok: false, status: 0, error: guardado.error };
      }
      resultado = formasDesde(formas.tipos, guardado.seleccion);
      return { ok: true, success: i18nT("Payment methods saved.") };
    });
    if (resultado) {
      setFormas(resultado);
      setFormasElegidas(elegidasDe(resultado));
    } else {
      setAbiertaDeHabilidades(0);
    }
    return resultado;
  }

  async function publicar(): Promise<EditorPublishOut | null> {
    const plegado = plegarPendientes();
    if (!plegado) return null;
    const completo = comoCreacionRapida ? conAutomaticos(plegado, automaticos) : plegado;
    const todos = PASOS.reduce<Errores>((acc, p) => ({ ...acc, ...validar(p.id, completo) }), {});
    if (Object.keys(todos).length > 0) {
      mostrarErrores(todos);
      return null;
    }
    if (!(await guardarDatos())) return null;
    const vigente = await guardar(completo);
    if (vigente === null) return null;
    let resultado: EditorPublishOut | null = null;
    await publicarAccion.run(async () => {
      const res = await fetch(`/api/agent-editor/${agente.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection_ids: elegidas, lock_version: vigente, notes: notas }),
      });
      const json = (await res.json().catch(() => ({}))) as Respuesta & Partial<EditorPublishOut>;
      if (!res.ok) {
        // Referencias retiradas (HU-AOS-59): cada texto va junto a su control y el mensaje es el de la API,
        // no el genérico. Si `fields` faltara, se arma desde `details.retired_references`.
        const retiradas422 = referenciasDelError(json.details);
        const campos =
          json.fields ?? (retiradas422.length > 0 ? Object.fromEntries(retiradas422.map((r) => [r.field, r.message])) : undefined);
        if (campos) mostrarErrores(campos);
        // Tope de agentes publicados del plan (HU-BILL-05): no se publicó nada; se explica y se
        // ofrece mejorar el plan junto al botón.
        setLimite(esLimiteDePlan(json.code) ? (json.error ?? i18nT("You've reached your plan's agent limit.")) : null);
        return {
          ok: false,
          status: res.status,
          error:
            campos && retiradas422.length === 0
              ? i18nT("Check the highlighted fields before publishing.")
              : (json.error ?? i18nT("Couldn't publish.")),
        };
      }
      setErrores({});
      setLimite(null);
      resultado = json as EditorPublishOut;
      if (creacionRapida) {
        // Al crear, «Publicar» ya es la decisión del dueño: se activa enseguida donde atiende (D-SPEC-49-9).
        setAlPublicar(await activarAlCrear(resultado));
        return { ok: true };
      }
      setPublicado(resultado);
      void recargarAvisos();
      return { ok: true, success: i18nT("Version {version} published. Activate it when you want your customers to see it.", { version: json.version?.version }) };
    });
    return resultado;
  }

  /**
   * Estación 5 de Nuevo agente (HU-AOS-86): activa la versión recién publicada en las conexiones de
   * «Dónde atiende» (si el usuario puede activar) y dice cómo quedó. Un fallo no deshace la publicación.
   */
  async function activarAlCrear(hecho: EditorPublishOut): Promise<{ atiende: boolean; texto: string }> {
    const nombre = estado.nombre.trim() || i18nT("your agent");
    const listas = hecho.connections.filter((c) => c.release_id && !c.error);
    if (!puedeActivar) return { atiende: false, texto: i18nT("The business owner still needs to activate {nombre} from its profile.", { nombre }) };
    if (listas.length === 0) {
      return { atiende: false, texto: i18nT("No connection is ready for {nombre} to serve yet. Check its connections from its profile.", { nombre }) };
    }
    const fallidas: string[] = [];
    const activas: string[] = [];
    for (const c of listas) {
      const res = await fetch("/api/agent-editor/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection_id: c.connection_id, release_id: c.release_id }),
      }).catch(() => null);
      const destino = destinos.find((d) => d.connection_id === c.connection_id);
      const visible = destino ? nombreDeLaConexion(destino) : i18nT("a connection");
      // Si el negocio no tenía a nadie en esa conexión, publicar ya la dejó activa: el 409 `ya_activa` es que está hecho.
      const yaActiva = res?.status === 409 && ((await res.json().catch(() => ({}))) as Respuesta).code === "ya_activa";
      if (res?.ok || yaActiva) activas.push(visible);
      else fallidas.push(visible);
    }
    if (fallidas.length > 0) {
      return { atiende: false, texto: i18nT("{nombre} still needs to be activated on {fallidas}. Do it from its profile.", { nombre, fallidas: fallidas.join(", ") }) };
    }
    // «Atiende en Chat web y WhatsApp.» (tablero `E5S`); sin WhatsApp, cómo sumarlo.
    const conWhatsApp = destinos.some((d) => d.channel === "whatsapp" && activas.includes(nombreDeLaConexion(d)));
    return {
      atiende: true,
      texto: conWhatsApp ? i18nT("Serving on {activas}.", { activas: joinList(activas) }) : i18nT("Serving on {activas}. When you connect WhatsApp, you activate it from Connections.", { activas: joinList(activas) }),
    };
  }

  /** «Publicar a {nombre}» (estación 5): publica la versión 1 y la activa; la estación muestra cómo quedó. */
  async function publicarAlCrear() {
    await publicar();
  }

  async function activar(connectionId: string, releaseId: string, nombre: string) {
    const ok = await confirm({
      title: i18nT("Activate on {nombre}", { nombre }),
      description:
        i18nT("Starting with the next message, customers on this connection talk to this version. You can go back to the previous one from Connections."),
      confirmLabel: i18nT("Activate version"),
    });
    if (!ok) return;
    await activarAccion.run(async () => {
      const res = await fetch("/api/agent-editor/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection_id: connectionId, release_id: releaseId }),
      });
      const json = (await res.json().catch(() => ({}))) as Respuesta;
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? i18nT("Couldn't activate.") };
      setActivadas((a) => new Set([...a, connectionId]));
      return { ok: true, success: i18nT("Version active on {nombre}.", { nombre }) };
    });
  }

  const avisosPorPoder = Object.fromEntries(
    Object.entries(avisos).flatMap(([id, aviso]) => {
      const poder = /^poder-(.+)-frase$/.exec(id)?.[1];
      return poder ? [[poder, aviso]] : [];
    }),
  );

  // «Datos del cliente»: paso propio en Personalizar (HU-AOS-85) y estación 3 de Nuevo agente (HU-AOS-86) y de
  // la bienvenida (HU-UX-25). Se guarda con «Guardar y seguir» o «Guardar cambios», no con un botón propio.
  const datosDelCliente = datosCliente ? (
    <DatosDelAgente
      politica={datosCliente}
      estado={datos}
      guardado={datosGuardado}
      herramientas={herramientas}
      metodos={metodos}
      puedeEditar={puedeEditarDatos && puedeEditar}
      guardando={datosAccion.pending}
      sinGuardar={datosSinGuardar}
      onNivel={cambiarNivel}
      onRestablecer={restablecerAccion}
      onHerramientas={cambiarHerramientas}
      onMetodo={cambiarMetodo}
      onCuantoPregunta={elegirCuantoPregunta}
      comoPaso
      errorDeMetodos={errores["datos.metodos_entrega"]}
    />
  ) : (
    <Card>
      <CardContent role="alert" className="pt-5 text-sm text-status-danger-fg">
        {i18nT("Couldn't load the customer details{value} Reload the page to try again.", { value: datosClienteError ? `: ${datosClienteError}` : "." })}
      </CardContent>
    </Card>
  );

  /** Lo que quedó en cada estación, para «Revisar y publicar» (HU-AOS-86). */
  function resumenDeEstacion(id: PasoId): string {
    if (id === "habilidades") {
      return preguntasDeLaEstacion2.map((p) => (p.id === "extras" && p.respuesta === i18nT("Nothing else") ? "" : p.respuesta)).filter(Boolean).join(" · ") || i18nT("No changes");
    }
    if (id === "datos-cliente") {
      // Sin los atajos de «Cuánto pregunta» en la ruta (HU-UX-29): las entregas y cuántos datos pide siempre.
      if (!datosCliente) return i18nT("Not loaded");
      const siempre = operacionesEnLaRuta(datosCliente, metodos).reduce(
        (n, { accion }) => n + accion.campos.filter((c) => (datos[accion.id]?.[c.clave] ?? c.nivel) === "requerido").length,
        0,
      );
      const entregas = preguntaPorEntregas(datosCliente)
        ? joinList(METODOS_ENTREGA.filter((m) => metodos.includes(m.id)).map((m) => m.etiqueta))
        : "";
      const obligatoriosDelCliente = siempre === 0 ? (entregas ? "" : i18nT("No required fields")) : (siempre === 1 ? i18nT("{siempre} field always", { siempre }) : i18nT("{siempre} fields always", { siempre }));
      return [entregas, obligatoriosDelCliente].filter(Boolean).join(" · ");
    }
    if (id === "conocimiento") {
      if (!cargaGuiada.listo) return i18nT("Checking…");
      return cargados.length > 0 ? (cargados.length === 1 ? i18nT("{length} record loaded", { length: cargados.length }) : i18nT("{length} records loaded", { length: cargados.length })) : i18nT("No test data");
    }
    return "";
  }
  /** «Tu negocio» en la estación 5 de la bienvenida: el negocio, el tipo y cómo atiende. */
  const tipoDelNegocio = TIPOS_DE_NEGOCIO.find((t) => t.id === agente.key);
  const resumenDelNegocio = [
    negocio.nombre.trim(),
    tipoDelNegocio?.titulo,
    estado.nombre.trim() ? i18nT("Serves as {nombre}", { nombre: estado.nombre.trim() }) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  // Errores de pasos que la ruta no muestra (voz, flujo…): se avisan en la estación 5 con un enlace.
  const fueraDeLaRuta = comoCreacionRapida
    ? [...new Set(Object.keys(errores).map(pasoDelCampo))].filter((p) => p !== "publicar" && !seCorrigeEnLaRuta(p))
    : [];

  /**
   * Cierra el panel lateral de un ajuste y vuelve a leer lo que pudo cambiar, para que la pantalla se actualice
   * sola (HU-UX-34): las formas de pago (y si hay con qué cobrar en línea), el horario y la voz del negocio, el
   * aviso de datos. Si la lectura falla se queda lo que había.
   */
  async function alCerrarAjuste(cerrado: Ajuste) {
    setAjuste(null);
    if (cerrado === "nivel-ia") return;
    try {
      const nuevo = await cargarAjuste(cerrado, agente.id);
      if (nuevo.ajuste === "pagos") {
        if (!formas) return;
        const vigentes = formasDesde(nuevo.tipos.items, nuevo.seleccion?.items.map((t) => t.id) ?? formas.seleccion);
        setFormas(vigentes);
        // Lo que el dueño ya había marcado se conserva, salvo lo que el negocio ya no puede ofrecer.
        setFormasElegidas((e) =>
          Object.fromEntries(vigentes.forms.map((f) => [f.method, (e[f.method] ?? f.enabled) && (f.enabled || sePuedeEncender(vigentes, f.method))])),
        );
      } else if (nuevo.ajuste === "aviso-datos") {
        if (nuevo.aviso) setAvisoDeDatos(nuevo.aviso);
      } else {
        setNegocio(negocioDesdeIdentidad(negocio.nombre, nuevo.identity));
        setHorarioDelAgente((h) => (h ? { ...h, business_hours: { ...h.business_hours, ranges: nuevo.identity.business_ranges } } : h));
      }
    } catch {
      // Sin lectura nueva se queda lo que había.
    }
  }

  // Estación «Cobros»: solo lo que el dueño decide. Lo que el agente ya sabe hacer no se lista.
  const tipoDeLaRuta = tipoDelAgente(agente.key, datosCliente);
  const preguntasDeLaEstacion2 = preguntasDeHabilidades({
    nombre: estado.nombre.trim(),
    catalogo: superpoderes,
    estado,
    onSuperpoder: (id, cambio) => {
      const actual = estado.superpoderes[id] ?? { activo: false, frases: [] };
      cambiar({ superpoderes: { ...estado.superpoderes, [id]: { ...actual, ...cambio } } });
    },
    formas,
    elegidas: formasElegidas,
    onForma: (metodo: Metodo, encendida: boolean) => {
      setFormasElegidas((e) => ({ ...e, [metodo]: encendida }));
      setErrorDeFormas(null);
    },
    errores: { formas: errorDeFormas ?? undefined },
    soloLectura: !puedeEditar,
    // En la bienvenida el panel no se abre hasta terminar: lo que se hace después va como texto (dueño, 2026-11-26).
    sinEnlaces: enBienvenida,
    onConectarWompi: () => setAjuste("pagos"),
  });
  const faltanDeLaEstacion2 = faltanEn(preguntasDeLaEstacion2, abiertaDeHabilidades);
  const habilidadesEnLaRuta = (
    <div className="flex flex-col gap-6">
      {errorDeFormasDePago && (
        <p role="alert" className="text-sm text-status-danger-fg">
          {i18nT("We couldn't load your payment methods. Reload the page to choose them, or continue and choose them later in Customize.")}
        </p>
      )}
      <ListaDePreguntas
        preguntas={preguntasDeLaEstacion2}
        abierta={abiertaDeHabilidades}
        onAbrir={setAbiertaDeHabilidades}
        sinPasosSiEsUnica
      />
    </div>
  );

  // Estación 3 de la ruta (HU-UX-29): entregas, una pregunta por entrega u operación y la memoria; el aviso, en avanzadas.
  const preguntasDeLaEstacion3 = datosCliente
    ? preguntasDeDatos({
        politica: datosCliente,
        estado: datos,
        metodos,
        onNivel: cambiarNivel,
        onMetodo: cambiarMetodo,
        error: errores["datos.metodos_entrega"],
      })
    : [];
  const abiertaEnDatos = Math.min(abiertaDeDatos ?? 0, preguntasDeLaEstacion3.length);
  const faltanDeLaEstacion3 = faltanEn(preguntasDeLaEstacion3, abiertaEnDatos);
  const datosEnLaRuta = datosCliente ? (
    <div className="flex flex-col gap-6">
      {!puedeEditarDatos && (
        <p role="note" className="text-sm text-text-soft">
          {i18nT("You can only view these settings. To change them, ask whoever manages the business for access.")}
        </p>
      )}
      <fieldset disabled={!puedeEditarDatos} className="min-w-0">
        <legend className="sr-only">{i18nT("Customer details")}</legend>
        {preguntasDeLaEstacion3.length > 0 && (
          <ListaDePreguntas preguntas={preguntasDeLaEstacion3} sinPasosSiEsUnica abierta={abiertaEnDatos} onAbrir={setAbiertaDeDatos} />
        )}
      </fieldset>
      <OpcionesAvanzadas descripcion={avanzadasDeDatos(preguntaPorEntregas(datosCliente))}>
        <fieldset disabled={!puedeEditarDatos} className="min-w-0">
          <legend className="sr-only">{i18nT("Customer details settings")}</legend>
          <AjustesDeDatos
            nombre={estado.nombre.trim()}
            politica={datosCliente}
            estado={datos}
            metodos={metodos}
            herramientas={herramientas}
            onNivel={cambiarNivel}
            onHerramientas={cambiarHerramientas}
          />
        </fieldset>
        {avisoDeDatos && <LineaDelAviso aviso={avisoDeDatos} conEnlace={!enBienvenida} onCambiar={() => setAjuste("aviso-datos")} />}
      </OpcionesAvanzadas>
    </div>
  ) : (
    datosDelCliente
  );

  // Estación 5 de la ruta (HU-UX-31): la revisión, la última prueba en el celular y dónde atiende, una a la vez.
  const nombreEnLaRuta = estado.nombre.trim() || i18nT("your agent");
  const mensajesDePrueba = mensajesContestados(prueba.turnos);
  // En la bienvenida lo recuerda el recorrido (`probado_en`); en Nuevo agente, la respuesta de esta visita.
  const probadoEnLaRuta = enBienvenida ? bienvenida.probado : prueba.turnos.some((t) => t.role === "assistant");
  const sinConexionDePrueba = enBienvenida && !conexionDePrueba;
  const estacionesHechas = enBienvenida
    ? [
        { id: "negocio" as const, titulo: i18nT("Your business"), resumen: resumenDelNegocio },
        ...deLaRuta.filter((p) => p !== "probar").map((p) => ({ id: p, titulo: EN_LA_RUTA[p]?.titulo ?? p, resumen: resumenDeEstacion(p) })),
      ]
    : deLaRuta.filter((p) => p !== "probar").map((p) => ({ id: p, titulo: EN_LA_RUTA[p]?.titulo ?? p, resumen: resumenDeEstacion(p) }));
  // HU-UX-34 (parte 3): lo pendiente en un solo lugar; lo obligatorio desactiva «Publicar» (solo en el panel).
  const pendientesDePublicar = pendientesAntesDePublicar(requisitos, formas, formasElegidas, {
    conDatos: cargados.length > 0,
    propias: new Set(superpoderes.map((p) => p.skill)),
  });
  const obligatorios = pendientesDePublicar.obligatorios.length;
  const preguntasDeLaEstacion5 = preguntasDeRevisar({
    nombre: nombreEnLaRuta,
    pendientes: pendientesDePublicar.opcionales.length + fueraDeLaRuta.length,
    revision: (
      <div className="flex flex-col gap-4">
        {estacionesHechas.length > 0 && (
          <ResumenDeEstaciones<PasoId | "negocio">
            estaciones={estacionesHechas}
            onEditar={(id) => (id === "negocio" ? bienvenida?.volverA(1) : irA(id))}
          />
        )}
        <PendientesAntesDePublicar nombre={nombreEnLaRuta} pendientes={pendientesDePublicar} onAbrir={setAjuste} />
        {fueraDeLaRuta.length > 0 && (
          <p role="alert" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
            {i18nT("There's something to review in {fueraDeLaRuta}.", { fueraDeLaRuta: fueraDeLaRuta.map((p) => quoted(PASOS.find((x) => x.id === p)?.titulo ?? p)).join(", ") })}{" "}
            {enBienvenida ? (
              i18nT("You can adjust it later in Customize.")
            ) : (
              <>
                <Link className="underline" href={rutaDePersonalizar(agente.id, { paso: fueraDeLaRuta[0] })}>
                  {i18nT("Open it in Customize")}
                </Link>
                .
              </>
            )}
          </p>
        )}
        {pendientesDePublicar.obligatorios.length + pendientesDePublicar.opcionales.length === 0 && fueraDeLaRuta.length === 0 && (
          <p className="text-sm text-body">
            {enBienvenida || elegidas.length > 0
              ? DE_DONDE_SALE[agente.key] ?? i18nT("Nothing left to set up: {nombreEnLaRuta} can start serving now.", { nombreEnLaRuta })
              : DE_DONDE_SALE[agente.key] ?? i18nT("Nothing left to set up. You just need to choose where it serves.")}
          </p>
        )}
      </div>
    ),
    prueba: {
      mensajes: mensajesDePrueba,
      probado: probadoEnLaRuta,
      exigida: enBienvenida,
      contenido: sinConexionDePrueba ? (
        <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
          {i18nT("{nombreEnLaRuta} isn't ready to test yet. Go back to the previous stop and continue again.", { nombreEnLaRuta })}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {/* HU-PERS-09: un personal sin conexión restringida se prueba igual, pero aún no atiende por ningún canal. */}
          {personal && elegidas.length === 0 && <AvisoSinCanal />}
          {/* Por debajo de 1280 px el celular va en la burbuja. */}
          <p className="text-sm text-body xl:hidden">{i18nT("Tap “Test the chat”, at the bottom right, to write to it.")}</p>
          {probadoEnLaRuta ? (
            <p role="status" className="text-sm text-status-success-fg">
              {i18nT("{nombreEnLaRuta} replied on the phone. Try another phrase or continue.", { nombreEnLaRuta })}
            </p>
          ) : (
            enBienvenida && (
              <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
                {i18nT("To publish {nombreEnLaRuta}, send it at least one phrase.", { nombreEnLaRuta })}
              </p>
            )
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm text-text-soft">{SIN_ENVIAR_NADA()}</p>
            {mensajesDePrueba > 0 && (
              <Button variant="ghost" size="sm" onClick={() => void prueba.reiniciar()} disabled={prueba.cargando}>
                <RotateCcw className="h-4 w-4" aria-hidden />
                {i18nT("Restart conversation")}
              </Button>
            )}
          </div>
        </div>
      ),
    },
    canales: enBienvenida
      ? { tipo: "informativa" }
      : {
          tipo: "conexiones",
          destinos,
          destinosError,
          elegidas,
          personal,
          necesitaSaberQuienEscribe: tipoDeLaRuta === "cobranza",
          alternar: (id, activo) => setElegidas((e) => (activo ? [...new Set([...e, id])] : e.filter((x) => x !== id))),
          error: errores.connection_ids,
          encenderChatWeb: () => void encenderChatWeb(),
          encendiendoChatWeb: chatWebAccion.pending,
        },
  });
  const faltanDeLaEstacion5 = preguntasDeLaEstacion5.length - Math.min(abiertaDeRevisar, preguntasDeLaEstacion5.length);
  // «Escribe aquí para probar a Laura»: con la última prueba abierta, hasta escribir, tocar una frase o la ×.
  const avisoVisible =
    comoCreacionRapida &&
    paso === "probar" &&
    !alPublicar &&
    abiertaDeRevisar === 1 &&
    !avisoCerrado &&
    !sinConexionDePrueba &&
    mensajesDePrueba === 0;
  const revisarEnLaRuta = alPublicar ? (
    <p className="max-w-2xl text-body">
      {i18nT("Its conversations show up on its profile. You can adjust how it talks, its business hours, and its flow whenever you want in Customize.")}
    </p>
  ) : (
    <div className="flex flex-col gap-6">
      <ListaDePreguntas preguntas={preguntasDeLaEstacion5} abierta={abiertaDeRevisar} onAbrir={setAbiertaDeRevisar} />
      <OpcionesAvanzadas descripcion={AVANZADAS_DE_REVISAR()}>
        <LineaDelHorario
          horario={horarioDelAgente}
          delNegocio={negocio.horario}
          hrefCambiar={enBienvenida ? undefined : rutaDePersonalizar(agente.id, { paso: "reglas" })}
          onCambiarDelNegocio={() => setAjuste("horario")}
        />
        <LineaDelNivelDeIa
          nivel={nivelIa}
          incluyeAvanzado={incluyeAvanzado}
          hrefCambiar={enBienvenida ? undefined : `/agents/${agente.id}?tab=consumo`}
          onCambiar={() => setAjuste("nivel-ia")}
        />
      </OpcionesAvanzadas>
    </div>
  );

  const bloquesDelGuion = estadosDeBloques(formas, estado.flujo);
  const sugerido = guionSugerido(semillaDelFlujo ?? flujoInicial, bloquesDelGuion, accionesDelFlujo);
  const contenidoDelPaso: Record<PasoId, React.ReactNode> = {
    identidad: <PasoIdentidad estado={estado} cambiar={cambiar} errores={errores} />,
    voz: (
      <PasoVoz
        estado={estado}
        cambiar={cambiar}
        errores={avisos[ID_PROHIBIDAS] ? { ...errores, "persona.forbiddenPhrases": avisos[ID_PROHIBIDAS] } : errores}
        registrarPendiente={pendientes.registrar}
        vozDelNegocio={negocio.resumenDeVoz}
      />
    ),
    reglas: (
      <div className="flex flex-col gap-6">
        <PasoReglas
          horario={negocio.horario}
          motivos={negocio.motivos}
          horarioDelAgente={
            horarioDelAgente ? (
              <HorarioDelAgenteEditable
                agenteId={agente.id}
                inicial={horarioDelAgente}
                lockVersion={lock}
                onLockVersion={setLock}
                puedeEditar={puedeEditar}
                zonaDelNegocio="America/Bogota"
              />
            ) : undefined
          }
        />
        {reglasDelAgente && (
          <div className="max-w-xl">
            <ReglasDelAgenteEditable
              agenteId={agente.id}
              inicial={reglasDelAgente}
              lockVersion={lock}
              onGuardado={(nuevo, guardrails) => {
                setLock(nuevo);
                // El borrador del editor lleva las reglas nuevas: el próximo «Guardar» no las pisa.
                setBase((b) => ({ ...b, guardrails }));
              }}
              puedeEditar={puedeEditar}
              acciones={[...new Set([...accionesDelFlujo.map((a) => a.tool), ...(toolsHttpDelAgente?.tools ?? []).map((t) => t.name)])]}
            />
          </div>
        )}
      </div>
    ),
    habilidades: comoCreacionRapida ? (
      habilidadesEnLaRuta
    ) : (
      <div className="flex flex-col gap-10">
        <section aria-labelledby="habilidades-superpoderes" className="flex flex-col gap-4">
          <h3 id="habilidades-superpoderes" className="font-display text-sh-block text-headline">
            {i18nT("Superpowers")}
          </h3>
          <PasoSuperpoderes
            estado={estado}
            cambiar={cambiar}
            // Las acciones retiradas del borrador no tienen un control propio: se listan aquí, junto a los
            // errores de la API de esos mismos campos.
            errores={sinAcciones({ ...avisosDeBorrador, ...errores })}
            erroresPorPoder={{ ...porPoder, ...avisosPorPoder }}
            registrarPendiente={pendientes.registrar}
            catalogo={superpoderes}
            minFrases={minFrases}
            requisitos={requisitos}
            nombreDeHabilidad={(skill) => nombresDeHabilidades[skill] ?? habilidadLabel(skill)}
            interruptor
            soloLectura={!puedeEditar}
            automaticos={automaticos}
          />
        </section>
        {formasDePago && (
          <section aria-labelledby="habilidades-formas-de-pago" className="flex flex-col gap-4">
            <h3 id="habilidades-formas-de-pago" className="font-display text-sh-block text-headline">
              {i18nT("Payment methods")}
            </h3>
            <FormasDePagoDelAgente
              agenteId={agente.id}
              puedeEditar={puedeEditar}
              onGuardado={(nuevas) => {
                setFormas(nuevas);
                // HU-COM-25: el guion se recompone con las formas guardadas; queda «con cambios» hasta guardar.
                const recompuesto = componerGuion(estado.flujo, estadosDeBloques(nuevas, estado.flujo), accionesDelFlujo);
                if (!mismoGuion(recompuesto, estado.flujo)) cambiar({ flujo: recompuesto });
              }}
            />
          </section>
        )}
        {toolsHttpDelAgente && (
          <section aria-labelledby="habilidades-tools-http" className="flex flex-col gap-4">
            <h3 id="habilidades-tools-http" className="font-display text-sh-block text-headline">
              {i18nT("HTTP tools")}
            </h3>
            <ToolsHttpDelAgenteEditable
              agenteId={agente.id}
              inicial={toolsHttpDelAgente}
              lockVersion={lock}
              onGuardado={(nuevo, declarativeTools) => {
                setLock(nuevo);
                setBase((b) => ({ ...b, declarativeTools }));
              }}
              puedeEditar={puedeEditar}
            />
          </section>
        )}
        <section aria-labelledby="habilidades-acciones" className="flex flex-col gap-4">
          <h3 id="habilidades-acciones" className="font-display text-sh-block text-headline">
            {i18nT("Actions")}
          </h3>
          <AccionesDelAgente
            acciones={estado.acciones}
            cambiar={(acciones) => cambiar({ acciones })}
            erroresPorAccion={porAccion}
            errores={erroresDeLasAcciones}
            conConocimiento={estado.conocimiento.activo}
            gruposDeLaApi={gruposDeAcciones}
            posibles={posibles}
            porSuperpoder={accionesDelFlujo.filter((a) => a.by_superpower).map((a) => a.tool)}
            soloLectura={!puedeEditar}
          />
        </section>
      </div>
    ),
    "datos-cliente": comoCreacionRapida ? datosEnLaRuta : datosDelCliente,
    flujo: (
      <PasoFlujo
        flujo={estado.flujo}
        acciones={accionesDelFlujo}
        cambiar={(flujo) => cambiar({ flujo })}
        errores={errores}
        semilla={flujoSeeded && JSON.stringify(estado.flujo) === JSON.stringify(flujoInicial)}
        guion={
          formas
            ? {
                bloques: bloquesDelGuion,
                restaurado: mismoGuion(sugerido, estado.flujo),
                onRestaurar: () => cambiar({ flujo: sugerido }),
              }
            : undefined
        }
      />
    ),
    conocimiento: comoCreacionRapida ? (
      cargaGuiada.listo ? (
        <div className="flex flex-col gap-6">
          <ListaDePreguntas preguntas={cargaGuiada.preguntas} abierta={cargaGuiada.abierta} onAbrir={cargaGuiada.onAbrir} />
          {cargaGuiada.avanzadas && (
            <OpcionesAvanzadas descripcion={cargaGuiada.avanzadas.descripcion}>{cargaGuiada.avanzadas.contenido}</OpcionesAvanzadas>
          )}
        </div>
      ) : (
        <p className="text-sm text-text-soft">{i18nT("Checking what you can load…")}</p>
      )
    ) : (
      <div className="flex flex-col gap-10">
        {!comoCreacionRapida && <PasoMemoria estado={estado} cambiar={cambiar} errores={errores} agenteId={agente.id} />}
        <section aria-labelledby="conocimiento-datos" className="flex flex-col gap-4">
          <h3 id="conocimiento-datos" className="font-display text-sh-block text-headline">
            {i18nT("Load its data")}
          </h3>
          {cargado ? (
            <div className="flex flex-col gap-4">
              <PasoLoCargado agenteId={agente.id} locales={cargado.registros} resumen={cargado.resumen || null} onRegistros={setCargados} />
              <div>
                <Button variant="outline" onClick={() => setCargado(null)}>
                  {i18nT("Load other data")}
                </Button>
              </div>
            </div>
          ) : (
            <PasoDatos
              agenteId={agente.id}
              onCargado={(c) => {
                setCargado(c);
                setCargados(c.registros);
              }}
            />
          )}
        </section>
      </div>
    ),
    probar: comoCreacionRapida ? (
      revisarEnLaRuta
    ) : (
      <div className="flex max-w-xl flex-col gap-4">
        <p className="text-sm text-body">
          {tr("The test chat replies with the <0>active</0> version of a connection where the agent is, just like with a customer. What you changed here can be tested after you publish and activate the new version.", {}, [(dentro) => <strong className="text-headline">{dentro}</strong>])}
        </p>
        <div>
          <Button asChild variant="outline">
            <Link href={`/agents/${agente.id}?tab=probar`}>{i18nT("Open the test chat")}</Link>
          </Button>
        </div>
      </div>
    ),
    publicar: enBienvenida ? (
      <div className="flex max-w-xl flex-col gap-4">
        <p className="text-body">
          {i18nT("Your agent is ready in your test chat, closed to the public, with everything you set up. When you connect your WhatsApp, you activate it there from Connections.")}
        </p>
        {!bienvenida.probado && (
          <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
            {i18nT("To finish, send it at least one message in “Try it”.")}
          </p>
        )}
      </div>
    ) : (
      <PasoPublicar
        destinos={destinos}
        destinosError={destinosError}
        personal={personal}
        requisitos={requisitos}
        elegidas={elegidas}
        alternar={(id, activo) => setElegidas((e) => (activo ? [...new Set([...e, id])] : e.filter((x) => x !== id)))}
        errores={errores}
        notas={notas}
        setNotas={setNotas}
        modelo={modeloEfectivo}
      />
    ),
  };

  // La vista previa de cada paso: textos fijos de `lib/vista-previa.ts`, sin modelo ni créditos.
  const nombreDelAgente = estado.nombre.trim() || i18nT("Your agent");
  const activos = superpoderes.filter((p) => estado.superpoderes[p.id]?.activo);
  const probado = superpoderes.find((p) => p.phrases[0] === frasePrueba) ?? activos[0] ?? superpoderes[0];
  // «Datos del cliente»: el chat simulado de la estación 3 (D-SPEC-49-4), sin modelo ni precios.
  const tipoDelChat = tipoDeChatDe(agente.key) ?? tipoDeLaRuta;
  const pruebaDeDatos = paso === "datos-cliente" && tipoDelChat ? sugerenciasPorEstacion(tipoDelChat, "datos-cliente") : [];
  const pruebaElegida = pruebaDeDatos.find((s) => s.id === pruebaDeDatosId);
  const mensajesDelPaso =
    paso === "datos-cliente" && tipoDelChat
      ? [
          saludoDePrueba(tipoDelChat, nombreDelAgente, negocio.nombre),
          ...(pruebaElegida
            ? [
                { tipo: "cliente" as const, texto: pruebaElegida.texto },
                ...respuestaDePrueba(tipoDelChat, "datos-cliente", pruebaElegida.id, {
                  agente: nombreDelAgente,
                  negocio: negocio.nombre,
                }),
              ]
            : []),
        ]
      : paso === "habilidades" && probado
      ? conversacionDeHabilidad(
          { id: probado.id, titulo: probado.title, activa: Boolean(estado.superpoderes[probado.id]?.activo), frases: probado.phrases },
          frasePrueba ?? undefined,
        )
      : paso === "flujo"
        ? conversacionDelGuion(estado.flujo)
        : negocio.voz
          ? conversacionDeVoz(negocio.voz, nombreDelAgente, negocio.nombre)
          : [];
  const vistaPrevia: VistaPreviaDelPaso | undefined =
    paso === "probar" || paso === "publicar"
      ? undefined
      : {
          negocio: negocio.nombre,
          agente: nombreDelAgente,
          subtitulo: i18nT("{nombreDelAgente} · unpublished draft", { nombreDelAgente }),
          mensajes: mensajesDelPaso,
          sugerencias:
            paso === "datos-cliente"
              ? pruebaDeDatos.map((s) => ({
                  id: s.id,
                  texto: s.texto,
                  activa: s.id === pruebaDeDatosId,
                  onUsar: () => setPruebaDeDatosId(s.id),
                }))
              : paso === "habilidades"
              ? superpoderes
                  .filter((p) => p.phrases[0])
                  .slice(0, 4)
                  .map((p) => ({
                    id: p.id,
                    texto: p.phrases[0],
                    activa: probado?.id === p.id,
                    onUsar: () => setFrasePrueba(p.phrases[0]),
                  }))
              : undefined,
        };

  // Los datos del cliente marcan su propio paso.
  const conCambios = pasosConCambios(estado, guardado, { datosCliente: datosSinGuardar });
  const conError = new Set(Object.keys(errores).map(pasoDelCampo));
  const visibles = comoCreacionRapida ? PASOS.filter((p) => deLaRuta.includes(p.id)) : PASOS;
  const pasosDelEditor: PasoDeLaBarra[] = visibles.map(
    (p) => ({
      id: p.id,
      titulo: (comoCreacionRapida && EN_LA_RUTA[p.id]?.titulo) || p.titulo,
      corto: (comoCreacionRapida && EN_LA_RUTA[p.id]?.corto) || p.corto,
      marca: conError.has(p.id) ? "revisar" : conCambios.has(p.id) ? "cambios" : undefined,
    }),
  );
  const pasos: PasoDeLaBarra[] = enBienvenida
    ? [...bienvenida.pasosDelNegocio, ...pasosDelEditor]
    : creacionRapida
      ? [PASO_UNO_DE_LA_CREACION, ...pasosDelEditor]
      : pasosDelEditor;
  const indice = PASOS.findIndex((p) => p.id === paso);
  const ultimo = comoCreacionRapida ? paso === "probar" : indice === PASOS.length - 1;
  const primeroDeLaCreacion = creacionRapida && paso === deLaRuta[0];
  const hayCambios = cambios || datosSinGuardar;

  // Ruta de lanzamiento (HU-AOS-86): la estación siguiente, la pregunta y el celular.
  const siguienteDeLaRuta = comoCreacionRapida ? deLaRuta[deLaRuta.indexOf(paso) + 1] : undefined;
  const tituloSiguiente = siguienteDeLaRuta ? (EN_LA_RUTA[siguienteDeLaRuta]?.titulo ?? "") : "";
  const nombreVisible = estado.nombre.trim();
  const estacionDelChat = ESTACION_DEL_PASO[paso];
  // El celular a la derecha en los dos recorridos (HU-UX-26). En la estación 5 es la prueba real (HU-UX-31): las dos
  // copias (columna y panel lateral) muestran la misma conversación y el mismo aviso.
  const cerrarAviso = () => setAvisoCerrado(true);
  const celular = comoCreacionRapida ? (
    <CelularDeVistaPrevia
      tipo={tipoDelChat}
      estacion={estacionDelChat}
      agente={nombreVisible || i18nT("your agent")}
      negocio={negocio.nombre}
      cargados={cargados}
      frasesPropias={
        paso === "habilidades"
          ? activos.flatMap((p) => (estado.superpoderes[p.id]?.frases ?? []).map((texto) => ({ texto, superpoder: p.title })))
          : undefined
      }
      pantalla={
        paso === "probar" && !sinConexionDePrueba ? (
          <ChatDelCelular
            chat={prueba}
            agente={nombreVisible || i18nT("Your agent")}
            negocio={negocio.nombre}
            sugerencias={frasesDeLaUltimaPrueba(cargados, tipoDeLaRuta)}
            onEscribir={cerrarAviso}
            className="min-w-0 flex-1"
          />
        ) : undefined
      }
      sinChat={
        paso === "probar" && sinConexionDePrueba
          ? i18nT("{nombreVisible} isn't ready to test yet.", { nombreVisible: nombreVisible || i18nT("Your agent") })
          : undefined
      }
      aviso={avisoVisible ? avisoDeLaPrueba(nombreVisible || i18nT("your agent")) : undefined}
      onCerrarAviso={cerrarAviso}
    />
  ) : undefined;

  // La pregunta de la estación: en la bienvenida, la de sus tableros; al crear, la de la ruta; si no, la del paso.
  const preguntaDeLaRuta = enBienvenida
    ? paso === "conocimiento"
      ? (DATOS_PARA_PROBAR[agente.key ?? ""] ?? PREGUNTA_EN_LA_RUTA.conocimiento)
      : PREGUNTA_EN_LA_BIENVENIDA[paso]
    : creacionRapida
      ? PREGUNTA_EN_LA_RUTA[paso]
      : undefined;
  // Al publicar en Nuevo agente, la estación dice cómo quedó (tablero `E5S`): «Tomás ya está atendiendo».
  const pregunta = alPublicar
    ? alPublicar.atiende
      ? i18nT("{nombreVisible} is already serving", { nombreVisible: nombreVisible || i18nT("Your agent") })
      : i18nT("You published {nombreVisible}", { nombreVisible: nombreVisible || i18nT("your agent") })
    : preguntaDeLaRuta
    ? preguntaDeLaRuta.replace("{nombre}", nombreVisible || i18nT("your agent")).replace("{lo}", LO_DEL_TIPO[tipoDeDatos ?? "ventas"].varios)
    : preguntaDelPaso(paso, estado.nombre);

  // «Seguir después» guarda lo de la estación (sin las reglas de publicar) antes de salir.
  const seguirDespues = () =>
    enBienvenida ? bienvenida.seguirDespues({ nombre: nombreVisible || i18nT("Your agent"), guardar: guardarCambios }) : null;

  const editor = (
    <div className={enBienvenida ? "flex flex-1 flex-col gap-6" : "flex flex-col gap-6"}>
      <AvisoDeReferenciasRetiradas aviso={retiradas} />

      <RecorridoDelAgente
        pasos={pasos}
        actual={paso}
        modo={creando ? "en-orden" : "libre"}
        onIr={(id) => {
          const delNegocio = bienvenida?.pasosDelNegocio.findIndex((p) => p.id === id) ?? -1;
          if (enBienvenida && delNegocio >= 0) bienvenida.volverA(delNegocio + 1);
          else if (id !== PASO_UNO_DE_LA_CREACION.id) irA(id as PasoId);
        }}
        etiquetaDePasos={enBienvenida ? i18nT("First-use steps") : creando ? i18nT("Steps to create the agent") : i18nT("Agent editor steps")}
        pregunta={pregunta}
        nivelDePregunta={enBienvenida || creacionRapida ? "h1" : "h2"}
        disposicion={comoCreacionRapida ? "ruta" : "pasos"}
        bajada={
          comoCreacionRapida && paso === "habilidades"
            ? bajadaDeCobros(preguntasDeLaEstacion2.length)
            : comoCreacionRapida && paso === "datos-cliente"
              ? datosCliente && preguntaPorEntregas(datosCliente)
                ? i18nT("Each delivery method asks for its own details. It comes with just what's needed, as SolversHub recommends.")
                : i18nT("It comes with just what's needed, as SolversHub recommends.")
            : creacionRapida && paso === "conocimiento"
              ? i18nT("Sample data to test how it replies. You can continue without loading anything.")
            : comoCreacionRapida && paso === "probar"
              ? (alPublicar?.texto ?? BAJADA_DE_REVISAR())
            : enBienvenida
              ? BAJADA_EN_LA_BIENVENIDA[paso]
              : undefined
        }
        estado={
          comoCreacionRapida && paso === "habilidades" && faltanDeLaEstacion2 > 0
            ? textoDeFaltan(faltanDeLaEstacion2)
            : comoCreacionRapida && paso === "datos-cliente" && faltanDeLaEstacion3 > 0
              ? textoDeFaltan(faltanDeLaEstacion3)
              : comoCreacionRapida && paso === "conocimiento" && cargaGuiada.faltan > 0
                ? textoDeFaltan(cargaGuiada.faltan)
                : comoCreacionRapida && paso === "probar"
                  ? alPublicar
                    ? i18nT("Published")
                    : faltanDeLaEstacion5 > 0
                      ? textoDeFaltan(faltanDeLaEstacion5)
                      : obligatorios > 0
                        ? textoDeObligatorios(obligatorios)
                        : i18nT("Ready to publish")
                  : undefined
        }
        terminado={Boolean(alPublicar)}
        avisoEnLaBurbuja={avisoVisible}
        celular={celular}
        queSigue={
          comoCreacionRapida && !alPublicar
            ? tituloSiguiente
              ? i18nT("Next: {titulo}.", { titulo: tituloSiguiente })
              : enBienvenida
                ? i18nT("Continue: it stays serving in your test chat.")
                : undefined
            : undefined
        }
        extremo={
          creacionRapida && !alPublicar ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/agents/${agente.id}`}>{i18nT("Finish later")}</Link>
            </Button>
          ) : undefined
        }
        dentroDelPanel={!enBienvenida}
        className={enBienvenida ? "flex-1" : undefined}
        // En la bienvenida y en Nuevo agente el chat va en el `celular`; `vistaPrevia` es la de Personalizar.
        vistaPrevia={enBienvenida ? undefined : vistaPrevia}
        atras={
          alPublicar
            ? undefined
            : { texto: i18nT("Back||atras"), onClick: () => mover(-1), deshabilitado: (indice === 0 && !enBienvenida) || primeroDeLaCreacion }
        }
        guardar={
          alPublicar
            ? undefined
            : ultimo && creacionRapida && puedeEditar
            ? {
                texto: i18nT("Save as draft"),
                onClick: () => void guardarComoBorrador(),
                cargando: guardarAccion.pending,
                deshabilitado: publicarAccion.pending || datosAccion.pending,
              }
            : puedeEditar && !creando
            ? {
                texto: i18nT("Save changes"),
                onClick: () => void guardarCambios(),
                // Con solo datos del cliente cambiados, el PUT es el de `datosAccion`: también cuenta.
                cargando: guardarAccion.pending || datosAccion.pending,
                deshabilitado: !hayCambios || publicarAccion.pending || datosAccion.pending,
              }
            : undefined
        }
        principal={
          alPublicar
            ? { texto: i18nT("Go to {nombreVisible}'s profile", { nombreVisible: nombreVisible || i18nT("your agent") }), onClick: () => router.push(`/agents/${agente.id}`) }
            : ultimo && enBienvenida
            ? {
                // La prueba por la conexión de pruebas es lo que deja terminar (`finalizar`).
                texto: i18nT("Publish {nombreVisible}", { nombreVisible: nombreVisible || i18nT("your agent") }),
                onClick: () => void bienvenida.terminar(),
                cargando: bienvenida.terminando,
                deshabilitado: !bienvenida.probado || bienvenida.terminando || faltanDeLaEstacion5 > 0 || obligatorios > 0,
              }
            : ultimo && creacionRapida
            ? puedeEditar
              ? {
                  texto: i18nT("Publish {nombreVisible}", { nombreVisible: nombreVisible || i18nT("your agent") }),
                  onClick: () => void publicarAlCrear(),
                  cargando: publicarAccion.pending,
                  deshabilitado:
                    publicarAccion.pending ||
                    guardarAccion.pending ||
                    datosAccion.pending ||
                    destinos.length === 0 ||
                    faltanDeLaEstacion5 > 0 ||
                    obligatorios > 0,
                }
              : undefined
            : ultimo
            ? puedeEditar
              ? {
                  texto: creando ? i18nT("Publish") : i18nT("Publish version"),
                  onClick: () => void publicar(),
                  cargando: publicarAccion.pending,
                  deshabilitado:
                    publicarAccion.pending || guardarAccion.pending || datosAccion.pending || destinos.length === 0,
                }
              : undefined
            : comoCreacionRapida
              ? {
                  texto: i18nT("Save and continue: {tituloSiguiente}", { tituloSiguiente }),
                  onClick: () => void siguienteAlCrear(),
                  cargando: guardarAccion.pending || datosAccion.pending || formasAccion.pending || preparando,
                  // En Habilidades, Datos del cliente y Datos para probar, como en la estación 1, se sigue con todas las preguntas respondidas.
                  deshabilitado:
                    (paso === "habilidades" && faltanDeLaEstacion2 > 0) ||
                    (paso === "datos-cliente" && faltanDeLaEstacion3 > 0) ||
                    (paso === "conocimiento" && cargaGuiada.faltan > 0),
                }
            : creando
              ? { texto: i18nT("Next"), onClick: () => void siguienteAlCrear(), cargando: guardarAccion.pending || preparando }
              : { texto: i18nT("Next"), onClick: () => mover(1) }
        }
      >
        <fieldset disabled={!puedeEditar} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">{PASOS[indice]?.titulo}</legend>
          {contenidoDelPaso[paso]}
          {ultimo && limite && <AvisoLimiteDePlan mensaje={limite} />}
          {errorDeBienvenida && (
            <p role="alert" className="max-w-xl text-sm text-status-danger-fg">
              {errorDeBienvenida}
            </p>
          )}
        </fieldset>
      </RecorridoDelAgente>

      {publicado && (
        <section aria-labelledby="publicado-titulo" className="flex flex-col gap-3 rounded-md border border-border-soft p-5">
          <h2 id="publicado-titulo" className="font-display text-base font-semibold text-headline">
            {i18nT("Version {version} published", { version: publicado.version.version })}
          </h2>
          {creando && (
            <p className="text-sm text-body">
              {tr("Your agent has been created. Activate it on a connection so your customers can talk to it, or <0>go to its profile</0>.", {}, [(dentro) => <Link href={`/agents/${agente.id}`} className="text-link underline-offset-2 hover:underline">{dentro}</Link>])}
            </p>
          )}
          {publicado.warnings.map((aviso) => (
            <p key={aviso} className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
              {aviso}
            </p>
          ))}
          <ul className="flex flex-col gap-3">
            {publicado.connections.map((c) => {
              const destino = destinos.find((d) => d.connection_id === c.connection_id);
              const nombre = destino?.label || destino?.channel || i18nT("the connection");
              const yaActiva = activadas.has(c.connection_id) || destino?.active_release_id === c.release_id;
              return (
                <li key={c.connection_id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="text-body">
                    <strong className="text-headline">{nombre}:</strong> {textoDeConexionPublicada(c)}
                  </span>
                  {c.release_id && !c.error && puedeActivar && !yaActiva && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={activarAccion.pending}
                      onClick={() => activar(c.connection_id, c.release_id as string, nombre)}
                    >
                      {i18nT("Activate on {nombre}", { nombre })}
                    </Button>
                  )}
                  {yaActiva && <span className="text-status-success-fg">{i18nT("Active")}</span>}
                  {c.release_id && !c.error && !puedeActivar && !yaActiva && (
                    <span className="text-text-soft">{i18nT("The business owner activates it.")}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <PanelDeAjuste
        ajuste={ajuste}
        agenteId={agente.id}
        nivel={nivelIa}
        incluyeAvanzado={incluyeAvanzado}
        puedeEditarAgente={puedeEditar}
        onNivel={setNivelIa}
        onCerrar={(cerrado) => void alCerrarAjuste(cerrado)}
      />
    </div>
  );

  if (!enBienvenida) return editor;
  // La bienvenida va a pantalla completa: el logo y «Seguir después» arriba (HU-UX-26).
  return <MarcoDeBienvenida extremo={seguirDespues()}>{editor}</MarcoDeBienvenida>;
}
