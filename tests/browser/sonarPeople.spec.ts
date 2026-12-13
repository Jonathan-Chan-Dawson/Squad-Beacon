import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test("private lists support bulk selection in Sonar and whole-list audiences in Pings", { tag: "@release" }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/profile");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: /^Location sharing,/ }).first().click();
  const sonar = page.getByRole("dialog", { name: "Location sharing", exact: true });
  await sonar.getByRole("button",{name:/Who can see you/}).click();
  await sonar.getByRole("button",{name:"Selected friends",exact:true}).click();
  const button = (name: string) => sonar.getByRole("button", { name, exact: true });
  await button("Private Lists").click();
  await button("Manage Private Lists").click();
  await button("Create List").click();
  await sonar.getByRole("textbox", { name: "List name", exact: true }).fill("Trail Crew");
  await button("Create").click();
  await button("Manage Trail Crew").click();
  await button("Add Jordan Ellis").click();
  await expect(button("Remove Jordan Ellis")).toBeVisible();
  await button("Back to lists").click();
  await button("Back to people").click();
  await button("Filter friends in Trail Crew").click();
  await expect(button("Selected · 0")).toBeVisible();
  await button("Select all matching (1)").click();
  await expect(button("Selected · 1")).toBeVisible();
  await button("Undo select all").click();
  await expect(button("Selected · 0")).toBeVisible();
  await button("Select all matching (1)").click();
  await button("Deselect all here").click();
  await expect(button("Selected · 0")).toBeVisible();
  await button("Cancel").click();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "Ping", exact: true }).click();
  await page.getByRole("button", { name: "Who can respond? · Friends", exact: true }).click();
  const list = page.getByRole("radio", { name: "Trail Crew · Private List", exact: true });
  await expect(list).toContainText("Everyone in this private list");
  await list.click();
  await expect(page.getByRole("button", { name: "Who can respond? · Trail Crew", exact: true })).toBeVisible();
});

for (const width of [320, 430]) {
  for (const appearance of ["light", "dark"]) {
    test(`Sonar people filters retain individual selections at ${width}px in ${appearance}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(
        ({ appearance }) => {
          localStorage.setItem("beacon.theme", "Mint");
          localStorage.setItem("beacon.appearance", appearance);
        },
        { appearance },
      );
      await page.goto("/auth/sign-in");
      await startDemoFromEntry(page);
      await page.getByRole("tab", { name: "Profile", exact: true }).click();
      await page
        .getByRole("button", { name: "Open Sonar", exact: true })
        .click();
      const sheet = page.getByRole("dialog", {
        name: "Share location with",
        exact: true,
      });
      const search = sheet.getByRole("textbox", {
        name: "Search friends",
        exact: true,
      });
      await search.fill("Jordan Ellis");
      const first = sheet.getByRole("checkbox", {
        name: "Share location with Jordan Ellis",
        exact: true,
      });
      await first.focus();
      await page.keyboard.press("Space");
      await expect(first).toBeChecked();
      await page.keyboard.press("Enter");
      await expect(first).not.toBeChecked();
      await page.keyboard.press("Space");
      await expect(first).toBeChecked();
      expect((await first.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await search.fill("Casey Nguyen");
      await sheet
        .getByRole("button", { name: "Select all matching (1)", exact: true })
        .click();
      await sheet.getByRole("button", { name: "Undo select all", exact: true }).click();
      await expect(sheet.getByRole("button", { name: "Selected · 1", exact: true })).toBeVisible();
      await sheet.getByRole("button", { name: "Select all matching (1)", exact: true }).click();
      await sheet
        .getByRole("button", { name: "Selected · 2", exact: true })
        .click();
      await expect(sheet.getByRole("checkbox")).toHaveCount(2);
      await sheet.getByRole("button", { name: "Filter", exact: true }).click();
      for (const category of [
        "Favorites",
        "Private Lists",
        "Squads",
        "Organizations",
        "Networks",
      ]) {
        const filter = sheet.getByRole("button", {
          name: category,
          exact: true,
        });
        if (!(await filter.count())) continue;
        await filter.click();
        const group = sheet
          .getByRole("button", { name: /^Filter friends in / })
          .first();
        if (await group.count()) {
          await group.click();
          await expect(group).toHaveAttribute("aria-expanded", "true");
          await group.click();
          await expect(group).toHaveAttribute("aria-expanded", "false");
        }
        await expect(
          sheet.getByRole("button", { name: "Selected · 2", exact: true }),
        ).toBeVisible();
      }
      await sheet
        .getByRole("button", { name: "Selected · 2", exact: true })
        .click();
      await expect(sheet.getByRole("checkbox")).toHaveCount(2);
      await sheet
        .getByRole("button", { name: /^Review Sharing.*2 people$/ })
        .click();
      const review = page.getByRole("dialog", {
        name: "Ready to share?",
        exact: true,
      });
      await expect(review.getByRole("button", { name: "Edit recipients" })).toContainText("2 friends");
      await expect(review.getByText(/^Share until /)).toBeVisible();
      await review
        .getByRole("button", { name: "30 minutes", exact: true })
        .click();
      const start = review.getByRole("button", {
        name: "Start Sonar · 2 people",
        exact: true,
      });
      await expect(start).toBeInViewport();
      expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `.expo/sonar/people-${width}-${appearance}.png`,
      });
      await start.click();
      await expect(review.getByRole("alert")).toContainText(
        "demo never shares",
      );
      await review.getByRole("button", { name: "Close", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Open Sonar", exact: true }),
      ).toBeVisible();
    });
  }
}
