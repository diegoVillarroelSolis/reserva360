# Estrategia de rendimiento k6 - Reserva360

## Alcance y endpoints criticos

Rutas verificadas en la aplicacion:

- `GET /api/inventory/rooms` a traves del Gateway: catalogo consultado por la UI.
- `GET /api/inventory/rooms/R101/availability` a traves del Gateway: consulta representativa.
- `POST /api/bookings/bookings` a traves del Gateway: transaccion de reserva; Booking consulta y reserva Inventory por HTTP.
- `GET /api/health` se usa solo para comprobar readiness antes de cargar.

No hay autenticacion. La UI y los servicios usan los datos iniciales en memoria. R101 y R102 son las dos habitaciones reservables, por lo que un test de carga no debe crear reservas repetidas.

## Modelo de carga

Seleccionar un perfil con `PERF_PROFILE`:

| Perfil | Forma | VUs y duracion | Objetivo |
|---|---|---|---|
| Smoke | Constante | 1 VU, 1 minuto | Verificar rutas, checks y mediciones |
| Load | Ramp-up/down | 1→5 en 1 min, 10 durante 2 min, 20 durante 2 min, bajar a 0 en 1 min | Evaluar carga de consulta esperada |
| Stress | Rampas | 1→5→20→40, sostener 40 por 2 min y bajar a 0; total 9 min | Observar el inicio de degradacion |
| Spike | Pico | 1→5 en 10 s, 40 en 20 s, sostener 3 min, descender a 5 y 0 | Observar respuesta a un incremento rapido |
| Soak | Constante | 10 VUs durante 15 min | Observar degradacion acumulada |

Cada perfil ejecuta tambien una sola transaccion de reserva con datos sinteticos. El workload repetido consulta lista/disponibilidad GET; reserva una vez y mide su latencia. Esta limitacion evita consumir las dos habitaciones disponibles y producir 409 de negocio como si fueran errores de rendimiento. La latencia de reserva de un solo sample es indicativa, no un percentil estadisticamente robusto.

## Metricas y thresholds

Metricas:

- `http_req_duration`, `http_req_failed`, `http_reqs`, `checks`.
- `rooms_list_duration`, `availability_duration`, `booking_duration`.
- `business_failures` para respuestas/estructuras no conformes.
- Resumen muestra avg/min/median/p90/p95/max.

Thresholds provisionales del enunciado:

- `http_req_failed < 1%`.
- p95 de catalogo y disponibilidad GET < 800 ms.
- p95 de creacion de reserva < 1500 ms.
- `checks > 99%`.
- `business_failures` debe permanecer en cero.

El brief ofrece estos limites como punto de partida academico, no como SLO de produccion. No se asigna threshold al p90; se reporta para tendencia. Los perfiles stress/spike/soak ayudan a encontrar limites y pueden incumplir thresholds bajo saturacion, lo cual requiere interpretacion y no se debe ocultar.

## Aislamiento y seguridad de ejecucion

- El script solo permite `http://localhost`, `127.0.0.1` o `::1`; destinos externos se rechazan.
- Iniciar Reserva360 con datos limpios antes de cada perfil: `npm.cmd start`.
- Ejecutar un perfil por instancia; reservar R101 solo una vez por ejecucion.
- No usar sistemas productivos o compartidos.
- No existen metricas internas, logs correlacionados ni request IDs. Solo se observan metricas k6 y respuesta HTTP; no se afirma distributed tracing.

## Comandos

```powershell
# En una terminal, iniciar la app local:
npm.cmd start

# En otra terminal, elegir un perfil:
npm.cmd run perf:smoke
npm.cmd run perf:load
npm.cmd run perf:stress
npm.cmd run perf:spike
npm.cmd run perf:soak
```

La aplicacion debe reiniciarse con datos iniciales antes de cada comando. Se requiere k6 instalado; versiones observadas en desarrollo se registran en el informe de ejecucion.

## Interpretacion y recomendaciones

- Comparar p90/p95 entre catalogo y disponibilidad para localizar si el proxy o el servicio de inventario domina la latencia.
- Comparar tiempos de carga base con carga sostenida y spike para detectar saturacion.
- Distinguir errores funcionales (status/body), error de transporte y latencia.
- Al no haber persistencia, observabilidad interna ni trazas, agregar logs/request IDs y metricas por servicio solo seria una recomendacion de evolucion; no existe en el baseline.
- Si la capacidad de reserva debe medirse con estadistica bajo carga, preparar un ambiente/fixture autorizado con reset de inventario o mas datos; no crear un endpoint de reset solo para el test.

## Estado de ejecucion

### Smoke local ejecutado

- Estado: PASS.
- Comando: `npm.cmd run perf:smoke`.
- Herramienta: k6 v2.4.0, Windows amd64.
- Destino: `http://localhost:3000`; servicios locales iniciados con `npm.cmd start`.
- Carga: 1 VU de consulta por 1 minuto y una sola iteracion de reserva; maximo 2 VUs concurrentes entre escenarios.
- Requests: 122; `http_req_failed` 0.00%.
- Checks: 242/242 aprobados (100%).
- `http_req_duration`: p90 5.58 ms; p95 7.95 ms.
- `rooms_list_duration`: p90 6.16 ms; p95 6.98 ms.
- `availability_duration`: p90 3.60 ms; p95 4.30 ms.
- `booking_duration`: 301.05 ms. Solo hubo una muestra de reserva, por lo que no representa un percentil robusto.
- `business_failures`: 0.

Thresholds observados: GET p95 < 800 ms, reserva p95 < 1500 ms, errores HTTP < 1%, checks > 99% y cero fallos funcionales; todos pasaron en esta ejecucion local. Son resultados de una corrida smoke, no evidencia de capacidad productiva.

### Perfiles no ejecutados

- Load: NOT RUN.
- Stress: NOT RUN.
- Spike: NOT RUN.
- Soak: NOT RUN.

Requieren ejecucion local autorizada y reinicio previo de los servicios para restaurar el inventario.
