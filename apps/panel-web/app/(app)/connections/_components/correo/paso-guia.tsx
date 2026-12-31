import type { RefObject } from "react";
import { ExternalLink, Info } from "lucide-react";

import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Button } from "@/components/ui/button";
import type { ProveedorCorreo } from "@/lib/conexion-correo";
import { t } from "@/lib/i18n";

/**
 * Paso 2: la guía del proveedor elegido, con sus pasos numerados y enlaces oficiales en pestaña nueva. Dice qué
 * va en «usuario» y en «contraseña»; con usuario literal (`apikey`, `resend`) lo deja copiar.
 */
export function PasoGuia({
  encabezado,
  proveedor,
  onSeguir,
}: {
  encabezado: RefObject<HTMLHeadingElement | null>;
  proveedor: ProveedorCorreo;
  onSeguir: () => void;
}) {
  return (
    <section aria-labelledby="correo-paso-guia" className="flex flex-col gap-4">
      <h3
        id="correo-paso-guia"
        ref={encabezado}
        tabIndex={-1}
        className="font-display text-base font-semibold text-headline outline-none focus-visible:outline-none"
      >
        {t("Before continuing: prepare your {nombre} account", { nombre: proveedor.nombre })}
      </h3>

      {proveedor.aviso && (
        <p className="flex items-start gap-2 rounded-md border border-status-warning-border bg-status-warning-bg p-3 text-sm text-headline">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" aria-hidden />
          <span>{proveedor.aviso}</span>
        </p>
      )}

      <ol className="flex flex-col gap-3">
        {proveedor.pasos.map((p, i) => (
          <li key={i} className="flex gap-3 text-sm text-body">
            <span
              aria-hidden
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong text-xs font-semibold tabular-nums text-headline"
            >
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span>{p.texto}</span>
              {p.enlace && (
                <a
                  href={p.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 self-start text-link underline underline-offset-2"
                >
                  {t("Open the {nombre} page", { nombre: proveedor.nombre })}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">{`(${t("opens in a new tab)")}`}</span>
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>

      <dl className="grid grid-cols-1 gap-3 rounded-md border border-border-soft bg-surface-2 p-3 text-sm sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <dt className="text-sh-label text-text-soft">{t("Username")}</dt>
          <dd className="flex flex-col items-start gap-2 text-body">
            <span>{proveedor.usuario}</span>
            {proveedor.usuario_literal && (
              <span className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-surface px-2 py-1 font-mono text-headline">{proveedor.usuario_literal}</code>
                <BotonCopiar texto={proveedor.usuario_literal} etiqueta={t("Copy “{usuario_literal}”", { usuario_literal: proveedor.usuario_literal })} />
              </span>
            )}
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <dt className="text-sh-label text-text-soft">{t("Password")}</dt>
          <dd className="text-body">{proveedor.contrasena}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="accent" onClick={onSeguir}>
          {t("I have it, continue")}
        </Button>
        {proveedor.docs_url && (
          <a
            href={proveedor.docs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-link underline underline-offset-2"
          >
            {t("Official help")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">{`(${t("opens in a new tab)")}`}</span>
          </a>
        )}
      </div>
    </section>
  );
}
