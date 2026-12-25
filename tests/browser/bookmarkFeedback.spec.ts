import { expect, test } from "@playwright/test";
import { DEMO_ID, makeDemo } from "@/src/shared/demo";
import { mockOnboardingAccount } from "./onboardingAccount";

test("bookmark feedback precedes the receipt, blocks duplicates and recovers from rejection", async ({ page }) => {
  await page.setViewportSize({width: 375, height: 760});
  await mockOnboardingAccount(page, {
    viewer: DEMO_ID, eligible: false, surveyStatus: "skipped",
    configureSnapshot(data) {
      const demo = makeDemo();
      const activity = demo.activities.find(item => item.id === "demo-tools")!;
      data.activities = [{ ...activity, viewer_can_access: true }];
      data.is_demo = false;
      data.profiles[0].onboarding_survey_status = "skipped";
    },
  });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const writes: {saved: boolean; activity_id: string; expected_actor_id: string}[] = [];
  await page.route("**/rpc/beacon_action*", async route => {
    const body = route.request().postDataJSON();
    if (body?.action !== "save_beacon") return route.fallback();
    writes.push(body.payload);
    const { activity_id, saved } = body.payload;
    if (writes.length === 1) {
      await pending;
      return route.fulfill({ status: 400, json: { message: "Bookmark rejected", code: "P0001" } });
    }
    return route.fulfill({json: {activity_id, saved}});
  });
  await page.goto("/browse-beacons");
  const save = page.locator('[aria-label="Save Beacon"]:visible').first();
  await expect(save).toBeVisible({timeout: 15000});
  const card = page.getByTestId(/^beacon-feed-card-/).filter({has: page.locator('[aria-label="Save Beacon"]')}).first();
  const id = await card.getAttribute("data-testid");
  const target = page.getByTestId(id!);
  const saved = target.getByRole("button", {name:"Unsave Beacon",exact:true});
  const unsaved = target.getByRole("button", {name:"Save Beacon",exact:true});
  await unsaved.click();
  await expect(saved).toBeDisabled();
  await expect.poll(() => writes.length).toBe(1);
  await saved.dispatchEvent("click");
  expect(writes[0].expected_actor_id).toBe(DEMO_ID);
  release();
  await expect(unsaved).toBeEnabled();
  await expect(target.getByText(/Bookmark rejected/)).toBeVisible();
  expect(writes.length).toBe(1);
  await unsaved.click();
  await expect(saved).toBeEnabled();
  await saved.click();
  await expect(unsaved).toBeEnabled();
  expect(writes.map(w => w.saved)).toEqual([true, true, false]);
});
