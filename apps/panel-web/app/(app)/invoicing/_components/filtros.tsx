"use client";

import { Download } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { BuscarEnUrl } from "@/components/domain/buscar-en-url";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ESTADOS_DE_COMPROBANTE, ESTADO_DE_COMPROBANTE, TIPOS_DE_DOCUMENTO } from "@/lib/facturacion";
import { t as texto } from "@/lib/i18n";

/** Filtros de la bandeja: viven en la URL y cada cambio vuelve a la primera página. */
export function FiltrosDeBandeja({ conteos, puedeExportar }: { conteos: Record<string, number>; puedeExportar: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  function cambiar(clave: string, valor: string) {
    const next = new URLSearchParams(sp.toString());
    if (valor) next.set(clave, valor);
    else next.delete(clave);
    next.delete("page");
    router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
  }

  const exportar = new URLSearchParams();
  for (const clave of ["status", "document_type", "date_from", "date_to"]) {
    const valor = sp.get(clave);
    if (valor) exportar.set(clave, valor);
  }

  return (
    <>
      <BuscarEnUrl label={texto("Search by order or invoice number")} placeholder={texto("Order or invoice number")} className="w-72 max-w-full" />
      <BuscarEnUrl label={texto("Search by customer")} placeholder={texto("Customer")} param="customer" className="w-56 max-w-full" />
      <Field label={texto("Status")} htmlFor="filtro-estado">
        <Select id="filtro-estado" value={sp.get("status") ?? ""} onChange={(e) => cambiar("status", e.target.value)}>
          <option value="">{texto("All")}</option>
          {ESTADOS_DE_COMPROBANTE.map((estado) => (
            <option key={estado} value={estado}>
              {ESTADO_DE_COMPROBANTE[estado].label}
              {conteos[estado] ? ` (${conteos[estado]})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={texto("Type")} htmlFor="filtro-tipo">
        <Select id="filtro-tipo" value={sp.get("document_type") ?? ""} onChange={(e) => cambiar("document_type", e.target.value)}>
          <option value="">{texto("All")}</option>
          {TIPOS_DE_DOCUMENTO.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={texto("From")} htmlFor="filtro-desde">
        <Input id="filtro-desde" type="date" value={sp.get("date_from") ?? ""} onChange={(e) => cambiar("date_from", e.target.value)} />
      </Field>
      <Field label={texto("To")} htmlFor="filtro-hasta">
        <Input id="filtro-hasta" type="date" value={sp.get("date_to") ?? ""} onChange={(e) => cambiar("date_to", e.target.value)} />
      </Field>
      {puedeExportar && (
        <Button asChild variant="outline">
          <a href={`/api/invoicing/export${exportar.size ? `?${exportar.toString()}` : ""}`} download>
            <Download aria-hidden className="h-4 w-4" />
            {texto("Export CSV")}
          </a>
        </Button>
      )}
    </>
  );
}
