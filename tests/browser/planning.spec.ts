import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

async function openPlanning(page: Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await page
    .getByRole("button", { name: /Responses & Invitations, \d+ pending/ })
    .click();
}

test("Create explains each planning mode and opens its editor directly", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/create");
  await startDemoFromEntry(page);
  for (const [mode, description] of [
    ["Ping", "See who’s interested"],
    ["Find a Time", "See when people are free"],
    ["Vote", "Let the group choose"],
    ["Random Draw", "Pick a choice at random"],
  ]) {
    const entry = page.getByRole("button", { name: mode, exact: true });
    await expect(entry).toContainText(description);
    await expect(entry).toBeInViewport();
  }
  await page.getByRole("button", { name: "Ping", exact: true }).click();
  const audience = page.getByRole("button", { name: "Who can respond? · Friends", exact: true });
  await audience.click();
  await expect(page.getByRole("radio", { name: "Friends · Accepted friends", exact: true })).toContainText("All accepted friends");
  await page.getByRole("radio", { name: "Only me · Private to you", exact: true }).click();
  await expect(page.getByRole("button", { name: "Who can respond? · Only me", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Ping", exact: true })).toBeInViewport();
});

test("ordinary Council links focus the inbox while explicit management links remain dedicated", async ({
  page,
}) => {
  await page.goto("/council/demo-vote-weekend");
  await page.getByRole("button", { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/responses\?threadId=demo-vote-weekend/);
  await expect(
    page
      .getByTestId("decision-row-demo-vote-weekend")
      .getByRole("button", { name: /^Open / }),
  ).toHaveAttribute("aria-expanded", "true");
  await page.goto("/council/demo-vote-weekend?mode=manage");
  await page.getByRole("button", { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/council\/demo-vote-weekend\?mode=manage/);
  await expect(
    page.getByRole("button", { name: "Add option", exact: true }),
  ).toBeVisible();
});

test("new same-type drafts use independent sessions", async ({ page }) => {
  await openPlanning(page);
  await page.getByRole("button", { name: "+ New", exact: true }).click();
  await page.getByRole("button", { name: "Ping", exact: true }).click();
  const first = new URL(page.url()).searchParams.get("sessionId");
  await page
    .getByLabel("What’s the idea?", { exact: true })
    .fill("Keep draft one");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "+ New", exact: true }).click();
  await page.getByRole("button", { name: "Ping", exact: true }).click();
  await expect(
    page.getByLabel("What’s the idea?", { exact: true }),
  ).toHaveValue("");
  expect(new URL(page.url()).searchParams.get("sessionId")).not.toBe(first);
});

test("collapsed Ping responses remain changeable and regroup only after filtering", async ({
  page,
}) => {
  await openPlanning(page);
  const row = page.getByTestId("decision-row-demo-ping-jordan");
  await row.getByRole("button", { name: "Interested", exact: true }).click();
  await expect(
    row.getByRole("button", { name: "Interested", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(row.getByText(/Change until/)).toBeVisible();
  await row.getByRole("button", { name: "Maybe", exact: true }).click();
  await expect(
    row.getByRole("button", { name: "Maybe", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(row.getByRole("button", { name: /^Open / })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await page.getByRole("button", { name: "Pings", exact: true }).click();
  await expect(
    page.getByText("Answered & Active", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Answered & Active", exact: true })
    .click();
  await expect(
    row.getByRole("button", { name: "Maybe", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Vote controls submit in place and a resolved Draw shows only its canonical result", async ({
  page,
}) => {
  await openPlanning(page);
  await page.getByRole("button", { name: "Decisions", exact: true }).click();
  const vote = page.getByTestId("decision-row-demo-vote-weekend");
  const options = vote.getByRole("radio");
  await options.first().click();
  await expect(vote.getByText("Vote saved", { exact: true })).toBeVisible();
  await vote.getByRole("button", { name: "Edit response", exact: true }).click();
  await expect(options.first()).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Decisions", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(
    page
      .getByTestId("decision-row-demo-draw-result")
      .getByText("Beacon created", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View Beacon", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByTestId("decision-row-demo-draw-result").locator("[aria-pressed]"),
  ).toHaveCount(0);
});

test("Ping creation uses the focused composer and preserves conversion management", async ({
  page,
}) => {
  await openPlanning(page);
  await page.getByRole("button", { name: "+ New", exact: true }).click();
  await page.getByRole("button", { name: "Ping", exact: true }).click();
  await page
    .getByLabel("What’s the idea?", { exact: true })
    .fill("Trail after work?");
  await expect(page.getByRole("button", { name: "Anyone free?", exact: true })).toBeDisabled();
  await expect(
    page.getByLabel("What’s the idea?", { exact: true }),
  ).toHaveValue("Trail after work?");
  await page.getByRole("button", { name: "Send Ping", exact: true }).click();
  await expect(page).toHaveURL(/activity-created/);
  await page.getByRole("button", { name: "View Ping", exact: true }).click();
  await page.getByRole("button", { name: "Manage", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Review & Create Beacon",
      exact: true,
    })
    .click();
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByRole("textbox", { name: /Meeting link|Online URL|Online link/i })
    .fill("https://example.com/trail");
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  await expect(page).toHaveURL(/\/activity\/[^/]+$/);
});

test("Council option handoffs keep unsaved edits and publish only after returning", async ({
  page,
}) => {
  await openPlanning(page);
  await page.getByRole("button", { name: "+ New", exact: true }).click();
  await page.getByRole("button", { name: "Vote", exact: true }).click();
  await page
    .getByLabel("What are we deciding?", { exact: true })
    .fill("Pick a crew plan");
  await page
    .getByLabel("Activity option", { exact: true })
    .nth(0)
    .fill("Basketball");
  await page
    .getByLabel("Activity option", { exact: true })
    .nth(1)
    .fill("Bowling");
  await page
    .getByRole("button", { name: "More for Basketball", exact: true })
    .click();
  await page.getByRole("button", { name: "Edit details", exact: true }).click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Basketball at the park");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByLabel("What are we deciding?", { exact: true }),
  ).toHaveValue("Pick a crew plan");
  await page
    .getByRole("button", { name: "More for Basketball", exact: true })
    .click();
  await page.getByRole("button", { name: "Edit details", exact: true }).click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Basketball at the park",
  );
  await page
    .getByRole("button", { name: "Save Council Option", exact: true })
    .click();
  await expect(
    page.getByLabel("Activity option", { exact: true }).nth(0),
  ).toHaveValue("Basketball at the park");
  await page
    .getByRole("button", { name: "Start Vote", exact: true })
    .click();
  await expect(page).toHaveURL(/activity-created/);
});

for (const width of [320, 390, 430]) {
  test(`inbox fits ${width}px with touch targets and reduced motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlanning(page);
    const row = page.getByTestId("decision-row-demo-ping-jordan");
    await row.scrollIntoViewIfNeeded();
    const button = row.getByRole("button", { name: "Interested", exact: true });
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath(`inbox-${width}.png`),
    });
  });
}

for (const [width, theme] of [[320, "dark"], [390, "light"], [430, "dark"]] as const) {
  test(`Ping essentials and starter preservation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((mode) => localStorage.setItem("beacon.appearance", mode), theme);
    await openPlanning(page);
    await page.getByRole("button", { name: "+ New", exact: true }).click();
    await page.getByRole("button", { name: "Ping", exact: true }).click();
    const title = page.getByLabel("What’s the idea?", { exact: true });
    const starter = page.getByRole("button", { name: "Anyone free?", exact: true });
    await starter.click();
    await expect(starter).toHaveAttribute("aria-selected", "true");
    await expect(title).toHaveValue("Anyone free to hang out?");
    await title.fill("Coffee after work");
    await expect(starter).toBeDisabled();
    await expect(page.getByRole("button", { name: "Who can respond? · Friends" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Activity time · Flexible" })).toBeVisible();
    await expect(page.getByRole("button", { name: "More options" })).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("button", { name: "Send Ping", exact: true })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `.expo/ping-composer-${width}.png`, animations: "disabled" });
  });
}

for (const [width, theme] of [[320, "dark"], [390, "light"]] as const) {
  test(`compact type selector restores drafts and Back at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((value) => localStorage.setItem("beacon.appearance", value), theme);
    await openPlanning(page);
    await page.getByRole("button", { name: "+ New", exact: true }).click();
    await page.getByRole("button", { name: "Ping", exact: true }).click();
    const modes = page.getByRole("tablist", { name: "Planning type", exact: true });
    await expect(modes.getByRole("tab")).toHaveCount(4);
    await page.getByLabel("What’s the idea?", { exact: true }).fill("Coffee together");
    await modes.getByRole("tab", { name: "Time", exact: true }).click();
    await expect(page.getByLabel("What are you planning?", { exact: true })).toHaveValue("Coffee together");
    await page.getByLabel("What are you planning?", { exact: true }).fill("Time draft");
    await modes.getByRole("tab", { name: "Vote", exact: true }).click();
    await expect(page.getByLabel("What are we deciding?", { exact: true })).toHaveValue("Time draft");
    await page.getByLabel("Activity option", { exact: true }).first().fill("Bowling");
    await modes.getByRole("tab", { name: "Draw", exact: true }).click();
    await expect(page.getByLabel("Activity option", { exact: true }).first()).not.toHaveValue("Bowling");
    await modes.getByRole("tab", { name: "Vote", exact: true }).click();
    await expect(page.getByLabel("Activity option", { exact: true }).first()).toHaveValue("Bowling");
    await modes.getByRole("tab", { name: "Time", exact: true }).click();
    await expect(page.getByLabel("What are you planning?", { exact: true })).toHaveValue("Time draft");
    await modes.getByRole("tab", { name: "Ping", exact: true }).click();
    await expect(page.getByLabel("What’s the idea?", { exact: true })).toHaveValue("Coffee together");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `.expo/compact-planning-create-${width}.png`, animations: "disabled" });
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL(/responses/);
  });
}
