import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InputPassword } from "@/components/ui/input-password";
import { PRUEBA_CORREO } from "@/lib/labels";
import {
  textoDeCorregir,
  type DatosCorreo,
  type IdPasoCorreo,
  type ProveedorCorreo,
  type ResultadoPruebaCorreo,
} from "@/lib/conexion-correo";

/**
 * Paso 4: probar con un correo real y guardar. La prueba va al correo con el que entras al panel. «Guardar y activar»
 * solo se habilita con una prueba que llegó y que sigue vigente; sin ella queda «Guardar sin probar», con confirmación.
 * El resultado se anuncia (`role="status"`) y el foco queda en el botón que sigue: el de guardar si llegó, el de probar si no.
 */
export function PasoProbar({
  encabezado,
  proveedor,
  datos,
  resultado,
  vigente,
  probando,
  guardando,
  corregir,
  error,
  onProbar,
  onCorregir,
  onGuardar,
  onGuardarSinProbar,
  onContrasena,
}: {
  encabezado: RefObject<HTMLHeadingElement | null>;
  proveedor: ProveedorCorreo;
  datos: DatosCorreo;
  resultado: ResultadoPruebaCorreo | null;
  vigente: boolean;
  probando: boolean;
  guardando: boolean;
  corregir: IdPasoCorreo | null;
  error: ReactNode;
  onProbar: () => void;
  onCorregir: (paso: IdPasoCorreo) => void;
  onGuardar: () => void;
  onGuardarSinProbar: () => void;
  onContrasena: (contrasena: string) => void;
}) {
  const botonProbar = useRef<HTMLButtonElement>(null);
  const botonGuardar = useRef<HTMLButtonElement>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    if (!resultado) return;
    (resultado.ok ? botonGuardar : botonProbar).current?.focus();
  }, [resultado]);

  const sinContrasena = datos.contrasena === "";
  return (
    <section aria-labelledby="correo-paso-probar" className="flex flex-col gap-4">
      <h3
        id="correo-paso-probar"
        ref={encabezado}
        tabIndex={-1}
        className="font-display text-base font-semibold text-headline outline-none focus-visible:outline-none"
      >
        Probemos la conexión
      </h3>
      <p className="text-sm text-body">
        Te enviamos un correo de prueba, desde <span className="break-all text-headline">{datos.remitente}</span>, al correo con el que
        entras al panel. Si llega, tus clientes también recibirán los suyos.
      </p>

      {sinContrasena && (
        <Field label="Contraseña" htmlFor="correo_contrasena_prueba" help={proveedor.contrasena} required>
          <InputPassword
            id="correo_contrasena_prueba"
            autoComplete="new-password"
            value={datos.contrasena}
            onChange={(e) => onContrasena(e.target.value)}
          />
        </Field>
      )}

      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        {probando && <p className="text-sm text-text-soft">Conectando con {datos.host} y enviando el correo de prueba…</p>}
        {resultado && !probando && (
          <div
            className={
              resultado.ok
                ? "flex items-start gap-2 rounded-md border border-status-success-border bg-status-success-bg p-3 text-sm text-status-success-fg"
                : "flex items-start gap-2 rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg"
            }
          >
            {resultado.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            )}
            <span className="flex min-w-0 flex-col gap-1">
              <strong className="font-medium">{PRUEBA_CORREO[resultado.codigo] ?? "No se pudo probar"}</strong>
              <span>{resultado.mensaje}</span>
              {!resultado.ok && (resultado.codigo === "auth_invalida" || resultado.codigo === "auth_requiere_app_password") && (
                <span>Por seguridad borramos la contraseña: escríbela de nuevo.</span>
              )}
            </span>
          </div>
        )}
      </div>

      {resultado && !resultado.ok && corregir && (
        <div>
          <Button type="button" variant="outline" onClick={() => onCorregir(corregir)}>
            {textoDeCorregir(corregir, proveedor)}
          </Button>
        </div>
      )}

      {error}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          ref={botonProbar}
          type="button"
          variant={vigente ? "outline" : "accent"}
          loading={probando}
          disabled={sinContrasena}
          onClick={onProbar}
        >
          {probando ? "Probando…" : vigente ? "Probar otra vez" : "Probar conexión"}
        </Button>
        <Button ref={botonGuardar} type="button" variant="accent" disabled={!vigente || guardando} loading={guardando} onClick={onGuardar}>
          Guardar y activar
        </Button>
        {!vigente && (
          <Button type="button" variant="ghost" disabled={guardando || sinContrasena} onClick={onGuardarSinProbar}>
            Guardar sin probar
          </Button>
        )}
      </div>
    </section>
  );
}
