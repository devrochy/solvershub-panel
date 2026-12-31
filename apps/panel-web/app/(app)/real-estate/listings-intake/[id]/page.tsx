import Link from "next/link";
import { notFound } from "next/navigation";

import { Resolver } from "@/app/(app)/real-estate/listings-intake/[id]/resolver";
import { MapaDireccion } from "@/components/domain/cliente/mapa-direccion";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CAPTACION, OPERACIONES, etiqueta, type CaptacionDetalle } from "@/lib/inmobiliario";

export const metadata = { title: "Captación" };

const CAMPOS: [string, string][] = [
  ["operacion", "Operación"],
  ["tipo", "Tipo"],
  ["precio_venta", "Precio de venta"],
  ["canon_mensual", "Canon mensual"],
  ["habitaciones", "Habitaciones"],
  ["banos", "Baños"],
  ["area_construida_m2", "Área construida (m²)"],
  ["barrio_texto", "Barrio"],
  ["ciudad", "Ciudad"],
  ["descripcion", "Descripción"],
];

/** Una captación por validar (HU-INMO-11): datos, ubicación en el mapa, fotos y posibles duplicados. */
export default async function CaptacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await apiFetch<CaptacionDetalle>(`${BASE}/captaciones/${id}`);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Captación" />
        <ErrorDeCarga titulo="No pudimos cargar la captación" detalle={res.error} />
      </div>
    );
  }
  const c = res.data;
  const d = c.datos as Record<string, string | number | null | undefined>;
  const lat = typeof d.lat === "number" ? d.lat : null;
  const lng = typeof d.lng === "number" ? d.lng : null;
  const porValidar = c.estado === "enviada" || c.estado === "en_validacion";
  const valor = (k: string) => {
    const v = d[k];
    if (v === null || v === undefined || v === "") return null;
    if (k === "precio_venta" || k === "canon_mensual") return formatCop(Number(v));
    return k === "operacion" ? (OPERACIONES[String(v)] ?? String(v)) : k === "tipo" ? etiqueta(String(v)) : String(v);
  };
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`${etiqueta(String(d.tipo ?? "Inmueble"))} ofrecido`}
        description={`${valor("barrio_texto") ?? "Sin barrio"} · recibida por ${c.canal}`}
        despuesDelTitulo={
          <Badge variant={ESTADOS_CAPTACION[c.estado]?.tono ?? "neutral"}>{ESTADOS_CAPTACION[c.estado]?.label ?? c.estado}</Badge>
        }
        breadcrumbs={[{ label: "Inmobiliaria" }, { label: "Captaciones", href: "/real-estate/listings-intake" }, { label: "Captación" }]}
      />

      {c.estado === "aprobada" && c.inmueble_id && (
        <p className="text-sm text-body">
          Aprobada.{" "}
          <Link className="underline" href={`/real-estate/inventory/${c.inmueble_id}`}>
            Ver el inmueble en el inventario
          </Link>
        </p>
      )}
      {c.estado === "rechazada" && <p className="text-sm text-body">Rechazada: {c.motivo_rechazo}</p>}

      <section aria-label="Verificaciones" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">Antes de aprobar</h2>
        <ul className="flex flex-col gap-1 text-sm text-body">
          <li>
            <Badge variant={c.validaciones.ubicacion ? "success" : "warning"}>{c.validaciones.ubicacion ? "Con pin" : "Sin pin"}</Badge>{" "}
            Ubicación en el mapa
          </li>
          <li>
            <Badge variant={c.validaciones.fotos > 0 ? "success" : "warning"}>{c.validaciones.fotos} fotos</Badge> Fotos del inmueble
          </li>
          <li>
            <Badge variant={c.validaciones.duplicados.length ? "danger" : "success"}>
              {c.validaciones.duplicados.length ? `${c.validaciones.duplicados.length} cerca` : "Ninguno"}
            </Badge>{" "}
            Posibles duplicados a menos de 30 m
          </li>
        </ul>
        {c.validaciones.duplicados.length > 0 && (
          <ul className="rounded-lg border border-status-danger-fg/30 p-3 text-sm text-body">
            {c.validaciones.duplicados.map((x) => (
              <li key={String(x.inmueble_id)}>
                <Link className="underline" href={`/real-estate/inventory/${String(x.inmueble_id)}`}>
                  {String(x.codigo)} {x.titulo ? `· ${String(x.titulo)}` : ""}
                </Link>{" "}
                a {String(x.metros)} m
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Datos" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">Datos</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {CAMPOS.map(([k, label]) =>
            valor(k) ? (
              <div key={k} className="flex flex-col">
                <dt className="text-xs text-text-soft">{label}</dt>
                <dd className="text-body">{valor(k)}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </section>

      {lat !== null && lng !== null && (
        <section aria-label="Ubicación" className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">Ubicación</h2>
          <MapaDireccion latitud={lat} longitud={lng} nombre="Captación" soloLectura alto={260} />
        </section>
      )}

      {c.fotos.length > 0 && (
        <section aria-label="Fotos" className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">Fotos</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {c.fotos.map((url, i) => (
              <li key={url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada del servidor de archivos */}
                <img src={url} alt={`Foto ${i + 1} de la captación`} className="aspect-[4/3] w-full rounded object-cover" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {porValidar && <Resolver captacionId={c.id} duplicados={c.validaciones.duplicados.length} />}
    </div>
  );
}
