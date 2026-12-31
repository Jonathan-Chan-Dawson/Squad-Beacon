import { expect, test, type Page } from "@playwright/test";

async function openProfile(page: Page) {
  await page.goto("/auth/sign-in");
  await page.getByRole("button", { name: /Explore the demo/ }).click();
  await page.getByRole("tab", { name: "Profile", exact: true }).click();
  await expect(page.getByTestId("profile-identity")).toBeVisible();
}

test("profile uses phone-sized identity and visibility changes do not start Sonar", async ({
  page,
}) => {
  await openProfile(page);
  const identity = await page.getByTestId("profile-identity").boundingBox();
  const avatar = await page.getByTestId("profile-avatar").boundingBox();
  expect(identity!.width).toBeGreaterThanOrEqual(350);
  expect(identity!.width).toBeLessThanOrEqual(360);
  expect(avatar!.width).toBeGreaterThanOrEqual(80);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("button", { name: "Profile visibility", exact: true })
    .click();
  const form = page.getByTestId("profile-visibility-form");
  await expect(form).toBeVisible();
  await expect(
    form.getByText(/These grants control profile details only/),
  ).toBeVisible();
  await form.getByRole("button", { name: "Custom", exact: true }).click();
  await expect(
    form.getByText("Your private lists", { exact: true }),
  ).toBeVisible();
  await form.getByRole("button", { name: "Friends", exact: true }).click();
  await form
    .getByRole("button", { name: "Save profile privacy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to profile", exact: true })
    .click();
  await expect(
    page
      .getByRole("button", { name: "Profile visibility", exact: true })
      .getByText("Friends", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Location sharing", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Who can see you · Nobody", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open Widget Studio", exact: true }),
  ).toHaveCount(0);
});

test("Sonar is reached through Settings and the demo never starts device location", async ({
  page,
}) => {
  await openProfile(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("button", { name: "Location sharing", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Location sharing" });
  await expect(sheet.getByText("Demo never shares your location.")).toBeVisible();
  const audience = sheet.getByRole("button", { name: "Who can see you · Nobody" });
  await audience.click();
  await sheet.getByRole("button", { name: "Friends", exact: true }).click();
  await expect(sheet.getByRole("button", { name: "Save" })).toBeDisabled();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(audience).toBeVisible();
});

test("avatar choices preview, reset and save independently on narrow phones", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await openProfile(page);
  const edit = page.getByRole("button", { name: "Edit profile", exact: true });
  await edit.click();
  const editor = page.getByTestId("profile-editor");
  const save = editor.getByRole("button", { name: "Save profile", exact: true });
  await editor.getByRole("button", { name: "Shuffle hair and outfit" }).click();
  await expect(save).toBeEnabled();
  await editor.getByRole("button", { name: "Restore saved avatar" }).click();
  await expect(save).toBeDisabled();
  const options = editor.getByRole("radio");
  await expect(options).toHaveCount(6);
  const chosen = await options.first().getAttribute("aria-checked") === "true" ? 1 : 0;
  await options.nth(chosen).click();
  await expect(options.nth(chosen)).toBeChecked();
  await page.screenshot({ path: info.outputPath("hair.png") });
  for (const name of ["Outfit", "Skin tone"]) {
    await editor.getByRole("tab", { name, exact: true }).click();
    await options.last().click();
    await expect(options.last()).toBeChecked();
    await expect(options.last()).toBeInViewport({ ratio: 1 });
  }
  await expect(save).toBeInViewport();
  await save.click();
  await edit.click();
  await expect(options.nth(chosen)).toBeChecked();
  await editor.getByRole("tab", { name: "Skin tone" }).click();
  await expect(options.last()).toBeChecked();
});

test("the full-screen editor keeps Save reachable and confirms dirty dismissal", async ({
  page,
}) => {
  await openProfile(page);
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  const editor = page.getByTestId("profile-editor");
  await expect(editor).toBeVisible();
  const name = editor.getByRole("textbox", { name: "Name", exact: true });
  const originalName = await name.inputValue();
  await name.fill("Phone sized profile");
  await expect(page.getByTestId("profile-editor-save-bar")).toBeInViewport();
  await page.getByRole("button", { name: "Close editor", exact: true }).click();
  await expect(
    page.getByText("Discard your changes?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(name).toHaveValue("Phone sized profile");
  await page.getByRole("button", { name: "Close editor", exact: true }).click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await expect(
    page
      .getByTestId("profile-identity")
      .getByText(originalName, { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Phone sized profile");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page
      .getByTestId("profile-identity")
      .getByText("Phone sized profile", { exact: true }),
  ).toBeVisible();
});

test("settings search exposes privacy and location and all palettes apply in Light and Dark", async ({
  page,
}) => {
  await openProfile(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const search = page.getByRole("textbox", {
    name: "Search settings",
    exact: true,
  });
  await search.fill("privacy");
  await expect(
    page.getByRole("button", { name: "Profile visibility", exact: true }),
  ).toBeInViewport();
  await search.fill("location");
  await expect(
    page.getByRole("button", { name: "Sonar defaults", exact: true }),
  ).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Location permission", exact: true }),
  ).toBeInViewport();
  await search.fill("appearance");
  for (const mode of ["Light", "Dark"] as const) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem("beacon.appearance")),
      )
      .toBe(mode.toLowerCase());
    for (const palette of ["Mint", "Sunset", "Midnight", "Ocean", "Berry"]) {
      const option = page.getByRole("button", {
        name: `${palette} palette`,
        exact: true,
      });
      await option.scrollIntoViewIfNeeded();
      await option.click();
      await expect(option).toHaveAttribute("aria-pressed", "true");
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem("beacon.theme")))
        .toBe(palette);
    }
  }
  await search.fill("nonsense search with no matches");
  await expect(page.getByText(/No settings match/)).toBeVisible();
});
