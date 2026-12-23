import { expect, test } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";

for (const mode of ["dark", "light"] as const) {
  test(`People and activity alignment in ${mode}`, async ({ page }, info) => {
    test.setTimeout(120000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(
      (value) => localStorage.setItem("beacon.appearance", value),
      mode,
    );
    await mockOnboardingAccount(page, { signedOut: true });
    await page.goto("/auth/sign-in");
    await startDemoFromEntry(page);
    await page.getByRole("tab", { name: "Beacons", exact: true }).click();
    const rail = page.getByTestId("friends-right-now");
    const self = rail.getByTestId("your-people-self");
    await expect(self.getByTestId("living-status-message")).toBeVisible();
    await expect(self.getByText("Edit note", { exact: true })).toHaveCount(0);
    const first = rail.getByTestId("your-people-card").first();
    await expect(first).toBeVisible();
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(async () => {
          const a = await self.boundingBox();
          const b = await first.boundingBox();
          return a && b ? Math.abs(a.height - b.height) : Infinity;
        })
        .toBeLessThan(1);
      const responses = page.getByRole("button", {
        name: /^Responses & Invitations/,
      });
      const upcoming = page.getByRole("button", {
        name: /^Open upcoming Beacon/,
      });
      const end = async (row: typeof responses) => {
        const icon = await row.locator("svg").last().boundingBox();
        expect(icon).not.toBeNull();
        return icon!.x + icon!.width / 2;
      };
      await expect
        .poll(async () =>
          Math.abs((await end(responses)) - (await end(upcoming))),
        )
        .toBeLessThanOrEqual(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath("home-" + mode + "-" + width + ".png"),
      });
    }
    await self.getByTestId("living-status-message").click();
    await expect(page.getByRole("dialog").last()).toBeVisible();
  });
}

test("a guest can switch account modes at 320 without losing their email", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/activities");
  const welcome = page.getByTestId("visitor-invitation");
  await expect(welcome).toContainText("Example Beacon");
  await welcome.getByRole("button", { name: "Sign in" }).click();
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("fixture@example.invalid");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await expect(page.getByText("Forgot password?")).toHaveCount(0);
  await expect(email).toHaveValue("fixture@example.invalid");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Forgot password?").click();
  await expect(
    page.getByRole("button", { name: "Send reset link" }),
  ).toBeVisible();
  await expect(email).toHaveValue("fixture@example.invalid");
});

test("idea edits can be recovered after another roll", async ({
  page,
}, info) => {
  await mockOnboardingAccount(page);
  await page.goto("/spontaneity");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Edit idea").click();
  await page.getByLabel("Quest title", { exact: true }).fill("Saved walk");
  await button("Mood and activity filters").click();
  await button("Chill").click();
  await button("Apply filters").click();
  await expect(page.getByLabel("Quest title", { exact: true })).toHaveValue(
    "Saved walk",
  );
  await button("Try another").click();
  await button("Replace and roll").click();
  await button("Undo").click();
  await expect(page.getByLabel("Quest title", { exact: true })).toHaveValue(
    "Saved walk",
  );
  await button("Done editing").click();
  await button("Idea options").click();
  await expect(button("Open in Detour")).toBeVisible();
  await expect(button("Share idea")).toBeVisible();
  await page.screenshot({ path: info.outputPath("idea-options.png") });
});
