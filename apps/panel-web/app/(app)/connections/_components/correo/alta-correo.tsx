"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Stepper, type StepItem } from "@/components/ui/stepper";
import {
  BFF_CORREO,
  cuerpoDeGuardado,
  cuerpoDePrueba,
  datosIniciales,
  ERROR_PRUEBA_CORREO,
  erroresDeDatos,
  huellaDePrueba,
  limpiaContrasena,
  PASOS_CORREO,
  pasoParaCorregir,
  TEXTO_GUARDAR_SIN_PROBAR,
  type DatosCorreo,
  type ErroresDatos,
  type IdPasoCorreo,
  type ProveedorCorreo,
  type ResultadoPruebaCorreo,
} from "@/lib/conexion-correo";

import { PasoDatos } from "./paso-datos";
import { PasoGuia } from "./paso-guia";
import { PasoProbar } from "./paso-probar";
import { PasoProveedor } from "./paso-proveedor";
import { t } from "@/lib/i18n";

type Fallo = { error?: string; code?: string };

/**
 * Alta guiada del correo SMTP (HU-CONN-31, SPEC-56), dentro del diálogo «Agregar conexión»:
 * 1) elegir el proveedor del catálogo (o «Otro»); 2) la guía de ese proveedor con su usuario y contraseña;
 * 3) los datos, con servidor, puerto y seguridad ya llenos y plegados; 4) probar con un correo real y guardar.
 * No hay «Volver»: los pasos ya hechos del `Stepper` se pueden abrir. La contraseña vive solo en este estado.
 */
