import { devices, expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

for (const [width, height, device] of [
  [320, 568, "iPhone SE"],
  [390, 844, "iPhone 13"],
  [430, 932, "iPhone 14 Pro Max"],
  [412, 915, "Pixel 7"],
] as const) {
  test.describe(device, () => {
    test.use({ userAgent: devices[device].userAgent });
    for (const appearance of ["dark", "light"]) {
      test(`bottom navigation fits ${width}px in ${appearance}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(
          (mode) => localStorage.setItem("beacon.appearance", mode),
          appearance,
        );
        await page.goto("/auth/sign-in");
        await startDemoFromEntry(page);
        const map = page.getByRole("tab", { name: "Map", exact: true });
        const beacons = page.getByRole("tab", { name: "Beacons", exact: true });
        const squads = page.getByRole("tab", { name: "Squads", exact: true });
        const profile = page.getByRole("tab", { name: "Profile", exact: true });
        const create = page.getByRole("button", {
          name: "Create",
          exact: true,
        });
        await map.click();
        await expect(map).toHaveAttribute("aria-selected", "true");
        const dock = page.getByTestId("tab-dock");
        await expect(dock).toBeVisible();
        const glass = page.getByTestId("tab-glass");
        // Chromium can blur on both mobile layouts. Native Android uses a separate target.
        await expect(glass).toHaveCSS("backdrop-filter", /blur/);
        const search = page.getByTestId("map-search-bar");
        await expect(
          search.locator('[style*="backdrop-filter"]').first(),
        ).toBeVisible();
        const bounds = (await dock.boundingBox())!;
        expect(bounds.x).toBeGreaterThanOrEqual(10);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(height - 10);
        const credits = page.locator(".leaflet-control-attribution").first();
        await expect(credits).toBeVisible();
        const attribution = (await credits.boundingBox())!;
        expect(attribution.y + attribution.height).toBeLessThan(bounds.y);
        const ideas = page.getByRole("button", { name: "Generate ideas" });
        await expect(ideas).toBeVisible();
        // The glass is positioned. An unpositioned input or SVG can paint underneath it.
        for (const control of [
          ideas.locator("svg"),
          search.getByRole("textbox"),
        ]) {
          expect(
            await control.evaluate((el) => {
              const button = el.closest(
                '[role="button"],[data-testid="map-search-bar"]',
              );
              for (
                let node: Element | null = el;
                node && node !== button;
                node = node.parentElement
              ) {
                if (getComputedStyle(node).position !== "static") return true;
              }
              return false;
            }),
          ).toBe(true);
        }
        const action = (await ideas.boundingBox())!;
        await expect(ideas).toHaveText("Ideas");
        const place = page.getByRole("button", {
          name: "Choose a place",
          exact: true,
        });
        expect(action.x + action.width).toBeLessThan(
          (await place.boundingBox())!.x,
        );
        expect(action.height).toBeGreaterThanOrEqual(44);
        expect(action.y + action.height).toBeLessThanOrEqual(attribution.y);
        for (const tab of [map, beacons, squads, profile]) {
          await expect(tab).toBeVisible();
          expect((await tab.boundingBox())!.width).toBeGreaterThanOrEqual(44);
          expect(
            await tab.evaluate((el) => el.scrollWidth <= el.clientWidth),
          ).toBe(true);
          expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await expect(create).toBeVisible();
        const icons = await Promise.all(
          ["index", "activities", "squads", "profile"].map((name) =>
            page.getByTestId(`${name}-tab-icon`).boundingBox(),
          ),
        );
        for (const box of icons) {
          expect(box!.width).toBe(icons[0]!.width);
          expect(Math.abs(box!.y - icons[0]!.y)).toBeLessThanOrEqual(1);
        }
        const badge = page.getByTestId("squads-tab-badge");
        if (await badge.count()) {
          const box = (await badge.boundingBox())!;
          const icon = icons[2]!;
          const target = (await squads.boundingBox())!;
          expect(box.x).toBeGreaterThan(icon.x + icon.width / 2);
          expect(box.x + box.width).toBeLessThanOrEqual(
            target.x + target.width,
          );
          expect(box.y).toBeGreaterThanOrEqual(target.y);
          expect(box.y).toBeLessThanOrEqual(icon.y);
          await expect(squads).toHaveAccessibleDescription(
            /unread conversations/,
          );
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        ).toBe(true);
        await page
          .locator(".leaflet-tile-loaded")
          .first()
          .waitFor({ timeout: 3500 })
          .catch(() => {});
        await page.screenshot({
          path: `.expo/tab-polish/navigation-${width}-${appearance}.png`,
        });
        await create.click();
        await expect(page).toHaveURL(/\/create/);
        await page.goBack();
        await expect(map).toBeVisible();
        await beacons.click();
        await expect(beacons).toHaveAttribute("aria-selected", "true");
        if (width === 390) {
          await page.screenshot({
            path: `.expo/tab-polish/beacons-${appearance}.png`,
          });
        }
        await squads.click();
        await expect(squads).toHaveAttribute("aria-selected", "true");
        await profile.click();
        await expect(profile).toHaveAttribute("aria-selected", "true");
        await expect(
          page.getByTestId("screen-glass-header").last(),
        ).toBeVisible();
      });
    }
  });
}

test("map preview and chat sheet leave the floating tabs clear", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const search = page.getByRole("textbox", { name: /Search places, Beacons/ });
  await search.fill("basketball");
  await page
    .getByTestId("map-search-results")
    .getByRole("button", { name: /Open Pickup basketball Beacon/ })
    .first()
    .click();
  const top = (await page.getByTestId("tab-dock").boundingBox())!.y;
  const preview = page.getByTestId("map-tooltip-card");
  await expect(preview).toBeVisible();
  await expect
    .poll(async () => {
      const box = (await preview.boundingBox())!;
      return box.y + box.height;
    })
    .toBeLessThan(top);
  await page.screenshot({ path: ".expo/tab-polish/map-preview.png" });
  await preview.getByRole("button", { name: "Join", exact: true }).click();
  await preview
    .getByRole("button", { name: /Open Pickup basketball chat/ })
    .click();
  const sheet = page.getByTestId("beacon-overview-sheet");
  await expect(sheet).toBeVisible();
  const bounds = (await sheet.boundingBox())!;
  expect(bounds.y + bounds.height).toBeLessThan(top);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
});

test("reduced transparency keeps the dock opaque", async ({ page }) => {
  await page.addInitScript(() => {
    const media = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      media(query.includes("prefers-reduced-transparency") ? "all" : query);
  });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const dock = page.getByTestId("tab-dock");
  await expect(dock).toBeVisible();
  await expect(page.getByTestId("tab-glass")).toHaveCount(0);
  await expect(dock).toHaveCSS("background-color", /^rgb\(/);
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const search = page.getByTestId("map-search-bar");
  await expect(search).toBeVisible();
  await expect(search.locator('[style*="backdrop-filter"]')).toHaveCount(0);
});

for (const width of [320, 390]) {
  test(`Create Beacon keeps the footer clear at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.emulateMedia({
      reducedMotion: "reduce",
      colorScheme: width === 320 ? "light" : "dark",
    });
    await page.addInitScript(
      (mode) => localStorage.setItem("beacon.appearance", mode),
      width === 320 ? "light" : "dark",
    );
    await page.goto("/auth/sign-in");
    await startDemoFromEntry(page);
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await page.getByRole("button", { name: "New Beacon", exact: true }).click();
    const title = page.getByLabel("Activity title", { exact: true });
    await expect(title).toBeVisible();
    const footer = page.getByTestId("screen-glass-footer");
    await expect(footer).toBeVisible();
    await expect(
      footer.getByRole("button", { name: "Preview", exact: true }),
    ).toBeVisible();
    await expect(
      footer.getByRole("button", { name: "Create Beacon", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: `.expo/tab-polish/create-${width}.png` });
    const end = await title.evaluate((el) => {
      let scroller = el.parentElement;
      while (
        scroller &&
        getComputedStyle(scroller).overflowY !== "auto" &&
        getComputedStyle(scroller).overflowY !== "scroll"
      )
        scroller = scroller.parentElement;
      if (!scroller) throw new Error("No form scroller");
      scroller.scrollTop = scroller.scrollHeight;
      return scroller.firstElementChild!.lastElementChild!.getBoundingClientRect()
        .bottom;
    });
    expect(end).toBeLessThanOrEqual((await footer.boundingBox())!.y);
  });
}
