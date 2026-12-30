import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";
import { makeDemo } from "../../src/shared/demo";

const touch = process.env.SB_MAP_TOUCH === "1";
test.use({ hasTouch: touch, isMobile: touch, viewport: { width: 390, height: 844 } });

test("measure repeatable Map gestures on the existing demo", async ({ page }, info) => {
  test.skip(!process.env.SB_MEASURE_MAP, "Run explicitly to collect local performance samples.");
  test.setTimeout(90_000);
  const count = Number(process.env.SB_MAP_POINTS ?? 0);
  if (!Number.isSafeInteger(count) || count < 0 || count > 20000)
    throw new Error("SB_MAP_POINTS must be an integer between 0 and 20000");
  if (count) {
    // Intercept the account snapshot locally. Never insert load fixtures into a hosted project.
    await mockOnboardingAccount(page, {
      configureSnapshot(data, viewer) {
        const samples = makeDemo().activities.filter(row => row.category && row.status !== "cancelled");
        const base = samples.find(row => row.id === "a1")!;
        const now = Date.now();
        const titles = ["Morning coffee", "Lakefront run", "Study group", "Pizza night", "Sketch walk"];
        for (let i = 0; i < count; i++) {
          const angle = i * 2.399963;
          const distance = i % 5 === 0 ? 0 : Math.sqrt(i / count);
          const id = "stress-" + i;
          data.activities.push({
            ...base, category: samples[i % samples.length].category, id, owner_id: viewer, audience: "private", audience_id: null,
            viewer_can_access: true, title: titles[i % titles.length] + " " + (i + 1),
            starts_at: new Date(now + 3600000).toISOString(),
            ends_at: new Date(now + 7200000).toISOString(),
          });
          data.places.push({
            activity_id: id, label: "Chicago", online_url: null,
            latitude: 41.8835 + 0.009 * Math.sin(angle) * distance,
            longitude: -87.6357 + 0.007 * Math.cos(angle) * distance,
          });
        }
      },
    });
  } else await mockOnboardingAccount(page, { signedOut: true });
  if (!process.env.SB_MAP_TILES)
    await page.route(/.*(?:cartocdn\.com|basemaps\.carto\.com).*/, (route) => route.abort());
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (touch || count) {
    await page.addInitScript(() => localStorage.setItem("beacon.map-device.v2", JSON.stringify({
      hintsSeen: 3,
      camera: {
        center: { latitude: 41.8835, longitude: -87.6357 },
        zoom: 15,
        bounds: { north: 41.895, south: 41.872, west: -87.65, east: -87.62 },
      },
    })));
  }
  await page.goto(count ? "/activities" : "/auth/sign-in");
  if (!count) await startDemoFromEntry(page);
  const start = Date.now();
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator(".leaflet-container").first();
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible({ timeout: 15000 });
  const timeToMarkersMs = Date.now() - start;
  if (count) {
    // Wait for the restored camera and the map's initial fit to settle.
    let largest = 0, stable = 0;
    await expect.poll(async () => {
      const next = await map.locator("[data-beacon-count]").evaluateAll(nodes =>
        Math.max(0, ...nodes.map(node => Number(node.getAttribute("data-beacon-count")))));
      stable = next === largest && next >= Math.ceil(count / 5) ? stable + 1 : 0;
      largest = next;
      return stable;
    }, { intervals: [250], timeout: 10000 }).toBeGreaterThanOrEqual(3);
    if (count >= 1000) {
      await map.locator(`[data-beacon-count="${largest}"]`).first().getByTestId("map-cluster-count").click({ timeout: 6000 });
      const nearby = page.getByTestId("map-nearby-panel");
      await expect(nearby).toBeVisible();
      await page.screenshot({ path: info.outputPath("dense-cluster.png"), animations: "disabled" });
      await nearby.getByRole("button", { name: "View all" }).click();
      const cards = nearby.getByRole("button", { name: /^Select .* Beacon$/ });
      await expect.poll(() => cards.count()).toBeGreaterThan(3);
      expect(await cards.count()).toBeLessThan(50);
      const last = "Morning coffee " + (Math.floor((count - 1) / 5) * 5 + 1);
      await nearby.getByRole("textbox").fill(last);
      await expect(nearby.getByRole("button", { name: "Select " + last + " Beacon", exact: true })).toBeVisible();
      await nearby.getByRole("button", { name: "Close Nearby" }).click();
      await expect(nearby).toBeHidden();
    }
  }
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
        // Drag directly over a cluster. Users should not have to hunt for
        // exposed map pixels, and a drag should never open the preview.
        const start = count && !pinch ? await map.evaluate((node, origin) => {
          for (const marker of node.querySelectorAll('[data-testid="map-cluster-count"]')) {
            const rect = marker.getBoundingClientRect();
            const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
            if (x < 90 || x > innerWidth - 90 || y < 180 || y > innerHeight - 180) continue;
            const hit = document.elementFromPoint(x, y);
            if (hit && marker.contains(hit)) return { x, y };
          }
          return origin;
        }, center) : center;
        for (let i = 0; i <= 12; ++i) {
          const offset = direction * i;
          const span = 40 + (direction > 0 ? i : 12 - i) * 4;
          const touchPoints = pinch
            ? [-1, 1].map(sign => ({ x: start.x + sign * span, y: start.y, id: sign + 2 }))
            : [{ x: start.x + 6 * offset, y: start.y - 3 * offset, id: 1 }];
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
  if (touch) {
    expect(moved).toBe(true);
    await expect(page.getByTestId("map-nearby-panel")).toBeHidden();
  }
  expect(errors).toEqual([]);
  const result = JSON.stringify({ touch, count, timeToMarkersMs, ...gestures });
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
