import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

test("Drop-in retains its mode, duration, privacy and title when resumed", async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Create").tap();
  await button("Drop-in Beacon").tap();
  const title = page.getByLabel("Activity title", { exact: true });
  await title.fill("Picnic by the river");
  const halfHour = page.getByRole("radio", { name: "30 min", exact: true });
  await halfHour.tap();
  await expect(page.getByText("Your friends can see the meeting details.")).toBeVisible();
  await expect(page.getByTestId("inline-beacon-timing")).toHaveCount(0);
  await expect(button("Public listing")).toHaveCount(0);
  await button("Save Draft").tap();
  await button("Resume draft: Picnic by the river").tap();
  await expect(title).toHaveValue("Picnic by the river");
  await expect(halfHour).toBeChecked();
  await expect(button("Start drop-in")).toBeVisible();
  await button("Preview").tap();
  await expect(page.getByRole("dialog", { name: "Review your Beacon" })).toContainText("Drop-in · Picnic by the river");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
