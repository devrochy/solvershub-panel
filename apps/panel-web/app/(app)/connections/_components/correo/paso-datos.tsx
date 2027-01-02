import type { RefObject } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { RadioGroup } from "@/components/ui/radio-group";
import {
  ayudaDeRemitente,
  conPuerto,
  conUsuario,
  esProveedorLibre,
  type DatosCorreo,
  type ErroresDatos,
  type ProveedorCorreo,
  type SeguridadCorreo,
} from "@/lib/conexion-correo";
import { t } from "@/lib/i18n";

/**
 * Paso 3: usuario, contraseña y remitente. Servidor, puerto y seguridad vienen llenos del catálogo y van plegados
 * en «Ajustes avanzados»; en «Otro» no hay nada que traer y se muestran abiertos.
 */
export function PasoDatos({
  encabezado,
  proveedor,
  datos,
  errores,
  onCambio,
  onSeguir,
}: {
  encabezado: RefObject<HTMLHeadingElement | null>;
  proveedor: ProveedorCorreo;
  datos: DatosCorreo;
  errores: ErroresDatos;
  onCambio: (datos: DatosCorreo) => void;
  onSeguir: () => void;
}) {
  const libre = esProveedorLibre(proveedor);
  const conErrorAvanzado = Boolean(errores.host || errores.port || errores.security);
  return (
    <section aria-labelledby="correo-paso-datos" className="flex flex-col gap-4">
      <h3
        id="correo-paso-datos"
        ref={encabezado}
        tabIndex={-1}
        className="font-display text-base font-semibold text-headline outline-none focus-visible:outline-none"
      >
        {t("Your {nombre} details", { nombre: proveedor.nombre })}
      </h3>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSeguir();
        }}
      >
        <Field label={t("Username")} htmlFor="correo_usuario" error={errores.usuario} help={proveedor.usuario} required>
          <Input
            id="correo_usuario"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            value={datos.usuario}
            onChange={(e) => onCambio(conUsuario(datos, e.target.value))}
          />
        </Field>
        <Field label={t("Password")} htmlFor="correo_contrasena" error={errores.contrasena} help={proveedor.contrasena} required>
          <InputPassword
            id="correo_contrasena"
            autoComplete="new-password"
            value={datos.contrasena}
            onChange={(e) => onCambio({ ...datos, contrasena: e.target.value })}
          />
        </Field>
        <Field
          label={t("Sender email")}
          htmlFor="correo_remitente"
          error={errores.remitente}
          help={ayudaDeRemitente(proveedor)}
          required
        >
          <Input
            id="correo_remitente"
            type="email"
            inputMode="email"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            placeholder="contacto@tunegocio.com"
            value={datos.remitente}
            onChange={(e) => onCambio({ ...datos, remitente: e.target.value, remitenteEditado: true })}
          />
        </Field>
        <Field label={t("Connection name")} htmlFor="correo_nombre" error={errores.nombre} help={t("To recognize it in Connections.")}>
          <Input
            id="correo_nombre"
            maxLength={120}
            value={datos.nombre}
            onChange={(e) => onCambio({ ...datos, nombre: e.target.value })}
          />
        </Field>

        <details
          // `key` cambia si aparece un error escondido: el pliegue se abre para que se vea.
          key={conErrorAvanzado ? "abierto" : "plegado"}
          open={libre || conErrorAvanzado}
          className="rounded-md border border-border-soft p-3 [&_summary]:cursor-pointer"
        >
          <summary className="text-sm font-medium text-headline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t("Advanced settings")}{" "}
            <span className="font-normal text-text-soft">
              {libre ? `· ${t("server, port and security")}` : `· ${t("{host}, port {port}", { host: datos.host, port: datos.port })}`}
            </span>
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
              <Field
                label={t("SMTP server")}
                htmlFor="correo_host"
                error={errores.host}
                help={proveedor.host_editable && !libre ? t("Change it if your account is in another region or domain.") : undefined}
                required
              >
                <Input
                  id="correo_host"
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="none"
                  placeholder="smtp.tuproveedor.com"
                  value={datos.host}
                  onChange={(e) => onCambio({ ...datos, host: e.target.value })}
                />
              </Field>
              <Field label={t("Port")} htmlFor="correo_puerto" error={errores.port} required>
                <Input
                  id="correo_puerto"
                  inputMode="numeric"
                  autoComplete="off"
                  value={datos.port}
                  onChange={(e) => onCambio(conPuerto(datos, e.target.value.replace(/\D/g, "")))}
                />
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <RadioGroup
                label={t("Security")}
                name="correo_seguridad"
                value={datos.security || undefined}
                onValueChange={(v) => onCambio({ ...datos, security: v as SeguridadCorreo })}
                options={[
                  { value: "ssl", label: "SSL", description: t("Almost always with port 465.") },
                  { value: "starttls", label: "STARTTLS", description: t("Almost always with port 587.") },
                ]}
              />
              {errores.security && <p role="alert" className="text-sh-label text-status-danger-fg">{errores.security}</p>}
            </div>
          </div>
        </details>

        <div>
          <Button type="submit" variant="accent">
            {t("Continue to test")}
          </Button>
        </div>
      </form>
    </section>
  );
}
