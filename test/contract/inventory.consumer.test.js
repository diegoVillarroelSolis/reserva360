const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { PactV4, MatchersV3 } = require("@pact-foundation/pact");

const pactDir = path.resolve(__dirname, "..", "..", "pacts");
const { like, regex, boolean } = MatchersV3;

function createPact() {
  return new PactV4({
    consumer: "Reserva360-Booking-API",
    provider: "Reserva360-Inventory-API",
    dir: pactDir,
    spec: 4
  });
}

test("CON-01 consulta disponibilidad exitosa 200", async () => {
  await createPact()
    .addInteraction()
    .given("R101 is available")
    .uponReceiving("a successful availability request")
    .withRequest("GET", "/rooms/R101/availability")
    .willRespondWith(200, builder => {
      builder.headers({ "content-type": "application/json" });
      builder.jsonBody({
        roomId: "R101",
        available: boolean(true),
        checkedAt: regex(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
          "2026-12-09T15:00:00.000Z"
        )
      });
    })
    .executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R101/availability`);
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.roomId, "R101");
      assert.equal(typeof body.available, "boolean");
      assert.equal(typeof body.checkedAt, "string");
    });
});

test("CON-02 habitacion inexistente 404 con estructura de error", async () => {
  await createPact()
    .addInteraction()
    .given("R999 does not exist")
    .uponReceiving("an availability request for a missing room")
    .withRequest("GET", "/rooms/R999/availability")
    .willRespondWith(404, builder => {
      builder.headers({ "content-type": "application/json" });
      builder.jsonBody({
        error: {
          code: "ROOM_NOT_FOUND",
          message: like("Habitación no encontrada")
        }
      });
    })
    .executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R999/availability`);
      assert.equal(response.status, 404);
      const body = await response.json();
      assert.equal(body.error.code, "ROOM_NOT_FOUND");
      assert.equal(typeof body.error.message, "string");
    });
});

test("CON-03 conflicto al reservar habitacion no disponible 409", async () => {
  await createPact()
    .addInteraction()
    .given("R103 is unavailable")
    .uponReceiving("a reservation request for an unavailable room")
    .withRequest("POST", "/rooms/R103/reserve")
    .willRespondWith(409, builder => {
      builder.headers({ "content-type": "application/json" });
      builder.jsonBody({
        error: {
          code: "ROOM_UNAVAILABLE",
          message: like("La habitación no está disponible")
        }
      });
    })
    .executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R103/reserve`, { method: "POST" });
      assert.equal(response.status, 409);
      const body = await response.json();
      assert.equal(body.error.code, "ROOM_UNAVAILABLE");
      assert.equal(typeof body.error.message, "string");
    });
});

test("CON-04 solicitud de reserva exitosa 200", async () => {
  await createPact()
    .addInteraction()
    .given("R101 is available")
    .uponReceiving("a successful room reservation")
    .withRequest("POST", "/rooms/R101/reserve")
    .willRespondWith(200, builder => {
      builder.headers({ "content-type": "application/json" });
      builder.jsonBody({
        roomId: "R101",
        reserved: boolean(true),
        status: "HELD"
      });
    })
    .executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R101/reserve`, { method: "POST" });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.roomId, "R101");
      assert.equal(body.reserved, true);
      assert.equal(body.status, "HELD");
    });
});

test("CON-05 error 404 al reservar habitacion inexistente conserva estructura", async () => {
  await createPact()
    .addInteraction()
    .given("R999 does not exist")
    .uponReceiving("a reservation request for a missing room")
    .withRequest("POST", "/rooms/R999/reserve")
    .willRespondWith(404, builder => {
      builder.headers({ "content-type": "application/json" });
      builder.jsonBody({
        error: {
          code: "ROOM_NOT_FOUND",
          message: like("Habitación no encontrada")
        }
      });
    })
    .executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R999/reserve`, { method: "POST" });
      assert.equal(response.status, 404);
      const body = await response.json();
      assert.equal(body.error.code, "ROOM_NOT_FOUND");
      assert.equal(typeof body.error.message, "string");
    });
});
