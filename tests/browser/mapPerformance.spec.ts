import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

const touch = process.env.SB_MAP_TOUCH === "1";
test.use({ hasTouch: touch, isMobile: touch, viewport: { width: 390, height: 844 } });

test("measure repeatable Map gestures on the existing demo", async ({ page }, info) => {
  test.skip(!process.env.SB_MEASURE_MAP, "Run explicitly to collect local performance samples.");
  test.setTimeout(90_000);
  await mockOnboardingAccount(page, { signedOut: true });
  await page.route(/.*(?:cartocdn\.com|basemaps\.carto\.com).*/, (route) => route.abort());
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (touch) {
    await page.addInitScript(() => localStorage.setItem("beacon.map-device.v2", JSON.stringify({
      hintsSeen: 3,
      camera: {
        center: { latitude: 41.8835, longitude: -87.6357 },
        zoom: 15,
        bounds: { north: 41.895, south: 41.872, west: -87.65, east: -87.62 },
      },
    })));
  }
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const start = Date.now();
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator(".leaflet-container").first();
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible({ timeout: 15000 });
  const timeToMarkersMs = Date.now() - start;
  const bounds = (await map.boundingBox())!;
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height * (touch ? 0.38 : 0.57) };
  await page.screenshot({ path: info.outputPath("map-before-gestures.png"), animations: "disabled" });
  const session = touch ? await page.context().newCDPSession(page) : null;
  const pane = map.locator(".leaflet-map-pane");
  const before = await pane.getAttribute("style");
  let moved = false;
  await page.evaluate(() => {
    const frames: number[] = [];
    let prior = performance.now();
    let peakMarkers = 0;
    let frame: number;
    const longTasks: number[] = [];
    const observer = new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries()) longTasks.push(entry.duration);
    });
    observer.observe({ type: "longtask" });
    function sample(time: number) {
      frames.push(time - prior);
      prior = time;
      if (frames.length % 8 === 0)
        peakMarkers = Math.max(peakMarkers, document.querySelectorAll(".leaflet-marker-icon").length);
      frame = requestAnimationFrame(sample);
    }
    frame = requestAnimationFrame(sample);
    Object.assign(window, {
      finishMapMeasurement: () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        frames.sort((a, b) => a - b);
        return {
          frameSamples: frames.length,
          frameP95Ms: frames[Math.ceil(frames.length * 0.95) - 1],
          longTasks: longTasks.length,
          framesOver50ms: frames.filter(ms => ms > 50).length,
          longestTaskMs: Math.max(0, ...longTasks),
          peakMarkers,
        };
      },
    });
  });
  for (const direction of [1, -1, 1, -1]) {
    if (session) {
      // Exercise Leaflet's touch handlers, including a two-finger zoom.
      for (const pinch of [false, true]) {
        for (let i = 0; i <= 12; ++i) {
          const offset = direction * i;
          const span = 40 + (direction > 0 ? i : 12 - i) * 4;
          const touchPoints = pinch
            ? [-1, 1].map(sign => ({ x: center.x + sign * span, y: center.y, id: sign + 2 }))
            : [{ x: center.x + 6 * offset, y: center.y - 3 * offset, id: 1 }];
          await session.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints });
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        if (!pinch && await pane.getAttribute("style") !== before) moved = true;
      }
    } else {
      await page.mouse.move(center.x, center.y);
      await page.mouse.down();
      await page.mouse.move(center.x + direction * 100, center.y - direction * 60, { steps: 12 });
      await page.mouse.up();
      await page.mouse.wheel(0, direction * 250);
    }
    await page.evaluate(() => new Promise<void>((resolve) => {
      let count = 0;
      function sample() {
        if (++count === 26) resolve();
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }));
  }
  const gestures = await page.evaluate(() => {
    const measurement = window as Window & { finishMapMeasurement?: () => object };
    return measurement.finishMapMeasurement?.();
  });
  if (touch) expect(moved).toBe(true);
  expect(errors).toEqual([]);
  const result = JSON.stringify({ touch, timeToMarkersMs, ...gestures });
  console.log(result);
  await info.attach("map-performance.json", { body: result, contentType: "application/json" });
});

test("My Beacons and community search load on demand after opening the Map", async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Navigation").click();
  await button("My Beacons").click();
  const sheet = page.getByRole("dialog", { name: "My Beacons" });
  await expect(sheet.getByRole("tab", { name: /^Hosting \([1-9]/ })).toBeVisible();
  await sheet.getByRole("tab", { name: /^Joined \([1-9]/ }).click();
  await sheet.getByRole("button", { name: "Close", exact: true }).click();
  const search = page.getByRole("textbox", { name: "Search places, Beacons, people and communities" });
  await search.fill("Lakefront Collective");
  const network = button("View Lakefront Collective Network");
  await expect(network).toBeVisible();
  await search.fill("discard this");
  await search.clear();
  await search.pressSequentially("Neighborhood Studio");
  await expect(search).toHaveValue("Neighborhood Studio");
  await search.press("Enter");
  await expect(network).toHaveCount(0);
  await expect(button("View Neighborhood Studio Organization")).toBeVisible();
});
