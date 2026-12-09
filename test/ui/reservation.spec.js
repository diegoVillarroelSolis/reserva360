const { test, expect } = require("./support/app.fixture");

test("UI-01 muestra el estado inicial de habitaciones y servicios", async ({ page, app }) => {
  await page.goto(app.url);

  await expect(page.getByText("Servicios operativos", { exact: true })).toBeVisible();
  const suite = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Suite Andina" })
  });
  const familyRoom = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Habitación Familiar" })
  });

  await expect(suite).toContainText("Disponible");
  await expect(familyRoom).toContainText("No disponible");
  await expect(page.getByText("Todavía no hay reservas.")).toBeVisible();
});

test("UI-02 no ofrece la habitación no disponible en el selector", async ({ page, app }) => {
  await page.goto(app.url);

  await expect(page.getByLabel("Habitación")).toHaveValue("");
  await expect(page.getByRole("option", { name: /R101/ })).toBeAttached();
  await expect(page.getByRole("option", { name: /R102/ })).toBeAttached();
  await expect(page.getByRole("option", { name: /R103/ })).toHaveCount(0);
});

test("UI-03 completa una reserva válida y presenta confirmación", async ({ page, app }) => {
  await page.goto(app.url);
  await page.getByLabel("Nombre del huésped").fill("Ana UI");
  await page.getByLabel("Habitación").selectOption("R101");
  await page.getByLabel("Noches").fill("2");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(page.getByRole("status")).toContainText(/Reserva B\d{4} confirmada correctamente/);
  await expect(page.getByText(/Ana UI · R101 · 2 noches · CONFIRMED/)).toBeVisible();
  const suite = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Suite Andina" })
  });
  await expect(suite).toContainText("No disponible");
  await expect(page.getByRole("option", { name: /R101/ })).toHaveCount(0);
});

test("UI-04 valida un formulario incompleto antes de enviarlo", async ({ page, app }) => {
  await page.goto(app.url);
  const customerName = page.getByLabel("Nombre del huésped");
  await customerName.fill("");
  await page.getByLabel("Habitación").selectOption("R102");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(customerName).toHaveJSProperty("validity.valid", false);
  const validationMessage = await customerName.evaluate(element => element.validationMessage);
  expect(validationMessage).not.toBe("");
  await expect(page.getByText("Todavía no hay reservas.")).toBeVisible();
});

test("UI-05 muestra error recuperable si Inventory deja de responder", async ({ page, app }) => {
  await page.goto(app.url);
  await expect(page.getByRole("option", { name: /R102/ })).toBeAttached();
  await app.stopInventory();

  await page.getByLabel("Nombre del huésped").fill("Luis UI");
  await page.getByLabel("Habitación").selectOption("R102");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(page.getByRole("status")).toHaveText(
    "No fue posible comunicarse con Inventario"
  );
  await expect(page.getByText("Todavía no hay reservas.")).toBeVisible();
});
