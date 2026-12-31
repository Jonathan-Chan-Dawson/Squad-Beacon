import { expect, test } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";

test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce" });
for (const [width, appearance] of [
  [320, "light"],
  [390, "dark"],
] as const) {
  test(`Midnight Glass friendship to plan · ${width}`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width === 320 ? 710 : 844 });
    await mockOnboardingAccount(page, { signedOut: true });
    await page.addInitScript(
      (mode) => localStorage.setItem("beacon.appearance", mode),
      appearance,
    );
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    const capture = async (name: string) => {
      await page.waitForTimeout(420);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(name + ".png"),
        animations: "disabled",
      });
    };
    await page.goto("/auth/sign-in");
    await startDemoFromEntry(page);
    await tab("Beacons").tap();
    await expect(button("Find time")).toBeVisible();
    await capture("home");
    await button("Double Yes").tap();
    await expect(button("Pick coffee")).toBeVisible();
    await capture("double");
    await button("Choose friend").tap();
    const search = page.getByLabel("Search friends", { exact: true });
    await search.fill("Maya Chen");
    await page
      .getByRole("button", { name: /^Maya Chen @/ })
      .first()
      .tap();
    await button("Pick coffee").tap();
    await expect(
      page.getByText("You’re both up for coffee!", { exact: true }),
    ).toBeVisible();
    await capture("match");
    await button("A walk").tap();
    await button("Pick a walk").tap();
    await expect(button("Find a time")).toBeVisible();
    await expect(button("Plan together")).toHaveCount(0);
    await page.getByRole("button", { name: /Coffee · Maya Chen/ }).tap();
    await expect(button("Plan together")).toBeVisible();
    await button("Undo pick").tap();
    await button("Pick coffee").tap();
    await button("Plan together").tap();
    await expect(
      page.getByLabel("Activity title", { exact: true }),
    ).toHaveValue("Coffee break");
    await expect(
      page.getByText("Maya Chen", { exact: true }).last(),
    ).toBeVisible();
    await capture("draft");
    await expect(
      page.getByText("Private", { exact: true }).last(),
    ).toBeVisible();
    await page.goBack();
    await expect(button("Plan together")).toBeVisible();
    await page.goBack();
    await button("Find time").tap();
    await expect(page.getByText(/0 of 5 selected/)).toBeVisible();
    await button("Free now").tap();
    // The first demo friend can have fewer than five shared minutes left.
    await search.fill("@lakefront.1");
    const available = page.getByRole("checkbox", { name: /@lakefront\.1, Free/ });
    await available.tap();
    await button("Favorites").tap();
    await search.fill("no matches");
    await expect(page.getByText(/1 of 5 selected/)).toBeVisible();
    await search.fill("");
    await button("All friends").tap();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);
    await expect(button("Set my hours")).toBeVisible();
    await button("Set my hours").tap();
    await button("Save availability").tap();
    const plan = page.getByRole("button", { name: /^Plan for / });
    await expect(plan).toBeVisible();
    const slot = page.getByTestId("chosen-slot");
    await expect(slot).toBeVisible();
    const before = await slot.boundingBox();
    await page.getByRole("radio", { name: "15 min", exact: true }).tap();
    const choices = page.getByRole("radiogroup", { name: "Start" });
    await choices.getByRole("radio").last().tap();
    const after = await slot.boundingBox();
    expect(after!.x).toBeGreaterThan(before!.x);
    expect(after!.width).toBeLessThan(before!.width);
    await capture("overlap");
    await plan.tap();
    await expect(page).toHaveURL(/inviteeIds=/);
    const params = new URL(page.url()).searchParams;
    expect(Date.parse(params.get("endsAt")!) - Date.parse(params.get("startsAt")!)).toBe(15 * 60000);
    await expect(
      page.getByText("Private", { exact: true }).last(),
    ).toBeVisible();
    await expect(
      page.getByLabel("Activity title", { exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(plan).toBeVisible();
    await page.goBack();
    await expect(button("Find time")).toBeVisible();
    await tab("Map").tap();
    await expect(button("Generate ideas")).toBeVisible();
    await expect(button("Free friends")).toBeInViewport({ ratio: 0.99 });
    await page.waitForTimeout(1500);
    await capture("map");
    await tab("Squads").tap();
    await capture("squads");
    await tab("Profile").tap();
    await capture("profile");
    await button("Create").tap();
    await expect(button("Drop-in Beacon")).toBeVisible();
    await capture("create");
    await button("Drop-in Beacon").tap();
    await expect(button("Start drop-in")).toBeVisible();
    await capture("drop");
    expect(errors).toEqual([]);
  });
}
