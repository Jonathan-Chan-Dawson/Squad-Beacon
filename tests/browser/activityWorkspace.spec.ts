import { startDemoFromEntry } from "./demoEntry";
import { test, expect } from "@playwright/test";
import { DEMO_ID, makeDemo } from "@/src/shared/demo";
import { mockOnboardingAccount } from "./onboardingAccount";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.routeWebSocket("**/hot", () => {});
  await page.routeWebSocket("**/message", () => {});
});

test("Calendar mini cards keep long titles accessible within two lines", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const title = "Saturday coffee and a walk along the river with the whole neighborhood photography club";
  await mockOnboardingAccount(page, {
    viewer: DEMO_ID, eligible: false, surveyStatus: "skipped",
    configureSnapshot(data) {
      const activity = makeDemo().activities.find(item => item.id === "demo-tools")!;
      data.activities = [{
        ...activity, title, viewer_can_access: true,
        starts_at: "2026-12-26T17:00:00Z",
        ends_at: "2026-12-26T18:00:00Z",
      }];
      data.profiles[0].onboarding_survey_status = "skipped";
    },
  });
  await page.goto("/calendar?date=2026-12-26");
  const card = page.getByRole("button", { name: new RegExp(title) });
  await expect(card).toBeVisible();
  const heading = card.getByText(title, { exact: true });
  const size = await heading.evaluate(el => ({
    lines: el.clientHeight / parseFloat(getComputedStyle(el).lineHeight),
    clipped: el.scrollHeight > el.clientHeight,
  }));
  expect(size).toEqual({ lines: 2, clipped: true });
});

test("Activity toolbars stay on one row and open the right controls at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/your-activity");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  async function checkRow(names: string[]) {
    const boxes = await Promise.all(names.map(name => button(name).boundingBox()));
    for (const box of boxes) {
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320);
      expect(Math.abs(box!.y - boxes[0]!.y)).toBeLessThan(1);
    }
  }
  await checkRow(["Back to Beacons", "Create Beacon"]);
  await button("See all Current Activity").click();
  await button("Show fewer Current Activity").click();
  await expect(button("Browse Beacons")).toBeVisible();
  const search = page.getByRole("textbox", { name: "Search your activities" });
  await search.fill("coffee");
  await button("Clear activity search").click();
  await expect(search).toHaveValue("");
  await page.getByRole("tab", { name: "Plans", exact: true }).click();
  await checkRow(["Back", "+ New Plan"]);
  await checkRow(["Routines", "Templates"]);
  await expect(page.getByText("Coffee together", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(button("Dismiss plan tip")).toHaveCount(0);
  await button("Templates").click();
  await expect(page.getByText("Plan templates", { exact: true })).toBeVisible();
  await button("Close").last().click();
  await button("Filter plans: All plans").click();
  await button("The training crew").click();
  await button("Filter plans: The training crew").click();
  await button("All").click();
  await expect(button("Filter plans: All plans")).toBeVisible();
  await button("Filter plans: All plans").click();
  await button("The training crew").click();
  await button("+ New Plan").click();
  await expect(page).toHaveURL(/plan-editor\?squadId=.+/);
  await button("Plan details").click();
  await expect(button("The training crew")).toBeVisible();
});

