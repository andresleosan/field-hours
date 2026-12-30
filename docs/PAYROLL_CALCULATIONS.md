# Cálculo de Salary Advice para Jersey

## Alcance actual

`POST /api/admin/salary-advice` calcula un Salary Advice para un único empleado y un periodo elegido
por el administrador. Requiere sesión administrativa, organización válida, origen permitido, CSRF y
el límite de tasa de generación de documentos.

El cuerpo solo selecciona al empleado y el periodo:

```json
{
  "userId": "worker-user-id",
  "periodType": "weekly",
  "periodStart": "2026-08-24",
  "payDate": "2026-08-30"
}
```

La tarifa horaria y el `itisRate` se guardan en el perfil del empleado seleccionado. El trabajador
informa el porcentaje ITIS desde su aviso vigente y el administrador puede corregirlo; nunca se lee desde
la configuración del negocio ni desde una tasa global. El contrato rechaza los antiguos importes
manuales, acumulados, estados y decisiones de aprobación.

## Selección de empleado y periodo

- El cálculo consulta solo al empleado seleccionado y exige que pertenezca a la organización y tenga un perfil completo.
- `weekly`: `periodStart` debe ser lunes y el servidor deriva el domingo como fecha final.
- `monthly`: `periodStart` debe ser el primer día del mes y el servidor deriva el último día del mes.
- `payDate` no puede ser anterior al inicio del periodo; la interfaz propone como valor inicial el final del periodo.
- La interfaz permite escoger cada semana o cada mes de las reglas disponibles, no un periodo automático para toda la plantilla.

Solo se agregan turnos con estado `complete`, `clock_out_at` presente y `work_date` dentro del intervalo
inclusivo. Las pausas registradas se descuentan para obtener los minutos netos.

## Tarifa y fórmulas

La tarifa horaria se guarda en el perfil del empleado, admite de £0.01 a £10,000 con hasta dos
decimales. Los cálculos monetarios se realizan en peniques:

1. `gross = round(netMinutes × hourlyRatePence / 60)`.
2. `ITIS = round(gross × itisRateBps / 10,000)` usando el `itisRate` del empleado seleccionado.
3. `workerSocialSecurity`: según las reglas del año de la fecha de pago, explicadas abajo.
4. `totalDeductions = ITIS + workerSocialSecurity`.
5. `netPay = gross - totalDeductions`.

Las deducciones no pueden superar el bruto; si ocurre, responde `409 DEDUCTIONS_EXCEED_GROSS`.

No se calcula Social Security del empleador, coste del empleador, impuestos del negocio ni datos de
pago. La respuesta mantiene `isEstimate: true`.

## Reglas por año de pago

El año lo decide `payDate`, no los días trabajados: Jersey trata lo pagado en un mes como ganancia de
ese mes (Orden de cotizaciones de 1975, Schedule 1, párrafo 13). La semana del 28 de diciembre de 2026
al 3 de enero de 2027 usa las reglas de 2027 si se paga en enero y las de 2026 si se paga en diciembre.
Si el inicio del periodo o la fecha de pago caen en un año sin reglas, responde `409 RULES_NOT_AVAILABLE`.

| Cotización del trabajador (Class 1 primary) | 2026 | 2027 |
|---|---|---|
| Tasa | 6% | 6% |
| Mínimo para cotizar, pago semanal | no se aplica | £150 |
| Mínimo para cotizar, pago mensual | no se aplica | £647 |
| Tope por mes calendario (Standard Earnings Limit) | no se aplica | £6,312 |
| Redondeo previo de la ganancia | ninguno | semanal, a los 25p inferiores; mensual, a la libra inferior |

2026 conserva el 6% fijo sobre todo el bruto por decisión del operador (E17 de
`ERRORES-REVISION-2026-09-30.md`). Las cifras oficiales de ese año eran £143, £618 y £6,062.

### Social Security en 2027

- Por debajo del mínimo no se descuenta nada y `workerSocialSecurityRate` vale 0. Desde el mínimo se
  cotiza por toda la ganancia hasta el tope.
- El tope es mensual también para quien cobra por semanas: el cálculo suma las semanas ya pagadas en el
  mismo mes calendario y solo cotiza por lo que falta hasta £6,312.
- La aplicación no guarda las fechas de pago anteriores. Supone que todos los periodos se pagan con el
  mismo retraso que el elegido (por ejemplo, siempre el domingo o siempre el viernes siguiente). Un pago
  con un periodo entero de retraso se trata como excepción y no mueve los anteriores.

