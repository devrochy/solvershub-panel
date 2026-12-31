import { NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/server";
import type { AvisoDatos } from "@/lib/aviso-datos";
import { puedeEditarConfiguracion } from "@/lib/configuracion-secciones";
import type { CatalogoConfig, Me, PaymentAccount, SettingsResponse } from "@/lib/api/types";
import type { SeleccionDePagos, TiposDePago } from "@/lib/tipos-de-pago";
import { t } from "@/lib/i18n";

/**
 * BFF de los ajustes que el recorrido abre en un panel lateral (HU-UX-34): cada uno trae solo sus datos, no los
 * catorce pedidos de Configuración. `horario` y `voz` comparten la identidad y su catálogo.
 */
const AJUSTES = new Set(["pagos", "horario", "voz", "aviso-datos"]);

function falla(res: { status: number; error: string }) {
  return NextResponse.json({ error: res.error }, { status: res.status });
}

export async function GET(request: Request, ctx: { params: Promise<{ ajuste: string }> }) {
  const { ajuste } = await ctx.params;
  if (!AJUSTES.has(ajuste)) return NextResponse.json({ error: t("Invalid setting.") }, { status: 404 });
  const agente = new URL(request.url).searchParams.get("agente");
  const me = await apiFetch<Me>("/admin/me");
  // Sin saber quién es, el aviso queda en solo lectura; el resto no bloquea (el backend rechaza lo que no se puede).
  const puedeEditar = me.ok ? puedeEditarConfiguracion(me.data) : true;

  if (ajuste === "aviso-datos") {
    const aviso = await apiFetch<AvisoDatos>("/admin/datos-cliente/aviso");
    return NextResponse.json({ aviso: aviso.ok ? aviso.data : null, error: aviso.ok ? undefined : aviso.error, puedeEditar: me.ok && puedeEditar });
  }

  if (ajuste === "pagos") {
    const [tipos, cuentas, seleccion] = await Promise.all([
      apiFetch<TiposDePago>("/pack/payments/types"),
      apiFetch<PaymentAccount[]>("/pack/payments/accounts"),
      agente ? apiFetch<SeleccionDePagos>(`/pack/commerce/agents/${encodeURIComponent(agente)}/payment-types`) : Promise.resolve(null),
    ]);
    if (!tipos.ok) return falla(tipos);
    return NextResponse.json({
      tipos: tipos.data,
      cuentas: cuentas.ok ? cuentas.data : [],
      seleccion: seleccion?.ok ? seleccion.data : null,
      puedeEditar,
      puedeSubirQr: me.ok && (me.data.role === "master" || me.data.role === "tester" || me.data.tenant?.role === "owner"),
    });
  }

  const [settings, catalogo] = await Promise.all([
    apiFetch<SettingsResponse>("/admin/settings"),
    apiFetch<CatalogoConfig>("/admin/settings/catalog"),
  ]);
  if (!settings.ok) return falla(settings);
  return NextResponse.json({ identity: settings.data.identity, catalogo: catalogo.ok ? catalogo.data : null, puedeEditar });
}
