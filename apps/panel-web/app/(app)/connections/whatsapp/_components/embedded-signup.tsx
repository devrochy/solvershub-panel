"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, CircleDot, LogIn } from "lucide-react";

import { META_CONNECTION_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InputPassword } from "@/components/ui/input-password";
import type { components } from "@/lib/api/schema";
import {
  CanjePendiente,
  esOrigenDeFacebook,
  estadoPasos,
  nombrePaso,
  parseSignupEvent,
  type CancelEvent,
  type FinishEvent,
} from "@/lib/embedded-signup";
import { useFacebookSdk } from "@/lib/facebook-sdk";
import { parsePin } from "@/lib/meta-pin";
import { t, tr } from "@/lib/i18n";

type Estado = components["schemas"]["WizardState"];
type Sesion = components["schemas"]["WizardSessionOut"];

async function wizard(action: string, payload: Record<string, unknown>) {
  const res = await fetch("/api/meta/wizard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & Partial<Sesion>;
  return res.ok
    ? { ok: true as const, data: json as Sesion }
    : { ok: false as const, status: res.status, error: json.error ?? t("Couldn't complete it."), code: json.code };
}

function Progreso({ step }: { step: string }) {
  return (
    <ol className="flex flex-wrap gap-x-4 gap-y-2 text-xs" aria-label={t("Sign-up steps")}>
      {estadoPasos(step).map((p) => (
        <li key={p.key} className="flex items-center gap-1.5" aria-current={p.estado === "actual" ? "step" : undefined}>
          {p.estado === "hecho" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-status-success-fg" aria-hidden />
          ) : p.estado === "actual" ? (
            <CircleDot className="h-3.5 w-3.5 text-link" aria-hidden />
          ) : (
            <Circle className="h-3.5 w-3.5 text-text-soft" aria-hidden />
          )}
          <span className={p.estado === "pendiente" ? "text-text-soft" : "text-body"}>{p.label}</span>
          <span className="sr-only">
            {p.estado === "hecho" ? `(${t("done")})` : p.estado === "actual" ? `(${t("current step")})` : `(${t("pending")})`}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * "Producción (Conectar con Facebook)": Embedded Signup de Meta con la app de la plataforma
 * (HU-SH-05). Prepara el alta (el backend da un intento de un solo uso), abre el popup con el
 * `config_id`, junta el `code` y el evento `WA_EMBEDDED_SIGNUP` y los manda al servidor, que
 * canjea el código y encadena el resto. Si se cierra el popup, lo registra y ofrece reintentar;
 * si el alta quedó a medias, muestra el paso y lo retoma.
 */
export function EmbeddedSignup({ estado, inicial }: { estado: Estado; inicial: Sesion | null }) {
  const router = useRouter();
  const [sesion, setSesion] = useState<Sesion | null>(inicial);
  const [cargando, setCargando] = useState<string | null>(null);
  // El error con su `code`: si es del plan (HU-BILL-19), se muestra con «Mejorar mi plan».
  const [error, setError] = useState<{ error: string; code?: string }>();
  const [aviso, setAviso] = useState<string>();
  const [pinError, setPinError] = useState<string>();
  const [pin, setPin] = useState("");
  const canjeRef = useRef<CanjePendiente | null>(null);
  const cancelRegistrado = useRef(false);
  const sesionRef = useRef<Sesion | null>(inicial);
  const pinRef = useRef("");

  const sdkListo = useFacebookSdk(estado.app_id, estado.graph_api_version ?? "", estado.meta_configured);

  const actualizar = useCallback(
    (s: Sesion) => {
      sesionRef.current = s;
      setSesion(s);
      if (s.done && s.connection_id) router.push(`/connections/meta/${s.connection_id}?alta=1`);
    },
    [router],
  );

  /** Pide (o renueva) el intento del popup. `conservarError`: tras un fallo, el mensaje sigue a la vista. */
  const preparar = useCallback(
    async (restart = false, conservarError = false) => {
      setCargando("preparar");
      if (!conservarError) setError(undefined);
      const res = await wizard("session", { environment: "production", restart });
      setCargando(null);
      if (!res.ok) {
        setError(res);
        return;
      }
      actualizar(res.data);
    },
    [actualizar],
  );

  const registrarCancelacion = useCallback(
    async (ev: CancelEvent) => {
      const actual = sesionRef.current;
      canjeRef.current?.cancelar();
      canjeRef.current = null;
      if (!actual || cancelRegistrado.current) return;
      cancelRegistrado.current = true;
      setCargando(null);
      const res = await wizard("cancel", {
        wizard_id: actual.wizard_id,
        current_step: ev.currentStep,
        error_message: ev.errorMessage,
        error_code: ev.errorCode,
        session_id: ev.sessionId,
      });
      setAviso(
        ev.errorMessage
          ? t("Meta reported an error in the popup: {errorMessage}", { errorMessage: ev.errorMessage })
          : t("You closed the Facebook window before finishing. You can retry whenever you want."),
      );
      if (res.ok) actualizar(res.data);
      // El intento cancelado ya no sirve: se pide uno nuevo para que "Reintentar" abra el popup.
      void preparar();
    },
    [actualizar, preparar],
  );

  const canjear = useCallback(
    async (code: string, finish: FinishEvent | null) => {
      const actual = sesionRef.current;
      canjeRef.current = null;
      if (!actual?.attempt) return;
      setCargando("canje");
      setAviso(undefined);
      const res = await wizard("exchange", {
        wizard_id: actual.wizard_id,
        code,
        attempt: actual.attempt,
        event_type: finish?.eventType ?? "FINISH",
        waba_id: finish?.wabaId ?? "",
        phone_number_id: finish?.phoneNumberId ?? "",
        business_id: finish?.businessId ?? "",
        pin: pinRef.current || null,
      });
      pinRef.current = "";
      setPin("");
      setCargando(null);
      if (!res.ok) {
        setError(res);
        // El intento se consumió o el código venció: uno nuevo para reintentar.
        void preparar(false, true);
        return;
      }
      actualizar(res.data);
    },
    [actualizar, preparar],
  );

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!esOrigenDeFacebook(event.origin)) return;
      const ev = parseSignupEvent(event.data);
      if (!ev) return;
      if (ev.kind === "finish") canjeRef.current?.conFinish(ev);
      else void registrarCancelacion(ev);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [registrarCancelacion]);

  function abrirPopup() {
    const actual = sesionRef.current;
    const fb = window.FB;
    if (!actual?.attempt || !fb) return;
    const parsed = parsePin(pin);
    if ("error" in parsed) {
      setPinError(parsed.error);
      return;
    }
    setPinError(undefined);
    setError(undefined);
    setAviso(undefined);
    pinRef.current = parsed.pin ?? "";
    cancelRegistrado.current = false;
    canjeRef.current = new CanjePendiente((code, finish) => void canjear(code, finish));
    setCargando("popup");
    // Sin `await` antes de `FB.login`: el popup se abre en el mismo clic (los navegadores
    // bloquean los que se abren después de una espera).
    fb.login(
      (response) => {
        const code = response?.authResponse?.code;
        if (code) {
          canjeRef.current?.conCode(code);
          return;
        }
        // Sin código: el popup se cerró. Si Meta no mandó su CANCEL, se registra igual.
        setTimeout(() => void registrarCancelacion({ kind: "cancel", currentStep: "popup_cerrado" }), 800);
      },
      {
        config_id: estado.config_id,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {} },
      },
    );
  }

  async function enviarPin(event: FormEvent<HTMLFormElement>, accion: "number" | "pin") {
    event.preventDefault();
    const form = event.currentTarget;
    const actual = sesionRef.current;
    if (!actual) return;
    const parsed = parsePin(String(new FormData(form).get("pin") ?? ""));
    if ("error" in parsed || parsed.pin === null) {
      setPinError("error" in parsed ? parsed.error : t("Enter the 6-digit PIN."));
      return;
    }
    setPinError(undefined);
    setCargando(accion);
    setError(undefined);
    const res = await wizard(accion, { wizard_id: actual.wizard_id, pin: parsed.pin });
    setCargando(null);
    form.reset();
    if (!res.ok) {
      setError(res);
      return;
    }
    actualizar(res.data);
  }

  async function reintentarPasos() {
    const actual = sesionRef.current;
    if (!actual) return;
    setCargando("resume");
    setError(undefined);
    const res = await wizard("resume", { wizard_id: actual.wizard_id });
    setCargando(null);
    if (!res.ok) {
      setError(res);
      return;
    }
    actualizar(res.data);
  }

  if (!estado.meta_configured) {
    return (
      <div role="status" className="rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm">
        <p className="font-medium text-headline">{t("Connecting with Facebook isn't available in this environment")}</p>
        <p className="text-body">
          {t("The platform's Meta app still needs to be set up")}
          {estado.missing_settings?.length ? (
            <>
              {" "}
              ({estado.missing_settings.map((v, i) => (
                <span key={v}>
                  {i > 0 ? ", " : ""}
                  <code className="font-mono text-xs">{v}</code>
                </span>
              ))}
              )
            </>
          ) : null}
          {`. ${t("In the meantime you can connect with your own Meta app (BYOK).")}`}
        </p>
      </div>
    );
  }

  const vivo = sesion && !sesion.done;
  const esperaPopup = vivo && ["select_channel", "launch_oauth", "exchange_code"].includes(sesion.step);
  const ultimoError = sesion?.last_error?.message;

  return (
    <div className="flex flex-col gap-4">
      {sesion && !sesion.done && <Progreso step={sesion.step} />}
      <ResultadoConPlan error={error?.error} code={error?.code} success={aviso} />

      {(!sesion || sesion.done || sesion.expired) && (
        <div className="flex flex-col gap-3">
          {sesion?.expired && (
            <p className="text-sm text-body">
              {t("The previous sign-up was left unfinished for more than 24 hours. Start again: the draft is reused.")}
            </p>
          )}
          {sesion?.done && sesion.connection_id && (
            <p className="text-sm text-body">
              {tr("You already connected a number with Facebook. <0>View the connection</0>. If you connect again, the same connection is reauthorized.", {}, [(dentro) => <Link className="text-link underline-offset-2 hover:underline" href={`/connections/meta/${sesion.connection_id}`}>{dentro}</Link>])}
            </p>
          )}
          <div>
            <Button variant="accent" disabled={cargando !== null} onClick={() => void preparar()}>
              {cargando === "preparar" ? t("Preparing…") : sesion ? t("Start over") : t("Get started")}
            </Button>
          </div>
        </div>
      )}

      {esperaPopup && !sesion.expired && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-body">
            {t("A Facebook window will open: choose or create your business portfolio, your WhatsApp Business account and the number. When you finish, we'll connect everything here.")}
          </p>
          <Field
            label={t("Number's two-step verification PIN")}
            htmlFor="es_pin"
            help={t("If the number already has two-step verification, enter that PIN; if not, the one you enter becomes its PIN (save it). If you leave it empty, we'll ask for it at the end.")}
            error={pinError}
            className="sm:max-w-xs"
          >
            <InputPassword
              etiqueta="PIN"
              id="es_pin"
              name="pin"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              aria-invalid={pinError ? true : undefined}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="accent"
              loading={!sdkListo}
              disabled={!sesion.attempt || cargando !== null}
              onClick={abrirPopup}
            >
              {sdkListo && <LogIn className="h-4 w-4" aria-hidden />}
              {cargando === "popup"
                ? t("Waiting for Facebook…")
                : cargando === "canje"
                  ? t("Connecting your number…")
                  : sesion.cancelled
                    ? t("Retry with Facebook")
                    : t("Connect with Facebook")}
            </Button>
            {!sesion.attempt && sdkListo && cargando === null && (
              <Button variant="ghost" size="sm" onClick={() => void preparar()}>
                {t("Prepare again")}
              </Button>
            )}
          </div>
          {sesion.cancelled && (
            <p className="text-xs text-text-soft">
              {sesion.cancelled.current_step && sesion.cancelled.current_step !== "popup_cerrado" ? t("Last attempt canceled at Meta's “{current_step}” step.", { current_step: sesion.cancelled.current_step }) : t("Last attempt canceled.")}
            </p>
          )}
        </div>
      )}

      {vivo && !sesion.expired && sesion.step === "register_number" && (
        <div className="flex flex-col gap-3 rounded-lg border border-status-warning-border bg-status-warning-bg p-4">
          <p className="font-medium text-headline">{t("Register the number with its PIN")}</p>
          <p className="text-sm text-body">
            {ultimoError ?? t("The number still needs to be registered in the Cloud API with its two-step verification PIN.")}
          </p>
          <form className="flex flex-col gap-3" onSubmit={(e) => void enviarPin(e, "number")}>
            <Field label={t("Number's PIN")} htmlFor="es_pin_registro" error={pinError} className="sm:max-w-xs">
              <InputPassword etiqueta="PIN" id="es_pin_registro" name="pin" inputMode="numeric" autoComplete="off" maxLength={6} />
            </Field>
            <div>
              <Button type="submit" variant="accent" disabled={cargando !== null}>
                {cargando === "number" ? t("Recording…") : t("Register number")}
              </Button>
            </div>
          </form>
          <details className="text-sm">
            <summary className="cursor-pointer text-text-soft">{t("I don't remember the number's PIN")}</summary>
            <form className="mt-3 flex flex-col gap-3" onSubmit={(e) => void enviarPin(e, "pin")}>
              <p className="text-body">
                {t("We'll set a new two-step verification PIN and register the number with it.")}
              </p>
              <Field label={t("New PIN")} htmlFor="es_pin_nuevo" className="sm:max-w-xs">
                <InputPassword etiqueta="PIN" id="es_pin_nuevo" name="pin" inputMode="numeric" autoComplete="off" maxLength={6} />
              </Field>
              <div>
                <Button type="submit" variant="outline" disabled={cargando !== null}>
                  {cargando === "pin" ? t("Saving…") : t("Set a new PIN and register")}
                </Button>
              </div>
            </form>
          </details>
        </div>
      )}

      {vivo && !sesion.expired && !esperaPopup && sesion.step !== "register_number" && (
        <div className="flex flex-col gap-3 rounded-lg border border-border-soft p-4">
          <p className="text-sm text-body">
            {t("The sign-up stopped at “{nombrePaso}”.{value}", { nombrePaso: nombrePaso(sesion.step), value: ultimoError ? ` ${ultimoError}` : "" })}
          </p>
          <div>
            <Button variant="accent" disabled={cargando !== null} onClick={() => void reintentarPasos()}>
              {cargando === "resume" ? t("Resuming…") : t("Resume from here")}
            </Button>
          </div>
        </div>
      )}

      {vivo && !sesion.expired && !esperaPopup && (
        <div className="flex items-center gap-2 text-xs text-text-soft">
          {sesion.connection_status && <StatusBadge value={sesion.connection_status} map={META_CONNECTION_STATUS} />}
          <Button type="button" variant="ghost" size="sm" disabled={cargando !== null} onClick={() => void preparar(true)}>
            {t("Start over with Facebook")}
          </Button>
        </div>
      )}
    </div>
  );
}
