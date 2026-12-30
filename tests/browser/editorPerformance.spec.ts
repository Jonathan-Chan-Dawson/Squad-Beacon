import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});

// Report timing separately from correctness. Host load varies too much for a fixed CI cutoff.
function recordPaintSamples(page: Page) {
  return page.evaluateHandle(() => {
    const times = { input: [] as number[], click: [] as number[] };
    // Two animation frames approximate an opportunity to paint, not native display latency.
    for (const type of ["input", "click"] as const) {
      document.addEventListener(type, () => {
        const start = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => {
          times[type].push(Math.round(performance.now() - start));
        }));
      }, true);
    }
    return times;
  });
}

test("sample Beacon typing and duration changes on a phone", async ({ page, browserName }, info) => {
  test.skip(!process.env.SB_MEASURE_EDITOR || browserName !== "chromium", "Opt-in Chromium benchmark");
  test.setTimeout(120_000);
  const rate = Number(process.env.SB_MEASURE_EDITOR);
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Create").tap();
  await button("New Beacon").tap();
  const title = page.getByLabel("Activity title", { exact: true });
  await expect(title).toBeVisible();
  await title.focus();
  const samples = await recordPaintSamples(page);
  const text = "Friday coffee and a walk";
  await title.pressSequentially(text, { delay: 65 });
  await expect(title).toHaveValue(text);
  for (let i = 0; i < 10; ++i) {
    const duration = page.getByRole("radio", { name: i % 2 ? "1 hour" : "30 min", exact: true });
    await duration.tap();
    await expect(duration).toBeChecked();
  }
  await expect.poll(async () => (await samples.jsonValue()).click.length).toBe(10);
  const { input, click } = await samples.jsonValue();
  expect(input).toHaveLength(text.length);
  expect(errors).toEqual([]);
  const body = JSON.stringify({ rate, input, click });
  console.log(body);
  await info.attach("editor-frame-samples.json", { body, contentType: "application/json" });
});

test("sample Map search typing and verify the final result", async ({ page, browserName }, info) => {
  test.skip(!process.env.SB_MEASURE_EDITOR || browserName !== "chromium", "Opt-in Chromium benchmark");
  test.setTimeout(120_000);
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Map", exact: true }).tap();
  await page.locator(".leaflet-marker-icon").first().waitFor();
  const search = page.getByRole("textbox", { name: "Search places, Beacons, people and communities" });
  await search.tap();
  const session = await page.context().newCDPSession(page);
  const rate = Number(process.env.SB_MEASURE_EDITOR);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
  const samples = await recordPaintSamples(page);
  const text = "Lakefront Collective";
  await search.pressSequentially(text, { delay: 65 });
  await expect(search).toHaveValue(text);
  await expect(page.getByRole("button", { name: "View Lakefront Collective Network" })).toBeVisible();
  const { input } = await samples.jsonValue();
  expect(input).toHaveLength(text.length);
  const body = JSON.stringify({ rate, search: input });
  console.log(body);
  await info.attach("search-frame-samples.json", { body, contentType: "application/json" });
});

test("rapid edits reach Preview and the saved draft without waiting for a timer", async ({ page }) => {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Create").tap();
  await button("New Beacon").tap();

  const title = page.getByLabel("Activity title", { exact: true });
  const description = page.getByLabel("Description & details", { exact: true });
  const duration = page.getByRole("radio", { name: "2 hours", exact: true });
  await title.pressSequentially("Lunch then a walk");
  await button("Add a description").tap();
  await description.fill("Meet by the lake 🌊");
  await duration.tap();
  await title.fill("Lunch then coffee");
  await button("Preview").tap();
  const preview = page.getByRole("dialog", { name: "Review your Beacon" });
  await expect(preview).toContainText("Lunch then coffee");
  await expect(preview).toContainText("Meet by the lake 🌊");
  await button("Back to editor").tap();
  await expect(preview).toBeHidden();
  await title.tap();
  await title.clear();
  await expect(title).toHaveValue("");
  const saved = "Friday walk";
  await title.pressSequentially(saved);
  await expect(title).toHaveValue(saved);
  await button("Save Draft").tap();
  await button("Resume draft: " + saved).tap();
  await expect(title).toHaveValue(saved);
  await expect(description).toHaveValue("Meet by the lake 🌊");
  await expect(duration).toBeChecked();
});
