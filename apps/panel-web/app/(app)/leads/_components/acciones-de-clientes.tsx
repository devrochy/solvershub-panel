"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Megaphone, Plus, Upload } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ImportacionLeads } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { localizedList, t, tr } from "@/lib/i18n";

const ESTADOS = localizedList(() => [
  { value: "nuevo", label: t("New") },
  { value: "calificado", label: t("Qualified") },
  { value: "contactado", label: t("Contacted") },
  { value: "convertido", label: t("Converted") },
  { value: "perdido", label: t("Lost") },
]);

const MOTIVOS = localizedList(() => [
  { value: "precio", label: t("Price") },
  { value: "sin_respuesta", label: t("No reply") },
  { value: "compro_en_otro_lado", label: t("Bought elsewhere") },
  { value: "no_era_para_el", label: t("Wasn't a fit") },
  { value: "otro", label: t("Other") },
]);

const PLANTILLA_CSV = () => [
  "nombre,telefono,email,interes,estado,valor,seguimiento,nota_seguimiento,motivo",
  t("Ana Pérez,3001234567,ana@correo.com,Monthly plan,nuevo,250000,2026-12-01T09:00,Call on Monday,"),
  t("Carlos Ruiz,,carlos@correo.com,Consulting,contactado,,,,"),
].join("\n");

type Dialogo = "nuevo" | "importar" | "captacion" | null;

/**
 * Acciones de la cabecera de Clientes: crear un lead a mano, importar un CSV y ver el estado de la captación.
 * La captación vive en su propia configuración; aquí solo se muestra si el formulario está activo y se enlaza.
 */
