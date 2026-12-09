# Matriz de trazabilidad Reserva360

Leyenda de estado: `NOT STARTED`, `PLANNED`, `IN_PROGRESS`, `PASS`, `FAIL`, `BLOCKED`.

| Req. | Riesgo/impacto | Nivel | Especialista | Artefacto objetivo | Evidencia de aceptacion | Dependencia | Estado |
|---|---|---|---|---|---|---|---|
| RF-02/RF-10/RN-03 | Estado inicial y UI obsoleta | UI | QA UI/E2E Playwright | `qa-deliverables/ui/` | Al menos una prueba carga UI y verifica R101/R102 disponibles y R103 no disponible. | App en 3000; datos reiniciados | NOT STARTED |
| RF-03/RN-03 | Seleccionar habitacion no disponible | UI | QA UI/E2E Playwright | `qa-deliverables/ui/` | R103 no aparece como opcion o no se puede usar para reservar. | RF-02; selectores mantenibles | NOT STARTED |
| RF-04/RF-09/RN-01/RN-03 | Reserva valida incompleta o inconsistenta | Integracion + UI | Integracion; UI/E2E | Suites de integracion y UI | Booking valida, Inventory confirma y UI muestra confirmacion/listado. | Servicios reales y reinicio | IN_PROGRESS |
| RF-05/RN-01/RN-02 | Rechazo inconsistente de habitacion ocupada | Integracion + contrato | Integracion; contrato | Prueba 409 de integracion/Pact | Reserva rechazada; se conserva `ROOM_UNAVAILABLE`; no se crea reserva confirmada. | Contrato 409 y datos aislados | IN_PROGRESS |
| RF-06/RN-01/RN-02 | 404 no propagado o estructura inconsistente | Integracion + contrato | Integracion; contrato | Prueba 404 de integracion/Pact | Booking propaga ROOM_NOT_FOUND con forma validada. | Inventario real o proveedor local | IN_PROGRESS |
| RF-07/RN-01 | Invocacion innecesaria al inventario | Integracion | Integracion | Caso validacion 400 | 400 VALIDATION_ERROR y ausencia de llamadas de disponibilidad/reserva. | Spy o observabilidad controlada | IN_PROGRESS |
| RF-08/RN-01 | Falla parcial genera confirmacion falsa | Integracion + resiliencia | Integracion; resiliencia | Caso 503 | 503 INVENTORY_SERVICE_UNAVAILABLE y zero reservas confirmadas. | Inventario detenido o dependencia controlada | IN_PROGRESS |
| RF-09/RN-01/RN-03 | Concurrencia e inventario desincronizado | Integracion + UI | Integracion; UI/E2E | Caso adicional de doble intento | Segundo intento no confirma reserva inconsistentemente. | Reinicio antes de prueba | IN_PROGRESS |
| RF-11/RN-08 | Estado residual entre pruebas | Estrategia + todas | Estrategia; CI/CD | README, hooks de test | Reinicio documentado antes/despues y datos sinteticos aislados. | Comando de arranque real | NOT STARTED |
| RN-01 | Colaboracion real insuficiente | Integracion | Integracion | >=5 pruebas | 5 pruebas diferenciadas con aserciones y ejecucion real. | App activa | PASS |
| RN-02 | Incompatibilidad entre interfaces | Contrato | Contrato | >=5 interacciones Pact | Estados/esperas, metodos/rutas/codigos/errores validados. | Pact configurado; provider verification | PASS |
| RN-03 | Flujos UI no cubiertos | UI | UI/E2E | >=5 escenarios Playwright | 5 escenarios estables, aserciones verificables y selectores mantenibles. | UI/Gateway activos | PASS |
| RN-04/RN-05 | Rendimiento sin evidencia comparable | Rendimiento | k6 | 4 escenarios k6 + reporte | Smoke/load/stress/spike o soak, metricas y umbrales documentados. | Ambiente local acotado | IN_PROGRESS |
| RN-06/RN-07 | Entrega sin bloqueos automaticos | CI/CD | CI/CD | `.github/workflows/ci.yml` | PR/main ejecutan suites reales y smoke; falla en suite obligatoria o gate. | Scripts finales existentes | IN_PROGRESS |
| RN-08/RN-09 | Estrategia y trazabilidad incompletas | Estrategia | Test Strategy | `qa-deliverables/01-strategy/test-strategy.md` | Riesgos >=5, alcance, datos, criterios y matriz coherentes. | Diagnostico aprobado | DONE |
| RN-10 | Carga contra ambiente no autorizado | Resiliencia/rendimiento | k6; resiliencia | Configuracion de ambiente | Solo localhost/entorno local sintético, sin productivo. | Confirmacion humana | NOT STARTED |
| RN-11 | Entorno no reproducible | CI/CD | CI/CD | package scripts + workflow | Node 20, install reproducible y README ejecutable. | package-lock existente | IN_PROGRESS |

## Plan de especialistas

1. **qa-test-strategy**: completar documento de estrategia con riesgos >=5, alcance, fuera de alcance, ambientes, datos, aislamiento, criterios de entrada/salida y Quality Gates. Debe usar esta matriz y no inventar reglas.
2. **qa-integration-testing**: crear un minimo de cinco pruebas reales contra Booking y Inventory. Debe incluir reserva exitosa, no disponible, inexistente, datos invalidos y fallo de dependencia; conviene un doble intento.
3. **qa-contract-testing**: crear un minimo de cinco verificaciones Pact. Debe modelar solo los endpoints reales y mantener separado de las pruebas de integracion.
4. **qa-ui-e2e-playwright**: crear un minimo de cinco escenarios UI sobre 3000 con datos controlados y selectores mantenibles.
5. **qa-performance-k6**: crear cuatro escenarios diferenciados; justificar carga, thresholds y ausencia de carga destructiva.
6. **qa-resilience-testing**: validar de forma acotada la caida y recuperacion de Inventory, un booking sin inventario y la consistencia posterior.
7. **qa-cicd-pipeline**: incorporar solo los comandos/scripts que existan, agregar scripts solo si se confirma el framework, configurar PR/main y artifacts.
8. **qa-deliverables-review**: reconciliar requisitos, minimos, trazabilidad, comandos, status PASS/FAIL/NOT RUN/BLOCKED y cierre final.
