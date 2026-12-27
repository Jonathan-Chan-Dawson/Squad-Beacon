import { startDemoFromEntry } from "./demoEntry";
import { expect, test } from "@playwright/test";
import { premiumFeatures } from "../../src/shared/premiumFeatures";

for (const appearance of ["light", "dark"]) {
  test(`Premium tiers and demo controls preserve shared session state · ${appearance}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.addInitScript(
      (mode) => localStorage.setItem("beacon.appearance", mode),
      appearance,
    );
    await page.goto("/settings");
    await startDemoFromEntry(page);
    await page.getByRole("button", { name: "Premium", exact: true }).click();
    await expect(page).toHaveURL(/settings\/premium/);
    await expect(
      page.getByTestId("premium-usage-Beacon templates"),
    ).toContainText("/ 10");
    await page.screenshot({
      path: `.expo/premium-overview-${appearance}.png`,
      animations: "disabled",
    });
    for (const [tier, quota] of [
      ["Plus", "50"],
      ["Pro", "Unlimited"],
      ["Free", "10"],
    ]) {
      await page
        .getByRole("button", { name: `Demo tier: ${tier}`, exact: true })
        .click();
      await expect(
        page.getByTestId("premium-usage-Beacon templates"),
      ).toContainText(`/ ${quota}`);
      await expect(
        page.getByRole("button", { name: `Demo tier: ${tier}`, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
    }
    await expect(
      page.getByRole("button", { name: /Subscribe|Buy now/i }),
    ).toHaveCount(0);
    const comparison = page.getByTestId("premium-comparison");
    await expect(comparison).toBeVisible();
    await expect(page.getByTestId("premium-price-plus")).toHaveText("$4.99");
    await expect(page.getByTestId("premium-price-pro")).toHaveText("$9.99");
    await expect(
      comparison.getByText(
        "Monthly price preview · Purchases aren’t available yet.",
      ),
    ).toBeVisible();
    await expect(comparison.getByText("Free", { exact: true })).toBeVisible();
    await expect(comparison.getByText("Plus", { exact: true })).toBeVisible();
    await expect(comparison.getByText("Pro", { exact: true })).toBeVisible();
    await expect(
      page.getByTestId("premium-benefit-Personal Beacon templates"),
    ).toContainText("50");
    await expect(
      page.getByTestId("premium-benefit-Multi-Beacon repeats"),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await comparison
      .getByText("Plus", { exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `.expo/premium-${appearance}.png`,
      fullPage: true,
    });
    if (appearance === "light") {
      await page.setViewportSize({ width: 1200, height: 900 });
      await page.screenshot({
        path: ".expo/premium-desktop.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 320, height: 900 });
    }
    const groups = comparison.getByRole("button");
    await expect(groups).toHaveCount(9);
    for (const group of await groups.all()) {
      await group.click();
      await expect(group).toHaveAttribute("aria-expanded", "true");
    }
    for (const [key, feature] of Object.entries(premiumFeatures)) {
      await expect(comparison.getByTestId(`benefit-${key}`)).toContainText(
        feature.label,
      );
    }
    await groups.first().scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `.expo/launch-review/benefits-${appearance}.png`,
    });
    await page.goBack();
    await page
      .getByRole("button", { name: "Demo Controls", exact: true })
      .click();
    const sheet = page.getByRole("dialog");
    await sheet
      .getByRole("button", { name: "Demo tier: Plus", exact: true })
      .click();
    await sheet.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Premium", exact: true }).click();
    await expect(
      page.getByTestId("premium-usage-Beacon templates"),
    ).toContainText("/ 50");
    await page.goBack();
    await page.getByRole("button", { name: "Leave demo", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Leave demo", exact: true })
      .click();
    await startDemoFromEntry(page);
    await expect(page).toHaveURL(/\/settings\/?$/);
    await page.getByRole("button", { name: "Premium", exact: true }).click();
    await expect(
      page.getByTestId("premium-usage-Beacon templates"),
    ).toContainText("/ 10");
  });
}

test("template editor survives Premium navigation and quotas explain the upgrade", async ({
  page,
}) => {
  await page.goto("/create?saveTemplate=yes");
  await startDemoFromEntry(page);
  // Start from the existing creation launcher to retain its normal draft handoff.
  const blank = page.getByRole("button", {
    name: "New Beacon",
    exact: true,
  });
  if (await blank.isVisible()) await blank.click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Premium round trip");
  await page
    .getByLabel("Template name", { exact: true })
    .fill("My reusable Beacon");
  await page
    .getByRole("button", { name: "Template limits · Premium", exact: true })
    .click();
  await expect(page).toHaveURL(/settings\/premium/);
  await page
    .getByRole("button", { name: "Demo tier: Plus", exact: true })
    .click();
  await page.goBack();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Premium round trip",
  );
  await expect(page.getByLabel("Template name", { exact: true })).toHaveValue(
    "My reusable Beacon",
  );
  await expect(
    page.getByText(/personal Beacon templates · BEACON\+/),
  ).toBeVisible();
});

test("Free template quota explains limits and Plus unlocks a new save without losing content", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "New Beacon", exact: true }).click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("A saved favorite");
  const openSave = async () => {
    await page
      .getByRole("button", { name: "More creation actions", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Save as template", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Save as template" }),
    ).toBeVisible();
  };
  await openSave();
  await page.getByLabel("Template name", { exact: true }).fill("My favorite");
  const usage = page.getByText(/\d+\/10 personal Beacon templates/);
  const initial = Number((await usage.innerText()).match(/(\d+)\/10/)![1]);
  for (let used = initial; used < 10; used++) {
    await page
      .getByRole("button", { name: "Save as template", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Save as template" }),
    ).toHaveCount(0);
    await openSave();
    await expect(usage).toContainText(`${used + 1}/10`);
  }
  await page
    .getByRole("button", { name: "Save as template", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "10/10 personal Beacon templates saved",
  );
  await page
    .getByRole("button", { name: "Template limits · Premium", exact: true })
    .click();
  await expect(
    page.getByTestId("premium-usage-Beacon templates"),
  ).toContainText("10 / 10");
  await expect(page.getByRole("dialog", { name: "Save as template" })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Demo tier: Plus", exact: true })
    .click();
  await page.goBack();
  // Restored drafts deliberately reopen optional sections collapsed.
  const templateName = page.getByLabel("Template name", { exact: true });
  if (!(await templateName.isVisible())) await openSave();
  await expect(templateName).toHaveValue("My favorite");
  await page
    .getByRole("button", { name: "Save as template", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Save as template" }),
  ).toHaveCount(0);
  await openSave();
  await expect(
    page.getByText(/11\/50 personal Beacon templates/),
  ).toBeVisible();
});
