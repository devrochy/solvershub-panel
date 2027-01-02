"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  useAlternarAcceso,
  useEliminarPersona,
  useReactivarPersona,
} from "@/app/(app)/collaborators/_components/acceso-de-persona";
import {
  FichaDePersona,
  tienePermisosEditables,
  type PestanaDeFicha,
} from "@/app/(app)/collaborators/_components/ficha-de-persona";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { Column } from "@/components/ui/data-table";
import { DropdownMenuItem, DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";
import type { CollaboratorItem } from "@/lib/api/types";
import {
  puedeActuarSobre,
  puedeEliminar,
  puedeReactivar,
  resumenDePerfiles,
  resumenDePermisos,
  rolDeCuenta,
} from "@/lib/colaboradores";
import { t } from "@/lib/i18n";

export type FichaAbierta = { id: string; pestana: PestanaDeFicha; contrasena: boolean };

/** Enlace a la ficha: viaja en la URL, así se puede compartir y el botón Atrás la cierra. */
export function hrefDeFicha(id: string, pestana: PestanaDeFicha = "acceso", contrasena = false): string {
  const query = new URLSearchParams({ persona: id });
  if (pestana !== "acceso") query.set("pestana", pestana);
  if (contrasena) query.set("abrir", "contrasena");
  return `/collaborators?${query.toString()}`;
}

function EstadoDeCuenta({ activa, eliminada }: { activa: boolean; eliminada: boolean }) {
  if (eliminada) return <Badge variant="neutral">{t("Deleted")}</Badge>;
  return <Badge variant={activa ? "success" : "neutral"}>{activa ? t("Active") : t("Disabled")}</Badge>;
}

/** Acciones de la fila con nombre (EQU-08): la ficha, los permisos, la contraseña y el acceso. */
function AccionesDePersona({
  persona,
  esMaster,
  secciones,
}: {
  persona: CollaboratorItem;
  esMaster: boolean;
  secciones: string[];
}) {
  const { alternar } = useAlternarAcceso(persona);
  const { eliminar } = useEliminarPersona(persona);
  const { reactivar } = useReactivarPersona(persona);
  const nombre = persona.nombre || persona.email;

  if (persona.deleted) {
    return (
      <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre })}>
        <DropdownMenuLinkItem href={hrefDeFicha(persona.id)} scroll={false}>
          {t("View profile")}
        </DropdownMenuLinkItem>
        {puedeReactivar(persona) && (
          <DropdownMenuItem onSelect={() => void reactivar()}>{t("Reactivate account")}</DropdownMenuItem>
        )}
      </MenuDeFila>
    );
  }

  return (
    <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre })}>
      <DropdownMenuLinkItem href={hrefDeFicha(persona.id)} scroll={false}>{t("View access and businesses")}</DropdownMenuLinkItem>
      {tienePermisosEditables(persona, esMaster, secciones) && (
        <DropdownMenuLinkItem href={hrefDeFicha(persona.id, "permisos")} scroll={false}>{t("View permissions")}</DropdownMenuLinkItem>
      )}
      <DropdownMenuLinkItem href={hrefDeFicha(persona.id, "acceso", true)} scroll={false}>{t("Reset password")}</DropdownMenuLinkItem>
      {!persona.is_self &&
        (persona.active ? (
          <DropdownMenuItem tone="danger" onSelect={() => void alternar(false)}>
            {t("Deactivate access")}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => void alternar(true)}>{t("Enable access")}</DropdownMenuItem>
        ))}
      {puedeEliminar(persona) && (
        <DropdownMenuItem tone="danger" onSelect={() => void eliminar()}>
          {t("Remove from team")}
        </DropdownMenuItem>
      )}
    </MenuDeFila>
  );
}

/**
 * Equipo (EQU-01, 02, 04, 08, 09 y 12): una fila por persona con su rol y su estado en palabras,
 * un resumen de permisos y de Cobranza, y un menú con las acciones escritas. La fila abre su
 * ficha. En el celular, una fila de un toque. El master puede ver todas las cuentas.
 *
 * «Ver eliminadas» (ADR-0198) muestra las cuentas dadas de baja para poder reactivarlas con su
 * mismo correo, historial y perfil de Gestor.
 */
