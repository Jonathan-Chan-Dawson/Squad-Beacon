import { expect, test } from "@playwright/test";
import { makeBeaconDraft } from "../../src/features/planning/domain";
import type { PlanningThread } from "../../src/features/planning/types";
import { makeDemo } from "../../src/shared/demo";
import { mockOnboardingAccount } from "./onboardingAccount";

test("empty Activity keeps its sections, notification entry, and Browse filters", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 430, height: 844 });
  await mockOnboardingAccount(page, {
    configureSnapshot(data) {
      data.activities = [];
      data.capabilities = { ...data.capabilities, living_activity: true };
    },
  });
  await page.goto("/activities");
  const timeline = page.getByTestId("home-personal-timeline");
  await expect(
    timeline.getByText("Current Activity", { exact: true }),
  ).toBeVisible();
  await expect(timeline.getByText("Up Next", { exact: true })).toBeVisible();
  await expect(timeline.getByText("Plans", { exact: true })).toBeVisible();
  await expect(page.getByTestId("home-explore-beacons")).toBeVisible();
  const notifications = page
    .getByRole("button", { name: /^Notifications/ })
    .filter({ hasText: "Notifications" });
  await expect(notifications).toBeVisible();
  await timeline.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("beacons-empty-430.png") });
  await notifications.click();
  await expect(page).toHaveURL(/responses.*section=updates/);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/your-activity");
  await expect(page.getByTestId("your-activity-now-section")).toBeVisible();
  await expect(
    page.getByTestId("your-activity-upcoming-section"),
  ).toBeVisible();
  await expect(
    page.getByText("Nothing scheduled right now.", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("your-activity-empty-320.png"),
  });
  await page.goto("/browse-beacons");
  await expect(page.getByTestId("browse-beacons-filter-button")).toBeVisible();
  await expect(page.getByText("All Beacons", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.screenshot({ path: info.outputPath("browse-filters-320.png") });
});

