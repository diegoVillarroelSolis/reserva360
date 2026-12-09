const path = require("node:path");
const { spawn } = require("node:child_process");
const { Verifier } = require("@pact-foundation/pact");

const root = path.resolve(__dirname, "..", "..");
const inventoryUrl = "http://localhost:4001";
let inventory;

function startInventory() {
  inventory = spawn(process.execPath, [path.join(root, "src", "inventory.js")], {
    cwd: root,
    env: { ...process.env, INVENTORY_PORT: "4001" },
    stdio: "ignore"
  });
  return waitForHealth();
}

async function waitForHealth(timeoutMs = 5000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(`${inventoryUrl}/health`);
      if (response.ok) return;
    } catch (_error) {
      // Wait for the provider process to start.
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Inventory provider did not become ready");
}

async function restartInventory() {
  if (inventory && inventory.exitCode === null) {
    inventory.kill("SIGTERM");
    await new Promise(resolve => inventory.once("exit", resolve));
  }
  await startInventory();
}

async function main() {
  await startInventory();
  try {
    await new Verifier({
      providerBaseUrl: inventoryUrl,
      provider: "Reserva360-Inventory-API",
      pactUrls: [path.join(root, "pacts", "Reserva360-Booking-API-Reserva360-Inventory-API.json")],
      providerVersion: "1.0.0",
      logLevel: "info",
      stateHandlers: {
        "R101 is available": { setup: restartInventory, teardown: restartInventory },
        "R103 is unavailable": { setup: restartInventory, teardown: restartInventory },
        "R999 does not exist": { setup: restartInventory, teardown: restartInventory }
      }
    }).verifyProvider();
  } finally {
    if (inventory && inventory.exitCode === null) inventory.kill("SIGTERM");
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
