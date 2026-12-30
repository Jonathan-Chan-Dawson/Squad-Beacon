import { expect, test, type Page } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";
import { makeDemo } from "../../src/shared/demo";
import { planningKindLabels } from "../../src/features/planning/planningLabels";

async function home(page: Page) {
  await mockOnboardingAccount(page, { signedOut: true });
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await expect(page.getByTestId("friends-right-now")).toBeVisible();
  await page.getByRole("button", { name: "People options" }).click();
}

test("a shared Beacon opens directly from its own Your People action", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await home(page);
  const rail = page.getByTestId("friends-right-now");
  await rail.getByRole("button", { name: "All", exact: true }).click();
  const beacon = rail.getByTestId("your-people-card").getByRole("button", { name: /^Open Beacon:/ }).first();
  await expect(beacon).toBeVisible();
  const tiles = rail.getByTestId("your-people-card");
  await expect(rail.getByTestId("your-people-self")).toBeInViewport({ ratio: 0.99 });
  await expect(tiles.nth(1)).toBeInViewport({ ratio: 0.99 });
  await expect(tiles.nth(2)).not.toBeInViewport();
  await expect(tiles.first().getByRole("button", { name: /^Open (Beacon|activity|Ping|Vote|Draw|Find a Time):/i })).toBeVisible();
  await expect.poll(async () => {
    const heights = await tiles.evaluateAll((nodes) => nodes.slice(0, 4).map((node) => node.getBoundingClientRect().height));
    return Math.max(...heights) - Math.min(...heights);
  }).toBeLessThan(1);
  await rail.screenshot({ path: ".expo/your-people/browsing-390.png" });
  await beacon.press("Enter");
  await expect(page.getByTestId("activity-detail-hero")).toBeVisible();
});

for (const width of [320, 390, 1024]) {
  for (const appearance of ["light", "dark"]) {
    test(
      "Your People scope and planning at " + width + "px " + appearance,
      async ({ page }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(
          (mode) => localStorage.setItem("beacon.appearance", mode),
          appearance,
        );
        await home(page);
        const rail = page.getByTestId("friends-right-now");
        const carousel = rail.getByTestId("your-people-carousel");
        const self = carousel.getByTestId("your-people-self");
        const activity = page.getByTestId("home-personal-timeline");
        await expect(self).toContainText("You");
        expect((await rail.boundingBox())!.y).toBeLessThan((await activity.boundingBox())!.y);
        const seeAll = rail.getByRole("button", { name: /^See all \d+ friends$/ });
        const totalLabel = await seeAll.getAttribute("aria-label");
        for (const name of ["Free", "Favorites", "In Beacons", "All"]) {
          const filter = rail.getByRole("button", { name: name === "All" ? /^All$/ : new RegExp(`^${name} · `) });
          await filter.click();
          await expect(filter).toHaveAttribute("aria-pressed", "true");
          await expect(self).toBeVisible();
          await expect(seeAll).toHaveAttribute("aria-label", totalLabel!);
        }
        await rail.getByRole("button", { name: "All", exact: true }).click();
        const cards = carousel.getByTestId(/^social-friend-/);
        expect(await cards.count()).toBeGreaterThan(1);
        expect((await self.boundingBox())!.x).toBeLessThan((await cards.first().boundingBox())!.x);
        await cards.first().press("Enter");
        const detail = page.getByRole("dialog", { name: "Status & activity", exact: true });
        await expect(detail).toBeVisible();
        await detail.getByRole("button", { name: "Plan Together", exact: true }).click();
        await expect(page).toHaveURL(/\/create\?/);
        expect(JSON.parse(new URL(page.url()).searchParams.get("inviteeIds")!)).toHaveLength(1);
        await page.goBack();
        await expect(self).toBeVisible();
        expect(await carousel.evaluate((node) => node.scrollWidth)).toBeGreaterThan((await carousel.boundingBox())!.width);
        await carousel.evaluate((node) => node.scrollBy({ left: 260 }));
        await expect.poll(() => carousel.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
        await carousel.evaluate((node) => node.scrollTo({ left: 0 }));
        await page.screenshot({
          path: ".expo/your-people/home-" + width + "-" + appearance + ".png",
        });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      },
    );
  }
}

test("Saved & Tools shortcuts enter their existing destinations directly", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await home(page);
  const tools = page.getByTestId("saved-tools-entry");
  for (const [title, destination] of [
    ["Plans", "/plans"],
    ["Saved", "/my-collection?section=saved"],
    ["Templates", "/my-collection?section=templates"],
    ["Library", "/library"],
  ]) {
    await tools.getByRole("button", { name: title, exact: true }).click();
    await expect(page).toHaveURL(
      new RegExp(destination.replace("?", "\\?") + "$"),
    );
    await page.goBack();
  }
});

