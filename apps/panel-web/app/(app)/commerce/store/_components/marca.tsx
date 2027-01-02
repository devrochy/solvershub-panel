"use client";

import { useEffect, useState } from "react";

import type { ParteProps } from "@/app/(app)/commerce/store/_components/editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dropzone } from "@/components/ui/dropzone";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { BORDES, COLORES, COLORES_BASE, TIPOGRAFIAS, type Color, type Config } from "@/lib/tienda";
import { t as texto, tr } from "@/lib/i18n";

type Tema = NonNullable<Config["tema"]>;
const HEX = /^#[0-9a-f]{6}$/i;

export function Marca({ config, cambiar, errores, propuestos, alCorregir, soloLectura, version, logoGuardado }: ParteProps & {
  propuestos: Partial<Record<Color, string>>;
  alCorregir: (campo: string) => void;
  version: string;
  logoGuardado: string | null;
}) {
  const { marca } = config;
  const tema = config.tema ?? ({} as Tema);
  const colores = { ...COLORES_BASE, ...tema.colores };
  const ponerMarca = (c: Partial<Config["marca"]>) => cambiar({ ...config, marca: { ...marca, ...c } });
  const ponerTema = (t: Partial<Tema>) => cambiar({ ...config, tema: { ...tema, ...t } });
  const ponerColor = (clave: Color, valor: string) => {
    alCorregir(`tema.colores.${clave}`);
    ponerTema({ colores: { ...colores, [clave]: valor } });
  };
  const radio = { rectos: 0, suaves: 8, redondos: 20 }[tema.bordes ?? "suaves"];

  return (
    <>
      <Card>
        <CardHeader><CardTitle as="h2">{texto("Your brand")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={texto("Name")} htmlFor="t-nombre" required error={errores["marca.nombre"]}>
              <Input id="t-nombre" maxLength={60} value={marca.nombre} onChange={(e) => ponerMarca({ nombre: e.target.value })} />
            </Field>
            <Field label={texto("Slogan")} htmlFor="t-eslogan" help={texto("It isn't shown in the store: it's the description search engines like Google show under your link.")} error={errores["marca.eslogan"]}>
              <Input id="t-eslogan" maxLength={160} value={marca.eslogan ?? ""} onChange={(e) => ponerMarca({ eslogan: e.target.value })} />
            </Field>
          </div>
          <Logo
            logo={marca.logo ?? null}
            guardado={marca.logo && marca.logo === logoGuardado ? `/api/pack/commerce/tienda/logo?version=${version}` : null}
            nombre={marca.nombre}
            error={errores["marca.logo"]}
            soloLectura={soloLectura}
            alCambiar={(logo) => ponerMarca({ logo })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle as="h2">{texto("Colors and font")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {COLORES.map(({ clave, nombre, ayuda }) => {
              const valor = colores[clave];
              const propuesto = propuestos[clave];
              return (
                <div key={clave} className="flex flex-col items-start gap-2">
                  <Field label={nombre} htmlFor={`t-${clave}`} help={ayuda} error={errores[`tema.colores.${clave}`]} className="w-full">
                    <Input id={`t-${clave}`} maxLength={7} spellCheck={false} value={valor} onChange={(e) => ponerColor(clave, e.target.value)} />
                  </Field>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={texto("Choose color: {nombre}", { nombre })}
                      value={HEX.test(valor) ? valor : COLORES_BASE[clave]}
                      onChange={(e) => ponerColor(clave, e.target.value)}
                      className="h-9 w-14 cursor-pointer rounded-md border border-control-border bg-bg-deep p-1 disabled:cursor-not-allowed"
                    />
                    {propuesto && propuesto !== valor && !soloLectura && (
                      <Button type="button" size="sm" variant="outline" onClick={() => ponerColor(clave, propuesto)}>
                        <span aria-hidden className="h-4 w-4 rounded-sm border border-border" style={{ background: propuesto }} /> {texto("Use {propuesto}", { propuesto })}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div aria-hidden className="flex flex-wrap items-center gap-4 border border-border-soft p-4 text-sm" style={{ background: colores.fondo, color: colores.texto, borderRadius: radio }}>
            <span className="px-3 py-2" style={{ background: colores.superficie, borderRadius: radio }}>
              {tr("This is how your text reads <0>$21,000</0>", {}, [(dentro) => <strong style={{ color: colores.acento }}>{dentro}</strong>])}
            </span>
            <span className="px-4 py-2" style={{ background: colores.primario, color: colores.texto_primario, borderRadius: radio }}>{texto("A button")}</span>
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-3">
            {([["tipografia_titulos", texto("Heading font")], ["tipografia_textos", texto("Body font")]] as const).map(([clave, nombre]) => (
              <Field key={clave} label={nombre} htmlFor={`t-${clave}`}>
                <Select id={`t-${clave}`} value={tema[clave] ?? "sistema"} onChange={(e) => ponerTema({ [clave]: e.target.value })}>
                  {Object.entries(TIPOGRAFIAS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </Select>
              </Field>
            ))}
            <div className="flex flex-col gap-1.5">
              <span className="text-sh-label text-body">{texto("Borders")}</span>
              <SegmentedControl label={texto("Borders")} options={BORDES} value={tema.bordes ?? "suaves"} onChange={(v) => ponerTema({ bordes: v as Tema["bordes"] })} />
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function Logo({ logo, guardado, nombre, error, soloLectura, alCambiar }: {
  logo: string | null;
  guardado: string | null;
  nombre: string;
  error?: string;
  soloLectura: boolean;
  alCambiar: (logo: string | null) => void;
}) {
  // El recién subido se muestra desde el navegador hasta que se guarda.
  const [subido, setSubido] = useState<{ logo: string; url: string } | null>(null);
  const [estado, setEstado] = useState<{ subiendo?: boolean; error?: string }>({});
  useEffect(() => () => { if (subido) URL.revokeObjectURL(subido.url); }, [subido]);

  async function subir([archivo]: File[]) {
    if (!archivo) return;
    setEstado({ subiendo: true });
    const form = new FormData();
    form.append("archivo", archivo);
    const res = await fetch("/api/pack/commerce/tienda/logo", { method: "POST", body: form }).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok || !json?.logo) {
      const e = json?.error;
      setEstado({ error: (typeof e === "string" ? e : e?.message) ?? texto("Couldn't upload the logo.") });
      return;
    }
    setEstado({});
    setSubido({ logo: json.logo, url: URL.createObjectURL(archivo) });
    alCambiar(json.logo);
  }

  const src = logo && subido?.logo === logo ? subido.url : guardado;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sh-label text-body">Logo</span>
      {logo ? (
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src ? <img src={src} alt={texto("{nombre} logo", { nombre })} className="h-16 max-w-48 rounded-md border border-border-soft bg-white object-contain p-2" /> : <span className="text-sm text-body">{texto("Logo uploaded")}</span>}
          {!soloLectura && <Button type="button" size="sm" variant="ghost" onClick={() => alCambiar(null)}>{texto("Remove logo")}</Button>}
        </div>
      ) : (
        <p className="text-sm text-text-soft">{texto("Without a logo, your brand name is shown.")}</p>
      )}
      {!soloLectura && (
        <Dropzone
          accept={["image/png", "image/jpeg", "image/webp"]}
          maxBytes={2 * 1024 * 1024}
          disabled={estado.subiendo}
          label={estado.subiendo ? texto("Uploading logo…") : logo ? texto("Change the logo: drag or choose an image") : texto("Drag or choose your logo")}
          hint={texto("PNG, JPG or WebP up to 2 MB")}
          onFiles={(f) => void subir(f)}
          onReject={(motivo) => setEstado({ error: motivo })}
        />
      )}
      <FormFeedback error={estado.error ?? error} />
    </div>
  );
}
