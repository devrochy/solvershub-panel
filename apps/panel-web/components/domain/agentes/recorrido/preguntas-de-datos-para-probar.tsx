"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Camera, Clock, Download, FileSpreadsheet, Sparkles, Trash2 } from "lucide-react";

import type { PreguntaDeLaLista } from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { PrecargaDeCatalogo } from "@/components/domain/precarga-de-catalogo";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dropzone } from "@/components/ui/dropzone";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type {
  CotizacionFotos,
  EstadoDatosDePrueba,
  EstadoImportacion,
  ImportacionHecha,
  LoteGenerado,
  MapeoPropuesto,
  PlantillaImportacion,
  RegistroDePrueba,
  RegistrosDePrueba,
} from "@/lib/api/types";
import {
  MAX_BYTES_FOTO,
  MAX_FOTOS,
  TIPOS_DE_FOTO,
  avisoDeIa,
  borrarImportacion,
  columnasVisibles,
  cotizarFotos,
  filasDesdeMapeo,
  leerJson,
  mapearArchivo,
  reconocerFotos,
  registrosDesdeFilas,
  resumenDeImportacionDelCatalogo,
  textoDeCotizacion,
  type FilaEditable,
} from "@/lib/carga-de-datos";
import {
  LO_DEL_TIPO,
  type TipoDeDatos,
  asignacionDelMapeo,
  cabecerasSinAsignar,
  cargadosDelTipo,
  cuantos,
  filasConAsignacion,
  leerCsv,
  metodoRecomendado,
  metodosDisponibles,
  obligatoriasSinColumna,
  origenesCargados,
  preguntasDelMetodo,
  textoDelArchivo,
  textoDelCostoPorFoto,
  type AsignacionManual,
  type MetodoDeCarga,
  type PreguntaDeCarga,
} from "@/lib/carga-de-prueba";
import { IR_A_IDENTIDAD, conteoLegible, llamarDatosDePrueba, resumenDelLote } from "@/lib/datos-de-prueba";
import { quoted, joinList, t, tr } from "@/lib/i18n";

/** Lo que se cargó en esta visita: el resumen largo (pregunta abierta) y el corto (respondida). */
type Hecho = { resumen: string; corto: string };

/** El CSV subido: lo que propuso la API y la tabla leída en el navegador, para asignar columnas a mano. */
type ArchivoSubido = { nombre: string; leidas: number; mapeo: MapeoPropuesto; tabla: string[][] | null };

type Disponible = { prueba: EstadoDatosDePrueba | null; plantilla: PlantillaImportacion | null; metodos: MetodoDeCarga[] };

const ICONO: Record<MetodoDeCarga, ReactNode> = {
  ia: <Sparkles className="h-5 w-5" />,
  csv: <FileSpreadsheet className="h-5 w-5" />,
  fotos: <Camera className="h-5 w-5" />,
  despues: <Clock className="h-5 w-5" />,
};

function tituloDelMetodo(m: MetodoDeCarga): string {
  return { ia: t("Generate with AI"), csv: t("Upload a file (CSV)"), fotos: t("From photos"), despues: t("I'll do it later") }[m];
}

function ayudaDelMetodo(m: MetodoDeCarga, varios: string): string {
  if (m === "ia") return t("Creates sample {varios} from your business's description. Testing only.", { varios });
  if (m === "csv") return t("Your list with your columns. We recognize the familiar ones and you review before loading.");
  if (m === "fotos") return t("One photo per product: the AI suggests name, category, and price. It costs credits and we tell you how many first.");
  return t("Your agent replies without {varios} for now. You can load them later from its profile.", { varios });
}

