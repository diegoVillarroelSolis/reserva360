# Reserva360 – Aplicación base del proyecto final

Aplicación académica funcional con estrategia QA y suites automatizadas para pruebas unitarias, integración, resiliencia, contratos, UI/E2E y rendimiento. GitHub Actions ejecuta los quality gates definidos en `.github/workflows/ci.yml`.

## Arquitectura
- Frontend + Gateway: `http://localhost:3000`
- Inventory API: `http://localhost:4001`
- Booking API: `http://localhost:4002`
- Booking API consume Inventory API para comprobar y reservar la habitación.
- Gateway enruta las llamadas del navegador a los dos servicios.

## Requisitos
- Node.js 20 o superior
- npm

## Ejecución
```bash
npm install
npm start
```
Abrir http://localhost:3000

El comando inicia los tres procesos. Detener con Ctrl+C.

## Pruebas y quality gates

Instalar dependencias de forma reproducible:

```bash
npm ci
```

Comandos de validación:

```bash
npm run test:unit
npm run test:integration
npm run test:resilience
npm run test:contracts
npm run verify:contracts
npm run test:ui
```

Playwright requiere Chromium instalado (`npx playwright install chromium`).
El smoke k6 local requiere k6 instalado y los servicios arrancados con `npm start`:

```bash
npm run perf:smoke
```

La matriz de CI corre con Node.js 20 en pull requests y pushes a `main`. El flujo no despliega la aplicación.

### Validación de Pull Requests

Cada pull request dirigido a `main` ejecuta las validaciones unitarias, de integración y resiliencia, Pact, UI/E2E y el smoke de k6. Espera a que todos los jobs finalicen correctamente antes de integrar los cambios. Este workflow no publica ni despliega la aplicación.

## Endpoints

### Inventory API (puerto 4001)
| Método | Endpoint | Comportamiento |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/rooms` | Lista habitaciones |
| GET | `/rooms/:id` | Detalle; 404 si no existe |
| GET | `/rooms/:id/availability` | Disponibilidad |
| POST | `/rooms/:id/reserve` | Marca habitación como no disponible; 409 si ya no está disponible |

### Booking API (puerto 4002)
| Método | Endpoint | Comportamiento |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/bookings` | Lista reservas |
| POST | `/bookings` | Valida datos, consulta Inventory y solicita reservar |

Ejemplo de creación:
```json
{
  "customerName": "Ana Pérez",
  "roomId": "R101",
  "nights": 2
}
```
Respuesta exitosa: HTTP 201 con `data` y una reserva `CONFIRMED`.
Errores esperados: HTTP 400 `VALIDATION_ERROR`; HTTP 404 `ROOM_NOT_FOUND`; HTTP 409 `ROOM_UNAVAILABLE`; HTTP 503 `INVENTORY_SERVICE_UNAVAILABLE`.

### Gateway (puerto 3000)
- `GET /api/inventory/rooms`
- `GET /api/inventory/rooms/:id`
- `GET /api/inventory/rooms/:id/availability`
- `POST /api/inventory/rooms/:id/reserve`
- `GET /api/bookings/bookings`
- `POST /api/bookings/bookings`
- `GET /api/health`

## Datos iniciales
- R101 – Suite Andina – disponible
- R102 – Habitación Ejecutiva – disponible
- R103 – Habitación Familiar – no disponible

Los datos son en memoria y se reinician al reiniciar los procesos. La aplicación es una base de laboratorio, no un sistema productivo.

## Entregables QA presentes
- Estrategia de pruebas y matriz de trazabilidad en `qa-deliverables/`.
- Pruebas unitarias, integración y resiliencia en `test/`.
- Contratos consumer/provider Pact en `test/contract/`.
- Cinco escenarios UI/E2E en `test/ui/`.
- Perfiles smoke, load, stress, spike y soak en `perf/`; solo smoke se ejecuta en CI.
- Pipeline CI en `.github/workflows/ci.yml`.

Los perfiles k6 distintos de smoke deben ejecutarse en un entorno local autorizado y después de reiniciar los servicios. Consultar `qa-deliverables/05-performance/performance-plan.md` y `qa-deliverables/06-cicd/pipeline.md` para estado y comandos.

Se permite usar Playwright, Pact, Jest/Vitest, Supertest, k6 y GitHub Actions, u otras herramientas justificadas.
