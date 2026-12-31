"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";

/** Alta de plantilla en la WABA (queda pendiente de revisión de Meta). */
export function NewTemplateDialog({ connectionId }: { connectionId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>(
    {},
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus({ loading: true });
    const res = await fetch(
      `/api/meta/connections/${encodeURIComponent(connectionId)}/templates`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: String(data.get("name") ?? ""),
          language: String(data.get("language") ?? "es"),
          category: String(data.get("category") ?? "UTILITY"),
          header_format: String(data.get("header_format") ?? "NONE"),
          header_text: String(data.get("header_text") ?? ""),
          body_text: String(data.get("body_text") ?? ""),
          body_param_names: String(data.get("body_param_names") ?? ""),
          body_param_examples: String(data.get("body_param_examples") ?? ""),
          footer_text: String(data.get("footer_text") ?? ""),
          buttons_json: String(data.get("buttons_json") ?? ""),
          parameter_format: String(data.get("parameter_format") ?? ""),
        }),
      },
    );
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setStatus({ loading: false });
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't create the template.") });
      return;
    }
    setOpen(false);
    form.reset();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="accent">
          <Plus className="h-4 w-4" aria-hidden /> {t("New template")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={t("New WhatsApp template")}
        description={t("Meta reviews it before you can use it; it usually takes a few minutes. For now the header can only be text.")}
        className="max-h-[85vh] overflow-y-auto"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label={t("Name")}
              htmlFor="name"
              help={t("Lowercase with underscores: appointment_reminder")}
            >
              <Input id="name" name="name" required />
            </Field>
            <Field label={t("Language")} htmlFor="language">
              <Select id="language" name="language" defaultValue="es">
                <option value="es">{t("Spanish")}</option>
                <option value="es_MX">{t("Spanish (Mexico)")}</option>
                <option value="es_AR">{t("Spanish (Argentina)")}</option>
                <option value="es_ES">{t("Spanish (Spain)")}</option>
                <option value="en_US">{t("English (United States)")}</option>
                <option value="pt_BR">{t("Portuguese (Brazil)")}</option>
              </Select>
            </Field>
            <Field label={t("Category")} htmlFor="category">
              <Select id="category" name="category" defaultValue="UTILITY">
                <option value="UTILITY">{t("Utility")}</option>
                <option value="MARKETING">Marketing</option>
                <option value="AUTHENTICATION">{t("Authentication")}</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Header format")} htmlFor="header_format">
              <Select
                id="header_format"
                name="header_format"
                defaultValue="NONE"
              >
                <option value="NONE">{t("No header")}</option>
                <option value="TEXT">{t("Text")}</option>
              </Select>
            </Field>
            <Field label={t("Header text")} htmlFor="header_text">
              <Input id="header_text" name="header_text" />
            </Field>
          </div>
          <Field
            label={t("Message")}
            htmlFor="body_text"
            help={t("Write {{1}}, {{2}}… where customer data goes")}
          >
            <Textarea id="body_text" name="body_text" required rows={4} />
          </Field>
          <Field
            label={t("Footer||pie")}
            htmlFor="footer_text"
            help={t("A short line below the message")}
          >
            <Input id="footer_text" name="footer_text" />
          </Field>
          <details className="group rounded-md border border-border-soft px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium text-headline">
              {t("Advanced options")}
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t("Variable names")}
                  htmlFor="body_param_names"
                  help={t("comma-separated")}
                >
                  <Input id="body_param_names" name="body_param_names" />
                </Field>
                <Field
                  label={t("Variable examples")}
                  htmlFor="body_param_examples"
                  help={t("comma-separated")}
                >
                  <Input id="body_param_examples" name="body_param_examples" />
                </Field>
              </div>
              <Field
                label={t("Buttons (JSON)")}
                htmlFor="buttons_json"
                help={t("E.g.: [{\"type\":\"QUICK_REPLY\",\"text\":\"Yes\"}]")}
              >
                <Textarea id="buttons_json" name="buttons_json" rows={2} />
              </Field>
            </div>
          </details>
          <div className="flex flex-wrap items-center gap-3">
            <FormFeedback error={status.error} />
            <Button
              onClick={() => setOpen(false)}
              type="button"
              variant="ghost"
              className="ml-auto"
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" variant="accent" loading={status.loading}>
              {t("Submit for review")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
