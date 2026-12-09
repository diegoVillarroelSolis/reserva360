# Verificacion de contratos Pact

## Archivos

- Tests consumer: `test/contract/inventory.consumer.test.js`
- Verificador provider: `test/contract/provider.verify.js`
- Ejemplo negativo: `test/contract/breaking-contract.test.js`
- Pact generado: `pacts/Reserva360-Booking-API-Reserva360-Inventory-API.json`

## Instalacion

```bash
npm install
```

## Ejecutar contratos consumidor

```bash
npm.cmd run test:contracts
```

El consumidor genera el archivo pact con cinco interacciones.

## Verificar proveedor

```bash
npm.cmd run verify:contracts
```

El verificador inicia un provider state aislado reiniciando Inventory API para recuperar el estado inicial.

## Verificar ejemplo negativo

```bash
npm.cmd run test:contracts:breaking
```

El ejemplo crea temporalmente un pact incompatible que cambia `available` de boolean a string en la respuesta availability 200. La verificacion debe ser rechazada y el test debe confirmar que Pact detecto la incompatibilidad.

## Integracion CI/CD

El workflow debe:

1. Instalar Node.js 20.
2. Ejecutar `npm ci`.
3. Ejecutar `npm run test:contracts`.
4. Ejecutar `npm run verify:contracts`.
5. Publicar `pacts/` como artifact.
6. Bloquear el pipeline si consumer o provider verification falla.

El escenario negativo no debe ejecutarse como gate fallante permanente. Puede ejecutarse en una etapa separada que verifica que la herramienta detecta el defecto y termina exitosamente solo si lo detecta.

## Resultados

### Consumer

PASS - `npm.cmd run test:contracts`

- 5 pruebas contratadas, 5 aprobadas, 0 fallidas.
- Se genero `pacts/Reserva360-Booking-API-Reserva360-Inventory-API.json`.

### Provider verification

PASS - `npm.cmd run verify:contracts`

- Las cinco interacciones fueron verificadas contra Inventory API real.
- Status, headers y body resultaron compatibles.

### Compatibilidad negativa

PASS - `npm.cmd run test:contracts:breaking`

- El test negativo verifico que Pact rechaza `available: "yes"` cuando el proveedor entrega boolean `true`.
- El test principal termina PASS porque confirma que la incompatibilidad fue detectada.
