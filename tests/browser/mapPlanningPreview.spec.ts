import { expect, test } from "@playwright/test";
import { makeBeaconDraft } from "../../src/features/planning/domain";
import { makeDemo } from "../../src/shared/demo";
import { mockOnboardingAccount } from "./onboardingAccount";

for (const [kind, label] of [
  ["ping", "Ping"], ["time", "Find a Time"], ["vote", "Vote"], ["draw", "Random Draw"],
] as const) {
  test(`${label} Map pin previews and opens the full item`, { tag: "@release" }, async ({ page }, info) => {
    const title = `${label} at the lakefront`;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(
      (appearance) => localStorage.setItem("beacon.appearance", appearance),
      kind === "time" || kind === "draw" ? "light" : "dark",
    );
    await mockOnboardingAccount(page, {
      configureSnapshot(data, viewer) {
        const starts = new Date(Date.now() + 48 * 3600000);
        const payload = {
          ...makeBeaconDraft(starts, 60),
          title,
          label: "Lakefront Park",
          latitude: 41.88,
          longitude: -87.62,
          timezone: "America/Chicago",
        };
        const deadline = new Date(Date.now() + 24 * 3600000).toISOString();
        const host = "92222222-2222-4222-8222-222222222222";
        data.friendships.push({ id: "planning-friends", sender_id: host, recipient_id: viewer, status: "accepted" });
        data.planning_threads.push({
          id: "map-planning", owner_id: host, coowner_ids: [viewer], kind, title,
          body: "", audience: "friends", audience_id: null, deadline_at: deadline,
          status: "open", payload: kind === "ping" || kind === "time" ? payload : null,
          winner_proposal_id: null, replaced_from_proposal_id: null, materialized_activity_id: null,
          created_at: new Date().toISOString(), resolved_at: null,
        });
        if (kind === "ping") {
          const participant = "95555555-5555-4555-8555-555555555555";
          const stamp = new Date().toISOString();
          data.profiles.push({ ...data.profiles[0], id: participant, name: "Riley Park", viewer_can_view_full_profile: true });
          data.friendships.push({ id: "ping-participant", sender_id: host, recipient_id: participant, status: "accepted" });
          data.planning_ping_responses.push({
            thread_id: "map-planning", user_id: participant, response: "interested",
            auto_rsvp: false, created_at: stamp, updated_at: stamp,
          });
        }
        if (kind === "time") data.planning_slots = [0, 1, 2].map((offset) => ({
          id: `slot-${offset}`, thread_id: "map-planning",
          starts_at: new Date(starts.getTime() + offset * 86400000).toISOString(),
          ends_at: new Date(starts.getTime() + offset * 86400000 + 3600000).toISOString(),
          timezone: "America/Chicago", retired_at: null,
        }));
        if (kind === "vote" || kind === "draw")
          data.planning_proposals.push(...[1, 2, 3, 4].map((index) => ({
            id: `option-${index}`, thread_id: "map-planning", author_id: viewer,
            payload: { ...payload, title: `Option ${index}`, latitude: index === 1 ? payload.latitude : null, longitude: index === 1 ? payload.longitude : null },
            approved: true, disqualified_at: null, created_at: new Date().toISOString(), activity_id: null,
          })));
      },
    });
    await page.goto("/council/map-planning");
    await page.getByRole("button", { name: "Decision actions", exact: true }).click();
    await page.screenshot({ path: info.outputPath(`${kind}-decision-menu.png`) });
    if (kind === "vote" || kind === "draw") {
      await page.getByRole("button", { name: "Choices", exact: true }).click();
      const choices = page.getByRole("dialog", { name: kind === "vote" ? "Vote choices" : "Draw choices" });
      await choices.getByText("Option 4", { exact: true }).scrollIntoViewIfNeeded();
      await expect(choices.getByText("Option 4", { exact: true })).toBeInViewport();
      await page.screenshot({ path: info.outputPath(`${kind}-choices.png`) });
      await choices.getByRole("button", { name: "Show on Map", exact: true }).click();
      await expect(page.getByTestId("map-decision-focus")).toContainText("1 mapped choice");
    } else {
      await page.getByRole("button", { name: "Show on Map", exact: true }).click();
    }
    await page.getByRole("button", { name: new RegExp(`^${label}: ${kind === "vote" || kind === "draw" ? "Option 1" : title}`) }).click();
    const preview = page.getByTestId("map-planning-preview");
    await expect(preview).toContainText(title);
    await expect(page.getByTestId("map-planning-callout")).toBeVisible();
    await expect(page.getByRole("dialog", { name: label, exact: true })).toHaveCount(0);
    await expect(preview).toContainText("Lakefront Park");
    if (kind === "ping") await expect(preview.getByText("1 interested", { exact: true })).toBeVisible();
    await expect(page.getByTestId("map-planning-projector")).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${kind}-map.png`) });
    if (kind === "time") {
      await expect(preview.getByTestId(/^time-option-/)).toHaveCount(0);
      await expect(preview.getByText("+1 more time", { exact: true })).toBeVisible();
    }
    if (kind === "vote" || kind === "draw") {
      await expect(preview.getByText("Option 4", { exact: true })).toHaveCount(0);
      await expect(preview.getByRole("radio")).toHaveCount(0);
    }
    if (kind !== "ping") {
      const more = preview.getByRole("button", { name: /more (time|choice)/ });
      await more.click();
      if (kind !== "time") await expect(preview.getByText("Option 4", { exact: true })).toBeVisible();
      await preview.getByRole("button", { name: "Show fewer" }).click();
      await expect(more).toBeVisible();
    }
    const action = { ping: "View Ping", time: "Choose your times", vote: "Open vote", draw: "View draw" }[kind];
    await expect(preview.getByRole("button", { name: action, exact: true })).toBeInViewport({ ratio: 1 });
    await preview.getByRole("button", { name: action, exact: true }).click();
    await expect(page).toHaveURL(/\/council\/map-planning/);
    await expect(page.getByRole("button", { name: "Decision actions", exact: true })).toBeVisible();
    if (kind === "time") {
      await expect(page.getByTestId(/^time-option-/).filter({ visible: true })).toHaveCount(3);
    }
    await page.screenshot({ path: info.outputPath(`${kind}-detail.png`) });
    await page.goBack();
    if (kind === "vote" || kind === "draw") {
      const exit = page.getByRole("button", { name: `Exit ${label} Focus`, exact: true });
      await expect(exit).toBeVisible();
      await exit.click();
      await expect(page.getByTestId("map-decision-focus")).toHaveCount(0);
    } else await expect(page.getByRole("button", { name: `Remove ${title} filter`, exact: true })).toBeVisible();
  });
}

test("Ping place selection keeps the original draft on confirm and cancel", async ({ page }) => {
  await mockOnboardingAccount(page);
  await page.goto("/planning/create?kind=ping&sessionId=ping-location-check");
  const title = page.getByRole("textbox", { name: "What’s the idea?" });
  await title.fill("Keep this Ping draft");
  const more = page.getByRole("button", { name: "More options", exact: true });
  await more.click();
  await page.getByRole("button", { name: "Choose location on Map", exact: true }).click();
  await page.locator(".leaflet-container").last().click({ position: { x: 190, y: 380 }, force: true });
  const placement = page.getByTestId("map-place-confirmation").last();
  await placement.getByRole("button", { name: "Use This Location", exact: true }).click();
  await expect(title).toHaveValue("Keep this Ping draft");
  if (await more.getAttribute("aria-expanded") === "false") await more.click();
  const adjust = page.getByRole("button", { name: "Adjust on Map", exact: true });
  await adjust.click();
  await placement.getByRole("button", { name: "Cancel location placement", exact: true }).click();
  await expect(title).toHaveValue("Keep this Ping draft");
  if (await more.getAttribute("aria-expanded") === "false") await more.click();
  await expect(adjust).toBeVisible();
});

test("a linked Beacon card can focus its Random Draw", { tag: "@release" }, async ({ page }, info) => {
  await mockOnboardingAccount(page, {
    configureSnapshot(data, viewer) {
      const demo = makeDemo();
      const beacon = demo.activities.find(({ id }) => id === "demo-draw-beacon")!;
      const place = demo.places.find(({ activity_id }) => activity_id === beacon.id)!;
      const draw = demo.planning_threads.find(({ id }) => id === "demo-draw-result")!;
      data.activities.push({ ...beacon, owner_id: viewer, audience: "private", audience_id: null, viewer_can_access: true });
      data.places.push(place);
      data.planning_threads.push({ ...draw, owner_id: viewer, audience: "private", audience_id: null });
    },
  });
  await page.goto("/council/demo-draw-result");
  await expect(page.getByRole("button", { name: "View Beacon" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("draw-completed.png") });
  await page.getByRole("button", { name: "Decision actions", exact: true }).click();
  await page.getByRole("button", { name: "Show on Map", exact: true }).click();
  const filter = page.getByRole("button", { name: "Exit Random Draw Focus", exact: true });
  await expect(filter).toBeVisible();
  const badge = page.getByTestId("map-decision-beacon-badge");
  await expect(badge).toBeVisible();
  const rimColor = await badge.evaluate((node) => getComputedStyle(node).borderTopColor);
  await expect(badge.locator("svg path")).toHaveCSS("stroke", rimColor);
  await page.locator('button[aria-label^="Map: A surprise crew meetup"]').click();
  const related = page.getByRole("button", { name: /^Show Random Draw on Map/ });
  await expect(related).toBeInViewport({ ratio: 0.9 });
  const openBeacon = page.getByTestId("map-tooltip-card").getByRole("button", { name: /^(Hosting management|Open Beacon)$/ });
  await expect(openBeacon).toBeInViewport({ ratio: 0.98 });
  await page.screenshot({ path: info.outputPath("linked-draw.png") });
  await related.click();
  await expect(filter).toBeVisible();
  await expect(related).toHaveCount(0);
  await filter.click();
  await expect(filter).toHaveCount(0);
});

test("a mixed cluster lists planning separately and opens its projected pin", async ({ page }) => {
  const coordinate = { latitude: 41.881, longitude: -87.633 };
  await page.addInitScript((center) => {
    const radius = 0.02;
    localStorage.setItem("beacon.map-device.v2", JSON.stringify({
      hintsSeen: 3,
      camera: { center, zoom: 14, bounds: {
        north: center.latitude + radius, south: center.latitude - radius,
        west: center.longitude - radius, east: center.longitude + radius,
      } },
    }));
  }, coordinate);
  await mockOnboardingAccount(page, {
    configureSnapshot(data, viewer) {
      const base = makeDemo().activities.find((row) => row.id === "a1")!;
      const starts = new Date(Date.now() + 48 * 3600000);
      const draft = { ...makeBeaconDraft(starts, 60), title: "Park group Ping", label: "The park", ...coordinate };
      data.activities.push({
        ...base, id: "mixed-map-beacon", owner_id: viewer, audience: "private", audience_id: null,
        title: "Park Beacon", starts_at: draft.starts_at, ends_at: draft.ends_at, viewer_can_access: true,
      });
      data.places.push({ ...coordinate, activity_id: "mixed-map-beacon", label: "The park", online_url: null });
      data.planning_threads.push({
        id: "mixed-map-ping", owner_id: viewer, coowner_ids: [], kind: "ping", title: draft.title, body: "",
        audience: "private", audience_id: null, deadline_at: new Date(Date.now() + 86400000).toISOString(),
        status: "open", payload: draft, winner_proposal_id: null, replaced_from_proposal_id: null,
        materialized_activity_id: null, created_at: new Date().toISOString(), resolved_at: null,
      });
    },
  });
  await page.goto("/activities");
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const cluster = page.locator('[data-beacon-count="1"][data-planning-count="1"]').first();
  await expect(cluster.locator('[data-count-kind="planning"]')).toContainText("1");
  await cluster.getByTestId("map-cluster-count").click();
  const nearby = page.getByTestId("map-nearby-panel");
  await expect(nearby).toContainText("Park Beacon");
  await nearby.getByRole("button", { name: "Preview Park group Ping", exact: true }).click();
  await expect(page.getByTestId("map-planning-preview")).toContainText("Park group Ping");
  const pin = page.getByRole("button", { name: /^Ping: Park group Ping/ });
  await expect(pin.getByTestId("map-planning-projector")).toBeVisible();
  await expect(pin.getByTestId("map-planning-face")).toHaveCSS("width", "28px");
});
