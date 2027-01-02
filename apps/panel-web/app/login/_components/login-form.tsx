"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { t } from "@/lib/i18n";

/** `destino`: ruta del panel a la que se va al entrar (ya validada por el servidor). */
export function LoginForm({ destino = "/dashboard" }: { destino?: string }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? t("Couldn't sign in."));
      setLoading(false);
      return;
    }
    router.replace(destino);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <Field label={t("Email or username")} htmlFor="identifier" required>
        <Input
          id="identifier"
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 text-sh-body"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </Field>

      <Field label={t("Password")} htmlFor="password" required>
        <InputPassword
          id="password"
          name="password"
          autoComplete="current-password"
          className="h-12 text-sh-body"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>

      <FormFeedback error={error} />

      <Button
        type="submit"
        variant="accent"
        size="lg"
        loading={loading}
        className="h-12 w-full text-sh-body"
      >
        {loading ? t("Signing in…") : t("Sign in||entrar")}
      </Button>
    </form>
  );
}
