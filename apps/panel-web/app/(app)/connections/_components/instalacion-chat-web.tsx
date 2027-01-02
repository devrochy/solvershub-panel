import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Card, CardContent } from "@/components/ui/card";
import { t, tr } from "@/lib/i18n";

/** Fragmento del chat web para pegar en el sitio (pestaña Instalación de la ficha, HU-UX-09; CON-22). */
export function InstalacionChatWeb({ snippet }: { snippet: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 pt-5">
        {snippet ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-headline">{t("Snippet for your site")}</p>
              <BotonCopiar texto={snippet} etiqueta={t("Copy snippet")} />
            </div>
            <pre className="overflow-x-auto rounded-md bg-bg-deep px-3 py-3 font-mono text-xs text-body">
              <code>{snippet}</code>
            </pre>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-body">
              <li>{t("Copy the snippet.")}</li>
              <li>
                {tr("Paste it before the closing <0></body></0> tag on each page where you want the chat.", {}, [(dentro) => <code>{dentro}</code>])}
              </li>
              <li>{t("Check that your site's domain is in Appearance: the chat only appears there.")}</li>
            </ol>
          </>
        ) : (
          <p className="text-sm text-body">{t("Turn on web chat in Appearance and save to generate the snippet.")}</p>
        )}
      </CardContent>
    </Card>
  );
}
