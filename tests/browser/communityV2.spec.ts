import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ viewport: { width: 320, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.addInitScript(() => localStorage.setItem("beacon.appearance", "dark"));
});

test("community draft keeps its name through group and access changes", async ({ page }, info) => {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByRole("tab", { name: "Squads", exact: true }).tap();
  await button("Communities").tap();
  await expect(page.getByRole("heading", { name: "Your Communities" })).toBeVisible();
  for (const group of ["The training crew", "Neighborhood Studio", "Lakefront Collective"]) {
    await expect(button(group)).toBeInViewport();
  }
  await page.screenshot({ path: info.outputPath("communities.png") });
  await button("Create community").tap();
  await page.getByRole("dialog").getByRole("button", { name: "Create Organization", exact: true }).tap();
  const name = page.getByRole("textbox", { name: "Organization name", exact: true });
  await name.fill("The Saturday morning walking group");
  await button("Group Squads").tap();
  await expect(page.getByRole("checkbox", { name: "Select Squad The training crew" })).toBeVisible();
  await button("Start an Organization").tap();
  await expect(name).toHaveValue("The Saturday morning walking group");
  await page.screenshot({ path: info.outputPath("draft.png") });
  await button("Access and joining settings").tap();
  const request = button("Join mode: Request to join");
  await request.scrollIntoViewIfNeeded();
  await expect(request).toBeInViewport({ ratio: 0.95 });
  await request.tap();
  await expect(request).toHaveAttribute("aria-selected", "true");
  await button("Access and joining settings").tap();
  await expect(button("Access and joining settings")).toContainText("Request to join");
  await expect(name).toHaveValue("The Saturday morning walking group");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("public community preview supports a request without disclosing the roster", async ({ page }, info) => {
  await page.goto("/space/space-park-care");
  await startDemoFromEntry(page);
  const profile = page.getByTestId("community-public-profile");
  await expect(profile).toContainText("Park Care Crew");
  await expect(profile.getByRole("button", { name: "Members", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Organization settings", exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("public.png") });
  const request = profile.getByRole("button", { name: "Request to Join Organization Park Care Crew", exact: true });
  await request.tap();
  await profile.getByRole("button", { name: "Cancel request Organization Park Care Crew", exact: true }).tap();
  await expect(request).toBeVisible();
});
