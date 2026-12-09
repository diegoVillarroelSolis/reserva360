# Matriz de jornadas UI/E2E

| ID | Requisito | Jornada | Datos/estado | Evidencia verificable |
|---|---|---|---|---|
| UI-01 | RF-01, RF-02, RF-10 | Cargar inicio y ver habitaciones/servicios | Estado inicial limpio | Servicios operativos; habitaciones disponibles/no disponibles; lista vacia |
| UI-02 | RF-03 | Abrir selector de habitacion | R101/R102 disponibles; R103 no disponible | R101/R102 ofrecidas y R103 ausente |
| UI-03 | RF-04 | Completar una reserva valida | Nombre sintético; R101; 2 noches | Confirmacion visible de reserva |
| UI-04 | RF-07, RF-10 | Enviar formulario incompleto | Nombre vacio; R102 seleccionado | Validacion de navegador impide envio; lista sigue vacia |
| UI-05 | RF-08, RF-10 | Solicitar reserva con Inventory caido | Servicios iniciados; Inventory detenido despues de cargar UI | Mensaje visible de dependencia no disponible; no aparece booking |

Cada test obtiene tres servicios nuevos en puertos libres, espera health por polling y termina sus procesos despues del caso. Las pruebas no dependen de otras ejecuciones ni de datos persistentes.

## Selectores

- Labels para los campos del formulario.
- Roles/nombres accesibles para botones, headings, opciones y status.
- El `article` semantico agrupa el encabezado y estado de cada habitacion.
- No se usan XPath ni selectores basados en posicion.

## Ejecucion

```bash
npm run test:ui
```

Para navegador visible:

```bash
npm run test:ui:headed
```

Playwright conserva screenshots, video y trace al fallar. El reporte HTML se genera en `playwright-report/`.

## Ejecucion observada

- `npm.cmd run test:ui`: PASS, 5/5 tests, 0 fallidos (3.8 s).
- `npm.cmd run test:integration`: PASS, 6/6 tests, 0 fallidos (1.27 s).
- El primer intento del test UI-05 fallo por detener Inventory antes de completar la carga inicial; se corrigio esperando la opcion R102 visible en el selector. La suite completa se repitio y paso.
