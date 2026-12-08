"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dropzone } from "@/components/ui/dropzone";
import {
  msParaRenovar,
  problemaDelArchivoQr,
  QR_MAX_BYTES,
  QR_TIPOS_ADMITIDOS,
  quitarQr,
  subirQr,
  urlDelQr,
  type TipoDePago,
} from "@/lib/tipos-de-pago";

/**
 * Código QR de una cuenta de transferencia (HU-PAG-09), opcional. Con la cuenta ya creada sube, reemplaza y quita
 * al instante (el servidor guarda el archivo) y muestra la vista previa con una URL firmada de corta vida que se
 * renueva sola. Con la cuenta aún sin crear (`tipoId === null`) solo elige el archivo: quien lo usa lo sube cuando
 * la cuenta ya tiene id. Solo el propietario o el admin de plataforma cambia el QR; los demás lo ven.
 */
export function CodigoQrDeLaCuenta({
  tipoId,
  tieneQr,
  puedeCambiar,
  pendiente,
  onPendiente,
  onCambio,
  avisoInicial = null,
}: {
  tipoId: string | null;
  tieneQr: boolean;
  puedeCambiar: boolean;
  pendiente: File | null;
  onPendiente: (archivo: File | null) => void;
  /** La cuenta cambió en el servidor (se subió o se quitó el QR): quien la lista debe recargar. */
  onCambio: (tipo?: TipoDePago) => void;
  /** Un aviso que ya trae quien lo usa (p. ej. la cuenta se creó pero el QR no subió). */
  avisoInicial?: string | null;
}) {
  const confirmar = useConfirm();
  const [url, setUrl] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [local, setLocal] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(avisoInicial);
  const reintento = useRef(0);
  const onError = setAviso;

  // Vista previa del archivo elegido y aún sin subir: la URL local se crea al elegirlo y se libera al cambiarla o al salir.
  function verLocal(archivo: File | null) {
    setLocal(archivo ? URL.createObjectURL(archivo) : null);
  }
  useEffect(
    () => () => {
      if (local) URL.revokeObjectURL(local);
    },
    [local],
  );

  const cargar = useCallback(async () => {
    if (!tipoId || !tieneQr) {
      setUrl(null);
      return null;
    }
    const r = await urlDelQr(tipoId);
    if (r.ok) {
      setUrl(r.datos.url);
      setFallo(null);
      return r.datos.expires_in;
    }
    setUrl(null);
    setFallo(r.mensaje);
    return null;
  }, [tipoId, tieneQr]);

  // La URL firmada caduca (15 min): se pide otra antes de que se rompa la imagen.
  useEffect(() => {
    let vivo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    reintento.current = 0;
    async function ciclo() {
      const expira = await cargar();
      if (vivo && expira) timer = setTimeout(() => void ciclo(), msParaRenovar(expira));
    }
    void ciclo();
    return () => {
      vivo = false;
      if (timer) clearTimeout(timer);
    };
  }, [cargar]);

  function elegido(archivos: File[]) {
    const archivo = archivos[0];
    if (!archivo) return;
    const problema = problemaDelArchivoQr(archivo);
    if (problema) return onError(problema);
    onError(null);
    if (tipoId === null) {
      verLocal(archivo);
      return onPendiente(archivo);
    }
    void subir(archivo);
  }

  async function subir(archivo: File) {
    if (!tipoId) return;
    setOcupado(true);
    const r = await subirQr(tipoId, archivo);
    setOcupado(false);
    if (!r.ok) return onError(r.mensaje);
    onError(null);
    onCambio(r.datos);
  }

  async function quitar() {
    if (!tipoId) {
      verLocal(null);
      return onPendiente(null);
    }
    const ok = await confirmar({
      title: "¿Quitar el código QR?",
      description: "Los agentes dejan de enviarlo con los datos de esta cuenta. Puedes subir otro cuando quieras.",
      confirmLabel: "Quitar",
      destructive: true,
    });
    if (!ok) return;
    setOcupado(true);
    const r = await quitarQr(tipoId);
    setOcupado(false);
    if (!r.ok) return onError(r.mensaje);
    onError(null);
    setUrl(null);
    onCambio();
  }

  const imagen = local ?? url;
  const hay = Boolean(imagen) || (tieneQr && tipoId !== null);

  return (
    <fieldset className="flex flex-col gap-2 rounded-md border border-border-soft p-3">
      <legend className="px-1 text-sm font-medium text-headline">Código QR (opcional)</legend>
      <p className="text-xs text-text-soft">
        Si la cuenta tiene un QR (Bre-B, Nequi, el del banco), el agente lo envía junto a los datos. PNG, JPEG o WEBP, hasta 2 MB.
      </p>
      {imagen ? (
        // La URL firmada es de otro origen y caduca: <img> simple, sin el optimizador de Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imagen}
          alt="Código QR de la cuenta"
          className="h-40 w-40 rounded-md border border-border bg-white object-contain"
          onError={() => {
            // Una caducada se renueva una vez; si sigue fallando, se avisa en lugar de dejar un hueco roto.
            if (local) return;
            if (reintento.current++ < 1) void cargar();
            else setFallo("No se pudo mostrar el código QR.");
          }}
        />
      ) : hay ? (
        <p className="text-sm text-text-soft">{fallo ?? "Cargando el código QR…"}</p>
      ) : (
        !puedeCambiar && <p className="text-sm text-text-soft">Esta cuenta no tiene código QR.</p>
      )}
      {aviso && (
        <p role="alert" className="text-sm text-status-danger-fg">
          {aviso}
        </p>
      )}
      {puedeCambiar ? (
        <>
          {pendiente && <p className="text-xs text-text-soft">«{pendiente.name}» se sube al guardar la cuenta.</p>}
          <Dropzone
            accept={QR_TIPOS_ADMITIDOS}
            maxBytes={QR_MAX_BYTES}
            disabled={ocupado}
            label={hay ? "Reemplazar el código QR" : "Sube el código QR"}
            hint="Arrastra la imagen o elígela"
            onFiles={elegido}
            onReject={(motivo) => onError(motivo)}
          />
          {hay && (
            <div>
              <Button type="button" variant="ghost" size="sm" disabled={ocupado} onClick={() => void quitar()}>
                Quitar el código QR
              </Button>
            </div>
          )}
        </>
      ) : (
        hay && <p className="text-xs text-text-soft">Solo el propietario del negocio puede cambiarlo.</p>
      )}
    </fieldset>
  );
}
