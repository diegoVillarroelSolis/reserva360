# Informe final de auditoria QA - Reserva360

## Dictamen

**Estado general: READY WITH GAPS**

Hay evidencia local de ejecución para unitarias, integración, resiliencia, Pact, UI/E2E y un smoke k6 controlado. Las pruebas no se ejecutaron contra servicios externos ni producción. No se observó una ejecución remota de GitHub Actions.

El principal bloqueo de calidad es que las pruebas Pact etiquetadas como consumer no ejercitan Booking API: hacen `fetch` directamente al mock Pact. Por ello, la verificación de proveedor prueba Inventory, pero no verifica que el consumidor real emita las solicitudes que el contrato describe. También hay brechas de trazabilidad y de CI que deben resolverse antes de considerar la evidencia completa.

## Cobertura de requisitos y entregables

| Área | Entregable / evidencia | Resultado de auditoría |
|---|---|---|
| Requisitos y arquitectura | [assignment-analysis.md](00-intake/assignment-analysis.md), [traceability-matrix.md](00-intake/traceability-matrix.md) | El análisis identifica los componentes y los requisitos; la matriz conserva rutas y estados obsoletos. |
| Estrategia | [test-strategy.md](01-strategy/test-strategy.md) | Contiene alcance, riesgos, niveles, criterios y gates; no está reconciliada con las herramientas y suites que se implementaron. |
| Integración | [reservation.integration.test.js](../test/integration/reservation.integration.test.js), [integration-test-plan.md](02-integration/integration-test-plan.md) | 6 escenarios reales; PASS 6/6. Incluye éxito, rechazos, error de dependencia y efecto sobre reservas. INT-06 es secuencial, no simultáneo. |
| Contratos | [inventory.consumer.test.js](../test/contract/inventory.consumer.test.js), [provider.verify.js](../test/contract/provider.verify.js), [contract-map.md](03-contract/contract-map.md) | 5 pruebas de mock PASS; proveedor verificado para 5 interacciones; la prueba negativa detecta el mismatch. Brecha: el test consumer no llama al consumidor Booking. |
| UI/E2E | [reservation.spec.js](../test/ui/reservation.spec.js), [journey-matrix.md](04-ui-e2e/journey-matrix.md) | PASS 5/5. Journeys usan locators accesibles, aislamiento de servicios y aserciones visibles. |
| Rendimiento | [reserva360.js](../perf/reserva360.js), [performance-plan.md](05-performance/performance-plan.md) | Smoke local PASS. Load, stress, spike y soak están correctamente marcados NOT RUN; no existe evidencia de capacidad bajo esos perfiles. |
| CI/CD | [ci.yml](../.github/workflows/ci.yml), [pipeline.md](06-cicd/pipeline.md) | Seis jobs documentados; scripts principales concordantes, permisos mínimos y sin despliegue. Workflow remoto NOT RUN. El gate llamado build valida sintaxis, no genera un build. No ejecuta el test Pact negativo. |
| Resiliencia | [fault-recovery.test.js](../test/resilience/fault-recovery.test.js), [resilience-matrix.md](07-resilience/resilience-matrix.md) | PASS 2/2 para 503 transitorio acotado y caída/recuperación local. Timeout, retry automático, backoff/jitter, idempotencia y circuit breaker no existen; las limitaciones están documentadas. |

## Hallazgos priorizados

### F-01 — Alta: Pact no verifica el consumidor real

