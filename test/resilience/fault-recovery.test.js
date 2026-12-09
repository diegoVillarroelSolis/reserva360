const assert = require("node:assert/strict");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..", "..");

async function allocatePorts(count) {
  const servers = Array.from({ length: count }, () => net.createServer());
  try {
    await Promise.all(servers.map(server => new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    })));
    return servers.map(server => server.address().port);
  } finally {
    await Promise.all(servers.map(server => new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    })));
  }
}

function startService(file, env, children) {
  const output = [];
  const child = spawn(process.execPath, [path.join(root, "src", file)], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });
  child.stdout.on("data", chunk => output.push(chunk.toString()));
  child.stderr.on("data", chunk => output.push(chunk.toString()));
  child.output = output;
  children.push(child);
  return child;
}

async function waitForHealth(child, url, timeoutMs = 7000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`Service exited before readiness: ${child.output.join("")}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch (_error) {
      // Service may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Readiness timed out for ${url}: ${child.output.join("")}`);
}

async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Service did not stop after SIGTERM")), 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function stopChildren(children) {
  for (const child of [...children].reverse()) await stopChild(child);
}

async function postBooking(url) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      customerName: "Resilience Test",
      roomId: "R101",
      nights: 1
    })
  });
  return { status: response.status, body: await response.json() };
}

async function getBookings(url) {
  const response = await fetch(url);
  return { status: response.status, body: await response.json() };
}

test("RES-01 Inventory 503 transitorio y repeticion manual tras confirmar cero efectos", async () => {
  const [bookingPort] = await allocatePorts(1);
  let availabilityRequests = 0;
  let reserveRequests = 0;
  let failAvailability = true;
  const inventory = http.createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.method === "GET" && request.url === "/rooms/R101/availability") {
      availabilityRequests += 1;
      if (failAvailability) {
        response.writeHead(503).end(JSON.stringify({
          error: {
            code: "INVENTORY_SERVICE_UNAVAILABLE",
            message: "No fue posible comunicarse con Inventario"
          }
        }));
        return;
      }
      response.writeHead(200).end(JSON.stringify({
        roomId: "R101",
        available: true,
        checkedAt: new Date().toISOString()
      }));
      return;
    }
    if (request.method === "POST" && request.url === "/rooms/R101/reserve") {
      reserveRequests += 1;
      response.writeHead(200).end(JSON.stringify({
        roomId: "R101",
        reserved: true,
        status: "HELD"
      }));
      return;
    }
    response.writeHead(404).end(JSON.stringify({ error: { code: "NOT_FOUND" } }));
  });
  await new Promise((resolve, reject) => {
    inventory.once("error", reject);
    inventory.listen(0, "127.0.0.1", resolve);
  });
  const inventoryPort = inventory.address().port;
  const children = [];
  const booking = startService("booking.js", {
    BOOKING_PORT: String(bookingPort),
    INVENTORY_URL: `http://127.0.0.1:${inventoryPort}`
  }, children);

  try {
    await waitForHealth(booking, `http://127.0.0.1:${bookingPort}/health`);
    const failedAttempt = await postBooking(`http://127.0.0.1:${bookingPort}/bookings`);
    assert.equal(failedAttempt.status, 503);
    assert.equal(failedAttempt.body.error.code, "INVENTORY_SERVICE_UNAVAILABLE");
    assert.equal(availabilityRequests, 1);
    assert.equal(reserveRequests, 0);
    assert.equal((await getBookings(`http://127.0.0.1:${bookingPort}/bookings`)).body.data.length, 0);

    failAvailability = false;
    const recoveredAttempt = await postBooking(`http://127.0.0.1:${bookingPort}/bookings`);
    assert.equal(recoveredAttempt.status, 201);
    assert.equal(recoveredAttempt.body.data.status, "CONFIRMED");
    assert.equal(availabilityRequests, 2);
    assert.equal(reserveRequests, 1);
    assert.equal((await getBookings(`http://127.0.0.1:${bookingPort}/bookings`)).body.data.length, 1);
  } finally {
    await stopChildren(children);
    await new Promise((resolve, reject) => inventory.close(error => error ? reject(error) : resolve()));
  }
});

test("RES-02 Inventory detenido y reiniciado: Booking se recupera sin reserva falsa", async () => {
  const [inventoryPort, bookingPort, gatewayPort] = await allocatePorts(3);
  const inventoryUrl = `http://127.0.0.1:${inventoryPort}`;
  const bookingUrl = `http://127.0.0.1:${bookingPort}`;
  const gatewayUrl = `http://127.0.0.1:${gatewayPort}`;
  const children = [];
  let inventory = startService("inventory.js", {
    INVENTORY_PORT: String(inventoryPort)
  }, children);
  const booking = startService("booking.js", {
    BOOKING_PORT: String(bookingPort),
    INVENTORY_URL: inventoryUrl
  }, children);
  const gateway = startService("gateway.js", {
    PORT: String(gatewayPort),
    INVENTORY_URL: inventoryUrl,
    BOOKING_URL: bookingUrl
  }, children);

  try {
    await Promise.all([
      waitForHealth(inventory, `${inventoryUrl}/health`),
      waitForHealth(booking, `${bookingUrl}/health`),
      waitForHealth(gateway, `${gatewayUrl}/api/health`)
    ]);

    await stopChild(inventory);
    const failedAttempt = await postBooking(`${gatewayUrl}/api/bookings/bookings`);
    assert.equal(failedAttempt.status, 503);
    assert.equal(failedAttempt.body.error.code, "INVENTORY_SERVICE_UNAVAILABLE");
    assert.equal((await getBookings(`${bookingUrl}/bookings`)).body.data.length, 0);

    inventory = startService("inventory.js", {
      INVENTORY_PORT: String(inventoryPort)
    }, children);
    await waitForHealth(inventory, `${inventoryUrl}/health`);

    const recoveredAttempt = await postBooking(`${gatewayUrl}/api/bookings/bookings`);
    assert.equal(recoveredAttempt.status, 201);
    assert.equal(recoveredAttempt.body.data.status, "CONFIRMED");

    const availabilityResponse = await fetch(`${inventoryUrl}/rooms/R101/availability`);
    const availability = await availabilityResponse.json();
    assert.equal(availabilityResponse.status, 200);
    assert.equal(availability.available, false);
    const bookings = await getBookings(`${bookingUrl}/bookings`);
    assert.equal(bookings.status, 200);
    assert.equal(bookings.body.data.length, 1);
  } finally {
    await stopChildren(children);
  }
});
