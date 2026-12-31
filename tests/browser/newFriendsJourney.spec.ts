import { test, expect, type Page } from "@playwright/test";
import { guestDatabase, guestIds } from "../guestDatabase";
import { mockOnboardingAccount } from "./onboardingAccount";
import { chooseBirthday } from "./pickerActions";
import type { Data } from "../../src/shared/types";

test.use({
  viewport: { width: 320, height: 740 },
  hasTouch: true,
  reducedMotion: "reduce",
});

test("new friends can make plans from a Ping on a phone", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240_000);
  const { db, role } = await guestDatabase();
  const { guest: host, other: friend } = guestIds;
  const other = await browser.newPage({
    viewport: { width: 390, height: 760 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  // Two accounts share the migrated local database, with a transaction-scoped actor.
  async function action(
    viewer: string,
    name: string,
    payload: unknown,
    requestId?: string,
  ) {
    return db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        viewer,
      ]);
      const result = await tx.query<{ value: unknown }>(
        "select public.beacon_action($1,$2::jsonb,coalesce($3::uuid,gen_random_uuid())) as value",
        [name, JSON.stringify(payload), requestId ?? null],
      );
      return result.rows[0].value;
    });
  }
  async function snapshot(viewer: string) {
    return db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        viewer,
      ]);
      return (
        await tx.query<{ value: Data }>(
          "select public.beacon_snapshot() as value",
        )
      ).rows[0].value;
    });
  }
  async function setup(p: Page, viewer: string) {
    p.setDefaultTimeout(14000);
    await p.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1"
        ? route.continue()
        : route.abort(),
    );
    await p.addInitScript(
      (mode) => localStorage.setItem("beacon.appearance", mode),
      viewer === host ? "light" : "dark",
    );
    await mockOnboardingAccount(p, {
      viewer,
      signedOut: viewer === host,
      noProfile: viewer === host,
      eligible: viewer === host,
      sectionTutorials: true,
    });
    await p.route(
      "**/rest/v1/rpc/{beacon_snapshot,beacon_action}",
      async (route) => {
        const req = route.request();
        const body = req.postDataJSON();
        try {
          const value = req.url().endsWith("/beacon_snapshot")
            ? await snapshot(viewer)
            : await action(viewer, body.action, body.payload, body.request_id);
          await route.fulfill({ json: value ?? {} });
        } catch (error) {
          console.error(body.action, (error as Error).message);
          await route.fulfill({
            status: 400,
            json: { message: (error as Error).message },
          });
        }
      },
    );
  }
  const button = (p: Page, name: string | RegExp) =>
    p.getByRole("button", { name, exact: typeof name === "string" });
  const shot = async (p: Page, name: string) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: info.outputPath(name + ".png") });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  };
  try {
    await role("root");
    await action(friend, "onboard", {
      username: "maya_coffee",
      name: "Maya",
      birth_date: "2000-01-31",
      timezone: "UTC",
    });
    await action(friend, "update_presence", {
      availability: "available",
      availability_mode: "indefinite",
      availability_note: "Coffee?",
      availability_audience: "friends",
    });
    await setup(page, host);
    await setup(other, friend);
    await page.goto("/");
    await page.getByTestId("visitor-invitation").waitFor();
    await shot(page, "01-welcome");
    await button(page, "Create account").click();
    await page
      .getByLabel("Email", { exact: true })
      .fill("fixture@example.invalid");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sample-fixture-pass");
    await button(page, "Create account").click();
    await expect(page.getByText(/Check your email/)).toBeVisible();
    await expect(button(page, "Create account")).toHaveCount(0);
    await shot(page, "02-confirm");
    await page.goto("/auth/confirm?token_hash=fixture-email&type=email");
    await button(page, "Confirm and continue").click();
    await page.getByLabel("Your name", { exact: true }).fill("Jamie");
    await page.getByLabel("Username", { exact: true }).fill("jamie_new");
    await chooseBirthday(page, "2000-01-31");
    await button(page, "Enter Squad Beacon").click();
    await expect(button(page, "Find a friend")).toBeVisible();
    await shot(page, "03-new");
    await button(page, "Find a friend").click();
    await shot(page, "04-add");
    await page
      .getByLabel("Friend’s username", { exact: true })
      .fill("@Maya_Coffee");
    await button(page, "Send friend request").click();
    await expect
      .poll(async () => (await snapshot(host)).friendships.length)
      .toBe(1);
    await shot(page, "05-request");
    await other.goto("/responses?scope=profile");
    const request = button(other, /Friend request/i).first();
    await request
      .or(button(other, /Accept friend/))
      .first()
      .waitFor();
    if (!(await button(other, /Accept friend/).isVisible()))
      await request.click();
    await button(other, /Accept friend/).click();
    await expect
      .poll(async () => (await snapshot(host)).friendships[0].status)
      .toBe("accepted");
    await button(page, "See your people").click();
    await page.waitForURL(/\/activities/);
    // Simulate a fresh snapshot after acceptance, without a hosted realtime service.
    await page.reload();
    await button(page, "People options").click();
    await button(page, /^Free · 1/).click();
    await expect(page.getByText("Maya", { exact: true }).first()).toBeVisible();
    await shot(page, "06-free");
    await button(page, "Plan with friends").click();
    await shot(page, "07-planning");
    await button(page, "Ping friends").click();
    await expect(button(page, /^Who can respond.*Friends/)).toBeVisible();
    await page.getByRole("textbox").first().fill("Coffee catch-up?");
    await shot(page, "08-ping");
    await button(page, "Send Ping").click();
    await button(page, "View Ping").click();
    await shot(page, "09-host");
    const ping = (await snapshot(friend)).planning_threads.find(
      (item: { title: string }) => item.title === "Coffee catch-up?",
    );
    if (!ping) throw new Error("Friend did not receive the Ping");
    expect(ping.audience).toBe("friends");
    await other.goto("/council/" + ping.id);
    await shot(other, "10-reply");
    await button(other, /Interested/i)
      .first()
      .click();
    await expect
      .poll(async () =>
        (await snapshot(host)).planning_ping_responses.some(
          (r: { thread_id: string; response: string }) =>
            r.thread_id === ping.id && r.response === "interested",
        ),
      )
      .toBe(true);
    await page.reload();
    await button(page, "Review & Create Beacon").first().waitFor();
    await shot(page, "11-result");
    await button(page, "Review & Create Beacon").first().click();
    await button(page, "Start time: Tomorrow").click();
    await page.getByRole("radio", { name: "Online", exact: true }).click();
    await page
      .getByLabel("HTTPS meeting link", { exact: true })
      .fill("https://example.invalid/coffee");
    await shot(page, "12-schedule");
    await button(page, "Create Beacon").click();
    await expect
      .poll(
        async () =>
          (await snapshot(host)).planning_threads.find(
            (item: { id: string }) => item.id === ping.id,
          )?.materialized_activity_id,
      )
      .toBeTruthy();
    const after = await snapshot(friend);
    const id = after.planning_threads.find(
      (item: { id: string }) => item.id === ping.id,
    )?.materialized_activity_id;
    expect(
      after.activities.some((item: { id: string }) => item.id === id),
    ).toBe(true);
    await other.reload();
    await button(other, "View Beacon").first().click();
    await expect(
      other.getByRole("heading", { name: "Coffee catch-up?", exact: true }),
    ).toBeVisible();
    await expect(other.getByText(/Meeting details appear/)).toBeVisible();
    await expect(other.getByText(/example.invalid|Join meeting/)).toHaveCount(
      0,
    );
    await shot(other, "13-beacon");
    await button(other, /^(Join|I’m In)$/).click();
    await expect
      .poll(async () =>
        (await snapshot(friend)).rsvps.some(
          (r) =>
            r.activity_id === id &&
            r.user_id === friend &&
            r.status === "going",
        ),
      )
      .toBe(true);
    await expect(other.getByText(/Meeting details appear/)).toHaveCount(0);
    await expect(
      other.getByText("Overview", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      other.getByText("example.invalid", { exact: true }).first(),
    ).toBeVisible();
    await expect(other.getByText("Your meeting status", {exact:true})).toBeVisible();
    await expect(button(other, "Joining soon")).toBeVisible();
    await expect(other.getByText("Your arrival", {exact:true})).toHaveCount(0);
    await shot(other, "13-joined");
    // Return to the home feed with the friend's confirmed RSVP.
    await page.goto("/activities");
    await page
      .getByTestId("home-personal-timeline")
      .getByRole("button", { name: "Plans", exact: true })
      .click();
    await button(page, /New Plan/)
      .first()
      .click();
    await page.getByLabel("Plan name", { exact: true }).fill("Our Saturday");
    await button(page, "Add existing").click();
    await page
      .getByTestId("plan-existing-selection")
      .getByRole("button", { name: /Coffee catch-up/ })
      .first()
      .click();
    await button(page, "Add Idea").click();
    const idea = page.getByLabel("Activity idea", { exact: true });
    await idea.fill("Walk around the lake");
    await idea.press("Enter");
    await expect(idea).toHaveCount(0);
    await shot(page, "14-plan");
    await button(page, "Create Plan").click();
    await expect
      .poll(async () =>
        (await snapshot(host)).plans.some(
          (plan: { title: string }) => plan.title === "Our Saturday",
        ),
      )
      .toBe(true);
    const saved = await snapshot(host);
    const plan = saved.plans.find((p) => p.title === "Our Saturday");
    const stops = saved.plan_stops?.filter((s) => s.plan_id === plan?.id);
    expect(stops).toHaveLength(2);
    expect(stops).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ activity_id: id }),
        expect.objectContaining({ title: "Walk around the lake" }),
      ]),
    );
  } finally {
    await other.close();
    await db.close();
  }
});