En las cinco interacciones, el test ejecuta `fetch` contra `mockServer.url` directamente ([inventory.consumer.test.js](../test/contract/inventory.consumer.test.js#L35), [inventory.consumer.test.js](../test/contract/inventory.consumer.test.js#L60), [inventory.consumer.test.js](../test/contract/inventory.consumer.test.js#L84), [inventory.consumer.test.js](../test/contract/inventory.consumer.test.js#L107), [inventory.consumer.test.js](../test/contract/inventory.consumer.test.js#L132)). No invoca la implementación de Booking que realiza las llamadas HTTP reales ([booking.js](../src/booking.js#L20), [booking.js](../src/booking.js#L27)).

**Impacto:** las pruebas verifican las respuestas configuradas del mock y generan interacciones Pact, pero no detectan si Booking cambia método, ruta o interpretación y deja de cumplir el contrato. La provider verification pasa, pero no corrige esta ausencia de cobertura consumer-driven.

**Corrección requerida:** hacer que el test Pact ejecute el cliente/componente de Booking con el mock como `INVENTORY_URL`, o extraer la lógica HTTP a un módulo invocable y probar ese consumidor real; mantener provider verification contra Inventory.

### F-02 — Media: matriz de trazabilidad no refleja el estado ni las rutas finales

Las filas RF-02 y RF-03 apuntan a `qa-deliverables/ui/` y dicen `NOT STARTED`, aunque los tests Playwright existen y pasan ([traceability-matrix.md](00-intake/traceability-matrix.md#L7), [traceability-matrix.md](00-intake/traceability-matrix.md#L8), [reservation.spec.js](../test/ui/reservation.spec.js)). Varias filas con evidencia implementada siguen en `IN_PROGRESS`; además, la leyenda no contempla `DONE`, estado usado en la propia matriz ([traceability-matrix.md](00-intake/traceability-matrix.md#L3), [traceability-matrix.md](00-intake/traceability-matrix.md#L21)).

**Impacto:** no se puede derivar un estado confiable de cobertura requisito→prueba→resultado a partir de la matriz.

**Corrección requerida:** actualizar rutas y estados con evidencia, distinguir `PASS` de trabajo en progreso y normalizar la leyenda de estados.

### F-03 — Media: estrategia conserva decisiones y preguntas ya resueltas

La estrategia aún propone Jest/Vitest/Supertest y afirma que no hay framework, aunque las suites actuales usan `node:test` ([test-strategy.md](01-strategy/test-strategy.md#L101), [test-strategy.md](01-strategy/test-strategy.md#L131), [package.json](../package.json#L12)). También mantiene como preguntas abiertas las versiones de herramientas, framework de pruebas y aislamiento CI pese a existir configuración concreta ([test-strategy.md](01-strategy/test-strategy.md#L412), [test-strategy.md](01-strategy/test-strategy.md#L420)).

**Impacto:** documentación normativa y scripts no describen el mismo proceso, lo que dificulta su mantenimiento y puede inducir a ejecutar herramientas inexistentes.

**Corrección requerida:** reconciliar estrategia, matriz, scripts y workflow con las decisiones implementadas; mantener abiertas solo las preguntas que sigan pendientes.

### F-04 — Media: CI omite la prueba de contrato negativa

Existe el script `test:contracts:breaking` ([package.json](../package.json#L17)) y en esta auditoría pasó verificando que el provider rechaza un tipo incompatible. El job Pact del workflow ejecuta únicamente consumer tests y provider verification ([ci.yml](../.github/workflows/ci.yml#L91), [ci.yml](../.github/workflows/ci.yml#L94)).

**Impacto:** la regresión que demuestra detección de incompatibilidad no bloquea cambios en PR/push.

**Corrección requerida:** añadir el script negativo al job Pact, o documentar y justificar expresamente por qué queda fuera del gate.

### F-05 — Media: “build” de CI es validación sintáctica, no compilación/build

El job ejecuta `node --check` y unitarias ([ci.yml](../.github/workflows/ci.yml#L30), [ci.yml](../.github/workflows/ci.yml#L34)); la documentación reconoce que no hay paso de build de producción ([pipeline.md](06-cicd/pipeline.md#L96)). No se identificó un script de build en el proyecto.

**Impacto:** la solicitud de pipeline incluyó Build, pero actualmente solo queda cubierto el parseo sintáctico. No hay un artefacto compilado o empaquetado que valide la etapa.

**Corrección requerida:** obtener aprobación explícita para aceptar la validación sintáctica como equivalente dadas las características del proyecto, o agregar un build real solo si la aplicación incorpora un proceso de compilación/empaquetado.

### F-06 — Media: la matriz denomina concurrencia a una prueba secuencial

La fila RF-09 describe “Concurrencia”, pero INT-06 espera la primera reserva antes de enviar la segunda ([traceability-matrix.md](00-intake/traceability-matrix.md#L14), [reservation.integration.test.js](../test/integration/reservation.integration.test.js#L195)).

**Impacto:** la prueba demuestra doble intento y consistencia secuencial, no una carrera de solicitudes simultáneas. El riesgo de concurrencia no queda probado.

**Corrección requerida:** corregir la descripción para reflejar el caso secuencial o añadir un caso simultáneo aislado y con aserciones deterministas si se requiere verificar ese riesgo.

## Ejecuciones realizadas en esta auditoría

| Comando | Resultado observado |
|---|---|
| `npm.cmd run test:unit` | PASS, 8/8 |
| `npm.cmd run test:integration` | PASS, 6/6 |
| `npm.cmd run test:resilience` | PASS, 2/2 |
| `npm.cmd run test:contracts` | PASS, 5/5 interacciones consumer contra el mock; no prueba Booking real (F-01) |
| `npm.cmd run verify:contracts` | PASS, 5 interacciones verificadas contra Inventory local |
| `npm.cmd run test:contracts:breaking` | PASS, el test confirmó el rechazo de un campo con tipo incompatible |
| `npm.cmd run test:ui` | PASS, 5/5 |
| `npm.cmd run perf:smoke` | PASS en localhost: 122 requests, 242/242 checks, `http_req_failed` 0%; `http_req_duration` p95 7.48 ms. La única reserva midió 383.67 ms y no constituye una muestra estadística de percentiles. |

El smoke k6 fue limitado a 1 VU de lectura por 1 minuto y una sola reserva, con un máximo de 2 VUs entre escenarios. No se ejecutaron perfiles de mayor carga.

## Evidencia no ejecutada / limitaciones

- **Load, stress, spike y soak:** NOT RUN. Documentados como no ejecutados en [performance-plan.md](05-performance/performance-plan.md#L100); no afirmar capacidad de producción.
- **GitHub Actions remoto:** NOT RUN; el pipeline declara esta limitación ([pipeline.md](06-cicd/pipeline.md#L95)). La revisión de YAML/configuración local no constituye evidencia de ejecución remota.
- **Build de producción:** no existe target de compilación en el proyecto; solo se validó sintaxis JavaScript en CI conforme a la configuración documentada.
- **Resiliencia avanzada:** no se probaron timeout, retry automático, backoff/jitter, idempotencia ni circuit breaker porque no están implementados. La limitación y los límites seguros están documentados en [resilience-matrix.md](07-resilience/resilience-matrix.md).
- **Instalación y YAML:** la documentación registra `npm ci` y parseo local del workflow como PASS, pero no se repitieron durante esta ejecución de auditoría. No se reportan como comandos ejecutados aquí.
- **Dependencias:** [pipeline.md](06-cicd/pipeline.md#L94) registra que una ejecución anterior de `npm ci` informó 6 advisories (3 moderate, 3 high). No se repitió un análisis de dependencias en esta auditoría; la severidad actual y el impacto deben triagearse antes de cerrar.
- **Secretos:** el escaneo de texto en código, tests, rendimiento y entregables no encontró credenciales obvias. No se ejecutó una herramienta especializada de detección de secretos; esto no equivale a una certificación de ausencia.

## Correcciones pendientes por prioridad

1. **P1:** corregir Pact consumer tests para ejecutar el consumidor Booking real contra el mock Pact; conservar y volver a ejecutar la verificación de Inventory.
2. **P1:** actualizar la matriz de trazabilidad a los paths, estados y resultados actuales; rectificar la etiqueta de concurrencia de INT-06 o cubrir simultaneidad.
3. **P2:** actualizar la estrategia para reflejar `node:test`, versiones, configuración y gates reales; resolver o mantener claramente justificadas las preguntas abiertas.
4. **P2:** incluir `test:contracts:breaking` en CI y decidir si la validación de sintaxis satisface formalmente el requisito Build.
5. **P2:** acordar si load/stress/spike/soak forman parte de la aceptación final; de ser así, ejecutarlos solo en local/entorno autorizado con estado reiniciado y límites aprobados.
6. **P2:** revisar y documentar el resultado del análisis de dependencias; no aplicar actualizaciones automáticas sin validar compatibilidad.

## Preguntas abiertas y gates humanos

- ¿Se acepta `node --check` como gate Build para esta aplicación sin compilador, o se requiere un proceso de build real?
- ¿La rama principal del repositorio es `main`? Confirmar el trigger configurado antes de habilitar el workflow.
- ¿Deben ejecutarse perfiles de carga superiores al smoke para satisfacer el criterio de aceptación? Requiere autorización explícita del entorno local/de prueba y límites de carga.
- ¿Cuál es la política aprobada para tratar advisories de dependencias registrados por `npm ci`?
- No hay aprobación ni configuración de despliegue incluida; cualquier despliegue requiere autorización independiente.

No se modificaron pruebas ni entregables existentes durante esta auditoría. El informe registra los hallazgos para una remediación controlada y posterior re-revisión.
