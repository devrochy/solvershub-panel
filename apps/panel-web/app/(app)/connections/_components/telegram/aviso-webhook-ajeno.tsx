import { AlertTriangle } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { t } from "@/lib/i18n";

/** El bot ya manda sus mensajes a otra dirección (409 `webhook_ajeno`): se avisa y se pide confirmar el reemplazo. */
export function AvisoWebhookAjeno({
  id,
  url,
  confirma,
  onConfirma,
}: {
  id: string;
  url: string;
  confirma: boolean;
  onConfirma: (v: boolean) => void;
}) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm">
      <p className="flex items-start gap-2 text-headline">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" aria-hidden />
        <span>
          {t("This bot already sends its messages to another address")}{url ? <> (<span className="break-all">{url}</span>)</> : null}{`. ${t("It may be another integration of yours: if you continue, we replace it with solvershub's and that one stops receiving them.")}`}
        </span>
      </p>
      <Checkbox id={id} label={t("I understand, replace the address")} checked={confirma} onCheckedChange={onConfirma} />
    </div>
  );
}
