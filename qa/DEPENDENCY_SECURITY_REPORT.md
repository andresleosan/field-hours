# Reporte de seguridad de dependencias — O.3

Fecha: 25 de agosto de 2026
Resultado: **0 vulnerabilidades en `npm audit`**

## Cambios aplicados

| Área | Antes | Después | Motivo y validación |
|---|---|---|---|
| Router | `react-router-dom` 6.30.1 | 7.18.2 | Corrige redirecciones externas y avisos posteriores; la aplicación usa modo declarativo y conserva la API. Typecheck, build y E2E aprobados. |
| Build | Vite 5.4.19 | 8.2.2 | Corrige bypass de `server.fs.deny` en Windows y elimina la dependencia vulnerable de esbuild. Configuración migrada de `manualChunks` objeto a función Rolldown. |
| React/Vite | plugin SWC 3.11.0 y `lovable-tagger` 1.1.11 | 4.3.3 y 1.3.3 | Versiones con peer support para Vite 8. |
| Hojas de cálculo | `xlsx` 0.18.5 de npm | SheetJS CE 0.20.3, tarball oficial | Corrige prototype pollution y ReDoS manteniendo la API usada para importación/exportación. Smoke de write/read/JSON/CSV aprobado. |
| CSS y transitivas | PostCSS 8.5.6 y versiones vulnerables de lodash, nanoid, picomatch, ws, glob/minimatch/brace-expansion/yaml | Versiones compatibles corregidas | Aplicadas mediante `npm audit fix` sin scripts de instalación. |
| Playwright | Dependencia de producción | `devDependency` | Evita incluir tooling E2E en el árbol productivo. |

El tarball de SheetJS queda fijado por URL, versión e integridad SHA-512 en `package-lock.json`. La instalación recomendada proviene de la [documentación oficial de SheetJS](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).

## Evidencia de regresión

```text
npm.cmd audit                -> found 0 vulnerabilities
npm.cmd ls --depth=0         -> árbol válido, exit 0
npm.cmd run test:xlsx        -> correcto
npm.cmd run typecheck        -> correcto
npm.cmd run typecheck:worker -> correcto
npm.cmd run lint             -> 0 errores, 2 advertencias preexistentes
npm.cmd run build            -> correcto con Vite 8.2.2
npm.cmd run test:e2e         -> 5 passed
git diff --check             -> correcto
```

## Fuentes y criterio

- [SheetJS: instalación oficial de la versión 0.20.3](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).
- [React Router: advisory de redirección, corregido desde 7.18.0](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6).
- [React Router: la alerta SSR no afecta el modo declarativo](https://github.com/advisories/GHSA-337j-9hxr-rhxg).
- [Vite 8: requisitos, compatibilidad y migración a Rolldown](https://vite.dev/blog/announcing-vite8).
- [Plugin React SWC: soporte de Vite 8 desde 4.3.0](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc/CHANGELOG.md).

## Autocrítica de seguridad

- No se añadieron endpoints, permisos, secretos ni integraciones con datos reales.
- La fuente externa nueva es el CDN oficial de SheetJS y el lockfile verifica su integridad.
- No quedan vulnerabilidades conocidas según el audit ejecutado.
- El aumento del chunk `xlsx` (aprox. 16 KiB gzip) se acepta frente a eliminar dos vulnerabilidades altas en un parser que procesa archivos aportados por usuarios.
- No hubo despliegue, migración D1 ni interacción con producción.

## Actualización del 30 de diciembre de 2026

`npm audit` marcaba 19 paquetes (2 críticos, 4 altos y 13 moderados) por avisos publicados después de
octubre, y eso dejaba en rojo el último paso de `Verify`.

| Paquete | Antes | Después | Aviso que corrige |
|---|---|---|---|
| `vite` | 8.3.5 | 8.3.8 | Ejecución de código desde la red en el servidor de desarrollo ([GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)). |
| `cross-spawn` | 7.0.6 | 7.1.2 | Inyección de comandos en Windows ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) y dos más). Solo lo usa ESLint. |
| `react-router-dom` | 7.18.2 | 7.18.7 | Seis avisos de `react-router`. A esta app, que usa el modo declarativo, solo le toca el de rutas largas ([GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87)). |
| `ws` | 8.21.0 y 8.21.3 | 8.23.2, por `overrides` | Consumo de memoria sin límite ([GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)). Llega por Wrangler y por Supabase; Wrangler sigue en 4.127.1. |
| `postcss-selector-parser` | 6.1.5 | 6.1.6, por `overrides` | Consumo de CPU al leer selectores. Solo se usa al compilar. |
| `js-yaml` | 4.3.2 | 4.3.3, por `overrides` | Consumo de CPU y memoria al leer YAML ([GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j)). El aviso salió esa misma tarde, con la actualización ya hecha. Solo lo usa ESLint. |
| `typescript-eslint` y `semver` | 8.38.0 y 7.8.5 | 8.76.0 y 7.8.6 | Consumo de CPU en `minimatch` y `semver`. Solo se usan en el lint. |

- Solo entraron versiones con más de dos semanas publicadas y ninguna ejecuta scripts al instalarse, así que
  `allowScripts` no cambia. `npm audit signatures` verificó las firmas del registro.
- Queda un aviso moderado: `minimatch` 11.0.13, dentro de `typescript-eslint`. Está corregido desde la 11.0.25,
  publicada el 25 de diciembre; se deja para la próxima actualización porque solo lo usa el lint con los
  patrones de este repositorio.
- El código del Worker sale byte a byte igual, así que la API no se vuelve a desplegar.
- `npm run verify` completo: typechecks, lint, build, SheetJS, Worker 65/65, PDF 6/6, operaciones 4/4, ensayo
  D1, E2E 54/54 y `npm audit --audit-level=high`. Legibilidad 30/30 en Chromium, Firefox y WebKit.
- La web sale con los mismos 67 archivos y el mismo CSS. Se comparó la compilación anterior con la nueva, sin red
  y con datos inventados: todas las rutas sin sesión a 390 y 1280 px, y las de BuildTrack con sesión de encargado y
  de trabajador, tocando hasta 18 botones por pantalla. Misma dirección, mismo texto y misma imagen; solo cambia
  el QR de invitación, que es aleatorio.
- Volver atrás: `git revert` de este commit, o promover en Vercel `fieldhours-62iq0n6jv`.