/**
 * Estación 4 · Datos para probar de la ruta (HU-UX-30, tableros `E4` variante `guiada` y `E4-M-nuevo`): la carga
 * guiada, una pregunta a la vez, para `ListaDePreguntas`. Es un hook porque la estación lleva estado propio
 * (lo que la API ofrece, el archivo, las fotos y lo cargado) y lo conserva si el dueño va y vuelve:
 * 1. «¿Cómo le damos {productos} para probar?»: solo las formas que la API ofrece para este agente y este
 *    entorno, y siempre «Lo hago después», que termina la estación;
 * 2. «Sube tu archivo» o «Sube las fotos de tus productos» (CSV y fotos), o «Genera {productos} de ejemplo»
 *    (IA, que escribe al generar: no hay precarga que revisar);
 * 3. «Revisa lo que vamos a cargar»: la precarga editable, quitar filas y confirmar (CSV y fotos);
 * 4. «Pruébalo con tus {productos}»: lo cargado, que el celular usa en sus frases y respuestas.
 *
 * Cada pregunta deja seguir solo cuando su acción terminó. «Opciones avanzadas» (dueño, 2026-11-26): la plantilla
 * CSV, asignar columnas a mano, el costo de las fotos y ver y borrar lo cargado. `sinEnlaces` (bienvenida): lo que
 * sacaría del recorrido va como texto.
 */
