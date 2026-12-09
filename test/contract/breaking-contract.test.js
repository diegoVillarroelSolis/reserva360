const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { Verifier } = require("@pact-foundation/pact");

const root = path.resolve(__dirname, "..", "..");
const pactSource = path.join(root, "pacts", "Reserva360-Booking-API-Reserva360-Inventory-API.json");
const brokenPact = path.join(root, "pacts", "broken-compatibility.json");
const inventoryUrl = "http://localhost:4001";

test("negative contract: provider verification rejects an incompatible required field", async () => {
  assert.ok(fs.existsSync(pactSource), "Run the consumer contract tests before the breaking example");

  const original = JSON.parse(fs.readFileSync(pactSource, "utf8"));
  const broken = structuredClone(original);
  const availability = broken.interactions.find(interaction =>
    interaction.description === "a successful availability request"
  );
  assert.ok(availability);
  availability.response.body.available = "yes";
  if (availability.response.matchingRules &&
      availability.response.matchingRules.body &&
      availability.response.matchingRules.body["$.available"]) {
    availability.response.matchingRules.body["$.available"] = {
      "match": "type"
    };
  }

  fs.writeFileSync(brokenPact, JSON.stringify(broken, null, 2));

  const inventory = spawn(process.execPath, [path.join(root, "src", "inventory.js")], {
    cwd: root,
    env: { ...process.env, INVENTORY_PORT: "4001" },
    stdio: "ignore"
  });

  try {
    const startedAt = Date.now();
    while (Date.now() - startedAt < 5000) {
      try {
        const response = await fetch(`${inventoryUrl}/health`);
        if (response.ok) break;
      } catch (_error) {
        // Provider may still be starting.
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    let verificationFailed = false;
    try {
      await new Verifier({
        providerBaseUrl: inventoryUrl,
        provider: "Reserva360-Inventory-API",
        pactUrls: [brokenPact],
        providerVersion: "negative-test",
        logLevel: "error",
        stateHandlers: {
          "R101 is available": { setup: async () => undefined }
        }
      }).verifyProvider();
    } catch (_error) {
      verificationFailed = true;
    }

    assert.equal(verificationFailed, true, "A pact expecting available as string must not pass verification");
  } finally {
    if (inventory.exitCode === null) inventory.kill("SIGTERM");
    fs.rmSync(brokenPact, { force: true });
  }
});
