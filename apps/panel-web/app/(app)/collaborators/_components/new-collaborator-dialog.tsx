"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, MailPlus, X } from "lucide-react";

import { CampoTelefono } from "@/components/ui/campo-telefono";
import { SelectorDeRol, type RolSeleccion } from "@/app/(app)/collaborators/_components/selector-de-rol";
import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { esLimiteDePlan } from "@/lib/plan-limite";
import { useAction } from "@/lib/use-action";
import { PAIS_POR_DEFECTO, indicativoNumerico } from "@/lib/paises";
import { t, tr } from "@/lib/i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EstadoUsername = "idle" | "checking" | "libre" | "ocupado" | "invalido";

/**
 * «Invitar a alguien» (EQU-11, D-SPEC-34): primero el correo. Si ya tiene cuenta se le envía
 * una invitación; si no, se le crea una con usuario y contraseña (la API no invita correos sin
 * cuenta). El rol se elige por lo que hará y el negocio es siempre el activo.
 */
export function NewCollaboratorDialog({
  packRoles = [],
  esMaster = false,
}: {
  packRoles?: { value: string; label: string }[];
  esMaster?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [paso, setPaso] = useState<"email" | "perfil">("email");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [existe, setExiste] = useState(false);
  const [buscando, setBuscando] = useState(false);

  const [nombre, setNombre] = useState("");
  const [username, setUsername] = useState("");
  const [estadoUsername, setEstadoUsername] = useState<EstadoUsername>("idle");
  const [rol, setRol] = useState<RolSeleccion>({ role: "colaborador", pack_roles: [] });
  const [indicativo, setIndicativo] = useState(PAIS_POR_DEFECTO);
  const [numero, setNumero] = useState("");
  const [password, setPassword] = useState("");
  const [limite, setLimite] = useState<string | null>(null);

  const { run, pending } = useAction();
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    };
  }, []);

  function reiniciar() {
    setPaso("email");
    setEmail("");
    setEmailError(null);
    setExiste(false);
    setNombre("");
    setUsername("");
    setEstadoUsername("idle");
    setRol({ role: "colaborador", pack_roles: [] });
    setIndicativo(PAIS_POR_DEFECTO);
    setNumero("");
    setPassword("");
    setLimite(null);
  }

  async function verificarEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correo = email.trim();
    if (!EMAIL_RE.test(correo)) {
      setEmailError(t("Enter a valid email, for example ana@correo.com."));
      return;
    }
    setEmailError(null);
    setBuscando(true);
    try {
      const res = await fetch(`/api/collaborators/exists?email=${encodeURIComponent(correo)}`);
      const json = (await res.json().catch(() => null)) as { existe?: boolean; eliminada?: boolean } | null;
      if (json?.eliminada) {
        setEmailError(
          t("That account was deleted. A platform administrator can reactivate it from Team, or the owner who removed it."),
        );
        return;
      }
      setExiste(json?.existe ?? false);
      setPaso("perfil");
    } catch {
      setEmailError(t("Couldn't verify the email. Try again."));
    } finally {
      setBuscando(false);
    }
  }

  function cambiarUsername(valor: string) {
    setUsername(valor);
    const limpio = valor.trim();
    if (!limpio) {
      setEstadoUsername("idle");
      return;
    }
    if (!/^[a-z0-9._-]+$/i.test(limpio) || limpio.length < 3) {
      setEstadoUsername("invalido");
      return;
    }
    setEstadoUsername("checking");
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/collaborators/username-available?username=${encodeURIComponent(limpio)}`);
        const json = (await res.json().catch(() => null)) as { disponible?: boolean } | null;
        setEstadoUsername(json?.disponible ? "libre" : "ocupado");
      } catch {
        setEstadoUsername("idle");
      }
    }, 350);
  }

  const passwordValida = password.length >= 8;

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const telefono = [`+${indicativoNumerico(indicativo)}`, numero.trim()].filter(Boolean).join(" ");
    const ok = await run(async () => {
      const res = await fetch(existe ? "/api/invitations" : "/api/collaborators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          existe
            ? { email: email.trim(), role: rol.role, pack_roles: rol.pack_roles }
            : {
                email: email.trim(),
                password,
                role: rol.role,
                username: username.trim(),
                nombre: nombre.trim(),
                telefono,
                pack_roles: rol.pack_roles,
              },
        ),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string; resultado?: string };
      if (!res.ok) {
        setLimite(esLimiteDePlan(json.code) ? (json.error ?? t("You've reached your plan's collaborator limit.")) : null);
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't save.") };
      }
      setLimite(null);
      return { ok: true, success: existe ? t("Invitation sent.") : t("Collaborator added.") };
    });
    if (ok) {
      reiniciar();
      setOpen(false);
    }
  }

  const puedeEnviar =
    !pending &&
    (!existe
      ? nombre.trim().length > 0 && username.trim().length >= 3 && estadoUsername === "libre" && passwordValida
      : true);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reiniciar(); }}>
      <DialogTrigger asChild>
        <Button variant="accent">{t("Invite someone")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t("Invite someone")}
        description={
          paso === "email"
            ? t("Enter their email. If they already have an account, they'll get an invitation to this business; if not, you create one for them.")
            : existe
              ? t("They already have an account: choose what they'll do and they'll get the invitation to this business.")
              : t("They don't have an account yet: fill in their details and you'll create it in this business.")
        }
      >
        {paso === "email" && (
          <form onSubmit={verificarEmail} noValidate className="flex flex-col gap-4">
            <Field label={t("Email")} htmlFor="new-email" required error={emailError ?? undefined} help={t("They sign in to the panel with this email.")}>
              <Input
                id="new-email"
                name="email"
                type="email"
                autoFocus
                required
                autoComplete="off"
                placeholder="ana@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost">{t("Cancel")}</Button>
              </DialogClose>
              <Button type="submit" variant="accent" loading={buscando}>
                {t("Continue")}
              </Button>
            </div>
          </form>
        )}

        {paso === "perfil" && (
          <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-body">
              {tr("For <0>{email}</0>", { email: email.trim() }, [(dentro) => <strong className="font-medium text-headline">{dentro}</strong>])}
              <button
                type="button"
                onClick={() => setPaso("email")}
                className="text-link hover:underline focus-visible:outline-2 focus-visible:outline-focus"
              >
                {t("Change email")}
              </button>
            </p>
            {existe && (
              <p className="flex items-start gap-2 rounded-lg border border-status-warning-border bg-status-warning-bg px-3 py-2.5 text-sm text-status-warning-fg">
                <MailPlus aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                {t("An account with this email already exists. They'll get an invitation and join your business when they accept it.")}
              </p>
            )}

            {!existe && (
              <Field label={t("Full name")} htmlFor="new-nombre" required>
                <Input
                  id="new-nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder={t("First and last name")}
                  autoComplete="name"
                />
              </Field>
            )}

            {!existe && (
              <CampoTelefono
                indicativo={indicativo}
                numero={numero}
                onIndicativo={setIndicativo}
                onNumero={setNumero}
              />
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-sh-label font-medium text-body">{t("What will they do?")}</span>
              <SelectorDeRol packRoles={packRoles} esMaster={esMaster} value={rol} onChange={setRol} />
            </div>

            {!existe && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t("Username")}
                  htmlFor="new-username"
                  required
                  help={t("Unique, with no spaces.")}
                  error={
                    estadoUsername === "ocupado"
                      ? t("That username is already taken.")
                      : estadoUsername === "invalido"
                        ? t("At least 3 characters: letters, numbers, periods, hyphens.")
                        : undefined
                  }
                >
                  <div className="relative">
                    <Input
                      id="new-username"
                      value={username}
                      onChange={(e) => cambiarUsername(e.target.value)}
                      placeholder="ana.perez"
                      autoComplete="off"
                      className="pr-8"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-soft">
                      {estadoUsername === "libre" && <Check aria-hidden className="h-4 w-4 text-status-success-fg" />}
                      {estadoUsername === "ocupado" && <X aria-hidden className="h-4 w-4 text-status-danger-fg" />}
                    </span>
                  </div>
                  <span aria-live="polite">
                    {estadoUsername === "checking" && <span className="text-xs text-text-soft">{t("Checking if it's available…")}</span>}
                    {estadoUsername === "libre" && <span className="text-xs text-status-success-fg">{t("Available")}</span>}
                  </span>
                </Field>

                <Field
                  label={t("Password")}
                  htmlFor="new-password"
                  required
                  help={t("At least 8 characters. Share it with them yourself: they'll use it to sign in the first time.")}
                  error={password.length > 0 && !passwordValida ? t("At least 8 characters.") : undefined}
                >
                  <InputPassword
                    id="new-password"
                    name="password"
                    required
                    autoComplete="new-password"
                    placeholder={t("At least 8 characters")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              </div>
            )}

            {limite && <AvisoLimiteDePlan mensaje={limite} />}

            <div className="mt-2 flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost">{t("Cancel")}</Button>
              </DialogClose>
              <Button type="submit" variant="accent" disabled={!puedeEnviar} loading={pending}>
                {existe ? t("Send invitation") : t("Create account")}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