for (const appearance of ["light", "dark"] as const) {
  test(`workspace tabs preserve filters and Calendar state · ${appearance}`, async ({
    page,
  }) => {
    await page.addInitScript(
      (value) => localStorage.setItem("beacon.appearance", value),
      appearance,
    );
    await page.goto("/calendar?date=2026-11-10");
    await startDemoFromEntry(page);
    await expect(
      page.getByRole("tab", { name: "Calendar", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByText("Tuesday, November 10", { exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath(`${appearance}-calendar-month.png`),
      fullPage: true,
    });
    const historyLength = await page.evaluate(() => history.length);
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.getByRole("button", { name: "Next week", exact: true }).click();
    await expect(
      page.getByText("Tuesday, November 17", { exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: "Filter plans: All plans" }).click();
    await page.getByRole("button", { name: "Personal", exact: true }).click();
    await page.getByRole("tab", { name: "Beacons", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Search your activities" })
      .fill("walk");
    await page.getByRole("tab", { name: "Calendar", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Next week", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Tuesday, November 17", { exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      for (const tab of ["Beacons", "Plans", "Calendar"]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: test.info().outputPath(`${appearance}-${width}-${tab.toLowerCase()}.png`),
          fullPage: true,
        });
      }
    }
    await page.getByRole("tab", { name: "Beacons", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "Search your activities" }),
    ).toHaveValue("walk");
    await page.getByRole("tab", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: "Filter plans: Personal" }).click();
    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: test.info().outputPath(`${appearance}-plans-all.png`),
      fullPage: true,
    });
  });
}

test("saved Plan creation is consumed once and unfinished edits survive Back", async ({
  page,
}) => {
  await page.goto(
    "/plans?create=yes&startDate=2026-11-15&timezone=America%2FChicago",
  );
  await startDemoFromEntry(page);
  await page
    .getByLabel("Plan name", { exact: true })
    .fill("Workspace acceptance Plan");
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await expect(page).toHaveURL(/\/plan\//);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Add Idea", exact: true }).click();
  await page
    .getByLabel("Activity idea", { exact: true })
    .fill("Keep this thought");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Plans", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page
    .getByRole("button", { name: "Workspace acceptance Plan", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: "Keep this thought", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Keep this thought", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Turn into Beacon", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Keep this thought", exact: true }),
  ).toBeVisible();
});

test("an uncertain committed creation replays its original request and opens one authoritative Plan", async ({
  page,
}) => {
  const { mockOnboardingAccount } = await import("./onboardingAccount");
  const { applyDemoLivingPlan } =
    await import("../../src/features/plans/demoLivingPlans");
  const account = await mockOnboardingAccount(page, { eligible: false });
  account.snapshot.capabilities = {
    ...account.snapshot.capabilities,
    living_plans: true,
    plan_editor: false,
    recurrence_v2: false,
  };
  const requests: { request_id: string; payload: Record<string, unknown> }[] =
    [];
  let planId = "";
  await page.route("**/rest/v1/rpc/beacon_action", async (route) => {
    const request = route.request().postDataJSON();
    if (request.action !== "create_living_plan") {
      await route.fallback();
      return;
    }
    requests.push(request);
    if (requests.length === 1) {
      const next = applyDemoLivingPlan(
        account.snapshot,
        account.snapshot.viewer_id!,
        request.action,
        request.payload,
      )!;
      planId = next.plans.at(-1)!.id;
      Object.assign(account.snapshot, next);
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Reply lost after commit" }),
      });
    } else
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: planId }),
      });
  });
  await page.goto("/plans?create=yes");
  await page.getByLabel("Plan name", { exact: true }).fill("Recovered once");
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Save Plan", exact: true }).click();
  await expect(
    page.getByText("Reconnect to save changes. Nothing was queued.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Plan name", { exact: true })).toBeEditable();
  expect(requests).toHaveLength(0);
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Save Plan", exact: true }).click();
  await expect(
    page.getByText("Reply lost after commit", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Check saved Plan", exact: true })
    .click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0].request_id).toBe(requests[1].request_id);
  expect(requests[0].payload).toEqual(requests[1].payload);
  expect(
    account.snapshot.plans.filter((plan) => plan.title === "Recovered once"),
  ).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/plan/${planId}`));
});

for (const kind of ["vote", "draw", "time"] as const) {
  test(`a Plan ${kind} uses its existing editor and returns to the originating stop`, async ({
    page,
  }) => {
    await page.goto("/plans?create=yes");
    await startDemoFromEntry(page);
    await page
      .getByLabel("Plan name", { exact: true })
      .fill(`Decision ${kind} Plan`);
    await page.getByRole("button", { name: "Create Plan", exact: true }).click();
    await page
      .getByRole("button", { name: "Ask Group", exact: true })
      .click();
    await page
      .getByRole("button", {
        name:
          kind === "vote"
            ? "Vote"
            : kind === "draw"
              ? "Random Draw"
              : "Find a Time",
        exact: true,
      })
      .click();
    const title = `Choice ${kind}`;
    await page
      .getByLabel(
        kind === "time" ? "What are you planning?" : kind === "draw" ? "What should we pick at random?" : "What are we deciding?",
        { exact: true },
      )
      .fill(title);
    if (kind !== "time") {
      await page
        .getByLabel("Activity option", { exact: true })
        .nth(0)
        .fill("Coffee");
      await page
        .getByLabel("Activity option", { exact: true })
        .nth(1)
        .fill("Walk");
    } else {
      for (let i = 0; i < 2; i++) {
        await page.getByRole("button", { name: "Add a time", exact: true }).click();
        await page.getByRole("button", { name: "Add this time", exact: true }).click();
      }
    }
    await page
      .getByRole("button", {
        name:
          kind === "time"
            ? "Send Time Poll"
            : kind === "vote"
              ? "Start Vote"
              : "Start Draw",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", { name: `${title}`, exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/plan\//);
  });
}

test("a new Beacon stays unpublished until the Plan is explicitly scheduled", async ({
  page,
}) => {
  await page.goto("/plans?create=yes");
  await startDemoFromEntry(page);
  await page
    .getByLabel("Plan name", { exact: true })
    .fill("Linked Beacon Plan");
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await page.getByRole("button", { name: "Add Beacon", exact: true }).click();
    await page
    .getByLabel("Activity title", { exact: true })
    .fill("Plan online hangout");
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/hangout");
  await page.getByRole("button", { name: "Add to Plan", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Plan online hangout", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/plan\//);
  await expect(
    page.getByText("Beacon draft \u00b7 Unpublished", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Schedule Beacons", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm schedule", exact: true })
    .click();
  await expect(
    page
      .getByRole("button", { name: "Plan online hangout", exact: true })
      .getByText(/^Beacon · /),
  ).toBeVisible();
});

test("a Squad Plan is saved under its audience and immediately visible from All", async ({
  page,
}) => {
  await page.goto("/plans");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "+ New Plan", exact: true }).click();
  await page.getByLabel("Plan name", { exact: true }).fill("Squad workspace Plan");
  await page
    .getByRole("button", { name: "Plan details", exact: true })
    .click();
  await page
    .getByRole("button", { name: "The training crew", exact: true })
    .click();
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await expect(
    page.getByText("The training crew", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page
      .getByRole("button", { name: "Squad workspace Plan", exact: true })
      .last(),
  ).toBeVisible();
});

test("Calendar keeps dates aligned on small screens across the new year", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/calendar?date=2026-12-31");
  await startDemoFromEntry(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dates = page.getByRole("button", { name: /calendar items?/ });
  await expect(dates).toHaveCount(31);
  // Partial weeks must line up with the full weeks between them.
  const centers = await dates.evaluateAll(nodes => nodes.map(node => {
    const { x, width } = node.getBoundingClientRect();
    return x + width / 2;
  }));
  for (let day = 7; day < centers.length; day++) {
    expect(Math.abs(centers[day] - centers[day - 7])).toBeLessThan(1);
  }
  await button("Week").click();
  await expect(dates).toHaveCount(7);
  const cells = await dates.evaluateAll(nodes => nodes.map(node => {
    const { y, right } = node.getBoundingClientRect();
    const range = document.createRange();
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode()!;
    range.selectNodeContents(text);
    return { y, right, numberY: range.getBoundingClientRect().y };
  }));
  expect(new Set(cells.map(cell => cell.y)).size).toBe(1);
  expect(new Set(cells.map(cell => cell.numberY)).size).toBe(1);
  expect(Math.max(...cells.map(cell => cell.right))).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: /^Friday, January 1,/ }).click();
  await expect(page.getByText("January 2027", { exact: true })).toBeVisible();
  await button("Month").click();
  await expect(dates).toHaveCount(31);
  await expect(page.getByRole("button", { name: /^Friday, January 1,/, pressed: true })).toBeVisible();
  await button("Today").click();
  await expect(page.getByRole("button", { name: /, today,/, pressed: true })).toBeVisible();
});

test("Calendar scheduling uses compact choices and preserves selected date and timezone", async ({
  page,
}) => {
  const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  await page.goto(`/calendar?date=${date}`);
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "+ Schedule", exact: true }).click();
  await page.screenshot({
    path: test.info().outputPath("calendar-schedule-menu.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.getByLabel("Plan name", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`startDate=${date}`));
  await expect(page).toHaveURL(/timezone=America/);
});

test("Calendar itineraries open individual Beacons and restore their expanded state", async ({
  page,
}) => {
  await page.goto("/calendar");
  await startDemoFromEntry(page);
  const itinerary = page
    .getByRole("button", { name: /Coffee, art,? and a lakefront walk/ })
    .first();
  await expect(itinerary).toBeVisible();
  await itinerary.click();
  await expect(page.getByTestId("calendar-itinerary")).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("calendar-itinerary.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: /^Open Beacon:/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/activity\/[^/]+$/);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByTestId("calendar-itinerary")).toBeVisible();
  await page.getByRole("button", { name: "Open Plan", exact: true }).click();
  await expect(page).toHaveURL(/\/plan\//);
  const planUrl = page.url();
  await page.getByRole("button", { name: /^Plan stop 1:/ }).click();
  await page
    .getByRole("button", { name: "Open Beacon", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("activity-detail-hero")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(planUrl);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByTestId("calendar-itinerary")).toBeVisible();
});

for (const width of [320, 390]) {
  for (const appearance of ["light", "dark"] as const) {
    test(`direct Beacon Back exits Chat then falls back safely · ${width}px ${appearance}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({
        reducedMotion: width === 320 ? "reduce" : "no-preference",
      });
      await page.addInitScript(
        (value) => localStorage.setItem("beacon.appearance", value),
        appearance,
      );
      // A presentation hint must not manufacture a Map origin or navigation history.
      await page.goto(
        `/activity/demo-tools?tab=chat${width === 320 ? "&from=map" : ""}`,
      );
      await startDemoFromEntry(page);
      const detailUrl = page.url();
      await expect(
        page.getByRole("textbox", { name: "Message", exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Back to Overview", exact: true })
        .click();
      await expect(page).toHaveURL(detailUrl);
      await expect(
        page.getByRole("tab", { name: "Overview", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      await expect(
        page.getByRole("tab", { name: "People", exact: true }),
      ).toHaveAttribute("aria-selected", "false");
      await expect(
        page.getByRole("textbox", { name: "Message", exact: true }),
      ).toHaveCount(0);
      await expect(page.getByTestId("activity-detail-hero")).toHaveCount(1);
      await expect(page.getByTestId("activity-detail-hero")).toBeVisible();
      await page.screenshot({
        path: test
          .info()
          .outputPath(`${appearance}-${width}-beacon-overview.png`),
        fullPage: true,
      });
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await expect(page).toHaveURL(/\/activities$/);
      await expect(
        page.getByRole("tab", { name: "Beacons", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
    });
  }
}

test("an unavailable Beacon ignores tool hints and retains its explicit exit", async ({
  page,
}) => {
  await page.goto("/activity/missing-beacon?tab=people&tool=chat&from=map");
  await startDemoFromEntry(page);
  await expect(page.getByTestId("activity-detail-hero")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to activities", exact: true })
    .click();
  await expect(page).toHaveURL(/\/activities$/);
});