test("directory search never narrows homepage counts", async ({
  page,
}) => {
  await home(page);
  const rail = page.getByTestId("friends-right-now");
  const countLabel = rail.getByRole("button", { name: /^See all \d+ friends$/ });
  const count = await countLabel.getAttribute("aria-label");
  await countLabel.click();
  const directory = page.getByTestId("friends-screen");
  await directory
    .getByLabel("Search people and groups", { exact: true })
    .fill("no-match-example");
  await directory
    .getByRole("button", { name: "Back to Beacons", exact: true })
    .click();
  await expect(countLabel).toHaveAttribute("aria-label", count!);
});

test("Your People remembers the vertical preview and Plans opens from Your Activity", async ({ page }, info) => {
  test.setTimeout(90_000);
  await home(page);
  const people = page.getByTestId("friends-right-now");
  const list = people.getByTestId("your-people-list");
  const vertical = people.getByRole("button", { name: "Vertical list", exact: true });
  const horizontal = people.getByRole("button", { name: "Horizontal cards", exact: true });
  await expect(horizontal).toHaveAttribute("aria-pressed", "true");
  await vertical.click();
  await expect(vertical).toHaveAttribute("aria-pressed", "true");
  await expect(list.getByTestId("your-people-self")).toBeVisible();
  const cards = list.getByTestId("your-people-card");
  await expect(cards).toHaveCount(3);
  const heights = await cards.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
  expect(Math.max(...heights)).toBeLessThanOrEqual(94);
  await list.getByRole("button", { name: "Show more", exact: true }).click();
  await expect(cards).toHaveCount(6);
  await list.getByRole("button", { name: "Show fewer", exact: true }).click();
  await expect(cards).toHaveCount(3);
  await expect(people.getByRole("button", { name: /^See all \d+ friends$/ })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("beacon.people-layout"))).toBe("list");
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await page.getByRole("button", { name: "People options" }).click();
  await expect(vertical).toHaveAttribute("aria-pressed", "true");
  await expect(cards).toHaveCount(3);
  await people.screenshot({ path: info.outputPath("people-vertical.png") });
  const activity = page.getByTestId("home-personal-timeline");
  await activity.screenshot({ path: info.outputPath("your-activity.png") });
  await activity.getByRole("button", { name: "Plans", exact: true }).click();
  await expect(page).toHaveURL(/\/plans$/);
  await page.goBack();
  await expect(vertical).toHaveAttribute("aria-pressed", "true");
  await horizontal.click();
  await expect(people.getByTestId("your-people-carousel")).toBeVisible();
});

test("enlarged text retains the homepage filters and directory action at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await home(page);
  const rail = page.getByTestId("friends-right-now");
  await rail.evaluate((node) => {
    node.querySelectorAll<HTMLElement>('[dir="auto"]').forEach((text) => {
      const style = getComputedStyle(text);
      text.style.fontSize = parseFloat(style.fontSize) * 1.5 + "px";
      if (style.lineHeight !== "normal")
        text.style.lineHeight = parseFloat(style.lineHeight) * 1.5 + "px";
    });
  });
  await expect(rail.getByRole("button", { name: /^See all \d+ friends$/ })).toBeVisible();
  await expect(rail.getByRole("button", { name: /^Free · / })).toBeVisible();
  await rail.getByRole("button", { name: "Plan with friends" }).click();
  await expect(rail.getByRole("button", { name: "Cancel planning" })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Vertical list" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await rail.screenshot({ path: ".expo/your-people/large-text-320.png" });
});

