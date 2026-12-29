import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

for (const width of [320, 390, 430]) {
  for (const appearance of ["light", "dark"]) {
    test(`chat controls at ${width}px in ${appearance}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(
        (mode) => localStorage.setItem("beacon.appearance", mode),
        appearance,
      );
      await mockOnboardingAccount(page, { signedOut: true });
      await page.goto("/auth/sign-in");
      await startDemoFromEntry(page);
      await page.getByRole("tab", { name: "Squads", exact: true }).click();
      const search = page.getByRole("textbox", {
        name: "Search conversations",
        exact: true,
      });
      await expect(search).toBeVisible();
      for (const filter of ["All", "Squads", "Friends", "Unread"]) {
        const button = page.getByRole("button", { name: filter, exact: true });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(
          (await page
            .getByTestId(`chat-filter-visual-${filter}`)
            .boundingBox())!.height,
        ).toBeLessThan(44);
      }
      const responses = page.getByRole("button", {
        name: /Responses & Invitations, \d+ pending/,
      });
      await expect(responses).toHaveCount(0);
      const decision = page.getByTestId("chat-next-decision");
      await expect(decision).toBeVisible();
      await page.screenshot({
        path: `.expo/chat-controls/squads-${width}-${appearance}.png`,
      });
      await search.fill("Jordan");
      await expect(decision).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Message Jordan Ellis", exact: true }),
      ).toBeVisible();
      await search.fill(
        "A very long search for a conversation that is not present",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      await page
        .getByRole("button", { name: "Clear search", exact: true })
        .click();
      const unread = page.getByRole("button", { name: "Unread", exact: true });
      await unread.focus();
      await page.keyboard.press("Enter");
      await expect(unread).toHaveAttribute("aria-pressed", "true");
      await expect(decision).toHaveCount(0);
      await expect(responses).toHaveCount(0);
    });
  }
}
