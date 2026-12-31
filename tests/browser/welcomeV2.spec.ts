import { expect, test } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ isMobile: true, hasTouch: true, reducedMotion: "reduce" });

test("a small phone can try the map without signing in or changing location sharing", async ({ page }, info) => {
  const session = await mockOnboardingAccount(page, { signedOut: true, sectionTutorials: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/activities");
  const intro = page.getByTestId("visitor-invitation");
  for (const name of ["Create account", "Sign in", "Take a quick tour", "Dismiss introduction"]) {
    const control = intro.getByRole("button", { name, exact: true });
    await expect(control).toBeInViewport({ ratio: 1 });
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await intro.getByRole("button", { name: "Take a quick tour" }).tap();
  const dialog = page.getByRole("dialog", { name: "Welcome to the Map!" });
  await dialog.getByRole("button", { name: "Ideas", exact: true }).tap();
  await expect(dialog).toContainText("Blue lightbulbs are suggestions");
  await expect(dialog.getByRole("button", { name: "Got it" })).toBeInViewport();
  await page.screenshot({ path: info.outputPath("map-tour.png") });
  await dialog.getByRole("button", { name: "Skip all tips" }).tap();
  await expect(dialog).toHaveCount(0);
  expect(session.snapshotReads).toBe(0);
  expect(session.actions).toHaveLength(0);
});

test("profile preview updates locally without saving a partial account", async ({ page }, info) => {
  const account = await mockOnboardingAccount(page, { noProfile: true });
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto("/activities");
  await page.getByLabel("Your name", { exact: true }).fill("Maya Chen");
  await page.getByLabel("Username", { exact: true }).fill("@Maya_Sun");
  await expect(page.getByText("MC", { exact: true })).toBeVisible();
  await expect(page.getByText("@maya_sun", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("profile.png") });
  await page.getByLabel("Your name", { exact: true }).fill("A very long name ".repeat(4));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(account.actions.some(a => a.action === "onboard")).toBe(false);
});

test("a new member sees one friend action before and after closing the welcome", async ({ page }) => {
  await mockOnboardingAccount(page, { eligible: true });
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto("/activities");
  const add = page.getByRole("button", { name: "Find a friend", exact: true });
  await expect(page.getByTestId("onboarding-welcome").getByRole("button", { name: "Find a friend" })).toBeInViewport();
  await expect(add).toHaveCount(1);
  const welcome = page.getByTestId("onboarding-welcome");
  await expect(welcome.getByRole("button", { name: "Explore communities" })).toBeVisible();
  await welcome.getByRole("button", { name: "Skip", exact: true }).tap();
  await expect(page.getByTestId("home-friends-section").getByRole("button", { name: "Find a friend" })).toBeVisible();
  await expect(add).toHaveCount(1);
  await add.tap();
  await expect(page.getByLabel("Friend’s username", { exact: true })).toBeVisible();
});
