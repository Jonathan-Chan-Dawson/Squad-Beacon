import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test("Beacon bulk invitations stay in the draft until confirmed", { tag: "@release" }, async ({ page }) => {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "+ Create Blank Beacon", exact: true }).click();
  const addFriends = page.getByRole("button", { name: "Add friends", exact: true });
  await addFriends.click();
  const picker = page.getByRole("dialog", { name: "Invite friends", exact: true });
  await picker.getByRole("textbox", { name: "Search friends", exact: true }).fill("Jordan");
  await picker.getByRole("button", { name: "Select all matching (1)", exact: true }).click();
  const jordan = picker.getByRole("checkbox", { name: "Select Jordan Ellis", exact: true });
  await expect(jordan).toBeChecked();
  await picker.getByRole("button", { name: "Deselect all here", exact: true }).click();
  await expect(jordan).not.toBeChecked();
  await picker.getByRole("button", { name: "Select all matching (1)", exact: true }).click();
  await picker.getByRole("button", { name: "Cancel", exact: true }).click();
  await addFriends.click();
  await picker.getByRole("textbox", { name: "Search friends", exact: true }).fill("Jordan");
  await expect(jordan).not.toBeChecked();
  await picker.getByRole("button", { name: "Select all matching (1)", exact: true }).click();
  await picker.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit invited friends", exact: true })).toBeVisible();
});

async function blank(page: Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page
    .getByRole("button", { name: "+ Create Blank Beacon", exact: true })
    .click();
}

test("full-screen invitations allow more than 20, inline list management, and keyboard focus", async ({
  page,
}) => {
  const inviteeIds = Array.from(
    { length: 20 },
    (_, index) => `unavailable-${index}`,
  );
  await page.goto(
    `/create?${new URLSearchParams({ editor: "yes", inviteeIds: JSON.stringify(inviteeIds) })}`,
  );
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ }).click();
  const modal = page.getByRole("dialog", { name: "Invite friends", exact: true });
  await modal
    .getByLabel("Search friends", { exact: true })
    .fill("Jordan");
  await modal
    .getByRole("checkbox", { name: "Select Jordan Ellis", exact: true })
    .click();
  await expect(
    modal.getByRole("checkbox", { name: "Select Jordan Ellis", exact: true }),
  ).toBeChecked();
  await expect(modal.getByRole("button", { name: "Selected · 21", exact: true })).toBeVisible();
  await modal
    .getByRole("button", { name: "Clear selection", exact: true })
    .click();
  await modal.getByRole("button", { name: "Filter", exact: true }).click();
  await modal
    .getByRole("button", { name: "Private Lists", exact: true })
    .click();
  await modal.getByRole("button", { name: "Favorites", exact: true }).click();
  await modal
    .getByRole("button", { name: "Manage Private Lists", exact: true })
    .click();
  const lists = modal.getByTestId("private-lists-inline");
  await expect(lists).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await lists
    .getByRole("button", { name: "Back to people", exact: true })
    .click();
  await expect(lists).toHaveCount(0);
  await modal.getByLabel("Search friends", { exact: true }).focus();
  for (let index = 0; index < 12; index++) {
    await page.keyboard.press("Tab");
    expect(
      await modal.evaluate((node) =>
        node.contains(document.activeElement)
          ? "inside"
          : document.activeElement?.outerHTML,
      ),
    ).toBe("inside");
  }
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ }),
  ).toBeFocused();
});

test("inline audiences and communities keep distinct values and one expansion", async ({
  page,
}) => {
  await blank(page);
  const visibility = page.getByRole("button", {
    name: "Visibility",
    exact: true,
  });
  const community = page.getByRole("button", {
    name: /^Community, /,
  });
  const joining = page.getByRole("button", {
    name: "Joining",
    exact: true,
  });
  await visibility.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByLabel("Search audiences", { exact: true })
    .fill("Private List");
  const list = page.getByRole("radio", { name: / · Private List$/ }).first();
  const label = (await list.getAttribute("aria-label"))!.replace(
    " · Private List",
    "",
  );
  await list.click();
  await expect(visibility).toHaveAttribute("aria-expanded", "false");
  await expect(visibility).toContainText(label);
  await expect(
    page.getByText("Invitations are sent when you create the Beacon.", { exact: true }),
  ).toBeVisible();
  await community.click();
  await page
    .getByLabel("Search communities", { exact: true })
    .fill("Auburn Hoops");
  await page.getByRole("radio", { name: "Auburn Hoops", exact: true }).click();
  await expect(community).toContainText("Auburn Hoops");
  await expect(visibility).toContainText(label);
  await visibility.click();
  await community.click();
  const picker = page.getByRole("dialog", { name: "Choose a community" });
  await picker.getByRole("button", { name: "Close picker", exact: true }).click();
  await expect(picker).toHaveCount(0);
  await expect(visibility).toHaveAttribute("aria-expanded", "false");
  await joining.click();
  await page.getByRole("radio", { name: "Host Approval", exact: true }).click();
  await page.getByRole("button", { name: "Set maximum", exact: true }).click();
  await page.getByLabel("Maximum spots (2–500)", { exact: true }).fill("501");
  await joining.click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Capacity validation");
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/meet");
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  await expect(joining).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByLabel("Maximum spots (2–500)", { exact: true }),
  ).toBeFocused();
  await community.click();
  await page
    .getByRole("button", { name: "Clear community", exact: true })
    .click();
  await expect(community).toContainText("None");
  await expect(visibility).toContainText(label);
});

