# Mapa de contratos - Reserva360

## Proceso seleccionado

Se utiliza **Pact consumer-driven** porque existe una relacion real HTTP entre Booking API y Inventory API y el enunciado exige verificar compatibilidad del proveedor.

No existe OpenAPI/Swagger mantenido ni JSON Schema versionado. Por esa razon no se agrega esa herramienta como capa paralela.

## Pares consumidor/proveedor reales

| Consumidor | Proveedor | Operaciones reales en codigo | Contrato |
|---|---|---|---|
| Booking API | Inventory API | `GET /rooms/:id/availability`, `POST /rooms/:id/reserve` | Pact consumer: `Reserva360-Booking-API`; provider: `Reserva360-Inventory-API` |
| Gateway/navegador | Inventory API | `/api/inventory/*` proxy | Fuera del contrato Pact API-a-API obligatorio; no hay una relacion de dependencia nueva, solo proxy HTTP |
| Gateway/navegador | Booking API | `/api/bookings/*` proxy | Fuera del contrato Pact entre APIs exigido; no hay contrato formal en el baseline |

## Contratos existentes

Antes de esta implementacion no existian Pact, OpenAPI ni JSON Schema versionados. Los hechos contractuales provienen del README y del codigo:

- Availability success: 200 con `roomId`, `available`, `checkedAt`.
- Availability missing: 404 con `error.code` y `error.message`.
- Reserve unavailable: 409 con `ROOM_UNAVAILABLE`.
- Reserve success: 200 con `roomId`, `reserved`, `status:"HELD"`.
- Reserve missing: 404 con `ROOM_NOT_FOUND`.

## Esquemas

### GET availability 200

- `roomId`: string obligatorio.
- `available`: boolean obligatorio.
- `checkedAt`: string ISO datetime obligatorio en el contrato.
- Campos adicionales no estan definidos como obligatorios.

### Estructura de error

- `error`: objeto obligatorio.
- `error.code`: string obligatorio.
- `error.message`: string obligatorio.
- Status HTTP: 404 o 409 segun la operacion.

### POST reserve 200

- `roomId`: string obligatorio.
- `reserved`: boolean obligatorio.
- `status`: string obligatorio, con ejemplo `HELD`.

## Matriz de compatibilidad

| Tipo | Contrato | Compatibilidad esperada |
|---|---|---|
| Positivo | Availability 200 | Booking puede interpretar disponibilidad booleana |
| Negativo | Availability 404 | Booking recibe una estructura estable ROOM_NOT_FOUND |
| Negativo | Reserve 409 | Booking recibe ROOM_UNAVAILABLE |
| Positivo | Reserve 200 | Booking interpreta reserva de inventario confirmada |
| Negativo | Reserve 404 | Booking recibe ROOM_NOT_FOUND |

Cambios incompatibles:

- Cambiar o eliminar `roomId`, `available`, `checkedAt`, `reserved`, `status`, `error.code` o `error.message`.
- Cambiar metodos o rutas.
- Cambiar los codigos HTTP esperados.

## Versionado

- Consumer: `Reserva360-Booking-API`.
- Provider: `Reserva360-Inventory-API`.
- Version local del provider: `1.0.0`.
- La aprobacion de cambios incompatibles requiere una nueva revision del contrato y actualizacion coordinada de consumidor/proveedor.
