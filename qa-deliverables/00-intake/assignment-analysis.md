# Analisis del enunciado y baseline de Reserva360

## 1. Resumen

Reserva360 es una aplicacion academica distribuida con un frontend estatico, un Gateway y dos APIs Express independientes. El proyecto final exige una estrategia integral de QA, pruebas de integracion y contrato, pruebas UI end-to-end, rendimiento con k6 y un pipeline CI/CD con Quality Gates.

El enunciado formal completo fue identificado en `docs/Enunciado_Proyecto_Final_Reserva360.docx`. No existe el archivo `docs/enunciado-proyecto-final.md` indicado en el argumento; por esta razon se utilizo el DOCX disponible como fuente primaria.

## 2. Requisitos funcionales

| ID | Requisito verificable |
|---|---|
| RF-01 | El frontend muestra las habitaciones disponibles y no disponibles. |
| RF-02 | R101 y R102 aparecen disponibles y R103 aparece no disponible al iniciar. |
| RF-03 | R103 no puede seleccionarse para una reserva nueva. |
| RF-04 | Al crear una reserva valida, Booking API confirma la habitacion y registra una reserva `CONFIRMED`. |
| RF-05 | Una habitacion no disponible o ya reservada rechaza la reserva y conserva el conflicto funcional esperado. |
| RF-06 | Una habitacion inexistente produce `ROOM_NOT_FOUND` de forma controlada. |
| RF-07 | Datos invalidos producen `VALIDATION_ERROR` sin invocar innecesariamente el inventario. |
| RF-08 | Una indisponibilidad de Inventory API produce `INVENTORY_SERVICE_UNAVAILABLE` y no crea una reserva confirmada. |
| RF-09 | Despues de confirmar, la habitacion deja de aparecer disponible y la reserva aparece en el listado. |
| RF-10 | La interfaz informa carga, estado operativo, errores comprensibles y confirmacion de reserva. |
| RF-11 | Los datos son en memoria y se restablecen al reiniciar la aplicacion. |

## 3. Requisitos no funcionales y entregables

| ID | Requisito verificable |
|---|---|
| RN-01 | Implementar al menos cinco pruebas de integracion entre Booking API e Inventory API con escenarios diferenciados. |
| RN-02 | Implementar al menos cinco verificaciones Pact de contrato consumidor/proveedor. |
| RN-03 | Implementar al menos cinco escenarios UI E2E mantenibles y sin esperas fijas innecesarias. |
| RN-04 | Implementar al menos cuatro escenarios k6 diferenciados y thresholds explicitos. |
| RN-05 | Medir y reportar `http_req_duration`, `http_req_failed`, `http_reqs` y `checks`; medir consultas y reservas por separado cuando sea viable. |
| RN-06 | Ejecutar smoke de rendimiento como gate de PR y bloquear suites obligatorias que fallen. |
| RN-07 | El pipeline ejecutara checkout, Node.js, instalacion reproducible, integracion, contratos, UI y publicacion de artifacts. |
| RN-08 | Documentar estrategia, riesgos, criterios de entrada/salida, datos, ambientes, aislamiento y gates. |
| RN-09 | Mantener trazabilidad entre riesgos, casos, resultados y Quality Gates. |
| RN-10 | No ejecutar carga destructiva contra servicios compartidos o productivos. |
| RN-11 | Usar Node.js 20 o superior y datos sinteticos. |

## 4. Componentes y responsabilidades reales

| Componente | Implementacion | Puerto | Responsabilidad verificable |
|---|---|---|---|
| Frontend | `public/index.html`, `public/app.js`, `public/styles.css` | 3000 | Lista habitaciones y reservas, valida campos basicos del navegador y realiza llamadas al Gateway. |
| Gateway | `src/gateway.js` | 3000 | Sirve archivos estaticos y proxy de `/api/inventory/*`, `/api/bookings/*` y `/api/health`. |
| Inventory API | `src/inventory.js` | 4001 | Mantiene tres habitaciones en memoria, consulta disponibilidad y cambia una habitacion disponible a reservada. |
| Booking API | `src/booking.js` | 4002 | Valida payload, consulta disponibilidad, solicita reserva al inventario y crea registros de reserva en memoria. |
| Orquestador local | `src/dev.js` | N/A | Inicia los tres procesos Node y los termina ante SIGINT/SIGTERM. |

## 5. Inventario real de APIs

| Servicio consumidor | Proveedor | Metodo y ruta | Respuesta o efecto observado |
|---|---|---|---|
| Gateway/navegador | Inventory API | `GET /rooms` | `200 { data: rooms[] }` |
| Gateway/navegador | Inventory API | `GET /rooms/:id` | `200 { data: room }`; `404` con `ROOM_NOT_FOUND` |
| Gateway/navegador | Inventory API | `GET /rooms/:id/availability` | `200 { roomId, available, checkedAt }`; `404` con `ROOM_NOT_FOUND` |
| Gateway/navegador | Inventory API | `POST /rooms/:id/reserve` | `200 { roomId, reserved, status:"HELD" }`; `404`; `409 ROOM_UNAVAILABLE` |
| Gateway/navegador | Booking API | `GET /bookings` | `200 { data: bookings[] }` |
| Gateway/navegador | Booking API | `POST /bookings` | `201 { data: booking }`; `400`, `404`, `409` o `503` segun el flujo |
| Booking API | Inventory API | `GET /rooms/:id/availability` | Verifica disponibilidad antes de reservar |
| Booking API | Inventory API | `POST /rooms/:id/reserve` | Cambia disponibilidad y confirma reserva |
| Gateway/navegador | Todos | `GET /health` | Health de cada servicio; Gateway expone `/api/health` |

