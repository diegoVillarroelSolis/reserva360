const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateBooking } = require("../../src/booking-validation");

test("valid booking accepts the supported night boundaries and trims only downstream", () => {
  assert.equal(validateBooking({
    customerName: " Ana ",
    roomId: "R101",
    nights: 1
  }), null);
  assert.equal(validateBooking({
    customerName: "Ana",
    roomId: "R101",
    nights: 30
  }), null);
});

test("invalid booking payloads return the API validation error", async t => {
  const cases = [
    ["missing payload", undefined],
    ["empty customer name", { customerName: " ", roomId: "R101", nights: 2 }],
    ["missing room id", { customerName: "Ana", nights: 2 }],
    ["fractional nights", { customerName: "Ana", roomId: "R101", nights: 1.5 }],
    ["zero nights", { customerName: "Ana", roomId: "R101", nights: 0 }],
    ["more than 30 nights", { customerName: "Ana", roomId: "R101", nights: 31 }]
  ];

  for (const [description, payload] of cases) {
    await t.test(description, () => {
      assert.deepEqual(validateBooking(payload), {
        code: "VALIDATION_ERROR",
        message: "customerName, roomId y nights (1-30) son obligatorios"
      });
    });
  }
});