### ITIS

Todas las tasas ITIS vencen el 31 de diciembre y Revenue Jersey envía la nueva en noviembre. El perfil
guarda una sola tasa por empleado; si se guardó antes del año de pago, el cálculo sigue adelante con el
aviso `ITIS_RATE_SAVED_BEFORE_PAY_YEAR` en pantalla y en el PDF. El aviso desaparece al guardar otra vez
el perfil. Los documentos de 2026 deben descargarse antes de cambiar la tasa por la de 2027, porque
volver a calcularlos usaría la tasa nueva.

### Fuentes oficiales, consultadas el 30 de diciembre de 2026

- [Employer contribution rates and calculator](https://www.gov.je/Working/Contributions/Employers/Pages/Tables.aspx): tasas, mínimos y tope de 2027.
- [Class 1 contributions for employers](https://www.gov.je/Working/Contributions/Employers/Pages/ScheduleGuide.aspx): redondeos, acumulado del mes y los dos ejemplos que usan las pruebas (£7,900 en un mes, £378.72; quinta semana de £1,300, cotiza por £1,112).
- [Employer contribution rates for earlier years](https://www.gov.je/Working/Contributions/Employers/Pages/HistoricContributionRates.aspx): cifras de 2026.
- [Social Security (Contributions) (Jersey) Order 1975](https://www.jerseylaw.je/laws/current/PDFs/RO_6108.pdf): Schedule 1, párrafo 13.
- [Calculating and updating your ITIS rate](https://www.gov.je/TaxesMoney/IncomeTax/Individuals/PayingTaxEarnings/Pages/EffectiveTaxRate.aspx): vencimiento anual de la tasa; [ITIS made simple](https://www.gov.je/Leisure/Events/WhatsOn/GoJBlogs/Pages/ITISMadeSimple.aspx): envío en noviembre.

La fórmula coincide con la de la calculadora oficial en todos los importes de £0 a £8,000, semanales y
mensuales. Discrepancias vistas ese día en gov.je: la calculadora todavía cargaba los valores de 2026 y
el ejemplo de £7,900 nombra £6,062 en el texto, aunque su resultado es el de £6,312. Se siguió la tabla
«2027 contributions rates». Los avisos oficiales de Revenue Jersey prevalecen sobre este cálculo.

### Límites conocidos

- No distingue la tarjeta roja (XR1), que exime de la cotización del trabajador.
- No hay pago quincenal ni cada cuatro semanas, que tienen sus propios mínimos (£300 y £600 en 2027).

### Cargar otro año

1. Confirmar en las fuentes de arriba tasa, mínimos, tope y redondeos, y anotar la fecha de consulta.
2. Añadir el año a `SOCIAL_SECURITY_RULES` en `cloudflare/src/salaryAdvice.ts` sin tocar los anteriores.
3. Ampliar `FIRST_WEEK`, `LAST_WEEK` y `RULES_YEARS` en `SalaryAdviceWorkspace.tsx` y el texto del límite.
4. Desplegar primero el Worker y después el frontend.

Un año sin cifras oficiales no se activa ni se rellena con las del anterior.

## Resultado y persistencia

La respuesta contiene periodo, identidad mínima del empleador y del empleado, Basic Hourly Pay,
horas, ITIS, Social Security del trabajador, total de deducciones, Gross Taxable Pay y Tax Paid del
documento, Net Pay y los dos `Totals to Date`. `workerSocialSecuritySource` y `totalsToDate.source`
valen `calculated_from_saved_hours`.

`Totals to Date` se calcula con las horas guardadas y con la tarifa y el ITIS vigentes del perfil. En
2026 cuenta desde el 1 de enero; en 2027, desde el primer periodo pagado en el año, así que la semana
que cruza el año entra completa.

El cálculo registra `salary_advice.calculated` con empleado, tipo e intervalo del periodo, año de las
reglas y cantidad de turnos, sin importes ni referencias fiscales en la metadata. No crea un snapshot,
historial ni ledger. Volver a calcular consulta los turnos y datos vigentes.

No existe paso de revisión, aprobación, marcado como listo para pago ni transferencia bancaria. El
trabajador informa el porcentaje ITIS en su perfil activo y el administrador puede corregirlo; el flujo
activo no requiere datos bancarios.

Perfiles e identidad del negocio se leen de `workforce_salary_advice_profiles` y
`workforce_salary_advice_settings`, creadas por la migración aditiva `0010`. Las tablas históricas de
perfiles, settings y runs no participan en el cálculo vigente.
