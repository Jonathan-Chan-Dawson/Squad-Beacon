import { test, expect } from "@playwright/test";
import { buildSync } from "esbuild";
import { mapIdentityColors } from "../../src/features/maps/markerIdentity";

// Exercise the actual DOM adapter and shared policy in a browser, without tiles.
const script = buildSync({
  stdin: {
    contents:
      'export { webConstellation } from "./src/features/maps/webConstellation"; export { nativePresentation } from "./src/features/maps/nativeMapPresentation";',
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "iife",
  globalName: "constellations",
  platform: "browser",
}).outputFiles[0].text;

test.beforeEach(async ({ page }) => {
  await page.setContent(
    '<div id="map" style="position:relative;margin:120px;width:500px;height:500px"></div>',
  );
  await page.addScriptTag({ content: script });
  await page.addScriptTag({
    content: `
    window.selected = []; window.explorers = 0;
    window.renderConstellation = (count, mode = 'stack', owned = false, kind = 'beacon', squadHosted = false) => {
      const members = Array.from({length:count}, (_,i) => {
        const memberKind = kind === 'mixed' ? (i % 2 ? 'planning' : 'beacon') : kind;
        return {id:memberKind+':'+i,kind:memberKind,category:'Social',latitude:41.88 + i*.00001,longitude:-87.64 + i*.00002};
      });
      const group = {id:'fixture',latitude:41.88,longitude:-87.64,members};
      const presentation = constellations.nativePresentation(group,mode,{},new Set(owned ? ['beacon:0'] : []));
      const rendered = constellations.webConstellation(presentation, {
        member: point => {const button=document.createElement('button');button.textContent=point.id;button.setAttribute('aria-label','Open '+point.id);button.onclick=()=>window.selected.push(point.id);button.style.cssText='width:64px;height:52px;background:white;border:1px solid green';return button},
        open:()=>window.explorers++,ink:'#183d37',surface:'#fff',line:'#ddd',ownership:'#168578',categoryColor:()=> '#168578',reducedMotion:true,
        beaconState: () => squadHosted ? { squadHosted: true, friendHosted: true } : undefined,
      });
      document.getElementById('map').replaceChildren(rendered.node);
    };
  `,
  });
});

test("small stacks expand, select exact members and collapse with Escape", async ({
  page,
}) => {
  await page.evaluate(() => (window as any).renderConstellation(5));
  const stack = page.getByTestId("map-constellation");
  await stack.locator('[data-member-id="beacon:0"]').click();
  await expect(stack).toHaveAttribute("data-expanded", "true");
  expect(await page.evaluate(() => (window as any).selected)).toEqual([]);
  await stack
    .getByRole("button", { name: "Open beacon:3", exact: true })
    .click();
  expect(await page.evaluate(() => (window as any).selected)).toEqual([
    "beacon:3",
  ]);
  expect(await page.evaluate(() => (window as any).explorers)).toBe(0);
  await stack
    .getByRole("button", { name: "Open beacon:1", exact: true })
    .press("Escape");
  await expect(stack).not.toHaveAttribute("data-expanded");
});

test("distant Beacon constellations use a pearl signal and retain the exact count", async ({ page }) => {
  await page.evaluate(() => (window as any).renderConstellation(25, "atmosphere"));
  const constellation = page.getByTestId("map-constellation");
  await expect(constellation).toHaveAttribute("data-beacon-count", "25");
  const signal = constellation.getByTestId("cluster-signal");
  await expect(signal).toHaveCount(0);
  await page.evaluate(() => (window as any).renderConstellation(25, "micro"));
  await expect(signal).toHaveAttribute("data-signal-kind", "stellar");
  await expect(signal.locator('path[fill^="url("]')).toHaveCount(1);
  await expect(signal.locator('stop[stop-color="#FFFFFF"]')).toHaveCount(2);
  await expect(signal.locator('stop[stop-color="#eab879"]')).toHaveCount(1);
  await expect(signal.locator("[data-relationship]")).toHaveCount(0);
  await expect(constellation).toHaveAttribute("data-beacon-count", "25");
  await page.evaluate(() => (window as any).renderConstellation(25, "micro", false, "planning"));
  await expect(signal.locator('stop[stop-color="#b989e8"]')).toHaveCount(1);
  await page.evaluate(() => (window as any).renderConstellation(25, "micro", false, "mixed"));
  const badge = constellation.getByTestId("map-cluster-count");
  await expect(badge.locator("[data-count-kind]")).toHaveText(["0", "13", "12"]);
  const starBox = (await signal.boundingBox())!;
  const countBox = (await badge.boundingBox())!;
  expect(countBox.x + countBox.width / 2).toBeCloseTo(starBox.x + starBox.width / 2);
  expect(countBox.y).toBeCloseTo(starBox.y + starBox.height);
  await expect(signal.locator('stop[stop-color="#d2a1ae"]')).toHaveCount(1);
  await expect(signal.locator("path:not([fill='none'])")).toHaveCount(1);
  await page.evaluate(() => (window as any).renderConstellation(1, "micro", false, "beacon", true));
  const single = page.getByTestId("map-single-stellar-beacon");
  await expect(single).toHaveCSS("width", "11px");
  await expect(badge.locator("[data-count-kind]")).toHaveText(["0", "1", "0"]);
  await badge.click();
  expect(await page.evaluate(() => (window as any).selected)).toEqual(["beacon:0"]);
  await expect(single.locator("path")).toHaveAttribute("fill", /^url\(#map-star-gradient-/);
  await expect(single.locator('stop[offset="42%"]')).toHaveAttribute("stop-color", mapIdentityColors.squad);
  await page.evaluate(() => (window as any).renderConstellation(1, "micro", false, "person"));
  await expect(page.getByTestId("map-single-person-signal")).toHaveCSS("width", "9px");
});

for (const count of [6, 10, 11, 14, 25])
  test(`${count} items open the explorer and count only hidden previews`, async ({
    page,
  }) => {
    await page.evaluate((n) => (window as any).renderConstellation(n), count);
    const stack = page.getByTestId("map-constellation");
    await expect(stack.locator(".map-petal-item")).toHaveCount(
      Math.min(count, 10),
    );
    const overflow = page.getByTestId("map-constellation-overflow");
    if (count > 10) await expect(overflow).toHaveText(`+${count - 10}`);
    else await expect(overflow).toHaveCount(0);
    await stack.click({ position: { x: 44, y: 44 } });
    await stack.press("Enter");
    expect(await page.evaluate(() => (window as any).explorers)).toBe(2);
    expect(await page.evaluate(() => (window as any).selected)).toEqual([]);
  });

test("swarm and atmosphere use geographic summary actions with visible ownership", async ({
  page,
}) => {
  for (const mode of ["swarm", "atmosphere"]) {
    await page.evaluate(
      (m) => (window as any).renderConstellation(14, m, true),
      mode,
    );
    const stack = page.getByTestId("map-constellation");
    await expect(stack).toHaveAttribute("data-mode", mode);
    await expect(page.getByTestId("cluster-ownership-star")).toHaveCount(1);
    await expect(page.getByTestId("map-constellation-overflow")).toHaveCount(0);
    await expect(page.getByTestId("map-constellation-spark")).toHaveCount(
      mode === "swarm" ? 14 : 0,
    );
    await stack.press("Space");
  }
  expect(await page.evaluate(() => (window as any).explorers)).toBe(2);
});

test("expanded touch rectangles do not overlap, including identical source locations", async ({
  page,
}) => {
  await page.evaluate(() => (window as any).renderConstellation(5));
  await page
    .getByTestId("map-constellation")
    .locator('[data-member-id="beacon:0"]')
    .click();
  const boxes = await page.locator(".map-petal-item").evaluateAll((items) =>
    items.map((item) => {
      const r = item.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }),
  );
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++) {
      const left = boxes[a],
        right = boxes[b];
      expect(
        left.x + left.width <= right.x ||
          right.x + right.width <= left.x ||
          left.y + left.height <= right.y ||
          right.y + right.height <= left.y,
      ).toBe(true);
    }
});
for (const count of [2, 5, 6, 10, 11, 25])
  test(`${count} petals use a contained shared circular footprint`, async ({
    page,
  }) => {
    await page.evaluate((n) => (window as any).renderConstellation(n), count);
    const stack = page.getByTestId("map-constellation"),
      size = count < 6 ? 72 : 88;
    await expect(stack).toHaveCSS("width", `${size}px`);
    await expect(stack).toHaveCSS("height", `${size}px`);
    const geometry = await stack.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      return [...node.querySelectorAll(".map-petal-item")].map((item) => {
        const box = item.getBoundingClientRect();
        return {
          radius:
            Math.hypot(
              box.x + box.width / 2 - bounds.x - bounds.width / 2,
              box.y + box.height / 2 - bounds.y - bounds.height / 2,
            ) +
            box.width / 2,
          width: box.width,
          height: box.height,
        };
      });
    });
    for (const petal of geometry) {
      expect(petal.width).toBe(32);
      expect(petal.height).toBe(32);
      expect(petal.radius).toBeLessThanOrEqual(size / 2);
    }
    await expect(page.getByTestId("cluster-circle-shadow")).toHaveCSS(
      "opacity",
      "0.22",
    );
    if (count > 10) {
      const badge = page.getByTestId("map-constellation-overflow");
      await expect(badge).toHaveCSS("right", "0px");
      await expect(badge).toHaveCSS("bottom", "0px");
      await badge.click();
      expect(await page.evaluate(() => (window as any).explorers)).toBe(1);
    }
  });
