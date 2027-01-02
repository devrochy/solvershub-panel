"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/**
 * Error de una página del panel (HU-UI-03): dice qué pasó y cómo seguir, en español, sin
 * tumbar el menú ni la barra superior. Se ve como `ErrorDeCarga`, pero lleva el h1 de la página.
 * «Reintentar» vuelve a pedir los datos (`retry`).
 */
export default function ErrorDePagina({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="rounded-lg border border-border-soft bg-surface">
      <div className="mx-auto flex max-w-lg flex-col items-center gap-2.5 px-6 py-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-status-danger-bg text-status-danger-fg">
          <AlertCircle className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="font-display text-sh-block text-headline">{t("Couldn't load this page")}</h1>
        <p className="max-w-sm text-sm text-body">
          {error.digest ? t("It may be a connection or server problem. Retry in a few seconds; if it keeps happening, let us know the time it happened and this code: {digest}.", { digest: error.digest }) : t("It may be a connection or server problem. Retry in a few seconds; if it keeps happening, let us know the time it happened.")}
        </p>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <Button onClick={() => retry()}>{t("Retry")}</Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">{t("Go to Overview")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
