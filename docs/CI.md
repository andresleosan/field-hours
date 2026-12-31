# Gate CI y actualización de Browserslist

## Comando único

`npm run verify` ejecuta, en orden, los typechecks de frontend y Worker, ESLint, build de Vite, smoke de SheetJS, pruebas del Worker, `test:ops`, Playwright E2E y `npm audit --audit-level=high`. `test:ops` usa un servidor HTTP simulado y dos D1 locales con datos sintéticos; el gate no conoce credenciales ni consulta endpoints de producción.

## Pipeline

`.github/workflows/ci.yml` corre el mismo gate en `ubuntu-latest` para cada push a `main` y cada pull request. Usa `npm ci`, instala Chromium, Firefox y WebKit, ejecuta el gate funcional completo en Chromium y después la auditoría crítica de legibilidad en los tres motores. Conserva permisos `contents: read`, timeout de 15 minutos y cancelación de ejecuciones obsoletas. El workflow no despliega, migra ni crea datos remotos; la web la publica aparte Cloudflare Pages (ver abajo).

## Browserslist

`caniuse-lite` está fijado en `1.0.30001810` dentro de `devDependencies` y `package-lock.json`. Para actualizarlo, abrir un cambio controlado con `npm install --save-dev caniuse-lite@latest`, ejecutar `npm run verify`, revisar el diff del lockfile y fusionar solo con el workflow en verde. El helper `update-browserslist-db` puede detectar `bun.lockb`; en este repositorio se usa npm explícitamente para mantener el proceso reproducible.

## Estado

Validado el 28 de agosto de 2026: `npm run verify` completó typechecks, lint sin advertencias, build, SheetJS, Worker 6/6 y Playwright 16/16 en Chromium; la consulta local de `npm audit --audit-level=high` se repitió fuera del sandbox y devolvió 0 vulnerabilidades. `npm run test:e2e:cross-browser -- --retries=0` aprobó 15/15 escenarios críticos: cinco en Chromium, cinco en Firefox y cinco en WebKit. GitHub Actions `Verify #18`, run `33222205776`, confirmó en Ubuntu que tanto el gate funcional como el paso independiente `Run critical cross-browser matrix` finalizaron en `success`.

La política de scripts de npm también está fijada en `package.json`: `@swc/core@1.16.1`, `esbuild@0.25.0`, `esbuild@0.28.1` y `workerd@1.20260828.1` están permitidos porque sus binarios son necesarios para compilar o ejecutar Wrangler/D1 local; cualquier script nuevo queda pendiente de revisión explícita. Wrangler queda fijado exactamente en `4.127.1`.

## Monitor operativo

`.github/workflows/production-health.yml` es independiente del gate de código: corre después de cada `Verify` exitoso en `main`, cada 30 minutos y manualmente. Usa permisos `contents: read` e `issues: write` y solo hace comprobaciones HTTP de lectura. Deduplica una incidencia `production-alert` y la cierra al recuperarse. El runbook completo está en `docs/OPERATIONS.md`.

## Publicación de la web en Cloudflare Pages

El proyecto `field-hours` de Pages está conectado a este repositorio: cada push a `main` compila
(`npm run build` → `dist`) y publica en `https://field-hours.pages.dev`. Las demás ramas no se publican.
La compilación no espera a `Verify`, así que `npm run verify` se pasa antes del push.

`public/_worker.js` pone las cabeceras de seguridad y pasa `/api` al Worker por el binding `API`
(`field-hours-api`). Cada proyecto de Pages necesita el suyo: sin él, `/api` responde `503 API_NOT_BOUND`.
`field-hours-staging` lleva `field-hours-api-staging`.

El Worker va aparte y primero, si la web nueva depende de él:

```bash
npx wrangler deploy --config cloudflare/wrangler.jsonc --env="" --message "<qué cambia>"
node scripts/production-health.mjs
```

Volver atrás:

- Web: en el panel de Cloudflare, Workers & Pages → `field-hours` → Deployments → el anterior → *Rollback*;
  o `git revert` y push.
- Worker: `npx wrangler rollback <versión anterior> --config cloudflare/wrangler.jsonc --env=""`.

Hasta el 31 de diciembre de 2026 la web se publicaba en Vercel (`field-hours.vercel.app`). Los documentos
`docs/RELEASE-*.md` anteriores a esa fecha describen aquel despliegue.
