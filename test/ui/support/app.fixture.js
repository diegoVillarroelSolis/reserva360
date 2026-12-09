const net = require("node:net");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { test: base, expect } = require("@playwright/test");

const root = path.resolve(__dirname, "..", "..", "..");

async function getFreePorts(count) {
  const servers = Array.from({ length: count }, () => net.createServer());
  try {
    await Promise.all(servers.map(server => new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    })));
    return servers.map(server => server.address().port);
  } finally {
    await Promise.all(servers.map(server => new Promise((resolve, reject) => {
      if (!server.listening) return resolve();
      server.close(error => error ? reject(error) : resolve());
    })));
  }
}

function launch(file, env) {
  const output = [];
  const child = spawn(process.execPath, [path.join(root, "src", file)], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });
  child.stdout.on("data", chunk => output.push(chunk.toString()));
  child.stderr.on("data", chunk => output.push(chunk.toString()));
  child.output = output;
  return child;
}

async function waitForHealth(child, healthUrl, timeoutMs = 7000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`Service exited before readiness: ${child.output.join("")}`);
    }
    try {
      const response = await fetch(healthUrl);
      if (response.ok) return;
    } catch (_error) {
      // The service may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Service readiness timed out at ${healthUrl}: ${child.output.join("")}`);
}

async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  await new Promise(resolve => {
    const timeout = setTimeout(resolve, 1500);
    child.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

async function startApplication() {
  const [inventoryPort, bookingPort, gatewayPort] = await getFreePorts(3);
  const inventoryUrl = `http://127.0.0.1:${inventoryPort}`;
  const bookingUrl = `http://127.0.0.1:${bookingPort}`;
  const gatewayUrl = `http://127.0.0.1:${gatewayPort}`;
  const children = [];

  try {
    const inventory = launch("inventory.js", { INVENTORY_PORT: String(inventoryPort) });
    children.push(inventory);
    await waitForHealth(inventory, `${inventoryUrl}/health`);

    const booking = launch("booking.js", {
      BOOKING_PORT: String(bookingPort),
      INVENTORY_URL: inventoryUrl
    });
    children.push(booking);
    await waitForHealth(booking, `${bookingUrl}/health`);

    const gateway = launch("gateway.js", {
      PORT: String(gatewayPort),
      INVENTORY_URL: inventoryUrl,
      BOOKING_URL: bookingUrl
    });
    children.push(gateway);
    await waitForHealth(gateway, `${gatewayUrl}/api/health`);

    return {
      url: gatewayUrl,
      stopInventory: () => stopChild(inventory),
      stop: async () => {
        for (const child of children.reverse()) await stopChild(child);
      }
    };
  } catch (error) {
    for (const child of children.reverse()) await stopChild(child);
    throw error;
  }
}

const test = base.extend({
  app: async ({}, use) => {
    const app = await startApplication();
    try {
      await use(app);
    } finally {
      await app.stop();
    }
  }
});

module.exports = { test, expect };
