import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test.use({ viewport: { width: 320, height: 700 }, reducedMotion: "reduce" });

test("canceling a schedule change keeps the Beacon title draft and original duration", async ({ page }) => {
  await page.goto("/activity/demo-tools");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Manage Beacon").click();
  await page.getByRole("button", { name: /^Edit Beacon/ }).click();
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  await title.fill("Sunday walk");
  await button("Change date & time").click();
  const halfHour = page.getByRole("radio", { name: "30 min", exact: true });
  await halfHour.click();
  await expect(halfHour).toBeChecked();
  await button("Cancel").last().click();
  await expect(title).toHaveValue("Sunday walk");
  await button("Change date & time").click();
  await expect(page.getByRole("radio", { name: "1 hour", exact: true })).toBeChecked();
  await expect(button("Done")).toBeInViewport();
});

test("Ping deadline and audience popups return to the same draft", async ({ page }) => {
  await page.goto("/planning/create");
  await startDemoFromEntry(page);
  const idea = page.getByRole("textbox").first();
  await idea.fill("Lunch by the river?");
  await page.getByRole("button", { name: /^Reply by/ }).click();
  await expect(page.getByText("Custom date & time", { exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Cancel", exact: true }).last().click();
  await page.getByRole("button", { name: /^Who can respond/ }).click();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(idea).toHaveValue("Lunch by the river?");
  await expect(page.getByRole("button", { name: "Send Ping" })).toBeInViewport();
});
