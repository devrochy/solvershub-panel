"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { codigoValido, errorDeContrasenaNueva } from "@/lib/acceso";
import { t } from "@/lib/i18n";

type Etapa = "pedir" | "aplicar" | "listo";

const enlace = "font-medium text-link underline-offset-4 hover:underline";

/**
 * Recuperar la contraseña con un código por correo (ADR-0098): primero se pide el código y
 * después se escribe con la contraseña nueva. La respuesta al pedirlo es siempre la misma,
 * exista o no la cuenta. También sirve para definir la primera contraseña de un dueño cuyo
 * enlace de invitación no llegó (runbook de altas en revisión).
 */
export function RecuperarForm() {
  const [etapa, setEtapa] = useState<Etapa>("pedir");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [clave, setClave] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(url: string, datos: Record<string, string>): Promise<boolean> {
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: unknown };
        setError(typeof json.error === "string" ? json.error : t("Something went wrong. Try again."));
        return false;
      }
      return true;
    } catch {
      setError(t("Couldn't reach the server. Check your connection and try again.||e-intentalo-de"));
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function pedirCodigo(event: FormEvent) {
    event.preventDefault();
    if (!correo.trim()) {
      setError(t("Enter your email."));
      return;
    }
    if (await enviar("/api/password/forgot", { identifier: correo.trim() })) setEtapa("aplicar");
  }

  async function aplicarCodigo(event: FormEvent) {
    event.preventDefault();
    if (!codigoValido(codigo)) {
      setError(t("The code is 8 letters and numbers. Copy it exactly from the email."));
      return;
    }
    const invalida = errorDeContrasenaNueva(clave, confirmacion);
    if (invalida) {
      setError(invalida);
      return;
    }
    if (await enviar("/api/password/reset", { code: codigo, password: clave, identifier: correo.trim() })) {
      setEtapa("listo");
    }
  }

  if (etapa === "listo") {
    return (
      <div className="flex flex-col gap-4 text-sm text-body">
        <p role="status">{t("Your password has been saved. You can now sign in with it.")}</p>
        <Button asChild variant="accent">
          <Link href="/login">{t("Sign in")}</Link>
        </Button>
      </div>
    );
  }

  if (etapa === "aplicar") {
    return (
      <form onSubmit={aplicarCodigo} className="flex flex-col gap-5" noValidate>
        <p role="status" className="text-sm text-body">
          {t("If {correo} has an account, we sent you an 8-character code. It expires in 15 minutes.", { correo: correo.trim() })}
        </p>
        <Field label={t("Code")} htmlFor="codigo" required>
          <Input
            id="codigo"
            name="codigo"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            required
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </Field>
        <Field label={t("New password")} htmlFor="clave" help={t("At least 8 characters.")} required>
          <InputPassword
            id="clave"
            name="clave"
            autoComplete="new-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Field>
        <Field label={t("Repeat the password")} htmlFor="confirmacion" required>
          <InputPassword
            id="confirmacion"
            name="confirmacion"
            autoComplete="new-password"
            required
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
          />
        </Field>
        <FormFeedback error={error} />
        <Button type="submit" variant="accent" disabled={enviando}>
          {enviando ? t("Saving…") : t("Save password")}
        </Button>
        <button
          type="button"
          className={`${enlace} self-center text-sm`}
          onClick={() => {
            setEtapa("pedir");
            setError(null);
          }}
        >
          {t("Request another code")}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={pedirCodigo} className="flex flex-col gap-5" noValidate>
      <Field label={t("Email")} htmlFor="correo" required>
        <Input
          id="correo"
          name="correo"
          type="email"
          autoComplete="username"
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
      </Field>
      <FormFeedback error={error} />
      <Button type="submit" variant="accent" disabled={enviando}>
        {enviando ? t("Sending…") : t("Send me a code")}
      </Button>
      <Link href="/login" className={`${enlace} self-center text-sm`}>
        {t("Back to sign in")}
      </Link>
    </form>
  );
}
