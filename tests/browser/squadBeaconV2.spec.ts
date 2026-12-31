import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce" });

for (const [width, appearance] of [[320, "light"], [390, "dark"]] as const) {
  test(`V2 phone journey at ${width}px in ${appearance}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width, height: 844 });
    await mockOnboardingAccount(page, { signedOut: true });
    await page.addInitScript(mode => localStorage.setItem("beacon.appearance", mode), appearance);
    await page.goto("/auth/sign-in");
    await startDemoFromEntry(page);
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const capture = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    };

    await tab("Beacons").tap();
    const people = page.getByTestId("friends-right-now");
    await expect(people.getByTestId("your-people-card").first()).toBeInViewport({ ratio: 0.98 });
    await expect(page.getByTestId("up-next").or(page.getByTestId("home-priority")).first()).toBeVisible();
    await capture("beacons");
    await button("People options").tap();
    await button("Plan with friends").tap();
    const friends = people.getByRole("checkbox");
    await friends.first().tap();
    await friends.nth(1).tap();
    await expect(people.getByTestId("availability-comparison")).toBeVisible();
    await expect(people.getByTestId("people-planning-actions")).toContainText("2 selected");
    await capture("availability");
    await people.getByRole("button", { name: "Clear selection", exact: true }).tap();
    await button("Cancel planning").tap();
    await button("Find time").tap();
    await button("Start a time poll").tap();
    await expect(page).toHaveURL(/planning\/create\?.*kind=time/);
    await page.goBack();
    await page.goBack();

    await tab("Squads").tap();
    const decision = page.getByTestId("chat-next-decision");
    await expect(decision).toBeVisible();
    await capture("squads");
    await decision.tap();
    await expect(page).toHaveURL(/\/(responses\?threadId=|council\/)/);
    await page.goBack();
    await tab("Profile").tap();
    await expect(page.getByTestId("profile-memories")).toBeVisible();
    await button("See all memories").tap();
    await expect(page.getByRole("dialog", { name: "Beacon Memories" })).toBeVisible();
    await page.keyboard.press("Escape");
    await button("Create").tap();
    await expect(button("New Beacon")).toBeVisible();
    await capture("create");
    await button("New Beacon").tap();
    await expect(page).toHaveURL(/editor=yes/);
    expect(errors).toEqual([]);
  });
}
