import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ viewport: { width: 320, height: 680 }, reducedMotion: "reduce" });

for (const [path, name, menu] of [
  ["/messages/maya", "Maya Chen", "Add to chat"],
  ["/squad-chat/boxing", "The training crew", "Add to Squad chat"],
] as const) {
  test(`mobile chat keeps ${name} readable and actions reachable`, async ({ page }) => {
    await mockOnboardingAccount(page, { signedOut: true });
    await page.goto(path);
    await startDemoFromEntry(page);
    const title = page.getByText(name, { exact: true }).filter({ visible: true }).first();
    await expect(title).toBeVisible();
    expect(await title.evaluate((node) =>
      node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1
    )).toBe(true);
    await page.getByRole("button", { name: "Add to chat", exact: true }).click();
    await expect(page.getByText(menu, { exact: true })).toBeVisible();
    for (const label of ["Ping", "Create Beacon", "Plan"]) {
      const action = page.getByRole("button", { name: label, exact: true });
      await expect(action).toBeInViewport({ ratio: 1 });
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("planning management opens a decision from its row", async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/councils");
  await startDemoFromEntry(page);
  const decision = page.getByRole("button", { name: /, (Manage|View) decision$/ }).first();
  await expect(decision).toBeVisible();
  await expect(page.locator("body")).not.toContainText("\uFFFD");
  await decision.click();
  await expect(page).toHaveURL(/\/council\/[^?]+\?mode=manage/);
});
