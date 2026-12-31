import { expect, test } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";

for (const mode of ["light", "dark"]) {
  test(`Your People header in ${mode}`, async ({ page }, info) => {
    test.setTimeout(120000);
    await page.addInitScript(theme => localStorage.setItem("beacon.appearance", theme), mode);
    await mockOnboardingAccount(page, { signedOut: true });
    await page.goto("/auth/sign-in");
    await startDemoFromEntry(page);
    await page.getByRole("tab", { name: "Beacons", exact: true }).click();
    const section = page.getByTestId("friends-right-now");
    const heading = section.getByText("Your People", { exact: true });
    const button = (name: string | RegExp) => section.getByRole("button", { name, exact: true });
    await expect(heading).toBeVisible({ timeout: 30000 });
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 900 });
      await heading.scrollIntoViewIfNeeded();
      const title = (await heading.boundingBox())!;
      await expect(section.getByText("All friends", { exact: true })).toBeVisible();
      await expect(section.getByText("View", { exact: true })).toBeVisible();
      for (const name of [/^See all/, "People options", "Find time"]) {
        const box = (await button(name).boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        if (width >= 375) {
          expect(Math.abs(box.y + box.height / 2 - title.y - title.height / 2)).toBeLessThan(2);
        }
      }
      await section.screenshot({ path: info.outputPath(`people-${mode}-${width}.png`) });
      await button("People options").click();
      for (const name of ["Plan with friends", "Horizontal cards", "Vertical list"]) {
        const box = (await button(name).boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      await button("People options").click();
    }
    await button("People options").click();
    await button("Vertical list").click();
    await expect(section.getByTestId("your-people-list")).toBeVisible();
    await button("Horizontal cards").click();
    await button("Plan with friends").click();
    await button("Cancel planning").click();
    await button(/^See all/).click();
    await expect(page).toHaveURL(/\/friends$/);
  });
}
