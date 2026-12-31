"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { BFF, mensajeDeError } from "@/lib/inmobiliario";
import { t } from "@/lib/i18n";

type Opcion = { id: string; etiqueta: string };
type Cliente = { id: string; nombre: string };

/** Alta de un contrato en borrador (HU-INMO-23). La búsqueda del arrendatario es un GET a esta misma página (`?q=`). */
export function FormularioContrato({
  inmuebles,
  clientes,
  q,
  errorClientes,
}: {
  inmuebles: Opcion[];
  clientes: Cliente[];
  q: string;
  errorClientes?: string;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const texto = (k: string) => String(datos.get(k) ?? "").trim();
    if (!texto("arrendatario")) {
      setEstado({ error: t("Search for and choose the tenant.") });
      return;
    }
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/contratos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inmueble_id: texto("inmueble_id"),
        arrendatario_customer_id: texto("arrendatario"),
        canon: texto("canon").replace(",", "."),
        dia_pago: Number(texto("dia_pago")),
        fecha_inicio: texto("fecha_inicio"),
        fecha_fin: texto("fecha_fin") || null,
      }),
    });
    const json = (await res.json().catch(() => null)) as { id?: string } | null;
    if (!res.ok || !json?.id) {
      setEstado({ error: mensajeDeError(json, t("Couldn't create the contract.")) });
      return;
    }
    router.push(`/real-estate/contracts/${json.id}`);
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form method="get" role="search" aria-label={t("Search tenant")} className="flex items-end gap-2">
        <Field label={t("Search tenant")} htmlFor="q" help={t("By name or phone.")}>
          <Input id="q" name="q" defaultValue={q} />
        </Field>
        <Button type="submit" variant="outline">
          {t("Search")}
        </Button>
      </form>
      {errorClientes && <FormFeedback error={errorClientes} />}

      <form onSubmit={guardar} className="flex flex-col gap-5" aria-label={t("Contract details")}>
        <Field label={t("Property")} htmlFor="inmueble_id" required>
          <Select id="inmueble_id" name="inmueble_id" required>
            {inmuebles.map((i) => (
              <option key={i.id} value={i.id}>
                {i.etiqueta}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Tenant")} htmlFor="arrendatario" required help={q && clientes.length === 0 ? t("No results.") : undefined}>
          <Select id="arrendatario" name="arrendatario" defaultValue="" required>
            <option value="" disabled>
              {clientes.length ? t("Choose the tenant") : t("Search first")}
            </option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Monthly rent (COP)")} htmlFor="canon" required>
            <Input id="canon" name="canon" inputMode="decimal" required />
          </Field>
          <Field label={t("Payment day")} htmlFor="dia_pago" required help={t("From 1 to 31.")}>
            <Input id="dia_pago" name="dia_pago" type="number" min={1} max={31} required />
          </Field>
          <Field label={t("Home")} htmlFor="fecha_inicio" required>
            <Input id="fecha_inicio" name="fecha_inicio" type="date" required />
          </Field>
          <Field label={t("End")} htmlFor="fecha_fin" help={t("Optional.")}>
            <Input id="fecha_fin" name="fecha_fin" type="date" />
          </Field>
        </div>
        <FormFeedback error={estado.error} />
        <div>
          <Button type="submit" disabled={estado.cargando}>
            {t("Create contract")}
          </Button>
        </div>
      </form>
    </div>
  );
}
