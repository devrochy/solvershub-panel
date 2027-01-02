import { Fragment } from "react";

import { leerRespuesta, type Trozo } from "@/lib/ayuda/chat";

/** Pinta la respuesta de la ayuda con elementos de React: nada de lo que escriba el modelo se inserta como HTML. */
export function TextoDeRespuesta({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col gap-3 break-words text-sh-dense text-body">
      {leerRespuesta(texto).map((bloque, i) => {
        if (bloque.tipo === "parrafo") return <p key={i}>{pintar(bloque.trozos)}</p>;
        const puntos = bloque.items.map((item, j) => (
          <li key={j} className="pl-1">
            {pintar(item.trozos)}
            {item.sub.length > 0 && (
              <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5">
                {item.sub.map((sub, k) => (
                  <li key={k}>{pintar(sub)}</li>
                ))}
              </ul>
            )}
          </li>
        ));
        return bloque.ordenada ? (
          <ol key={i} start={bloque.desde} className="flex list-decimal flex-col gap-2 pl-5 marker:text-text-soft">
            {puntos}
          </ol>
        ) : (
          <ul key={i} className="flex list-disc flex-col gap-2 pl-5 marker:text-text-soft">
            {puntos}
          </ul>
        );
      })}
    </div>
  );
}

function pintar(trozos: Trozo[]) {
  return trozos.map((trozo, i) => {
    if (trozo.tipo === "negrita") return <strong key={i} className="font-semibold text-headline">{trozo.texto}</strong>;
    if (trozo.tipo === "codigo") return <code key={i} className="rounded-sm bg-bg-deep px-1 py-0.5 text-[0.92em]">{trozo.texto}</code>;
    return <Fragment key={i}>{trozo.texto}</Fragment>;
  });
}