export function useDatosParaProbar({
  agenteId,
  tipo,
  activo,
  sinEnlaces = false,
  onCargados,
}: {
  agenteId: string;
  tipo: TipoDeDatos | null;
  /** Mientras sea `false` no se pide nada a la API; al pasar a `true`, una vez. */
  activo: boolean;
  sinEnlaces?: boolean;
  /** Lo cargado, para el celular y el resumen de la estación 5. */
  onCargados: (registros: RegistroDePrueba[]) => void;
}) {
  const confirm = useConfirm();
  const deTipo = tipo ?? "ventas";
  const { varios } = LO_DEL_TIPO[deTipo];
  const [disponible, setDisponible] = useState<Disponible | null>(null);
  const [metodo, setMetodo] = useState<MetodoDeCarga>("despues");
  const [abierta, setAbierta] = useState(0);
  const [archivo, setArchivo] = useState<ArchivoSubido | null>(null);
  const [asignacion, setAsignacion] = useState<AsignacionManual>({});
  const [filas, setFilas] = useState<FilaEditable[]>([]);
  // Cambia cuando las filas se rehacen desde afuera de la precarga (columnas a mano): la revisión vuelve a empezar.
  const [versionDeFilas, setVersionDeFilas] = useState(0);
  const [fotos, setFotos] = useState<File[]>([]);
  const [cotizacion, setCotizacion] = useState<CotizacionFotos | null>(null);
  const [avance, setAvance] = useState<{ hechas: number; total: number } | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<Hecho | null>(null);
  // `null`: la API de registros no existe aquí (fuera de test); entonces lo cargado es lo que se acaba de importar.
  const [registros, setRegistros] = useState<RegistroDePrueba[] | null>(null);
  const [locales, setLocales] = useState<RegistroDePrueba[]>([]);
  const [costoPorFoto, setCostoPorFoto] = useState<CotizacionFotos | null>(null);
  const [borrando, setBorrando] = useState<"generado" | "importado" | null>(null);
  // Se ve en «Lo ya cargado», sea cual sea la pregunta abierta.
  const [errorDeBorrado, setErrorDeBorrado] = useState<string | null>(null);

  const cargados = registros && registros.length > 0 ? registros : locales;
  useEffect(() => {
    onCargados(cargados);
    // `onCargados` es un aviso: no se repite si cambia la función, solo si cambia lo cargado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargados]);

  async function refrescarRegistros() {
    const r = await leerJson<RegistrosDePrueba>(`/api/agents/${agenteId}/test-data/records`);
    setRegistros(r.ok && Array.isArray(r.data?.registros) ? r.data.registros : null);
  }

  // Se pide una vez, al llegar a la estación; después lo conserva aunque el dueño vaya y vuelva.
  const yaDisponible = disponible !== null;
  useEffect(() => {
    if (!activo || yaDisponible) return;
    let vivo = true;
    void Promise.all([
      leerJson<EstadoDatosDePrueba>(`/api/agents/${agenteId}/test-data`),
      leerJson<EstadoImportacion>(`/api/agents/${agenteId}/import-data`),
      leerJson<RegistrosDePrueba>(`/api/agents/${agenteId}/test-data/records`),
    ]).then(([p, i, r]) => {
      if (!vivo) return;
      // Un 404 quiere decir que la forma no existe aquí (p. ej. generar fuera de test): no se ofrece.
      const prueba = p.ok && p.data?.disponible ? p.data : null;
      const plantilla = i.ok && i.data?.disponible && i.data.plantilla ? i.data.plantilla : null;
      const metodos = metodosDisponibles(prueba, plantilla);
      setDisponible({ prueba, plantilla, metodos });
      setMetodo(metodoRecomendado(metodos));
      setRegistros(r.ok && Array.isArray(r.data?.registros) ? r.data.registros : null);
      // El costo por foto, fijo en «Opciones avanzadas»: la cotización de una foto no cobra.
      if (plantilla?.importa_fotos) void cotizarFotos(agenteId, 1).then((c) => c.ok && setCostoPorFoto(c.data));
    });
    return () => {
      vivo = false;
    };
  }, [activo, agenteId, yaDisponible]);

  const preguntasDeCarga = preguntasDelMetodo(metodo);
  const indiceDe = (p: PreguntaDeCarga) => preguntasDeCarga.indexOf(p);

  function elegir(m: MetodoDeCarga) {
    if (m === metodo) return;
    setMetodo(m);
    setError(null);
    setHecho(null);
    // Cada forma empieza su propia carga (como al cambiar de CSV a fotos en Personalizar).
    setArchivo(null);
    setFilas([]);
    setFotos([]);
    setCotizacion(null);
  }

  async function generar() {
    setError(null);
    setTrabajando(true);
    const r = await llamarDatosDePrueba<LoteGenerado>(agenteId, "POST");
    setTrabajando(false);
    if (!r.ok) {
      setError(
        r.code === "descripcion_requerida"
          ? t("Your business's description is missing: write it in Settings › Identity and try again.")
          : r.error,
      );
      return;
    }
    setHecho({ resumen: resumenDelLote(r.data), corto: conteoLegible(r.data.conteos) });
    await refrescarRegistros();
  }

  async function alElegirCsv(elegido: File | null) {
    setError(null);
    setArchivo(null);
    setFilas([]);
    setHecho(null);
    if (!elegido) return;
    setTrabajando(true);
    const [r, tabla] = await Promise.all([
      mapearArchivo(agenteId, elegido),
      // La tabla se lee aquí solo para asignar columnas a mano; si no se puede, esa opción no aparece.
      textoDelArchivo(elegido)
        .then(leerCsv)
        .catch(() => null),
    ]);
    setTrabajando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (r.data.columnas_faltantes.length > 0) {
      setError(
        t("We didn't find in your file: {columnas_faltantes}. Assign them in “Advanced options” or fill in the cells before confirming.", { columnas_faltantes: r.data.columnas_faltantes.join(", ") }),
      );
    }
    setArchivo({ nombre: elegido.name, leidas: r.data.filas.length, mapeo: r.data, tabla });
    setAsignacion(asignacionDelMapeo(r.data.mapeo));
    setFilas(filasDesdeMapeo(r.data));
    setVersionDeFilas((v) => v + 1);
  }

  async function alElegirFotos(elegidas: File[]) {
    setError(null);
    const todas = [...fotos, ...elegidas].slice(0, MAX_FOTOS);
    if (fotos.length + elegidas.length > MAX_FOTOS) setError(t("The first {MAX_FOTOS} photos of this batch are taken.", { MAX_FOTOS }));
    setFotos(todas);
    setCotizacion(null);
    const r = await cotizarFotos(agenteId, todas.length);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setCotizacion(r.data);
  }

  async function reconocer() {
    setError(null);
    setHecho(null);
    setTrabajando(true);
    setAvance({ hechas: 0, total: fotos.length });
    const r = await reconocerFotos(agenteId, fotos, filas, (actuales, hechas) => {
      setFilas(actuales);
      setAvance({ hechas, total: fotos.length });
    });
    setError(r.error);
    setFotos([]);
    setCotizacion(null);
    setTrabajando(false);
  }

  async function importado(h: ImportacionHecha, confirmadas: FilaEditable[]) {
    const resumen = resumenDeImportacionDelCatalogo(h);
    setHecho({ resumen, corto: resumen.replace(/^(Listo|Done): /, "").replace(/\.$/, "") });
    setLocales(registrosDesdeFilas(confirmadas, h.plantilla));
    await refrescarRegistros();
  }

  function usarColumnas() {
    if (!archivo?.tabla) return;
    setFilas(filasConAsignacion(archivo.tabla, asignacion, archivo.mapeo.mapeo));
    setVersionDeFilas((v) => v + 1);
    setHecho(null);
    setError(null);
    // Con columnas nuevas hay que revisar otra vez: se vuelve a la revisión si ya se había pasado.
    setAbierta((a) => Math.min(a, indiceDe("revision")));
  }

  async function borrar(que: "generado" | "importado") {
    const ok = await confirm({
      title: que === "generado" ? t("Delete the generated data?") : t("Delete the imported data?"),
      description:
        que === "generado"
          ? t("All test data generated for this agent is removed. What you imported or created manually doesn't change.")
          : t("Everything imported for this agent is removed. Generated and manually created data don't change."),
      confirmLabel: t("Delete||borrar"),
      destructive: true,
    });
    if (!ok) return;
    setErrorDeBorrado(null);
    setBorrando(que);
    const r = que === "generado" ? await llamarDatosDePrueba<unknown>(agenteId, "DELETE") : await borrarImportacion(agenteId);
    setBorrando(null);
    if (!r.ok) {
      setErrorDeBorrado(r.error);
      return;
    }
    setLocales([]);
    setHecho(null);
    // Lo cargado ya no está: la estación vuelve a la carga (la primera pregunta queda respondida).
    setAbierta((a) => Math.min(a, 1));
    await refrescarRegistros();
  }

  const enlace = (href: string, texto: string) =>
    sinEnlaces ? (
      <strong className="font-medium text-headline">{texto}</strong>
    ) : (
      <Link className="text-link underline" href={href} target="_blank">
        {texto}
      </Link>
    );

  if (!disponible) {
    return {
      listo: false,
      // Mientras llega la respuesta: lo que se le anunció a cada tipo (`estacionesDelTipo`).
      hayQueElegir: tipo === "ventas",
      preguntas: [] as PreguntaDeLaLista[],
      abierta: 0,
      onAbrir: setAbierta,
      faltan: 1,
      avanzadas: null,
    };
  }

  const { prueba, plantilla, metodos } = disponible;
  const soloDespues = metodos.length === 1;
  const delTipo = cargadosDelTipo(deTipo, cargados);
  const metodoElegido = metodo;

  const pMetodo: PreguntaDeLaLista = {
    id: "metodo",
    titulo: t("How do we give it {varios} to test with?", { varios }),
    ayuda: soloDespues
      ? t("There's no data to load from here for this agent. You can still test it and load data later.")
      : prueba
        ? t("With sample data you see how it replies before publishing. What you load here stays in your test environment.")
        : t("With your data you see how it replies before publishing."),
    respuesta: tituloDelMetodo(metodoElegido),
    contenido: (
      <div className="flex flex-col gap-3">
        <GrupoDeOpciones unica titulo={t("How to load the {varios}", { varios })} tituloOculto className="grid gap-3 sm:grid-cols-2">
          {metodos.map((m) => (
            <TarjetaElegible
              key={m}
              nombre="metodo-de-carga"
              valor={m}
              elegida={metodoElegido === m}
              onElegir={() => elegir(m)}
              titulo={tituloDelMetodo(m)}
              ayuda={ayudaDelMetodo(m, varios)}
              icono={ICONO[m]}
              baldosa
              className="w-full"
            />
          ))}
        </GrupoDeOpciones>
        {delTipo.length > 0 && (
          <p className="text-sm text-text-soft">
            {t("It already has {cuantos} to test with. You can view and delete them in “Advanced options”.", { cuantos: cuantos(deTipo, delTipo.length) })}
          </p>
        )}
      </div>
    ),
  };

  const visibles = plantilla ? columnasVisibles(plantilla) : [];
  const sinAsignar = archivo ? cabecerasSinAsignar(archivo.mapeo.mapeo) : [];
  const pArchivo: PreguntaDeLaLista =
    metodoElegido === "fotos"
      ? {
          id: "archivo",
          titulo: t("Upload photos of your products"),
          ayuda: t("We show you what the AI suggests for each photo before loading anything."),
          respuesta: filas.length === 1 ? t("{length} photo recognized", { length: filas.length }) : t("{length} photos recognized", { length: filas.length }),
          puedeContinuar: filas.length > 0 && !trabajando,
          contenido: (
            <div className="flex flex-col gap-3">
              <Dropzone
                accept={TIPOS_DE_FOTO}
                maxBytes={MAX_BYTES_FOTO}
                disabled={trabajando}
                label={t("Drag, paste, or choose photos of your products")}
                hint={t("PNG, JPEG, or WebP up to 5 MB. Up to {MAX_FOTOS} per batch; one photo is one product.", { MAX_FOTOS })}
                onFiles={(f) => void alElegirFotos(f)}
                onReject={(m) => setError(m)}
              />
              {fotos.length > 0 && (
                <div className="flex flex-col gap-2 rounded-md border border-border-soft p-3" aria-live="polite">
                  <p className="text-sm text-headline">
                    {fotos.length === 1 ? t("{length} photo selected", { length: fotos.length }) : t("{length} photos selected", { length: fotos.length })}
                  </p>
                  {cotizacion ? (
                    <>
                      <p className="text-sm text-body">{textoDeCotizacion(cotizacion)}</p>
                      {!cotizacion.alcanza && (
                        <p className="text-sm text-status-warning-fg">
                          {tr("This month's credit isn't enough for all of them. Remove photos or check your {enlace}.", { enlace: enlace("/plan", t("plan and usage")) })}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-text-soft">{t("Calculating how many credits it costs…")}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="accent"
                      onClick={() => void reconocer()}
                      loading={trabajando}
                      disabled={trabajando || !cotizacion || !cotizacion.alcanza}
                    >
                      {cotizacion
                        ? (fotos.length === 1 ? cotizacion.creditos === 1 ? t("Recognize {length} photo for {creditos} credit", { length: fotos.length, creditos: cotizacion.creditos }) : t("Recognize {length} photo for {creditos} credits", { length: fotos.length, creditos: cotizacion.creditos }) : cotizacion.creditos === 1 ? t("Recognize {length} photos for {creditos} credit", { length: fotos.length, creditos: cotizacion.creditos }) : t("Recognize {length} photos for {creditos} credits", { length: fotos.length, creditos: cotizacion.creditos }))
                        : t("Recognize photos")}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={trabajando}
                      onClick={() => {
                        setFotos([]);
                        setCotizacion(null);
                      }}
                    >
                      {t("Remove the photos")}
                    </Button>
                  </div>
                </div>
              )}
              {avance && trabajando && (
                <p className="text-sm text-text-soft" aria-live="polite">
                  {t("Recognizing {min} of {total}…", { min: Math.min(avance.hechas + 1, avance.total), total: avance.total })}
                </p>
              )}
              {filas.length > 0 && !trabajando && (
                <p role="status" className="text-sm text-body">
                  {filas.length === 1 ? t("{length} photo recognized: you review it in the next question.", { length: filas.length }) : t("{length} photos recognized: you review them in the next question.", { length: filas.length })}
                </p>
              )}
              <FormFeedback error={error} />
            </div>
          ),
        }
      : {
          id: "archivo",
          titulo: t("Upload your file"),
          ayuda: t("The first row holds the column names."),
          respuesta: archivo ? (archivo.leidas === 1 ? t("{nombre} · {leidas} row", { nombre: archivo.nombre, leidas: archivo.leidas }) : t("{nombre} · {leidas} rows", { nombre: archivo.nombre, leidas: archivo.leidas })) : undefined,
          puedeContinuar: filas.length > 0 && !trabajando,
          contenido: (
            <div className="flex flex-col gap-3">
              <Field
                label={t("Your CSV file")}
                htmlFor={`archivo-de-prueba-${agenteId}`}
                help={
                  plantilla
                    ? t("Up to {tope_filas} rows and {round} MB, separated by commas or semicolons. From Excel: “Save as” CSV.", { tope_filas: plantilla.tope_filas, round: Math.round(plantilla.tope_bytes / 1_000_000) })
                    : undefined
                }
              >
                <Input
                  id={`archivo-de-prueba-${agenteId}`}
                  type="file"
                  accept=".csv,text/csv"
                  disabled={trabajando}
                  onChange={(e) => void alElegirCsv(e.target.files?.[0] ?? null)}
                />
              </Field>
              {visibles.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-text-soft">
                  <span>{t("We recognize columns like:")}</span>
                  {visibles.slice(0, 5).map((c) => (
                    <code key={c} className="rounded-sm bg-surface-2 px-2 py-0.5 font-mono text-xs text-headline">
                      {c}
                    </code>
                  ))}
                </div>
              )}
              {trabajando && <p className="text-sm text-text-soft">{t("Reading your file…")}</p>}
              {archivo && avisoDeIa(archivo.mapeo) && <p className="text-sm text-body">{avisoDeIa(archivo.mapeo)}</p>}
              {sinAsignar.length > 0 && (
                <p className="text-sm text-body">
                  {t("We didn't recognize {sinAsignar}: it isn't loaded. If it's a useful column, assign it in “Advanced options”.", { sinAsignar: sinAsignar.map((c) => quoted(c)).join(", ") })}
                </p>
              )}
              {archivo && filas.length > 0 && (
                <p role="status" className="text-sm text-body">
                  {archivo.leidas === 1 ? t("We read {leidas} row: you review it in the next question.", { leidas: archivo.leidas }) : t("We read {leidas} rows: you review them in the next question.", { leidas: archivo.leidas })}
                </p>
              )}
              <FormFeedback error={error} />
            </div>
          ),
        };

  const pGenerar: PreguntaDeLaLista = {
    id: "generar",
    titulo: t("Generate sample {varios}", { varios }),
    ayuda: t("The AI creates them from your business's description. If there was already test data, the new data replaces it."),
    respuesta: hecho?.corto,
    puedeContinuar: hecho !== null && !trabajando,
    contenido: (
      <div className="flex flex-col gap-3">
        {prueba?.falta_descripcion && (
          <p className="text-sm text-body">
            {tr("Generating needs your business's description. Write it in {enlace} and try again.", { enlace: enlace(IR_A_IDENTIDAD, t("Settings › Identity")) })}
          </p>
        )}
        {hecho && (
          <p role="status" className="text-sm text-body">
            {hecho.resumen}
          </p>
        )}
        {hecho && delTipo.length > 0 && <ListaDeCargados registros={delTipo} />}
        <div>
          <Button
            variant={hecho ? "outline" : "accent"}
            onClick={() => void generar()}
            loading={trabajando}
            disabled={trabajando}
          >
            <Sparkles aria-hidden /> {trabajando ? t("Generating…") : hecho ? t("Generate other {varios}", { varios }) : t("Generate {varios}", { varios })}
          </Button>
        </div>
        <FormFeedback error={error} />
      </div>
    ),
  };

  const pRevision: PreguntaDeLaLista = {
    id: "revision",
    titulo: t("Review what we're going to load"),
    ayuda: t("Fix whatever's needed, remove the rows you don't want, and confirm the upload."),
    respuesta: hecho?.corto,
    puedeContinuar: hecho !== null,
    contenido: hecho ? (
      <p role="status" className="text-sm text-body">
        {hecho.resumen}
      </p>
    ) : plantilla && filas.length > 0 ? (
      <PrecargaDeCatalogo
        key={versionDeFilas}
        agenteId={agenteId}
        plantilla={plantilla}
        filas={filas}
        onFilas={setFilas}
        onImportado={(h, f) => void importado(h, f)}
        ocupado={trabajando}
      />
    ) : (
      <p className="text-sm text-body">{t("No rows left: upload the file or photos again.")}</p>
    ),
  };

  const pPrueba: PreguntaDeLaLista = {
    id: "prueba",
    titulo: t("Test it with your {varios}", { varios }),
    ayuda: t("Tap a question on the phone: it replies with what you loaded."),
    respuesta: delTipo.length > 0 ? t("{cuantos} · ready to test", { cuantos: cuantos(deTipo, delTipo.length) }) : t("Ready to test"),
    contenido:
      delTipo.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-headline">{t("What it has to reply with:")}</p>
          <ListaDeCargados registros={delTipo} />
        </div>
      ) : (
        <p className="text-sm text-body">{t("It's loaded. The phone uses it in its replies.")}</p>
      ),
  };

  const porPregunta: Record<PreguntaDeCarga, PreguntaDeLaLista> = {
    metodo: pMetodo,
    archivo: pArchivo,
    generar: pGenerar,
    revision: pRevision,
    prueba: pPrueba,
  };
  const preguntas = preguntasDeCarga.map((p) => porPregunta[p]);
  const enLista = Math.min(abierta, preguntas.length);

  // «Opciones avanzadas» (dueño, 2026-11-26): lo que haya para este agente.
  const partes = [
    plantilla && t("CSV template"),
    plantilla && t("manual columns"),
    plantilla?.importa_fotos && t("photo cost"),
    registros !== null && t("already loaded"),
  ].filter((x): x is string => Boolean(x));
  const descripcion = partes.length
    ? `${joinList(partes)}.`.replace(/^./, (c) => c.toUpperCase())
    : "";
  const origenes = origenesCargados(registros ?? []);

  const avanzadas: { descripcion: string; contenido: ReactNode } | null = partes.length
    ? {
        descripcion,
        contenido: (
          <>
            {plantilla && (
              <section aria-labelledby="carga-plantilla" className="flex flex-col gap-2">
                <h3 id="carga-plantilla" className="font-display text-base font-semibold text-headline">
                  {t("CSV template||plantilla-csv")}
                </h3>
                <p className="text-sm text-body">
                  {t("Download it, fill it with your {varios}, and upload it in “Upload a file (CSV)”. These are its columns (* = required):", { varios })}
                </p>
                <ul className="flex flex-wrap gap-1.5" aria-label={t("Template columns")}>
                  {plantilla.columnas
                    .filter((c) => visibles.includes(c.nombre))
                    .map((c) => (
                      <li key={c.nombre}>
                        <code className="rounded-sm bg-surface-2 px-2 py-0.5 font-mono text-xs text-headline">
                          {c.nombre}
                          {c.obligatoria ? " *" : ""}
                        </code>
                      </li>
                    ))}
                </ul>
                <div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/agents/${agenteId}/import-data/template.csv`} download={`plantilla-${plantilla.id}.csv`}>
                      <Download aria-hidden /> {t("Download the template")}
                    </a>
                  </Button>
                </div>
              </section>
            )}
            {plantilla && (
              <section aria-labelledby="carga-columnas" className="flex flex-col gap-2">
                <h3 id="carga-columnas" className="font-display text-base font-semibold text-headline">
                  {t("Assign columns manually")}
                </h3>
                {archivo?.tabla ? (
                  <ColumnasAMano
                    mapeo={archivo.mapeo.mapeo}
                    columnas={visibles}
                    asignacion={asignacion}
                    onAsignar={(cabecera, columna) => setAsignacion((a) => ({ ...a, [cabecera]: columna }))}
                    faltantes={obligatoriasSinColumna(plantilla, asignacion)}
                    onUsar={usarColumnas}
                  />
                ) : (
                  <p className="text-sm text-body">
                    {t("Upload your file in “Upload a file (CSV)” and choose here which column each of yours goes to, if we didn't recognize it.")}
                  </p>
                )}
              </section>
            )}
            {plantilla?.importa_fotos && (
              <section aria-labelledby="carga-costo" className="flex flex-col gap-2">
                <h3 id="carga-costo" className="font-display text-base font-semibold text-headline">
                  {t("Cost of loading from photos")}
                </h3>
                <p className="text-sm text-body">
                  {costoPorFoto ? textoDelCostoPorFoto(costoPorFoto) : t("Recognizing photos costs credits: we tell you how many first.")}
                </p>
              </section>
            )}
            {registros !== null && (
              <section aria-labelledby="carga-lo-cargado" className="flex flex-col gap-2">
                <h3 id="carga-lo-cargado" className="font-display text-base font-semibold text-headline">
                  {t("Already loaded")}
                </h3>
                {registros.length === 0 ? (
                  <p className="text-sm text-body">{t("It has no test data yet.")}</p>
                ) : (
                  <ul
                    aria-label={t("Already loaded")}
                    className="flex max-h-60 flex-col divide-y divide-border-soft overflow-y-auto rounded-md border border-border-soft"
                  >
                    {registros.map((r, i) => (
                      <li key={`${r.tipo}-${r.nombre}-${i}`} className="flex flex-wrap items-baseline gap-x-2 px-3 py-2 text-sm">
                        <span className="text-headline">{r.nombre}</span>
                        {r.detalle && <span className="text-text-soft">· {r.detalle}</span>}
                        <span className="ml-auto text-xs text-text-soft">{r.origen === "importacion" ? t("Imported") : t("Generated")}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {(origenes.generado || origenes.importado) && (
                  <div className="flex flex-wrap gap-2">
                    {origenes.generado && (
                      <Button variant="outline" size="sm" onClick={() => void borrar("generado")} loading={borrando === "generado"} disabled={borrando !== null}>
                        <Trash2 aria-hidden /> {t("Delete generated data")}
                      </Button>
                    )}
                    {origenes.importado && (
                      <Button variant="outline" size="sm" onClick={() => void borrar("importado")} loading={borrando === "importado"} disabled={borrando !== null}>
                        <Trash2 aria-hidden /> {t("Delete imported data")}
                      </Button>
                    )}
                  </div>
                )}
                <FormFeedback error={errorDeBorrado} />
              </section>
            )}
          </>
        ),
      }
    : null;

  return {
    listo: true,
    /** Hay alguna forma de cargar datos además de «Lo hago después». */
    hayQueElegir: disponible.metodos.length > 1,
    preguntas,
    abierta: enLista,
    onAbrir: setAbierta,
    faltan: preguntas.length - enLista,
    avanzadas,
  };
}

/** Lo cargado, como chips con su detalle (precio, duración…). */
function ListaDeCargados({ registros }: { registros: readonly RegistroDePrueba[] }) {
  const vistos = registros.slice(0, 8);
  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("What's loaded")}>
      {vistos.map((r, i) => (
        <li
          key={`${r.nombre}-${i}`}
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-focus/45 bg-focus/10 px-3.5 text-sm text-headline"
        >
          <span>{r.nombre}</span>
          {r.detalle && <span className="text-text-soft tabular-nums">{r.detalle}</span>}
        </li>
      ))}
      {registros.length > vistos.length && (
        <li className="inline-flex min-h-10 items-center px-1 text-sm text-text-soft">{t("and {length} more", { length: registros.length - vistos.length })}</li>
      )}
    </ul>
  );
}

/** «Asignar columnas a mano»: cada cabecera del archivo con su columna de la plantilla. */
function ColumnasAMano({
  mapeo,
  columnas,
  asignacion,
  onAsignar,
  faltantes,
  onUsar,
}: {
  mapeo: MapeoPropuesto["mapeo"];
  columnas: string[];
  asignacion: AsignacionManual;
  onAsignar: (cabecera: string, columna: string | null) => void;
  faltantes: string[];
  onUsar: () => void;
}) {
  const propuesta = asignacionDelMapeo(mapeo);
  const cambio = mapeo.some((a) => (asignacion[a.cabecera] ?? null) !== (propuesta[a.cabecera] ?? null));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{t("Choose which column each one in your file goes to. “Not used” leaves it out.")}</p>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {mapeo.map((a, i) => {
          const id = `columna-a-mano-${i}`;
          return (
            <div key={a.cabecera} className="flex flex-col gap-1">
              <label htmlFor={id} className="text-sm text-headline">
                {quoted(a.cabecera)}
                {a.origen === "ninguno" && <span className="text-text-soft"> {`· ${t("we didn't recognize it")}`}</span>}
                {a.origen === "ia" && <span className="text-text-soft"> {`· ${t("suggested by the AI")}`}</span>}
              </label>
              <Select id={id} value={asignacion[a.cabecera] ?? ""} onChange={(e) => onAsignar(a.cabecera, e.target.value || null)}>
                <option value="">{t("Not used")}</option>
                {columnas.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          );
        })}
      </div>
      {faltantes.length > 0 && (
        <p className="text-sm text-status-warning-fg">{t("No column fills {faltantes}: complete them during review.", { faltantes: faltantes.map((c) => quoted(c)).join(", ") })}</p>
      )}
      <div>
        <Button variant="outline" size="sm" onClick={onUsar} disabled={!cambio}>
          {t("Use these columns")}
        </Button>
      </div>
    </div>
  );
}