No existe OpenAPI/Swagger ni contrato formal versionado en el baseline. Los errores reales de cada servicio deben confirmarse contra codigo y pruebas, no inventarse en contratos nuevos.

## 6. Dependencias

1. El frontend depende del Gateway para habitaciones, reservas y estado.
2. El Gateway depende de Inventory API y Booking API mediante URLs y `fetch`.
3. Booking API depende de Inventory API para disponibilidad y reserva.
4. Booking API no crea la reserva confirmada si la llamada al inventario falla o devuelve un estado no exitoso.
5. Inventory API usa memoria compartida por proceso y reinicia su estado al reiniciar.
6. No existe persistencia, autenticacion ni autorizacion en el codigo entregado.
7. No existe una base de datos, cola, broker ni otro servicio externo descrito en el repositorio.

## 7. Riesgos de calidad priorizados

| Riesgo | Impacto | Probabilidad | Severidad |
|---|---|---|---|
| R-01: fallo de Inventory API deja reservas inconsistentes o respuestas incorrectas. | Alto | Media | Alta |
| R-02: doble reserva o concurrencia permite confirmar dos reservas sobre la misma habitacion. | Alto | Media | Alta |
| R-03: inconsistencia entre contrato de Gateway, Booking API e Inventory API. | Alto | Media | Alta |
| R-04: datos en memoria hacen depender UI y pruebas de un reinicio limpio. | Alto | Alta | Alta |
| R-05: UI puede mostrar disponibilidad obsoleta o permitir acciones que el backend rechaza. | Medio | Media | Alta |
| R-06: validacion backend/frontend diverge, especialmente en limites de noches y nombre. | Medio | Media | Alta |
| R-07: pipeline utiliza comandos o scripts inexistentes y no bloquea entregas deficientes. | Alto | Alta | Alta |
| R-08: carga ejercida sobre ambiente compartido altera datos o afecta a terceros. | Alto | Baja | Alta |
| R-09: umbrales k6 no representan la capacidad real del laboratorio. | Medio | Media | Media |
| R-10: pruebas frágiles dependen de esperas, datos acumulados o selectores CSS débiles. | Medio | Alta | Alta |
| R-11: no hay cobertura de health/degradacion ante fallos parciales del Gateway. | Medio | Media | Media |

## 8. Pruebas existentes

No existen pruebas propias del proyecto ni scripts de test en `package.json`. Tampoco existen directorios de tests, Playwright, Jest/Vitest, Pact, k6 ni workflows `.github/workflows`.

La carpeta `node_modules` contiene las dependencias propias de Express y paquetes transitivos; sus pruebas internas no cuentan como pruebas del proyecto Reserva360.

## 9. Brechas

- Falta Test Strategy.
- Faltan al menos cinco pruebas de integracion reales.
- Faltan al menos cinco contratos Pact.
- Faltan al menos cinco escenarios UI.
- Falta suite k6 con cuatro escenarios y reportes.
- Falta pipeline CI/CD.
- Falta documentacion de reproduccion y trazabilidad.
- Falta un inventario formal de API/contratos; solo existen README y codigo fuente.
- Falta estrategia de aislamiento e reinicio de datos.
- Falta medir resilience/recovery aunque no sea un deliverable numerado separado.

## 10. Discrepancias y hechos no verificables

- README y codigo coinciden sobre puertos, componentes y endpoints principales.
- El README indica que los errores 404/409/503 existen; el codigo los confirma para los casos principales.
- El argumento menciona `docs/enunciado-proyecto-final.md`, pero el archivo no existe.
- No se verifico aun el comportamiento exacto ante una falla por desconexion de Inventory; el codigo captura excepciones de `fetch` y devuelve 503.
- No existe evidencia de concurrencia real ni comportamiento bajo carga.
- No existe configuracion formal de CI, despliegue ni reporte previo.
- OPEN QUESTION: distribucion del equipo, rama principal Git real y servicio de despliegue opcional.
- OPEN QUESTION: umbrales k6 finales; el enunciado establece objetivos iniciales que deben justificarse.
- OPEN QUESTION: framework Pact y framework de integracion/UI que el equipo seleccionara.

## 11. Baseline ejecutable observado

Comandos ejecutados:
- `npm start`: FALLA inicial solo con PowerShell al invocar `npm.ps1` por politica de ejecucion.
- `npm.cmd start`: PASS; inicio de Inventory 4001, Booking 4002 y Gateway 3000.
- `GET http://localhost:3000/api/health`: PASS, HTTP 200.
- `GET http://localhost:4001/health`: PASS, HTTP 200.
- `GET http://localhost:4002/health`: PASS, HTTP 200.
- `GET http://localhost:3000/`: PASS, HTTP 200.

Estos resultados verifican el arranque y no constituyen la ejecucion de suites de QA, porque aun no existen.
