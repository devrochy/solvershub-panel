import Link from "next/link";
import { notFound } from "next/navigation";

import { Resolver } from "@/app/(app)/real-estate/listings-intake/[id]/resolver";
import { MapaDireccion } from "@/components/domain/cliente/mapa-direccion";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CAPTACION, OPERACIONES, etiqueta, type CaptacionDetalle } from "@/lib/inmobiliario";
import { localizedList, t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Listing intake") };
}

const CAMPOS: [string, string][] = localizedList(() => [
  ["operacion", t("Transaction")],
  ["tipo", t("Type")],
  ["precio_venta", t("Sale price")],
  ["canon_mensual", t("Monthly rent")],
  ["habitaciones", t("Bedrooms")],
  ["banos", t("Bathrooms")],
  ["area_construida_m2", t("Built area (m²)")],
  ["barrio_texto", t("Neighborhood")],
  ["ciudad", t("City")],
  ["descripcion", t("Description")],
]);

/** Una captación por validar (HU-INMO-11): datos, ubicación en el mapa, fotos y posibles duplicados. */
export default async function CaptacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, puedeEditar] = await Promise.all([
    apiFetch<CaptacionDetalle>(`${BASE}/captaciones/${id}`),
    puedeEscribirEn("pack_inmobiliario:captaciones"),
  ]);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Listing intake")} />
        <ErrorDeCarga titulo={t("We couldn't load the listing intake")} detalle={res.error} />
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
        title={t("{etiqueta} offered", { etiqueta: etiqueta(String(d.tipo ?? t("Property"))) })}
        description={t("{valor} · received via {canal}", { valor: valor("barrio_texto") ?? t("No neighborhood"), canal: c.canal })}
        despuesDelTitulo={
          <Badge variant={ESTADOS_CAPTACION[c.estado]?.tono ?? "neutral"}>{ESTADOS_CAPTACION[c.estado]?.label ?? c.estado}</Badge>
        }
        breadcrumbs={[{ label: t("Real estate") }, { label: t("Listing intakes"), href: "/real-estate/listings-intake" }, { label: t("Listing intake") }]}
      />

      {c.estado === "aprobada" && c.inmueble_id && (
        <p className="text-sm text-body">
          {tr("Approved. <0>View the property in the inventory</0>", {}, [(dentro) => <Link className="underline" href={`/real-estate/inventory/${c.inmueble_id}`}>{dentro}</Link>])}
        </p>
      )}
      {c.estado === "rechazada" && <p className="text-sm text-body">{t("Rejected: {motivo_rechazo}", { motivo_rechazo: c.motivo_rechazo })}</p>}

      <section aria-label={t("Verifications")} className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">{t("Before approving")}</h2>
        <ul className="flex flex-col gap-1 text-sm text-body">
          <li>
            <Badge variant={c.validaciones.ubicacion ? "success" : "warning"}>{c.validaciones.ubicacion ? t("With pin") : t("No pin")}</Badge>{" "}{t("Location on the map")}
          </li>
          <li>
            <Badge variant={c.validaciones.fotos > 0 ? "success" : "warning"}>{t("{fotos} photos", { fotos: c.validaciones.fotos })}</Badge> {t("Property photos")}
          </li>
          <li>
            <Badge variant={c.validaciones.duplicados.length ? "danger" : "success"}>
              {c.validaciones.duplicados.length ? t("{length} nearby", { length: c.validaciones.duplicados.length }) : t("None")}
            </Badge>{" "}{t("Possible duplicates within 30 m")}
          </li>
        </ul>
        {c.validaciones.duplicados.length > 0 && (
          <ul className="rounded-lg border border-status-danger-fg/30 p-3 text-sm text-body">
            {c.validaciones.duplicados.map((x) => (
              <li key={String(x.inmueble_id)}>
                {tr("<0>{codigo} {value}</0> {metros} m away", { codigo: String(x.codigo), value: x.titulo ? `· ${String(x.titulo)}` : "", metros: String(x.metros) }, [(dentro) => <Link className="underline" href={`/real-estate/inventory/${String(x.inmueble_id)}`}>{dentro}</Link>])}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("Details")} className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">{t("Details")}</h2>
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
        <section aria-label={t("Location")} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">{t("Location")}</h2>
          <MapaDireccion latitud={lat} longitud={lng} nombre={t("Listing intake")} soloLectura alto={260} />
        </section>
      )}

      {c.fotos.length > 0 && (
        <section aria-label={t("Photos")} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-headline">{t("Photos")}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {c.fotos.map((url, i) => (
              <li key={url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada del servidor de archivos */}
                <img src={url} alt={t("Intake photo {i}", { i: i + 1 })} className="aspect-[4/3] w-full rounded object-cover" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {porValidar && puedeEditar && <Resolver captacionId={c.id} duplicados={c.validaciones.duplicados.length} />}
    </div>
  );
}
