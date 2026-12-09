const { after, beforeEach, afterEach, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const gatewayUrl = "http://localhost:3000";
const inventoryUrl = "http://localhost:4001";
const bookingUrl = "http://localhost:4002";
const children = [];

function startService(file, env) {
  const child = spawn(process.execPath, [path.join(root, "src", file)], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: "ignore"
  });
  children.push(child);
  return child;
}

async function waitForService(url, timeoutMs = 5000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch (_error) {
      // The service may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Service did not become ready: ${url}`);
}

async function restartServices() {
  await stopServices();
  startService("inventory.js", { INVENTORY_PORT: "4001" });
  startService("booking.js", {
    BOOKING_PORT: "4002",
    INVENTORY_URL: inventoryUrl
  });
  startService("gateway.js", {
    PORT: "3000",
    INVENTORY_URL: inventoryUrl,
    BOOKING_URL: bookingUrl
  });
  await Promise.all([
    waitForService(`${inventoryUrl}/health`),
    waitForService(`${bookingUrl}/health`),
    waitForService(`${gatewayUrl}/api/health`)
  ]);
}

async function stopServices() {
  while (children.length) {
    const child = children.pop();
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGTERM");
      await new Promise(resolve => {
        const timeout = setTimeout(resolve, 1000);
        child.once("exit", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }
  }
}

async function getJson(url) {
  const response = await fetch(url);
  return { status: response.status, body: await response.json() };
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}

beforeEach(async () => {
  await restartServices();
});

afterEach(async () => {
  await stopServices();
});

after(async () => {
  await stopServices();
});

test("INT-01 reserva valida via Gateway: confirma, reserva y actualiza la disponibilidad", async () => {
  const booking = await postJson(`${gatewayUrl}/api/bookings/bookings`, {
    customerName: "Ana Perez",
    roomId: "R101",
    nights: 2
  });

  assert.equal(booking.status, 201);
  assert.equal(booking.body.data.customerName, "Ana Perez");
  assert.equal(booking.body.data.roomId, "R101");
  assert.equal(booking.body.data.nights, 2);
  assert.equal(booking.body.data.status, "CONFIRMED");
  assert.match(booking.body.data.id, /^B\d{4}$/);
  assert.equal(typeof booking.body.data.createdAt, "string");

  const availability = await getJson(`${inventoryUrl}/rooms/R101/availability`);
  assert.equal(availability.status, 200);
  assert.equal(availability.body.available, false);

  const bookings = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.status, 200);
  assert.equal(bookings.body.data.length, 1);
  assert.equal(bookings.body.data[0].roomId, "R101");
});

test("INT-02 habitacion no disponible: rechaza R103 y no crea reserva confirmada", async () => {
  const before = await getJson(`${bookingUrl}/bookings`);
  assert.equal(before.body.data.length, 0);

  const booking = await postJson(`${bookingUrl}/bookings`, {
    customerName: "Luis Diaz",
    roomId: "R103",
    nights: 1
  });

  assert.equal(booking.status, 409);
  assert.equal(booking.body.error.code, "ROOM_UNAVAILABLE");
  assert.equal(typeof booking.body.error.message, "string");

  const after = await getJson(`${bookingUrl}/bookings`);
  assert.equal(after.body.data.length, 0);
});

test("INT-03 habitacion inexistente: propaga ROOM_NOT_FOUND de forma controlada", async () => {
  const booking = await postJson(`${bookingUrl}/bookings`, {
    customerName: "Maria Lopez",
    roomId: "R999",
    nights: 2
  });

  assert.equal(booking.status, 404);
  assert.equal(booking.body.error.code, "ROOM_NOT_FOUND");
  assert.equal(typeof booking.body.error.message, "string");

  const bookings = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.body.data.length, 0);
});

test("INT-04 datos invalidos: devuelve VALIDATION_ERROR sin crear reserva", async () => {
  const availabilityBefore = await getJson(`${inventoryUrl}/rooms/R101/availability`);
  assert.equal(availabilityBefore.body.available, true);

  const booking = await postJson(`${bookingUrl}/bookings`, {
    customerName: "",
    roomId: "R101",
    nights: 31
  });

  assert.equal(booking.status, 400);
  assert.equal(booking.body.error.code, "VALIDATION_ERROR");
  assert.equal(typeof booking.body.error.message, "string");

  const availabilityAfter = await getJson(`${inventoryUrl}/rooms/R101/availability`);
  assert.equal(availabilityAfter.body.available, true);
  const bookings = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.body.data.length, 0);
});

test("INT-05 Inventory caido: Booking responde 503 y no crea reserva confirmada", async () => {
  const inventoryChild = children.find(child => child.spawnargs.some(arg => arg.endsWith("inventory.js")));
  assert.ok(inventoryChild);
  inventoryChild.kill("SIGTERM");
  await new Promise(resolve => inventoryChild.once("exit", resolve));

  const booking = await postJson(`${bookingUrl}/bookings`, {
    customerName: "Carlos Vega",
    roomId: "R102",
    nights: 3
  });

  assert.equal(booking.status, 503);
  assert.equal(booking.body.error.code, "INVENTORY_SERVICE_UNAVAILABLE");
  assert.equal(typeof booking.body.error.message, "string");

  const bookings = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.body.data.length, 0);
});

test("INT-06 doble intento: el segundo intento queda en 409 y solo existe una reserva", async () => {
  const first = await postJson(`${bookingUrl}/bookings`, {
    customerName: "Sofia Ramos",
    roomId: "R102",
    nights: 2
  });
  assert.equal(first.status, 201);

  const second = await postJson(`${bookingUrl}/bookings`, {
    customerName: "Sofia Ramos",
    roomId: "R102",
    nights: 2
  });
  assert.equal(second.status, 409);
  assert.equal(second.body.error.code, "ROOM_UNAVAILABLE");

  const availability = await getJson(`${inventoryUrl}/rooms/R102/availability`);
  assert.equal(availability.body.available, false);
  const bookings = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.body.data.length, 1);
});
