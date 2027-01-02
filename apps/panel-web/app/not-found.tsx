import { NoEncontrada } from "@/components/domain/no-encontrada";
import { Marca } from "@/components/ui/marca";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Page not found") };
}

/** 404 en español con salida al inicio (HU-UI-03). */
export default function PaginaNoEncontrada() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Marca pieza="wordmark" className="h-8 w-auto" />
      <NoEncontrada />
    </main>
  );
}
