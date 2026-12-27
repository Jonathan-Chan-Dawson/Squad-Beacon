import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test.use({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce" });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function openWithTier(page: Page, tool: string, tier: "Plus" | "Pro") {
  await button(page, tool).click();
  await button(page, "Explore BEACON+ benefits").click();
  await button(page, `Demo tier: ${tier}`).click();
  await page.goBack();
  await expect(button(page, "Save settings")).toBeVisible();
}

test("Plus preserves team names while typing, validates points and restores a saved preset", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/activity/demo-tools?tab=activity");
  await startDemoFromEntry(page);
  await button(page, "Advanced options").click();
  await button(page, "Expand Tools options").click();
  await button(page, "Teams / Scoreboard: On").click();
  await button(page, "Save beacon settings").click();
  await page.getByRole("tab", { name: "Teams & scores", exact: true }).click();
  const tool = "Team & scoring presets";
  await openWithTier(page, tool, "Plus");
  const names = page.getByLabel("Team names · one per line", { exact: true });
  await names.fill("The Red Team");
  await names.press("Enter");
  await expect(names).toHaveValue("The Red Team\n");
  await names.pressSequentially("The Blue Team");
  await expect(names).toHaveValue("The Red Team\nThe Blue Team");
  await button(page, "Add scoring rule").click();
  await page.getByLabel("Scoring rule 2", { exact: true }).fill("Goal");
  const points = page.getByLabel("Points 2", { exact: true });
  await points.fill("0");
  await button(page, "Save settings").click();
  await expect(page.getByRole("alert")).toContainText("points for Goal");
  await points.fill("3");
  await expect(page.getByRole("switch", { name: "Rotate teams" })).toHaveCount(
    0,
  );
  await button(page, "Save as a personal preset").click();
  await page.getByLabel("Preset name", { exact: true }).fill("League weekend");
  await button(page, "Save personal preset").click();
  await button(page, "Saved presets").click();
  const search = page.getByLabel("Find a saved preset", { exact: true });
  await search.fill("No matching weekend");
  await expect(page.getByText(/No matching presets/)).toBeVisible();
  await search.fill("League");
  await names.fill("Draft");
  await button(page, "League weekend").click();
  await expect(names).toHaveValue("The Red Team\nThe Blue Team");
  await button(page, "Save settings").click();
  await expect(button(page, "Create teams from saved names")).toBeVisible();
  await button(page, tool).click();
  await expect(points).toHaveValue("3");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Pro tool layout replaces a manual order and reset can be cancelled", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/activity/demo-tools?tab=activity");
  await startDemoFromEntry(page);
  await openWithTier(page, "Appearance & layout", "Pro");
  await button(page, "First tool").click();
  await page
    .getByRole("radio", { name: "Lead with: Scratchboard", exact: true })
    .click();
  await button(page, "Session").click();
  await button(page, "Save settings").click();
  await expect(
    page.getByTestId("beacon-tool-picker").getByRole("tab").first(),
  ).toHaveAccessibleName("Timer");
  await button(page, "Appearance & layout").click();
  await button(page, "Reset to standard").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(button(page, "Session")).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
