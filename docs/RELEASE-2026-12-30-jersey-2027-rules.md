# Release 2026-12-30: reglas de nómina de Jersey 2027

Estado: **desplegada y verificada en producción** el 30 de diciembre de 2026, con autorización del operador.

## Cambio

- Los pagos con fecha de 2027 usan las reglas oficiales de 2027: 6% del trabajador hasta £6,312 por mes
  calendario y nada por debajo de £150 a la semana o £647 al mes.
- El año lo decide la fecha de pago. La semana del 28 de diciembre al 3 de enero ya se puede calcular.
- El pago semanal suma lo ya pagado en el mes para respetar el tope mensual.
- `Totals to Date` de 2027 empieza en el primer periodo pagado en ese año.
- Aviso en pantalla y en el PDF si el ITIS del empleado se guardó antes del año de pago.
- Los resultados de 2026 no cambian. No hay migración de D1 ni cambios de configuración o secretos.

Reglas, fuentes y límites conocidos: `docs/PAYROLL_CALCULATIONS.md`.

## Despliegues

- Commit de código: `35189df`.
- Worker `field-hours-api`: versión `146cf5b6-dc1e-465f-adeb-415d5d974e82`, publicada antes que el frontend.
- Frontend: push a `main`, publicado por la integración de Vercel en
  `fieldhours-9eb7eark9-andres-leo-san-s-projects.vercel.app`, alias `field-hours.vercel.app`.

## Evidencia

- Typechecks, lint y build aprobados. Worker 65/65, PDF 6/6, operaciones 4/4, ensayo D1 y E2E 54/54, en
  local y en GitHub (`Verify`, run `52838709165`). Matriz de legibilidad en Chromium, Firefox y WebKit
  30/30, en local.
- La fórmula coincide con la de la calculadora de gov.je en todos los importes de £0 a £8,000, y las
  pruebas incluyen los dos ejemplos que publica gov.je. Las 17 alteraciones hechas a propósito en las
  reglas hicieron fallar alguna prueba.
- Worker en vivo: el código publicado contiene las cifras de 2027. Bundle en vivo: contiene los textos
  nuevos. Monitor público 10/10 antes y después.
- No se hicieron cálculos autenticados ni escrituras con datos reales.

## Estado del CI

`Verify` termina en rojo en su último paso, `npm audit --audit-level=high`, por avisos publicados
después de octubre sobre dependencias que esta release no toca (`vite`, `ws`, `cross-spawn`,
`react-router`). El commit anterior da el mismo resultado hoy. Se corrigió el mismo día, después de esta
release, con la actualización de `qa/DEPENDENCY_SECURITY_REPORT.md`.

GitHub había desactivado `Production health` el 28 de diciembre por 60 días sin actividad en el
repositorio. Quedó activo otra vez y su ejecución manual `52838846531` terminó en `success`.

## Rollback

1. Worker: `npx wrangler rollback e1a60707-f256-432b-89ad-0e59904ca33b --config cloudflare/wrangler.jsonc --env=""`.
2. Frontend: promover el deployment anterior, `fieldhours-ddpv00h2i-andres-leo-san-s-projects.vercel.app`.
3. Repetir `node scripts/production-health.mjs` y exigir 10/10.

Volver atrás deja otra vez sin cálculo los pagos de 2027. D1 no necesita ninguna acción.