for (const [width, appearance] of [
  [320, "light"],
  [390, "dark"],
  [430, "light"],
] as const) {
  test(`closed planning is readable and actionable at ${width}px in ${appearance}`, { tag: "@release" }, async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(
      (mode) => localStorage.setItem("beacon.appearance", mode),
      appearance,
    );
    await mockOnboardingAccount(page, {
      configureSnapshot(data, viewer) {
        const now = Date.now();
        const friend = "92222222-2222-4222-8222-222222222222";
        const stamp = new Date(now).toISOString();
        const payload = makeBeaconDraft(new Date(now + 48 * 3600000), 60);
        data.capabilities = { ...data.capabilities, connected_planning: true };
        data.friendships.push({
          id: "planning-friend",
          sender_id: friend,
          recipient_id: viewer,
          status: "accepted",
        });
        const base = {
          owner_id: viewer,
          coowner_ids: [],
          body: "",
          audience: "friends",
          audience_id: null,
          deadline_at: new Date(now - 60_000).toISOString(),
          status: "open",
          payload,
          winner_proposal_id: null,
          replaced_from_proposal_id: null,
          materialized_activity_id: null,
          created_at: stamp,
          resolved_at: null,
          resolution_policy: "explicit",
        } satisfies Omit<PlanningThread, "id" | "kind" | "title">;
        data.planning_threads.push(
          {
            ...base,
            id: "closed-interest",
            kind: "ping",
            title: "Interest in an evening at the lakefront",
            interest_target: 2,
          },
          {
            ...base,
            id: "closed-time",
            kind: "time",
            title: "Find a time to meet for dinner",
            slots_revision: 1,
          },
          {
            ...base,
            id: "closed-vote",
            kind: "vote",
            title: "Choose a weekend activity with friends",
          },
          {
            ...base,
            id: "closed-draw",
            kind: "draw",
            title: "Draw an activity for this weekend",
          },
        );
        data.planning_ping_responses.push({
          thread_id: "closed-interest",
          user_id: friend,
          response: "interested",
          auto_rsvp: false,
          created_at: stamp,
          updated_at: stamp,
        });
        data.planning_slots = [0, 1, 2].map((offset) => ({
          id: `closed-slot-${offset}`,
          thread_id: "closed-time",
          starts_at: new Date(
            Date.parse(payload.starts_at) + offset * 3600000,
          ).toISOString(),
          ends_at: new Date(
            Date.parse(payload.ends_at) + offset * 3600000,
          ).toISOString(),
          timezone: "America/Chicago",
          retired_at: null,
        }));
        data.planning_availability = [
          {
            thread_id: "closed-time",
            user_id: friend,
            slots_revision: 1,
            answers: {
              "closed-slot-0": "yes",
              "closed-slot-1": "yes",
              "closed-slot-2": "no",
            },
            none_work: false,
            updated_at: stamp,
          },
        ];
        for (const threadId of ["closed-vote", "closed-draw"]) {
          data.planning_proposals.push(
            ...["Bowling", "Evening walk"].map((title, index) => ({
              id: `${threadId}-option-${index}`,
              thread_id: threadId,
              author_id: viewer,
              payload: { ...payload, title },
              approved: true,
              disqualified_at: null,
              created_at: stamp,
              activity_id: null,
            })),
          );
        }
        data.planning_votes.push(
          {
            thread_id: "closed-vote",
            proposal_id: "closed-vote-option-0",
            user_id: viewer,
            created_at: stamp,
          },
          {
            thread_id: "closed-vote",
            proposal_id: "closed-vote-option-1",
            user_id: friend,
            created_at: stamp,
          },
        );
      },
    });
    await page.goto("/council/closed-interest");
    await expect(
      page.getByLabel("1 Interested · 0 Maybe · 0 Pass", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Review & Create Beacon" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Interested", exact: true }),
    ).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("interest-closed.png") });

    await page.goto("/council/closed-time");
    await expect(page.getByText("2 tied", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save Availability" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Choose a time", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("radiogroup", { name: "Final time" }).getByRole("radio"),
    ).toHaveCount(3);
    await page.screenshot({ path: info.outputPath("time-closed.png") });

    await page.goto("/council/closed-vote");
    await expect(page.getByText("2-way tie", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirm & Create Beacon" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Full results" }),
    ).toHaveCount(0);
    await expect(page.getByText("1 vote", { exact: true })).toHaveCount(2);
    await expect(page.getByText("50%", { exact: true })).toHaveCount(2);
    await page.screenshot({ path: info.outputPath("vote-closed.png") });

    await page.goto("/council/closed-draw");
    await expect(
      page.getByText("2 eligible choices", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/^Draw selected/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Run Draw" })).toBeVisible();
    await page.getByRole("button", { name: "Eligible choices" }).click();
    await expect(page.getByText("Evening walk", { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath("draw-closed.png") });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("compact saved responses and completed decisions feel consistent", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockOnboardingAccount(page, {
    configureSnapshot(data, viewer) {
      const now = Date.now();
      const stamp = new Date(now).toISOString();
      const friend = "92222222-2222-4222-8222-222222222222";
      const draft = makeBeaconDraft(new Date(now + 48 * 3600000), 60);
      const beacon = makeDemo().activities.find(
        ({ id }) => id === "demo-draw-beacon",
      )!;
      data.capabilities = { ...data.capabilities, connected_planning: true };
      data.friendships.push({
        id: "saved-friend",
        sender_id: friend,
        recipient_id: viewer,
        status: "accepted",
      });
      for (const kind of ["ping", "time", "vote", "draw"] as const) {
        const thread = {
          owner_id: friend,
          coowner_ids: [],
          kind,
          title: "Meet up after work",
          body: "",
          audience: "friends",
          audience_id: null,
          deadline_at: new Date(now + 86400000).toISOString(),
          status: "open",
          payload: draft,
          winner_proposal_id: null,
          replaced_from_proposal_id: null,
          materialized_activity_id: null,
          created_at: stamp,
          resolved_at: null,
          resolution_policy: "explicit",
          slots_revision: 1,
        } satisfies Omit<PlanningThread, "id">;
        const activityId = `completed-${kind}-beacon`;
        data.activities.push({
          ...beacon,
          id: activityId,
          owner_id: viewer,
          audience: "private",
          audience_id: null,
          viewer_can_access: true,
        });
        data.planning_threads.push(
          { ...thread, id: `saved-${kind}` },
          {
            ...thread,
            id: `completed-${kind}`,
            status: "resolved",
            title: "Meet-up decision",
            materialized_activity_id: activityId,
            resolved_at: stamp,
            winner_proposal_id:
              kind === "draw" || kind === "vote"
                ? `completed-${kind}-option`
                : null,
          },
        );
        if (kind === "vote" || kind === "draw") {
          for (const stage of ["saved", "completed"]) {
            const id = `${stage}-${kind}`;
            data.planning_proposals.push({
              id: `${id}-option`,
              thread_id: id,
              author_id: friend,
              payload: draft,
              approved: true,
              disqualified_at: null,
              created_at: stamp,
              activity_id: stage === "completed" ? activityId : null,
            });
          }
        }
      }
      data.planning_ping_responses.push({
        thread_id: "saved-ping",
        user_id: viewer,
        response: "interested",
        auto_rsvp: false,
        created_at: stamp,
        updated_at: stamp,
      });
      data.planning_votes.push({
        thread_id: "saved-vote",
        user_id: viewer,
        proposal_id: "saved-vote-option",
        created_at: stamp,
      });
      data.planning_slots = ["saved", "completed"].map((stage) => ({
        id: `${stage}-slot`,
        thread_id: `${stage}-time`,
        starts_at: draft.starts_at,
        ends_at: draft.ends_at,
        timezone: "UTC",
        retired_at: null,
      }));
      data.planning_availability = [
        {
          thread_id: "saved-time",
          user_id: viewer,
          slots_revision: 1,
          answers: { "saved-slot": "yes" },
          none_work: false,
          updated_at: stamp,
        },
      ];
    },
  });
  for (const kind of ["ping", "time", "vote", "draw"]) {
    await page.goto(`/responses?threadId=saved-${kind}`);
    const row = page.getByTestId(`decision-row-saved-${kind}`);
    await expect(row).toBeVisible();
    await expect(
      row.getByRole("button", { name: "Edit response" }),
    ).toHaveCount(kind === "draw" ? 0 : 1);
    await expect(row.getByRole("radio")).toHaveCount(0);
    await row.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`${kind}-saved-or-no-response.png`),
    });
    await page.goto(`/responses?threadId=completed-${kind}`);
    const completed = page.getByTestId(`decision-row-completed-${kind}`);
    await expect(
      completed.getByRole("button", { name: "View Beacon" }),
    ).toBeVisible();
    await expect(
      completed.getByRole("button", { name: "Original planning results" }),
    ).toBeVisible();
    await completed.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`${kind}-completed.png`) });
  }
});

test("choice and audience menus keep editing reachable at phone width", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockOnboardingAccount(page);
  await page.goto("/planning/create?kind=vote");
  const option = page.getByRole("textbox", { name: "Activity option" }).first();
  await option.fill("A long activity choice that still fits inside the editor");
  await page
    .getByRole("button", { name: /^More for A long activity choice/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Edit details or location" }),
  ).toBeInViewport();
  await page.screenshot({
    path: info.outputPath("choice-editor-menu.png"),
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(option).toHaveValue(
    "A long activity choice that still fits inside the editor",
  );
  await page.getByRole("button", { name: /^Who can respond/ }).click();
  const audience = page.getByRole("dialog", { name: "Who can respond?" });
  await expect(audience.getByText("Friends", { exact: true })).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.screenshot({
    path: info.outputPath("audience-editor-320.png"),
    animations: "disabled",
  });
});