export function AltaCorreo({ onConectada }: { onConectada: () => void }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [paso, setPaso] = useState<IdPasoCorreo>("proveedor");
  const [proveedores, setProveedores] = useState<ProveedorCorreo[] | null>(null);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [proveedor, setProveedor] = useState<ProveedorCorreo | null>(null);
  const [datos, setDatos] = useState<DatosCorreo | null>(null);
  const [errores, setErrores] = useState<ErroresDatos>({});
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoPruebaCorreo | null>(null);
  const [probado, setProbado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<{ error: string; code?: string } | null>(null);
  const encabezado = useRef<HTMLHeadingElement>(null);
  const alMontar = useRef(true);

  useEffect(() => {
    let vivo = true;
    fetch(`${BFF_CORREO}/email-providers`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as { providers?: ProveedorCorreo[]; error?: string } | null;
        if (!vivo) return;
        if (res.ok && json?.providers) setProveedores(json.providers);
        else setErrorCatalogo(json?.error ?? t("Couldn't load the provider list."));
      })
      .catch(() => {
        if (vivo) setErrorCatalogo(t("Couldn't load the provider list."));
      });
    return () => {
      vivo = false;
    };
  }, []);

  // Al cambiar de paso el foco va al título del paso, para quien navega con teclado o lector de pantalla.
  useEffect(() => {
    if (alMontar.current) {
      alMontar.current = false;
      return;
    }
    encabezado.current?.focus();
  }, [paso]);

  const indice = PASOS_CORREO.findIndex((p) => p.id === paso);
  const vigente = datos !== null && probado === huellaDePrueba(datos) && resultado?.ok === true;

  function elegirProveedor(p: ProveedorCorreo) {
    // Cambiar de proveedor reinicia los datos; elegir el mismo conserva lo escrito.
    if (proveedor?.id !== p.id) {
      setProveedor(p);
      setDatos(datosIniciales(p));
      setErrores({});
      setResultado(null);
      setProbado(null);
      setErrorGuardar(null);
    }
    setPaso("guia");
  }

  function irA(id: string) {
    setPaso(id as IdPasoCorreo);
  }

  function aProbar() {
    if (!datos) return;
    const encontrados = erroresDeDatos(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    setPaso("probar");
  }

  async function probar() {
    if (!datos) return;
    setProbando(true);
    setResultado(null);
    setErrorGuardar(null);
    const huella = huellaDePrueba(datos);
    let salida: ResultadoPruebaCorreo;
    try {
      const res = await fetch(`${BFF_CORREO}/email_smtp/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpoDePrueba(datos)),
      });
      const json = (await res.json().catch(() => null)) as (Partial<ResultadoPruebaCorreo> & Fallo) | null;
      salida =
        json && typeof json.ok === "boolean" && json.codigo && json.mensaje
          ? (json as ResultadoPruebaCorreo)
          : { ok: false, codigo: "envio_fallo", mensaje: json?.error ?? ERROR_PRUEBA_CORREO() };
    } catch {
      salida = { ok: false, codigo: "envio_fallo", mensaje: ERROR_PRUEBA_CORREO() };
    }
    setProbando(false);
    setResultado(salida);
    setProbado(salida.ok ? huella : null);
    // Un rechazo de la contraseña la vacía: hay que escribirla de nuevo, no reenviar la misma.
    if (!salida.ok && limpiaContrasena(salida.codigo)) setDatos((d) => (d ? { ...d, contrasena: "" } : d));
  }

  async function guardar() {
    if (!datos) return;
    setErrorGuardar(null);
    setGuardando(true);
    try {
      const res = await fetch(`${BFF_CORREO}/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpoDeGuardado(datos)),
      });
      if (res.ok) {
        onConectada();
        router.refresh();
        return;
      }
      const json = (await res.json().catch(() => null)) as Fallo | null;
      setErrorGuardar({ error: json?.error ?? t("Couldn't save the connection."), code: json?.code });
    } catch {
      setErrorGuardar({ error: t("Couldn't save the connection.") });
    } finally {
      setGuardando(false);
    }
  }

  async function guardarSinProbar() {
    const sigue = await confirmar({
      title: t("Save without a successful test?"),
      description: TEXTO_GUARDAR_SIN_PROBAR(),
      confirmLabel: t("I understand, save without testing"),
      cancelLabel: t("Keep testing"),
    });
    if (sigue) await guardar();
  }

  const pasos: StepItem[] = PASOS_CORREO.map((p, i) => ({
    id: p.id,
    title: p.titulo,
    state: i === indice ? "current" : i < indice ? "complete" : "upcoming",
    stateLabel: i < indice ? t("done") : undefined,
  }));

  const corregir = resultado && !resultado.ok ? pasoParaCorregir(resultado.codigo) : null;

  return (
    <div className="flex flex-col gap-5">
      <Stepper label={t("Steps to connect your email")} puntos steps={pasos} onSelect={irA} />

      {errorCatalogo && <FormFeedback error={errorCatalogo} />}

      {paso === "proveedor" && (
        <PasoProveedor
          encabezado={encabezado}
          proveedores={proveedores}
          elegido={proveedor?.id ?? null}
          onElegir={elegirProveedor}
        />
      )}

      {paso === "guia" && proveedor && (
        <PasoGuia encabezado={encabezado} proveedor={proveedor} onSeguir={() => setPaso("datos")} />
      )}

      {paso === "datos" && proveedor && datos && (
        <PasoDatos
          encabezado={encabezado}
          proveedor={proveedor}
          datos={datos}
          errores={errores}
          onCambio={(d) => {
            setDatos(d);
            setResultado(null);
            setProbado(null);
          }}
          onSeguir={aProbar}
        />
      )}

      {paso === "probar" && proveedor && datos && (
        <PasoProbar
          encabezado={encabezado}
          proveedor={proveedor}
          datos={datos}
          resultado={resultado}
          vigente={vigente}
          probando={probando}
          guardando={guardando}
          corregir={corregir}
          onProbar={() => void probar()}
          onCorregir={(id) => {
            setPaso(id);
          }}
          onGuardar={() => void guardar()}
          onGuardarSinProbar={() => void guardarSinProbar()}
          onContrasena={(contrasena) => setDatos({ ...datos, contrasena })}
          error={errorGuardar ? <ResultadoConPlan error={errorGuardar.error} code={errorGuardar.code} /> : null}
        />
      )}

      {paso !== "proveedor" && !proveedor && (
        <Button type="button" variant="outline" onClick={() => setPaso("proveedor")} className="self-start">
          {t("Choose provider")}
        </Button>
      )}
    </div>
  );
}
