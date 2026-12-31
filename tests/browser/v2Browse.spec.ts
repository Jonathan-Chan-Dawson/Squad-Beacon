import { test, expect } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";

test.use({ viewport: { width: 320, height: 720 }, hasTouch: true, isMobile: true });

test("Network tabs keep discovery separate from member activity", async ({ page }, info) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const tap = (name: string) => page.getByRole("button", { name, exact: true }).tap();
  const tab = (name: string) => page.getByRole("tab", { name, exact: true }).tap();
  await tab("Squads");
  await tap("Communities");
  await tap("Explore Communities");
  await expect(page.getByText("Chess Table", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("explore.png") });
  const request = page.getByRole("button", { name: "Request", exact: true }).first();
  expect((await request.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await request.tap();
  await expect(page.getByRole("button", { name: "Cancel request", exact: true }).first()).toBeVisible();
  await tap("Mine");
  await tap("Lakefront Collective");
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("network.png") });
  await tab("Activity");
  await tap("Filters");
  await page.getByLabel("Search activity", { exact: true }).fill("zzzznone");
  await expect(page.getByText("No matching activity")).toBeVisible();
  await tap("Clear");
  await expect(page.getByText("No matching activity")).toHaveCount(0);
  await tab("People");
  await expect(page.getByRole("tab", { name: "People", selected: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("closing agenda search restores the selected day", async ({ page }, info) => {
  await page.goto("/calendar?date=2026-11-10");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Search calendar" }).tap();
  await page.getByPlaceholder("Search your agenda").fill("zzzznone");
  await expect(page.getByText("0 results")).toBeVisible();
  await page.screenshot({ path: info.outputPath("agenda.png") });
  await page.getByRole("button", { name: "Close calendar search" }).tap();
  await expect(page.getByText("Tuesday, November 10", { exact: true })).toBeVisible();
});