export function AccionesDeClientes({
  captacionDisponible,
  captacionActiva,
  captacionConfigurada,
}: {
  captacionDisponible: boolean;
  captacionActiva: boolean;
  captacionConfigurada: boolean;
}) {
  const [dialogo, setDialogo] = useState<Dialogo>(null);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setDialogo("importar")}>
        <Upload className="h-4 w-4" aria-hidden /> {t("Import")}
      </Button>
      {captacionDisponible && (
        <Button type="button" variant="outline" onClick={() => setDialogo("captacion")}>
          <Megaphone className="h-4 w-4" aria-hidden /> {t("Listing intake")}
          <Badge variant={captacionActiva ? "success" : "neutral"} className="ml-1">
            {captacionActiva ? t("Active") : t("Off")}
          </Badge>
        </Button>
      )}
      <Button type="button" variant="accent" onClick={() => setDialogo("nuevo")}>
        <Plus className="h-4 w-4" aria-hidden /> {t("New lead")}
      </Button>

      <Dialog open={dialogo === "nuevo"} onOpenChange={(abierto) => setDialogo(abierto ? "nuevo" : null)}>
        <DialogContent
          title={t("New lead")}
          description={t("Register someone who came through a call, a referral or an event. If the phone or email already exists, their profile is reused.")}
        >
          <NuevoLeadForm onListo={() => setDialogo(null)} />
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "importar"} onOpenChange={(abierto) => setDialogo(abierto ? "importar" : null)}>
        <DialogContent
          title={t("Import leads")}
          description={t("Upload a CSV with one row per person. The minimum columns are “nombre” and “telefono” or “email”.")}
        >
          <ImportarLeadsForm onListo={() => setDialogo(null)} />
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "captacion"} onOpenChange={(abierto) => setDialogo(abierto ? "captacion" : null)}>
        <DialogContent
          title={t("Lead capture||captacion-de")}
          description={t("Your page's form and the follow-up notifications are set up just once for the business.")}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={captacionActiva ? "success" : "neutral"}>
                {captacionActiva ? t("Form on") : t("Form off")}
              </Badge>
              {!captacionConfigurada && <Badge variant="warning">{t("Not set up")}</Badge>}
            </div>
            <p className="text-sm text-body">
              {tr("To get leads you need an agent with the <0>Capture leads</0> skill and the form turned on. You can also share the form link or test it with a test submission.", {}, [(dentro) => <strong>{dentro}</strong>])}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="accent">
                <Link href="/skills/lead-capture">{t("Open settings")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/skills">{t("View skills")}</Link>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function NuevoLeadForm({ onListo }: { onListo: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existente, setExistente] = useState<string | null>(null);
  const [estado, setEstado] = useState("nuevo");

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const telefono = String(datos.get("telefono") ?? "").trim();
    const email = String(datos.get("email") ?? "").trim();
    if (!telefono && !email) {
      setError(t("Enter a phone or an email."));
      return;
    }
    setError(null);
    setExistente(null);
    setGuardando(true);
    const cuerpo: Record<string, unknown> = {
      nombre,
      telefono: telefono || null,
      email: email || null,
      interes: String(datos.get("interes") ?? "").trim() || null,
      estado,
      valor: datos.get("valor") ? Number(datos.get("valor")) : null,
      seguimiento_en: String(datos.get("seguimiento_en") ?? "").trim() || null,
      seguimiento_nota: String(datos.get("seguimiento_nota") ?? "").trim() || null,
    };
    if (estado === "perdido") cuerpo.motivo_perdida = String(datos.get("motivo_perdida") ?? "") || null;

    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      error?: string;
      details?: { customer_id?: string };
      fields?: Record<string, string>;
    };
    setGuardando(false);
    if (!res.ok) {
      if (res.status === 409 && json.details?.customer_id) {
        setExistente(json.details.customer_id);
        setError(json.error ?? t("That customer already has a lead."));
        return;
      }
      const campos = json.fields ? Object.values(json.fields).filter(Boolean).join(" ") : "";
      setError(campos || json.error || t("We couldn't create the lead. Try again."));
      return;
    }
    onListo();
    if (json.id) {
      const volver = new URLSearchParams(params.toString());
      volver.set("cliente", json.id);
      router.push(`/leads?${volver.toString()}`);
    }
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={enviar}>
      <Field label={t("Name")} htmlFor="nuevo-nombre">
        <Input id="nuevo-nombre" name="nombre" required maxLength={200} autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Phone")} htmlFor="nuevo-telefono" help={t("With country code if it's from another country.")}>
          <Input id="nuevo-telefono" name="telefono" inputMode="tel" maxLength={40} />
        </Field>
        <Field label={t("Email")} htmlFor="nuevo-email">
          <Input id="nuevo-email" name="email" type="email" maxLength={254} />
        </Field>
      </div>
      <Field label={t("Interest or deal")} htmlFor="nuevo-interes">
        <Input id="nuevo-interes" name="interes" maxLength={500} placeholder={t("What they're looking for or interested in")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Stage")} htmlFor="nuevo-estado">
          <Select id="nuevo-estado" name="estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
            {ESTADOS.map((opcion) => (
              <option key={opcion.value} value={opcion.value}>
                {opcion.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Estimated value")} htmlFor="nuevo-valor" help={t("Optional, in pesos.")}>
          <Input id="nuevo-valor" name="valor" type="number" min={0} step="0.01" />
        </Field>
      </div>
      {estado === "perdido" && (
        <Field label={t("Reason for loss")} htmlFor="nuevo-motivo">
          <Select id="nuevo-motivo" name="motivo_perdida" defaultValue="">
            <option value="">{t("Choose the reason")}</option>
            {MOTIVOS.map((motivo) => (
              <option key={motivo.value} value={motivo.value}>
                {motivo.label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Next action")} htmlFor="nuevo-seguimiento">
          <Input id="nuevo-seguimiento" name="seguimiento_en" type="datetime-local" />
        </Field>
        <Field label={t("Action note")} htmlFor="nuevo-nota">
          <Input id="nuevo-nota" name="seguimiento_nota" maxLength={200} />
        </Field>
      </div>
      {error && (
        <div role="alert" className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">
          {error}
          {existente && (
            <Link href={`/leads?${new URLSearchParams({ ...Object.fromEntries(params.entries()), cliente: existente }).toString()}`} className="ml-2 font-medium underline">
              {t("Open their profile")}
            </Link>
          )}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="submit" variant="accent" loading={guardando}>
          {t("Create lead")}
        </Button>
      </div>
    </form>
  );
}

function ImportarLeadsForm({ onListo }: { onListo: () => void }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<ImportacionLeads | null>(null);

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const archivo = (new FormData(evento.currentTarget).get("archivo") as File | null) ?? null;
    if (!archivo) {
      setError(t("Choose a CSV file."));
      return;
    }
    setError(null);
    setResumen(null);
    setEnviando(true);
    const form = new FormData();
    form.set("archivo", archivo);
    const res = await fetch("/api/leads/import", { method: "POST", body: form });
    const json = (await res.json().catch(() => ({}))) as ImportacionLeads & { error?: string };
    setEnviando(false);
    if (!res.ok) {
      setError(json.error || t("We couldn't import the file."));
      return;
    }
    setResumen(json);
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={enviar}>
      <Field
        label={t("CSV file")}
        htmlFor="importar-archivo"
        help={t("Up to 1000 rows and 2 MB. If you're coming from Excel, save as CSV UTF-8.")}
      >
        <Input id="importar-archivo" name="archivo" type="file" accept=".csv,text/csv" required />
      </Field>
      <a
        href={`data:text/csv;charset=utf-8,${encodeURIComponent(PLANTILLA_CSV())}`}
        download="plantilla-leads.csv"
        className="inline-flex items-center gap-1.5 text-sm text-link hover:underline"
      >
        <Download className="h-4 w-4" aria-hidden /> {t("Download template")}
      </a>
      {error && (
        <p role="alert" className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">
          {error}
        </p>
      )}
      {resumen && (
        <div role="status" className="flex flex-col gap-2 rounded-md border border-border-soft bg-surface p-3 text-sm">
          <p className="font-medium text-headline">
            {t("{number} created · {number2} updated · {number3} with errors", { number: formatNumber(resumen.creados), number2: formatNumber(resumen.actualizados), number3: formatNumber(resumen.omitidos) })}
          </p>
          {resumen.errores.length > 0 && (
            <ul className="max-h-40 overflow-y-auto text-xs text-text-soft">
              {resumen.errores.map((fallo) => (
                <li key={`${fallo.fila}-${fallo.mensaje}`}>
                  {t("Row {fila}: {mensaje}", { fila: fallo.fila, mensaje: fallo.mensaje })}
                </li>
              ))}
            </ul>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onListo}>
            {t("Close")}
          </Button>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="submit" variant="accent" loading={enviando}>
          {t("Import")}
        </Button>
      </div>
    </form>
  );
}