export function TablaDeColaboradores({
  filas,
  eliminadas,
  secciones,
  esMaster,
  abierta = null,
}: {
  filas: CollaboratorItem[];
  /** Cuentas dadas de baja visibles para esta sesión (master: todas; dueño: las suyas). */
  eliminadas: CollaboratorItem[];
  /** Secciones que se pueden otorgar o revocar desde esta sesión. */
  secciones: string[];
  esMaster: boolean;
  /** Ficha abierta según la URL (`?persona=`). */
  abierta?: FichaAbierta | null;
}) {
  const router = useRouter();
  const [todas, setTodas] = useState(false);
  const [todasFilas, setTodasFilas] = useState<CollaboratorItem[] | null>(null);
  const [cargandoTodas, setCargandoTodas] = useState(false);
  const [verEliminadas, setVerEliminadas] = useState(false);
  // Con «Todas las cuentas» apagado se muestran SIEMPRE las filas del servidor, así un
  // `router.refresh()` (por ejemplo al cambiar el estado) se ve al instante.
  const actuales = verEliminadas ? eliminadas : todas && todasFilas ? todasFilas : filas;
  const personaAbierta = abierta
    ? actuales.find((c) => c.id === abierta.id) ??
      filas.find((c) => c.id === abierta.id) ??
      eliminadas.find((c) => c.id === abierta.id)
    : undefined;

  async function alternarTodas(verTodas: boolean) {
    setTodas(verTodas);
    if (!verTodas) {
      setTodasFilas(null);
      return;
    }
    setVerEliminadas(false);
    setCargandoTodas(true);
    try {
      const res = await fetch("/api/collaborators?todos=1");
      const json = (await res.json().catch(() => null)) as CollaboratorItem[] | null;
      if (Array.isArray(json)) setTodasFilas(json);
    } finally {
      setCargandoTodas(false);
    }
  }

  function alternarEliminadas(ver: boolean) {
    setVerEliminadas(ver);
    if (ver) {
      setTodas(false);
      setTodasFilas(null);
    }
  }

  // La columna solo existe si alguna cuenta viva tiene perfil de un pack: sin cobranza no aparece vacía.
  const hayPerfiles = actuales.some((c) => (c.pack_profiles ?? []).length > 0);
  const nombreDe = (c: CollaboratorItem) => c.nombre || c.email;
  const acciones = (c: CollaboratorItem) => {
    if (c.deleted) return <AccionesDePersona persona={c} esMaster={esMaster} secciones={secciones} />;
    return puedeActuarSobre(c, esMaster) ? (
      <AccionesDePersona persona={c} esMaster={esMaster} secciones={secciones} />
    ) : null;
  };

  const columns: Column<CollaboratorItem>[] = [
    {
      key: "persona",
      header: t("Person"),
      cell: (c) => (
        <div className="flex items-center gap-3">
          <Avatar name={nombreDe(c)} src={c.avatar_url ? `/api/avatar/${c.id}` : null} size="md" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-headline">
              {nombreDe(c)}
              {c.is_self && <span className="font-normal text-text-soft"> {`(${t("you")})`}</span>}
            </span>
            {c.nombre && <span className="truncate text-xs text-text-soft">{c.email}</span>}
          </div>
        </div>
      ),
    },
    { key: "rol", header: t("Role"), cell: (c) => rolDeCuenta(c) },
    { key: "estado", header: t("Status"), cell: (c) => <EstadoDeCuenta activa={c.active} eliminada={c.deleted === true} /> },
    {
      key: "permisos",
      header: t("Permissions"),
      cell: (c) => {
        if (c.deleted) return <span className="text-text-soft">—</span>;
        const resumen = resumenDePermisos(c);
        return <span className={resumen === t("Based on their role") ? "text-text-soft" : "text-body"}>{resumen}</span>;
      },
    },
    ...(hayPerfiles
      ? [{ key: "cobranza", header: t("In Collections"), cell: (c: CollaboratorItem) => resumenDePerfiles(c) } satisfies Column<CollaboratorItem>]
      : []),
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      className: "relative z-10 w-12",
      cell: (c) => acciones(c),
    },
  ];

  const etiqueta = verEliminadas ? t("Deleted accounts") : t("Team members");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-4">
        <Checkbox
          id="ver-eliminadas"
          label={t("View deleted")}
          checked={verEliminadas}
          onCheckedChange={(v) => alternarEliminadas(v)}
        />
        {esMaster && (
          <Checkbox
            id="ver-todas"
            label={t("All accounts")}
            checked={todas}
            disabled={cargandoTodas || verEliminadas}
            onCheckedChange={(v) => void alternarTodas(v)}
          />
        )}
      </div>
      <TablaResponsiva
        etiqueta={etiqueta}
        caption={etiqueta}
        columns={columns}
        rows={actuales}
        loading={cargandoTodas}
        getRowKey={(c) => c.id}
        getRowHref={(c) => hrefDeFicha(c.id)}
        getRowLabel={(c) => t("Open {nombreDe}'s profile", { nombreDe: nombreDe(c) })}
        scrollAlAbrir={false}
        density="comfortable"
        emptyTitle={verEliminadas ? t("No deleted accounts") : t("No one else yet")}
        emptyDescription={
          verEliminadas
            ? t("Accounts you delete will appear here so you can reactivate them with their history.")
            : t("Invite whoever helps you with the business. You choose what they can see and what they can change.")
        }
        filaCelular={(c) => ({
          inicio: <Avatar name={nombreDe(c)} src={c.avatar_url ? `/api/avatar/${c.id}` : null} size="md" />,
          titulo: c.is_self ? t("{nombreDe} (you)", { nombreDe: nombreDe(c) }) : nombreDe(c),
          detalle: c.deleted ? t("{rolDeCuenta} · Deleted", { rolDeCuenta: rolDeCuenta(c) }) : c.active ? t("{rolDeCuenta} · Active", { rolDeCuenta: rolDeCuenta(c) }) : t("{rolDeCuenta} · Deactivated", { rolDeCuenta: rolDeCuenta(c) }),
          href: hrefDeFicha(c.id),
          accion: acciones(c),
        })}
      />
      <p className="text-xs text-text-soft">
        {verEliminadas
          ? t("These accounts can't sign in. Reactivate them to restore their access and history.")
          : t("Tap a person to view and change their access, permissions and businesses.")}
      </p>

      {personaAbierta && abierta && (
        <FichaDePersona
          key={`${abierta.id}-${abierta.pestana}-${abierta.contrasena}`}
          persona={personaAbierta}
          secciones={secciones}
          esMaster={esMaster}
          pestanaInicial={abierta.pestana}
          abrirContrasena={abierta.contrasena}
          onClose={() => router.replace("/collaborators", { scroll: false })}
        />
      )}
    </div>
  );
}