test("phone previews show readable Beacon and planning activity across both layouts", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 1050 });
  const plans = [
    { kind: "ping", name: "Avery King-Robinson", title: "Lunch together?" },
    { kind: "time", name: "Bo", title: "Weekend meetup" },
    { kind: "vote", name: "Casey", title: "Pick a movie" },
    { kind: "draw", name: "Drew", title: "Choose a trail" },
  ] as const;
  await mockOnboardingAccount(page, {
    configureSnapshot(data, viewer) {
      const now = Date.now();
      const timestamp = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
      const people = [...plans.map(({ name }) => name), "Ellis", "Finn"];
      const ids = people.map((_, index) => `person-${index}`);
      people.forEach((name, index) => {
        const id = ids[index];
        data.profiles.push({
          ...data.profiles[0], id, name, username: id, profile_visibility: "public",
          viewer_can_view_full_profile: true,
        });
        data.friendships.push({ id, sender_id: id, recipient_id: viewer, status: "accepted" });
      });
      data.presence.push(
        { owner_id: ids[0], current_activity: null, sharing: true, availability: "available", availability_mode: "indefinite" },
        { owner_id: ids[1], current_activity: null, sharing: true, availability: "busy", availability_mode: "timed", availability_until: timestamp(180) },
      );
      data.favorites.push({ owner_id: viewer, kind: "friend", target_id: ids[0] });
      for (const [index, { kind, title }] of plans.entries()) {
        data.planning_threads.push({
          id: `plan-${kind}`, owner_id: ids[index], kind, title,
          coowner_ids: [], body: "", audience: "friends", audience_id: null,
          deadline_at: timestamp(120), status: "open", payload: null,
          winner_proposal_id: null, replaced_from_proposal_id: null,
          materialized_activity_id: null, created_at: timestamp(-15), resolved_at: null,
        });
      }
      const source = makeDemo().activities[0];
      data.activities.push(
        { ...source, id: "study-soon", owner_id: ids[4], title: "Library study", mode: "squad", status: "scheduled",
          starts_at: timestamp(40), ends_at: timestamp(100), audience: "friends", audience_id: null,
          plan_id: null, viewer_can_read: true, viewer_can_access: true },
        { ...source, id: "planning-note", owner_id: ids[0], title: "A quick break between classes", mode: "solo", status: "scheduled",
          starts_at: timestamp(-15), ends_at: timestamp(100), audience: "friends", audience_id: null,
          plan_id: null, solo_purpose: "status_note", viewer_can_read: true, viewer_can_access: true },
      );
    },
  });
  await page.goto("/activities");
  const people = page.getByTestId("friends-right-now");
  const list = people.getByTestId("your-people-list");
  await expect(people.getByRole("button", { name: "See all 6 friends" })).toBeVisible();
  await people.screenshot({ path: info.outputPath("portrait-fixture.png") });
  await people.getByRole("button", { name: "People options" }).click();
  await people.getByRole("button", { name: "Vertical list" }).click();
  await list.getByRole("button", { name: "Show more", exact: true }).click();
  await expect(list.getByText("Busy until", { exact: false })).toBeVisible();
  await expect(list.getByText("A quick break between classes")).toBeVisible();
  await expect(list.getByRole("button", { name: "Open Beacon: Library study" })).toBeVisible();
  for (const { kind, title } of plans) {
    await expect(list.getByRole("button", { name: `Open ${planningKindLabels[kind]}: ${title}` })).toBeVisible();
  }
  await people.screenshot({ path: info.outputPath("vertical-fixture.png") });
  for (const { kind, title } of plans) {
    const expand = list.getByRole("button", { name: "Show more", exact: true });
    if (await expand.isVisible()) await expand.click();
    await list.getByRole("button", { name: `Open ${planningKindLabels[kind]}: ${title}` }).click();
    await expect(page).toHaveURL(new RegExp(`/responses\\?threadId=plan-${kind}`));
    await page.goBack();
    await expect(list).toBeVisible();
  }
  const bar = people.getByTestId("people-planning-actions");
  await people.getByRole("button", { name: "Horizontal cards" }).click();
  await people.getByRole("button", { name: "Plan with friends" }).click();
  await expect(bar.getByRole("button", { name: "Beacon", exact: true })).toHaveCount(0);
  await bar.getByRole("button", { name: "Ping friends", exact: true }).click();
  await expect(page).toHaveURL(/\/planning\/create\?kind=ping/);
  await page.goBack();
  const avery = people.getByRole("checkbox", { name: plans[0].name, exact: true });
  await avery.getByText(plans[0].title, { exact: true }).click();
  await expect(avery).toBeChecked();
  await expect(people.getByTestId("your-people-self").getByRole("checkbox")).toHaveCount(0);
  await people.screenshot({ path: info.outputPath("portrait-planning.png") });
  await people.getByRole("button", { name: "Vertical list" }).click();
  await expect(avery).toBeChecked();
  await people.getByRole("button", { name: /^Favorites · / }).click();
  await expect(avery).toBeChecked();
  await people.getByRole("button", { name: "All", exact: true }).click();
  await list.getByRole("checkbox", { name: "Bo", exact: true }).click();
  await expect(bar.getByText("2 selected")).toBeVisible();
  await people.getByRole("button", { name: /^Favorites · / }).click();
  await expect(list.getByRole("checkbox", { name: "Bo", exact: true })).toHaveCount(0);
  await expect(bar.getByText("2 selected")).toBeVisible();
  await people.getByRole("button", { name: "All", exact: true }).click();
  await expect(list.getByRole("checkbox", { name: "Bo", exact: true })).toBeChecked();
  await people.screenshot({ path: info.outputPath("vertical-planning.png") });
  await expect(bar.getByRole("button", { name: "Ping friends" })).toHaveCount(0);
  await expect(bar.getByText("2 selected")).toBeVisible();
  await bar.getByRole("button", { name: "Beacon", exact: true }).click();
  await expect(page).toHaveURL(/\/create\?/);
  expect(JSON.parse(new URL(page.url()).searchParams.get("inviteeIds")!)).toEqual(["person-0", "person-1"]);
  await page.goBack();
  await bar.getByRole("button", { name: "Clear selection", exact: true }).click();
  await expect(bar.getByText("Select friends for a Beacon")).toBeVisible();
  await people.getByRole("button", { name: "Cancel planning" }).click();
  await expect(people.getByRole("checkbox")).toHaveCount(0);
  await expect(list.getByRole("button", { name: `Open ${planningKindLabels.ping}: ${plans[0].title}` })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
