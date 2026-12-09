# CI/CD y Quality Gates - Reserva360

## Flujo

```text
pull_request a main / push a main / workflow_dispatch
  ├─ Build validation + unitarias
  ├─ Integracion
  ├─ Resiliencia y recuperacion
  ├─ Contratos Pact (consumer + provider)
  ├─ UI/E2E Playwright
  └─ k6 smoke local (1 VU, 1 minuto)
        ↓
  Cualquier job obligatorio falla => workflow falla; sin despliegue
```

Los trabajos usan runners independientes y `npm ci`; no comparten estado en memoria. Las pruebas de integracion y UI crean servicios propios/aislados; Pact inicia Inventory provider en su propio job; k6 inicia los tres servicios en localhost.

## Etapas

| Job | Comandos/acciones | Gate |
|---|---|---|
| Build validation + unitarias | `npm ci`, `node --check` en JS de `src`, `public`, `test`; `npm run test:unit` | Sintaxis y suite unitaria pasan |
| Integracion | `npm ci`, `npm run test:integration` | 6 escenarios, con servicios reales |
| Resiliencia | `npm ci`, `npm run test:resilience` | Dos escenarios de falla/recuperacion local |
| Pact | `npm ci`, `npm run test:contracts`, `npm run verify:contracts` | Contratos de consumidor y proveedor compatibles |
| UI/E2E | `npm ci`, `npx playwright install --with-deps chromium`, `npm run test:ui` | 5 flujos pasan; reportes/diagnosticos se publican |
| Rendimiento | Setup k6 2.4.0, arranque local, `npm run perf:smoke` | Thresholds smoke pasan; summary JSON se publica |

### Build y unit testing

La aplicación no tiene compilador, bundler ni artefactos de build. La etapa "build validation" realiza `node --check` como gate de sintaxis, no declara un build de producción.

No existía un test unitario ni script. Para cubrir la etapa sin test vacío, se extrajo la validación pura del payload de Booking API a `src/booking-validation.js`; `npm run test:unit` ejecuta sus casos de límites y errores con el runner built-in de Node.

### Rendimiento en CI

Solo se incluye smoke (1 VU por 1 minuto) contra servicios locales. Load, stress, spike y soak siguen siendo manuales/programados bajo autorización local; no se ejecutan en cada PR. El smoke crea una sola reserva para no agotar el inventario en memoria.

## Triggers y permisos

- Pull request hacia `main`.
- Push a `main`.
- `workflow_dispatch`.
- `permissions: contents: read`.
- No se incluye despliegue automático ni publicación externa.

## Artefactos publicados

- Pact generado: `pacts/`.
- HTML Playwright, test-results, trazas, screenshots/video si hay fallos.
- Summary k6 smoke en `qa-deliverables/05-performance/results/smoke.json`.
- Logs del arranque local k6.

Los resultados de test que no tienen formato de reporte separado quedan visibles en logs de cada job.

## Secrets y variables

No se requieren secretos ni variables de repositorio para el pipeline actual. Los puertos y URLs de los servicios se toman de defaults existentes en la aplicación. La prueba k6 usa el destino localhost fijo por defecto y rechaza destinos externos.

## Ejecucion local equivalente

```powershell
npm.cmd ci
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run test:resilience
npm.cmd run test:contracts
npm.cmd run verify:contracts
npm.cmd run test:ui
```

Para validar sintaxis como en CI:

```powershell
Get-ChildItem src,public,test -Recurse -Filter '*.js' |
  ForEach-Object { node --check $_.FullName }
```

Para k6 smoke, ejecutar `npm.cmd start` en otra terminal y luego `npm.cmd run perf:smoke`.

## Validacion y limitaciones

- `npm ci`: PASS en entorno local.
- Sintaxis JS: PASS.
- Unitarias: PASS, 8/8.
- Integracion: PASS, 6/6.
- Resiliencia: PASS, 2/2; fallos locales acotados, sin timeout infinito.
- Consumer Pact: PASS, 5/5.
- Provider Pact: PASS, cinco interacciones verificadas.
- UI/E2E: PASS, 5/5.
- k6 smoke: PASS en localhost; ver `qa-deliverables/05-performance/performance-plan.md`.
- YAML workflow: PASS, parseado localmente y revisada la presencia de los seis jobs.
- `npm ci` reporto 6 vulnerabilidades en el arbol instalado (3 moderate, 3 high); no se ejecutaron arreglos automaticos ni se incluyo un gate de auditoria en esta tarea.
- Workflow remoto GitHub: NOT RUN; no se afirma una ejecucion remota.
- Build de produccion: NO APLICA, no existe paso de compilacion en el proyecto.
- Despliegue: NO CONFIGURADO intencionalmente.

El workflow apunta a la rama `main` como indica el enunciado; confirmar/ajustar si la rama por defecto del repositorio usa otro nombre.
