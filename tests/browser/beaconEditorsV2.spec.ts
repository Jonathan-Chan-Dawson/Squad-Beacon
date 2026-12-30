import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 710 }, reducedMotion: "reduce" });

test("Vote and Draw keep the co-organizer directory optional and searchable on a small phone", async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/planning/create");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (const tab of ["Vote", "Draw"]) {
    await page.getByRole("tab", { name: tab, exact: true }).tap();
    const choices = page.getByLabel("Activity option", { exact: true });
    await choices.first().fill("Coffee and a walk");
    const search = page.getByRole("textbox", { name: "Co-organizers · Optional", exact: true });
    await expect(search).toHaveCount(0);
    await button("More options").tap();
    await expect(button("Show more people")).toBeVisible();
    await search.fill("Amara Alvarez");
    const person = button("Amara Alvarez, @lakefront.0");
    await expect(person.getByText("@lakefront.0", { exact: true })).toBeVisible();
    // Vote and Draw share the same draft. Select in Vote, then remove in Draw.
    const selected = tab === "Vote";
    await expect(person).toHaveAttribute("aria-pressed", String(!selected));
    await person.tap();
    await expect(person).toHaveAttribute("aria-pressed", String(selected));
    await button("More options").tap();
    await expect(search).toHaveCount(0);
    await expect(choices.first()).toHaveValue("Coffee and a walk");
    await button("More options").tap();
    await search.fill("@lakefront.0");
    await expect(person).toHaveAttribute("aria-pressed", String(selected));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await button("More options").tap();
  }
});
