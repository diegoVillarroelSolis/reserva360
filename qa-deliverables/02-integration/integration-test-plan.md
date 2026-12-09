# Plan de pruebas de integracion - Reserva360

## 1. Alcance real

Las pruebas ejercitan componentes reales:

- Frontend/Gateway en 3000.
- Booking API real en 4002.
- Inventory API real en 4001.
- Comunicacion real Booking -> Inventory mediante HTTP `fetch`.

No se usa una biblioteca de mocks para reemplazar el sistema bajo prueba. El unico control de falla es detener el proceso real de Inventory API para simular la dependencia no disponible.

## 2. Estrategia de ejecucion

Cada escenario reinicia Inventory, Booking y Gateway antes de ejecutarse y los termina al finalizar. Los procesos usan puertos reales y datos sinteticos. La preparación espera health endpoints mediante polling; no usa esperas fijas.

R101 y R102 estan disponibles al iniciar. R103 esta no disponible. Las habitaciones modificadas se restablecen al reiniciar Inventory API.

## 3. Matriz de escenarios

| ID | Requisito | Configuracion | Pasos | Resultado esperado | Resultado actual | Evidencia |
|---|---|---|---|---|---|---|
| INT-01 | RF-04, RF-09 | Reinicio completo; R101 disponible | POST via Gateway; consulta disponibilidad; consulta reservas | 201 CONFIRMED, R101 false, una reserva | PASS | `reservation.integration.test.js` |
| INT-02 | RF-05 | R103 no disponible | POST 1 noche en R103; consulta reservas | 409 ROOM_UNAVAILABLE y cero reservas | PASS | `reservation.integration.test.js` |
| INT-03 | RF-06 | R999 inexistente | POST con R999; consulta reservas | 404 ROOM_NOT_FOUND y cero reservas | PASS | `reservation.integration.test.js` |
| INT-04 | RF-07 | R101 disponible | POST payload invalido; consulta disponibilidad y reservas | 400 VALIDATION_ERROR; R101 true; cero reservas | PASS | `reservation.integration.test.js` |
| INT-05 | RF-08 | Inventory detenido | POST reserva; consulta reservas | 503 INVENTORY_SERVICE_UNAVAILABLE y cero reservas | PASS | `reservation.integration.test.js` |
| INT-06 | RF-09/RF-05 | R102 disponible | POST primero 201; segundo 409; consulta estado | Un booking confirmado y R102 false | PASS | `reservation.integration.test.js` |

## 4. Comando reproducible

```bash
npm.cmd run test:integration
```

En entornos compatibles con npm scripts se puede usar `npm run test:integration`.

Resultado ejecutado: PASS. Node reporto 6 tests, 6 passed, 0 failed y 1284 ms de duracion.

## 5. Limitacion de observabilidad

INT-04 no puede demostrar directamente que Inventory no fue invocado, porque Booking API no expone contadores ni logs estructurados. La prueba verifica el efecto secundario relevante: R101 sigue disponible y no se crea reserva. Esta limitacion se mantendra visible; no se afirma una ausencia de llamada no verificable.
