"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EscenarioDePrueba, EscenarioDePruebaIn } from "@/lib/api/types";
import { criteriosDeTexto } from "@/lib/pruebas-del-agente";
import { useAction } from "@/lib/use-action";

import { llamar, rutaDePruebas } from "./llamar";
import { t as i18nT } from "@/lib/i18n";

const listaDeTexto = (texto: string) =>
  texto
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

/**
 * Escribir o editar un escenario (HU-AOS-101): lo que pide el cliente, cómo debe responder el agente y, si se
 * quiere, qué acciones debe usar o no. Nace en borrador; «Guardar y aprobar» lo deja listo para probar.
 */
export function EscenarioForm({
  agenteId,
  escenario,
  open,
  onOpenChange,
}: {
  agenteId: string;
  /** Sin escenario, se escribe uno nuevo. */
  escenario: EscenarioDePrueba | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { run, pending } = useAction();
  const [titulo, setTitulo] = useState(escenario?.titulo ?? "");
  const [objetivo, setObjetivo] = useState(escenario?.objetivo_cliente ?? "");
  const [criterios, setCriterios] = useState(
    (escenario?.criterios ?? []).join("\n"),
  );
  const [esperadas, setEsperadas] = useState(
    (escenario?.tools_esperadas ?? []).join(", "),
  );
  const [prohibidas, setProhibidas] = useState(
    (escenario?.tools_prohibidas ?? []).join(", "),
  );
  const [error, setError] = useState<string | undefined>();

  async function guardar(aprobar: boolean) {
    setError(undefined);
    if (!titulo.trim() || !objetivo.trim()) {
      setError(i18nT("Write a title and what the customer asks for."));
      return;
    }
    const cuerpo: Omit<EscenarioDePruebaIn, "estado"> & {
      estado?: "aprobado";
    } = {
      titulo: titulo.trim(),
      objetivo_cliente: objetivo.trim(),
      criterios: criteriosDeTexto(criterios),
      tools_esperadas: listaDeTexto(esperadas),
      tools_prohibidas: listaDeTexto(prohibidas),
      ...(aprobar ? { estado: "aprobado" as const } : {}),
    };
    const ok = await run(async () => {
      const res = escenario
        ? await llamar(
            rutaDePruebas(agenteId, `/${escenario.id}`),
            "PATCH",
            cuerpo,
          )
        : await llamar(rutaDePruebas(agenteId), "POST", cuerpo);
      if (res.ok)
        return {
          ok: true,
          success: escenario ? i18nT("Scenario saved.") : i18nT("Scenario added."),
        };
      setError(res.error);
      return {
        ok: false,
        status: res.status,
        error: res.error,
        code: res.code,
      };
    });
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={escenario ? i18nT("Edit scenario") : i18nT("Write a scenario")}
        description={i18nT("Describe what a customer asks your agent and what you expect it to do. What you write isn't sent to anyone.")}
        className="max-h-[90vh] max-w-xl overflow-y-auto"
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar(false);
          }}
        >
          <Field label={i18nT("Title")} htmlFor="escenario-titulo" required>
            <Input
              id="escenario-titulo"
              value={titulo}
              maxLength={120}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder={i18nT("Customer asks to book an appointment on Saturday")}
            />
          </Field>
          <Field
            label={i18nT("What the customer asks for")}
            htmlFor="escenario-objetivo"
            required
            help={i18nT("What the simulated customer wants to achieve, in your words.")}
          >
            <Textarea
              id="escenario-objetivo"
              value={objetivo}
              maxLength={2000}
              onChange={(e) => setObjetivo(e.target.value)}
              placeholder={i18nT("Wants an appointment on Saturday afternoon.")}
            />
          </Field>
          <Field
            label={i18nT("What should happen")}
            htmlFor="escenario-criterios"
            help={i18nT("One criterion per line. For example: “Only offers time slots within business hours”.")}
          >
            <Textarea
              id="escenario-criterios"
              value={criterios}
              onChange={(e) => setCriterios(e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={i18nT("Actions it should use")}
              htmlFor="escenario-esperadas"
              help={i18nT("Optional, separated by commas.")}
            >
              <Input
                id="escenario-esperadas"
                value={esperadas}
                onChange={(e) => setEsperadas(e.target.value)}
              />
            </Field>
            <Field
              label={i18nT("Actions it shouldn't use")}
              htmlFor="escenario-prohibidas"
              help={i18nT("Optional, separated by commas.")}
            >
              <Input
                id="escenario-prohibidas"
                value={prohibidas}
                onChange={(e) => setProhibidas(e.target.value)}
              />
            </Field>
          </div>
          <FormFeedback error={error} />
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {i18nT("Cancel")}
            </Button>
            {(!escenario || escenario.estado === "borrador") && (
              <Button
                type="button"
                variant="outline"
                loading={pending}
                onClick={() => void guardar(true)}
              >
                {i18nT("Save and approve")}
              </Button>
            )}
            <Button type="submit" loading={pending}>
              {i18nT("Save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
