# Marca de temporada · Navidad 2026

Gorro de Santa y luces de Navidad como **capa aditiva** sobre el diseño oficial (la geometría del isotipo y del wordmark no se modifica).

| Pieza | Diseño | Dónde |
|---|---|---|
| Logo con ícono, vertical y horizontal (oscuro y claro) | guirnaldas de abeto enrolladas en las dos líneas de HUB, con luces amarillas pegadas, bayas y lazo rojo; gorro de felpa sobre el lóbulo derecho | `logo/` |
| Ícono de app y favicon | el mismo gorro + hilo de luces amarillas sobre el contorno | `icono/`, `favicon/` |
| Isotipo con gorro (cabeceras ≤ 48 px) | gorro, sin luces | `logo/solvershub-isotipo-gorro-navidad-tema-oscuro.svg` |

Un solo tono de luz (amarillo `#FFD23F`) y el gorro siempre a la derecha. Generador en `propuestas/navidad-2026-ronda10-realista/` (fuera de este repo).

A 16 px el favicon lleva solo el gorro (las luces serían ruido); `favicon.ico` incluye 16 (solo gorro), 32 y 48.

## Cómo se activa en el panel
- `lib/navidad.ts`: `esNavidad()` → del 1 de diciembre al 6 de enero, hora de Bogotá. `NEXT_PUBLIC_XMAS_DOODLE=on|off` fuerza el resultado (para probar en test; se lee al compilar).
- `components/ui/marca.tsx`: `logo-vertical`, `isotipo` (menú plegado), `horizontal` y `horizontal-simple` salen de `public/marca/navidad/`; el resto de piezas no cambia.
- `app/layout.tsx`: los íconos se declaran en `generateMetadata` y apuntan a `public/icons/navidad/` en temporada.
- Retirada: el 7 de enero vuelve solo el logo neutro; no hay migraciones ni assets huérfanos. Para quitarlo del todo basta borrar `public/marca/navidad/`, `public/icons/navidad/` y la rama `esNavidad` de `marca.tsx` y `layout.tsx`.

No usar en facturas, contratos, documentos legales ni correo transaccional: ahí manda el logo neutro.
