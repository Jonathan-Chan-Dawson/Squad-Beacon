import { expect, test } from "@playwright/test";
import { makeBeaconDraft } from "../../src/features/planning/domain";
import { mockOnboardingAccount } from "./onboardingAccount";

for (const width of [320, 430]) {
  for (const appearance of ["light", "dark"]) {
    test(`attention destinations stay distinct at ${width}px in ${appearance}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((mode) => localStorage.setItem("beacon.appearance", mode), appearance);
      await mockOnboardingAccount(page, {
        eligible: false,
        configureSnapshot(data, viewer) {
          const host = "92222222-2222-4222-8222-222222222222";
          const requester = "93333333-3333-4333-8333-333333333333";
          const now = Date.now();
          data.profiles.push({ ...data.profiles[0], id: host, name: "Taylor", username: "taylor" });
          data.friendships.push(
            { id: "accepted", sender_id: host, recipient_id: viewer, status: "accepted" },
            { id: "incoming", sender_id: requester, recipient_id: viewer, status: "pending" },
          );
          for (const id of ["message-1", "message-2"]) data.messages.push({
            id, activity_id: null, author_id: host, recipient_id: viewer,
            body: "Want to meet?", created_at: new Date(now).toISOString(),
          });
          const title = "Meet up at the park";
          data.planning_threads.push({
            id: "pending-ping", owner_id: host, kind: "ping", title, body: "",
            coowner_ids: [], audience: "friends", audience_id: null,
            deadline_at: new Date(now + 3600000).toISOString(), status: "open",
            payload: { ...makeBeaconDraft(new Date(now + 7200000), 60), title },
            winner_proposal_id: null, replaced_from_proposal_id: null,
            materialized_activity_id: null, created_at: new Date(now).toISOString(), resolved_at: null,
          });
          data.notices.push({
            id: "update", recipient_id: viewer, body: "Your settings are up to date.",
            activity_id: null, created_at: new Date(now).toISOString(), read_at: null,
          });
        },
      });
      await page.goto("/activities");
      await expect(page.getByTestId("index-tab-badge")).toHaveCount(0);
      await expect(page.getByTestId("activities-tab-badge")).toHaveText("1", { useInnerText: true });
      await expect(page.getByTestId("squads-tab-badge")).toHaveText("1", { useInnerText: true });
      await expect(page.getByTestId("profile-tab-badge")).toHaveText("1", { useInnerText: true });
      await expect(page.getByRole("tab", { name: "Beacons", exact: true })).toHaveAccessibleDescription("1 Beacon and planning actions");
      await page.getByRole("button", { name: /^Responses & Invitations/ }).click();
      await expect(page).toHaveURL(/\/responses\?scope=beacons/);
      await expect(page.getByRole("tab", { name: "Needs Action" })).toBeVisible();
      await expect(page.getByText("Meet up at the park", { exact: true })).toBeVisible();
      await expect(page.getByText("Friend request", { exact: true })).toHaveCount(0);
      await page.goBack();
      await page.getByRole("button", { name: /^Notifications/ }).click();
      await expect(page).toHaveURL(/\/responses\?section=updates/);
      await expect(page.getByRole("tab", { name: /^Updates/ })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByText("Your settings are up to date.", { exact: false })).toBeVisible();
    });
  }
}

test("a phone-sized chat exposes reply context and notification controls", async ({ page }) => {
  const peer = "92222222-2222-4222-8222-222222222222";
  await page.setViewportSize({ width: 390, height: 844 });
  await mockOnboardingAccount(page, {
    eligible: false,
    configureSnapshot(data, viewer) {
      data.capabilities = { ...data.capabilities, smart_notifications: true };
      data.profiles.push({ ...data.profiles[0], id: peer, name: "Taylor", username: "taylor" });
      data.friendships.push({ id: "accepted", sender_id: peer, recipient_id: viewer, status: "accepted" });
      data.messages.push({
        id: "message-to-reply", activity_id: null, author_id: peer, recipient_id: viewer,
        body: "Which park?", created_at: new Date().toISOString(),
      });
    },
  });
  await page.goto(`/messages/${peer}`);
  await page.getByRole("button", { name: "Which park?", exact: true }).click();
  await page.getByRole("button", { name: "Reply to message", exact: true }).click();
  await expect(page.getByText("Replying to Which park?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel reply", exact: true }).click();
  await expect(page.getByText("Replying to Which park?", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Chat notifications", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chat notifications" });
  await expect(dialog.getByText("Mentions & replies only", { exact: true }).first()).toBeVisible();
  for (const name of ["All messages", "Mute for 1 hour", "Mute for 8 hours", "Mute for 24 hours", "Mute until I unmute"]) {
    await expect(dialog.getByRole("button", { name, exact: true })).toBeVisible();
  }
});