for (const width of [320, 375, 430, 1024]) {
  for (const theme of ["dark", "light"]) {
    test(`focused mobile polish ${width}px ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(
        (mode) => localStorage.setItem("beacon.appearance", mode),
        theme,
      );
      await blank(page);
      await page
        .getByLabel("Activity title", { exact: true })
        .fill("An activity with a long title for our friends");
      await page.screenshot({
        path: `.expo/creation-mobile/editor-${width}-${theme}.png`,
      });
      await page
        .getByRole("button", { name: "Customize appearance", exact: true })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Customize appearance", exact: true }),
      ).toBeVisible();
      const appearance = page.getByRole("dialog", { name: "Customize appearance", exact: true });
      await expect(appearance.getByText("Card background · Preview only")).toBeVisible();
      const preview = appearance.getByText("Beacon card preview", { exact: true }).locator("..");
      for (const category of ["Fitness", "Study", "Gaming", "Creative", "Other", "Social"]) {
        await appearance.getByRole("button", { name: category, exact: true }).click();
        await expect(preview.getByText(category, { exact: true })).toBeVisible();
      }
      for (const style of ["Gradient", "Waves", "Minimal", "Orbit", "Stipple", "Constellation"]) {
        const option = appearance.getByRole("button", { name: `Card background: ${style}`, exact: true });
        await option.click();
        await expect(option).toHaveAttribute("aria-selected", "true");
      }
      await page
        .getByRole("dialog", { name: "Customize appearance", exact: true })
        .getByRole("button", { name: "Done", exact: true })
        .click();
      await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
        "An activity with a long title for our friends",
      );
      await page.getByLabel("Meeting place", { exact: true }).fill("Chicago");
      await page.getByRole("radio", { name: "Online", exact: true }).click();
      await page
        .getByLabel("HTTPS meeting link", { exact: true })
        .fill("https://example.com/meeting");
      await page.getByRole("radio", { name: "In person", exact: true }).click();
      await expect(
        page.getByLabel("Meeting place", { exact: true }),
      ).toHaveValue("Chicago");
      await page.getByRole("radio", { name: "Online", exact: true }).click();
      await expect(
        page.getByLabel("HTTPS meeting link", { exact: true }),
      ).toHaveValue("https://example.com/meeting");
      const visibility = page.getByRole("button", {
        name: "Visibility",
        exact: true,
      });
      await visibility.click();
      await page.screenshot({
        path: `.expo/creation-mobile/visibility-${width}-${theme}.png`,
      });
      await page
        .getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ })
        .click();
      const modal = page.getByRole("dialog", {
        name: "Invite friends",
        exact: true,
      });
      await expect(modal).toBeInViewport();
      expect((await modal.boundingBox())!.height).toBeLessThan(844);
      expect((await modal.boundingBox())!.width).toBeLessThanOrEqual(Math.min(width - 12, 400));
      await modal
        .getByLabel("Search friends", { exact: true })
        .fill("Jordan");
      await modal
        .getByRole("checkbox", { name: "Select Jordan Ellis", exact: true })
        .click();
      await page.screenshot({
        path: `.expo/creation-mobile/invitations-${width}-${theme}.png`,
      });
      await modal.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(
        page.getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ }),
      ).toBeFocused();
      await expect(visibility).toHaveAttribute("aria-expanded", "true");
      await expect(
        page.getByText("Invitations are sent when you create the Beacon.", { exact: true }),
      ).toBeVisible();
      await visibility.click();
      await page
        .getByRole("button", { name: /^Community, / })
        .click();
      await page
        .getByLabel("Search communities", { exact: true })
        .fill("Auburn Hoops");
      await page.screenshot({ path: `.expo/creation-mobile/community-${width}-${theme}.png` });
      await page
        .getByRole("radio", { name: "Auburn Hoops", exact: true })
        .click();
      await page.screenshot({
        path: `.expo/creation-mobile/selected-${width}-${theme}.png`,
      });
      await expect(
        page.getByLabel("Activity title", { exact: true }),
      ).toHaveValue("An activity with a long title for our friends");
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      await expect(
        page.getByRole("dialog", { name: "Review your Beacon", exact: true }),
      ).toBeVisible();
      await page.screenshot({
        path: `.expo/creation-mobile/preview-${width}-${theme}.png`,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBeTruthy();
    });
  }
}

test("Custom Beacon symbols keep their color and use the shared Map artwork", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await blank(page);
  const open = page.getByRole("button", { name: "Customize appearance", exact: true });
  await open.click();
  const appearance = page.getByRole("dialog", { name: "Customize appearance" });
  await appearance.getByRole("button", { name: "Choose an icon" }).click();
  await appearance.getByRole("textbox", { name: "Search icons" }).fill("pizza");
  await appearance.getByRole("button", { name: "Choose Pizza symbol" }).click();
  await appearance.getByRole("button", { name: "Icon color: Violet" }).click();
  await page.screenshot({ path: info.outputPath("symbol-picker.png") });
  await appearance.getByRole("button", { name: "Use icon" }).click();
  const preview = appearance.getByLabel("Map pin preview").locator("img");
  await expect(preview).toHaveCount(1, { timeout: 12000 });
  await expect(appearance.getByRole("button", { name: "Show custom icon in public discovery" })).toBeVisible();
  const pixels = await preview.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 96, 96);
    const data = ctx.getImageData(0, 0, 96, 96).data;
    let ink = 0, violet = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 200 && data[i+1] > 200 && data[i+2] > 200) ink++;
      if (data[i+2] > data[i] + 40 && data[i] > data[i+1] + 20) violet++;
    }
    return { ink, violet };
  });
  expect(pixels.ink).toBeGreaterThan(100);
  expect(pixels.violet).toBeGreaterThan(3000);
  await appearance.getByRole("button", { name: "Done", exact: true }).click();
  await expect(open.locator("img")).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("custom-beacon.png") });
  await open.click();
  await appearance.getByRole("button", { name: "Category default", exact: true }).click();
  await expect(preview).toHaveCount(0);
});
