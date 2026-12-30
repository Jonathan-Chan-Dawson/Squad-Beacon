import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";
import { mockOnboardingAccount } from "./onboardingAccount";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});

// Report timing separately from correctness. Host load varies too much for a fixed CI cutoff.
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
  const samples = await page.evaluateHandle(() => {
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
