# Matriz y resultados de resiliencia - Reserva360

## Arquitectura y comportamiento observado

- Booking API depende de Inventory API mediante HTTP `fetch` para consultar disponibilidad y reservar.
- Gateway hace proxy HTTP a Booking e Inventory.
- Booking devuelve el status y body del proveedor si Inventory responde no-2xx; errores de transporte del `fetch` se convierten en 503 `INVENTORY_SERVICE_UNAVAILABLE`.
- No se configuran timeout, retry, backoff, jitter, circuit breaker, bulkhead ni idempotency key.
- Datos de Booking e Inventory son en memoria.
- `/health` solo prueba el handler del proceso; no comprueba que la ruta de negocio dependiente funcione.

## Matriz de experimentos

| ID | Hipotesis | Inyeccion/alcance | Resultado esperado | Senal observable | Rollback/limite | Resultado |
|---|---|---|---|---|---|---|
| RES-01 | Si Inventory devuelve un 503 antes de cualquier efecto, Booking lo propagara; una repeticion manual tras verificar cero reservas podra completarse al recuperarse el proveedor. | Stub HTTP local solo para Inventory; primera consulta devuelve 503, siguiente disponibilidad y reserva responden bien. Booking real en puerto local efimero. | Primer intento 503, una llamada de disponibilidad, cero llamadas de reserva y cero bookings; segundo intento manual 201, una reserva confirmada. | HTTP/body y contadores del stub/lista de bookings. | Stub local, dos solicitudes maximo; se cierra servidor y proceso Booking en `finally`. | PASS |
| RES-02 | Si Inventory se cae, Booking no debe confirmar; tras reiniciar Inventory, el flujo real via Gateway debe recuperarse. | Terminar/reiniciar un proceso local real de Inventory; Booking y Gateway reales. | 503 `INVENTORY_SERVICE_UNAVAILABLE`, cero bookings durante falla; luego 201, disponibilidad false y un booking despues del reinicio. | Status/body, health directo, disponibilidad y listado de bookings. | Puertos dinamicos locales; un fallo y una recuperacion; procesos detenidos en `finally`. | PASS |
| RES-03 | Un proveedor lento puede dejar la solicitud pendiente porque no hay timeout de cliente. | No se inyecto una espera no acotada: la implementacion carece de timeout y una prueba de espera infinita podria bloquear el runner. | No hay contrato de timeout actual que probar de forma segura. | Evidencia estatica: `fetch` directo sin AbortSignal/timeout. | No se ejecuta una llamada que pueda colgar indefinidamente. | NOT RUN - brecha |
| RES-04 | No se deben reintentar a ciegas operaciones POST con efectos laterales. | No se inyecta timeout ambiguo despues de reservar Inventory; ese estado puede consumir una habitacion antes de fallar la respuesta. | Requiere idempotency key o reconciliacion antes de reintentar el POST. | No hay header/registro de idempotencia en API actual. | No se repite automaticamente ninguna reserva. | NOT RUN - brecha |

## Mecanismos y brechas

- **Timeout:** no implementado para llamadas de Booking o Gateway. Un timeout de cliente deberia definirse explicitamente y responder con un error controlado; los tests deben medir que el tiempo de respuesta no exceda el limite acordado.
- **Retry:** no implementado. En GET de disponibilidad puede considerarse retry acotado solo despues de definir deadline, codigos transitorios, limite y politica.
- **Backoff exponencial y jitter:** no implementado; no debe añadirse sin limite total y pruebas de temporizacion/sincronizacion.
- **Idempotencia:** no existe clave o deduplicacion. No reintentar `POST /rooms/:id/reserve` o `POST /bookings` despues de timeout ambiguo hasta tener idempotencia o reconciliar estado.
- **Circuit breaker:** no existe. No se afirma beneficio de breaker sin volumen y politica de recuperacion; monitorizar fallos y definir pruebas de open/half-open/closed si se implementa.
- **Bulkhead:** no existe. No hay pools/semaphores configurados para aislar concurrencia.
- **Errores:** un status 5xx del proveedor se propaga; un fallo de transporte se traduce a 503 de Booking. Gateway usa `UPSTREAM_UNAVAILABLE` si no puede alcanzar un servicio.
- **Persistencia:** reiniciar servicios borra estado; las pruebas recuperan con estado limpio y no implican durabilidad.

## Ejecucion segura

```powershell
npm.cmd run test:resilience
```

La suite usa exclusivamente procesos y puertos locales/efimeros, datos sinteticos y un stub de fault injection local. No usar con servicios productivos ni compartidos.

## Limitaciones

Los resultados son simulaciones locales y no demuestran resiliencia de produccion. RES-01 usa un proveedor HTTP stub para inyectar un 503 que Inventory real no expone en una ruta normal; RES-02 usa Inventory real. No se ejecutan escenarios de timeout infinito, backoff, retry automatico ni circuit breaker porque no existen en el codigo y no hay politica aprobada.
