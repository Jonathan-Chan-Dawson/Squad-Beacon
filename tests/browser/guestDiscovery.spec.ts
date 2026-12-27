import { chooseBirthday } from "./pickerActions";
import { test, expect, type Page } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";

const beaconId = "73333333-3333-4333-8333-333333333333";
const summary = () => ({
  activity_id: beaconId,
  title: "Coffee in the neighborhood",
  category: "Social",
  interest_tags: ["Social"],
  starts_at: new Date(Date.now() + 3600000).toISOString(),
  ends_at: new Date(Date.now() + 7200000).toISOString(),
  area_label: "Chicago",
  coarse_lat: 41.88,
  coarse_lng: -87.63,
  requires_approval: true,
  capacity_limit: 6,
  capacity_policy: "strict",
  accepted_seat_count: 3,
  closed: false,
  viewer_response: null,
});

test("city ideas work without an account or public results", async ({ page }) => {
  await guest(page, { empty: true });
  await page.setViewportSize({width:320,height:720});
  await page.goto("/activities");
  const ideas = page.getByTestId("suggested-beacons");
  await expect(ideas).toBeVisible();
  const before = await ideas.innerText();
  await ideas.getByRole("button",{name:"Shuffle suggestions"}).click();
  await expect.poll(() => ideas.innerText()).not.toBe(before);
  await page.getByRole("button",{name:"Dismiss introduction"}).click();
  await expect(page.getByTestId("guest-landing")).toBeVisible();
  await page.screenshot({path:".expo/launch-review/return.png"});
  await page.goto("/?mapDiscovery=yes");
  const pins = page.getByRole("button",{name:/^Suggested Beacon in /});
  await expect(pins).toHaveCount(0);
  await page.getByRole("button", {name:"Generate ideas"}).click();
  await expect(pins.first()).toBeVisible({timeout:12000});
  expect(await pins.count()).toBeLessThanOrEqual(14);
  await page.screenshot({path:".expo/launch-review/map.png"});
  await pins.first().click();
  const preview = page.getByTestId("map-idea-preview");
  await expect(preview).toBeVisible();
  await expect(preview.getByRole("button",{name:"Close idea"})).toBeInViewport();
  await expect(page.getByText("All templates", {exact:true})).toHaveCount(0);
  const start = preview.getByRole("button",{name:/^Plan /});
  const beforeShuffle = await start.getAttribute("aria-label");
  await preview.getByRole("button", {name:"Try another idea"}).click();
  await expect(start).not.toHaveAttribute("aria-label", beforeShuffle!);
  await expect(start).toBeInViewport();
  await page.screenshot({path:".expo/launch-review/idea.png"});
  const title = (await start.getAttribute("aria-label"))!.slice(5);
  await start.click();
  await expect(page).toHaveURL(/auth\/sign-in/);
  await enterAccount(page);
  await expect(page.getByLabel("Activity title", {exact:true})).toHaveValue(title, {timeout:15000});
});

test("tour tips are optional, interactive and skippable at 320px", async ({page}) => {
  await guest(page, {sectionTutorials:true});
  await page.setViewportSize({width:320,height:568});
  await page.goto("/activities");
  const welcome = page.getByTestId("visitor-invitation");
  for (const name of ["Take a quick tour", "Dismiss introduction", "Create account", "Sign in"]) {
    await expect(welcome.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  await page.screenshot({ path: ".expo/launch-review/compact-welcome.png" });
  await page.getByRole("button",{name:"Take a quick tour"}).click();
  const dialog = page.getByRole("dialog",{name:"Welcome to the Map!"});
  await expect(dialog).toBeVisible();
  await page.screenshot({path:".expo/launch-review/tour.png"});
  await dialog.getByRole("button",{name:"Close tip"}).click();
  await page.goto("/create");
  const example = page.getByRole("dialog",{name:"Make something happen."});
  await example.getByRole("button",{name:"Beacon",exact:true}).click();
  await expect(example.getByText(/Coffee at the park/)).toBeVisible();
  await page.screenshot({path:".expo/launch-review/create.png"});
  await example.getByRole("button",{name:"Skip all tips"}).click();
  expect(await page.evaluate(()=>localStorage.getItem("sb.tutorial-profile.v1"))).toBe("yes");
  await page.goto("/beacon-templates");
  await page.getByRole("button",{name:"How templates work"}).click();
  await expect(page.getByText(/Pick an activity to start a draft/)).toBeVisible();
  await page.goto("/browse-beacons");
  await page.getByRole("button",{name:"How public plans work"}).click();
  await expect(page.getByText(/The host may need to approve/)).toBeVisible();
});

test("a member opening Create can work without the delayed guest tour", async ({ page }) => {
  await mockOnboardingAccount(page, { sectionTutorials: true });
  await page.addInitScript(() => localStorage.setItem("sb.tutorial-guided.v1", "yes"));
  await page.goto("/create");
  await expect(page.getByTestId("creation-starters")).toBeVisible();
  // Stay on the screen beyond the automatic guest tutorial's 500ms delay.
  await page.waitForTimeout(750);
  await expect(page.getByRole("dialog", { name: "Make something happen." })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Skip all tips" })).toHaveCount(0);
});

for (const width of [320,390,768]) {
  test("signed-in map ideas at " + width, async ({page}) => {
    await page.setViewportSize({width,height:width === 320 ? 568 : 844});
    await mockOnboardingAccount(page);
    await page.addInitScript(w => {
      localStorage.setItem("beacon.appearance", w === 390 ? "light" : "dark");
      localStorage.setItem("beacon.map-device.v2", JSON.stringify({hintsSeen:3,
        camera:{center:{latitude:41.885,longitude:-87.642},zoom:13,
          bounds:{north:41.94,south:41.83,east:-87.59,west:-87.7}}}));
    },width);
    await page.goto("/activities");
    await page.getByRole("tab",{name:"Map",exact:true}).click();
    const pin = page.getByRole("button",{name:/^Suggested Beacon(?: in |:)/}).first();
    await expect(pin).toHaveCount(0);
    await page.getByRole("button", {name:"Generate ideas"}).click();
    await expect(pin).toBeVisible({timeout:12000});
    const original = await pin.getAttribute("aria-label");
    const beforeZoom = await page.evaluate(()=>JSON.parse(localStorage.getItem("beacon.map-device.v2") ?? "{}").ideaPins);
    await pin.click();
    const preview = page.getByTestId("map-idea-preview");
    await expect(preview).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("beacon.map-device.v2") ?? "{}").camera?.zoom)).toBeGreaterThanOrEqual(13);
    for (const name of [/^Plan /,/^Try another idea$/,/^Close idea$/])
      await expect(preview.getByRole("button",{name})).toBeInViewport({ratio:0.98});
    await page.screenshot({path:".expo/launch-review/idea"+width+".png"});
    await preview.getByRole("button",{name:"Close idea"}).click();
    await expect(preview).toHaveCount(0);
    await expect(pin).toHaveAttribute("aria-label",original!);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("beacon.map-device.v2") ?? "{}").ideaPins)).toEqual(beforeZoom);
    await page.getByRole("button",{name:"Clear ideas", exact:true}).click();
    await expect(pin).toHaveCount(0);
    await page.getByRole("button",{name:"Generate ideas", exact:true}).click();
    await pin.click();
    await expect(preview).toBeVisible();
    if (width === 390) {
      const start = preview.getByRole("button",{name:/^Plan /});
      const title = (await start.getAttribute("aria-label"))!.slice(5);
      await start.click();
      await expect(page.getByLabel("Activity title", {exact:true})).toHaveValue(title);
    } else {
      await page.keyboard.press("Escape");
      await expect(preview).toHaveCount(0);
    }
  });
}

async function guest(
  page: Page,
  options: { empty?: boolean; fail?: boolean; noProfile?: boolean; sectionTutorials?: boolean } = {},
) {
  const account = await mockOnboardingAccount(page, {
    signedOut: true,
    noProfile: options.noProfile,
    sectionTutorials: options.sectionTutorials,
  });
  let joins = 0;
  let searches = 0;
  let withdrawn = false;
  await page.route("**/rest/v1/rpc/browse_guest_beacons", async (route) => {
    searches++;
    await route.fulfill({
      status: options.fail ? 503 : 200,
      contentType: "application/json",
      body: JSON.stringify(
        options.fail
          ? { message: "Unavailable" }
          : options.empty || withdrawn
            ? []
            : [summary()],
      ),
    });
  });
  await page.route("**/rest/v1/rpc/join_public_beacon", async (route) => {
    joins++;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ status: "requested" }),
    });
  });
  return {
    account,
    get joins() {
      return joins;
    },
    get searches() {
      return searches;
    },
    withdraw() {
      withdrawn = true;
    },
  };
}

async function enterAccount(page: Page) {
  await page
    .getByLabel("Email", { exact: true })
    .fill("fixture@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("long-password-123");
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
}

test("private screens show different fictional previews without loading personal data", async ({ page }, info) => {
  const { account } = await guest(page);
  for (const [path, example, screenshot] of [
    ["/responses", "Coffee this weekend?", "responses"],
    ["/messages/private-conversation-preview-test", "Weekend crew", "chats"],
  ]) {
    await page.goto(path);
    const card = page.getByTestId("login-to-use-card");
    await expect(card.getByTestId("guest-feature-preview")).toContainText(example);
    await expect(card).not.toContainText("private-conversation-preview-test");
    await card.screenshot({ path: info.outputPath(`${screenshot}.png`) });
  }
  expect(account.snapshotReads).toBe(0);
});

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.routeWebSocket("**/hot", () => {});
  await page.routeWebSocket("**/message", () => {});
  await page.route(/.*(?:cartocdn\.com|basemaps\.carto\.com).*/, (route) =>
    route.abort(),
  );
});

test("the first visit opens Beacons and the tours stay replayable", async ({ page }) => {
  await guest(page, { sectionTutorials: true });
  await page.goto("/");
  await expect(page).toHaveURL(/\/activities$/);
  const welcome = page.getByTestId("visitor-invitation");
  await expect(welcome).toBeVisible();
  await page.setViewportSize({width:768,height:960});
  await page.screenshot({path:".expo/launch-review/wide.png"});
  await page.setViewportSize({width:320,height:720});
  await page.screenshot({path:".expo/launch-review/welcome.png"});
  await welcome.getByRole("button", { name: "Take a quick tour" }).click();
  await expect(page.getByRole("dialog", {name:"Welcome to the Map!"})).toBeVisible();
  await page.getByRole("button",{ name:"Got it" }).click();
  await page.goto("/activities");
  await expect(page.getByTestId("home-explore-beacons").getByText("Coffee in the neighborhood")).toBeVisible();
  await expect(page.getByTestId("saved-tools-entry")).toHaveCount(0);
  await expect(page.getByTestId("suggested-beacons")).toBeVisible();
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  const mapTip = page.getByRole("dialog", { name: "Welcome to the Map!" });
  await expect(mapTip).toHaveCount(0);
  await expect(page.getByTestId("full-map-screen")).toBeVisible();
  await page.goto("/activities");
  await expect(page.getByTestId("home-explore-beacons")).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await page.goto("/help");
  await page.getByRole("button", { name: "Quick Tour" }).click();
  await page.getByRole("button", { name: "Replay Map tutorial", exact: true }).click();
  await expect(mapTip).toBeVisible();
});

test("signing in from the visitor welcome does not show a second welcome", async ({ page }) => {
  const { account } = await guest(page);
  await page.goto("/activities");
  const welcome = page.getByTestId("visitor-invitation");
  await expect(welcome).toContainText("Send a Ping");
  await welcome.getByRole("button", { name: "Sign in", exact: true }).click();
  await enterAccount(page);
  await expect(page).toHaveURL(/\/activities$/);
  await expect(page.locator('[data-testid="saved-tools-entry"]:visible')).toBeVisible();
  await expect(page.locator('[data-testid="onboarding-returning"]:visible')).toBeVisible();
  await expect.poll(() => account.keys.has("welcome.dismissed.v1")).toBe(true);
  await expect(page.getByTestId("onboarding-welcome")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Welcome to Squad Beacon!" })).toHaveCount(0);
});

test("email confirmation restores Create without private draft parameters", async ({ page }) => {
  await guest(page);
  await page.goto("/create?kind=ping&draftId=private-draft");
  await expect(page.getByRole("button", { name: "Sign in to continue", exact: true })).toBeVisible();
  await page.goto("/auth/confirm?token_hash=fixture-email&type=email");
  await page.getByRole("button", { name: "Confirm and continue", exact: true }).click();
  await expect(page).toHaveURL(/\/create$/);
});

test("signed-out visitors see the original Map, tabs and Create button", async ({
  page,
}) => {
  const runtime = await guest(page);
  await page.goto("/?mapDiscovery=yes");
  await expect(page.getByTestId("full-map-screen")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Profile", exact: true }),
  ).toBeVisible();
  expect(runtime.account.snapshotReads).toBe(0);
  expect(runtime.account.reads).toBe(0);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const blank = page.getByRole("button", { name: "New Beacon" });
  await expect(blank).toBeVisible();
  await blank.click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Keep exploring", exact: true })
    .click();
  await expect(blank).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("full-map-screen")).toBeVisible();
  await page.getByRole("tab", { name: "Profile", exact: true }).click();
  const identity = page.getByTestId("profile-identity");
  const login = identity.getByRole("button", { name: "Sign in to continue", exact: true });
  await expect(page.getByTestId("profile-tabs")).toBeVisible();
  await expect(identity.getByTestId("guest-feature-preview")).toContainText("Jordan Lee");
  await identity.getByRole("button", { name: "Dismiss login card", exact: true }).click();
  await expect(identity.getByTestId("login-to-use-card")).toHaveCount(0);
  await login.click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
});

test("the Beacons home and full Browse directory work signed out", async ({
  page,
}) => {
  const runtime = await guest(page);
  await page.goto("/activities");
  await expect(page.getByTestId("beacons-home-scroll")).toBeVisible();
  await page
    .getByRole("button", { name: "Dismiss introduction", exact: true })
    .click();
  await expect(page).toHaveURL(/\/activities$/);
  await expect(page.getByRole("dialog", { name: "Welcome to Squad Beacon!" })).toHaveCount(0);
  await page.getByRole("button", { name: "Explore all Beacons", exact: true }).click();
  const directory = page.getByTestId("browse-beacons-screen");
  await expect(directory).toBeVisible();
  await expect(
    directory.getByText("Coffee in the neighborhood", { exact: true }),
  ).toBeVisible();
  expect(runtime.account.snapshotReads).toBe(0);
  await page
    .getByRole("button", { name: "Saved Beacons", exact: true })
    .click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
});

test("a guest can sign in and continue with the selected Create template", async ({ page }) => {
  await guest(page);
  await page.goto("/create");
  await page.getByTestId("creation-starters").getByRole("button", { name: "Basketball", exact: true }).click();
  await enterAccount(page);
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue("Basketball");
});

test("joining uses existing login and returns to the existing Browse preview for confirmation", async ({
  page,
}) => {
  const runtime = await guest(page, { noProfile: true });
  await page.goto(`/discover/${beaconId}`);
  const preview = page
    .getByRole("dialog")
    .filter({ has: page.getByTestId("map-public-preview") });
  await expect(preview).toBeVisible();
  await preview
    .getByRole("button", { name: "Request to Join", exact: true })
    .click();
  await enterAccount(page);
  await page.getByLabel("Your name", { exact: true }).fill("Guest Explorer");
  await page.getByLabel("Username", { exact: true }).fill("guest_explorer");
  await chooseBirthday(page, "2000-01-31");
  await page
    .getByRole("button", { name: "Enter Squad Beacon", exact: true })
    .click();
  await expect(page).toHaveURL(/browse-beacons/);
  await expect(preview).toBeVisible();
  expect(runtime.joins).toBe(0);
  await preview
    .getByRole("button", { name: "Request to Join", exact: true })
    .click();
  await expect(
    preview.getByRole("button", { name: "Requested ✓", exact: true }),
  ).toBeVisible();
  expect(runtime.joins).toBe(1);
});

test("protected direct links show existing authentication without reading private data", async ({
  page,
}) => {
  const runtime = await guest(page);
  for (const path of [
    "/create?editor=yes",
    `/activity/${beaconId}/chat`,
  ]) {
    await page.goto(path);
    await page.getByRole("button", { name: "Sign in to continue", exact: true }).click();
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  }
  expect(runtime.account.snapshotReads).toBe(0);
  expect(runtime.joins).toBe(0);
});

test("guest Squads retains the Communities tab when sign-in is cancelled", async ({ page }, info) => {
  const runtime = await guest(page);
  await page.goto("/squads");
  await expect(page.getByText("Sign in to message friends and coordinate with your group.")).toBeVisible();
  const communities = page.getByRole("button", { name: "Communities", exact: true });
  await communities.click();
  await expect(page.getByRole("heading", { name: "Your Communities" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("guest-communities.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Sign in to continue", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Keep exploring" }).click();
  await expect(communities).toHaveAttribute("aria-pressed", "true");
  expect(runtime.account.snapshotReads).toBe(0);
});

test("demo is already signed in and its Create and Profile work without real login", async ({
  page,
}) => {
  await guest(page);
  await page.goto("/auth/sign-in");
  await page.getByRole("button", { name: /Explore the demo/ }).click();
  await expect(page.getByTestId("friends-right-now")).toBeVisible();
  await page.getByRole("tab", { name: "Map", exact: true }).click();
  await expect(page.getByTestId("full-map-screen")).toBeVisible();
  await page.getByRole("tab", { name: "Profile", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit profile", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Create", exact: true }).press("Enter");
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(0);
});

for (const width of [320, 390]) {
  test(`original guest Map fits ${width}px in both appearances`, async ({
    page,
  }) => {
    await guest(page);
    await page.setViewportSize({ width, height: 844 });
    for (const mode of ["light", "dark"]) {
      await page.addInitScript(
        (value) => localStorage.setItem("beacon.appearance", value),
        mode,
      );
      await page.goto("/?mapDiscovery=yes");
      await expect(page.getByTestId("full-map-screen")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Create", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/onboarding3-existing-ui-${width}-${mode}.png`,
      });
    }
  });
}

test("generated ideas persist across panning and reloads until cleared", async ({page}) => {
  await guest(page, {empty: true});
  await page.setViewportSize({width: 390, height: 844});
  await page.goto("/?mapDiscovery=yes");
  const generate = page.getByRole("button", {name: "Generate ideas"});
  const clear = page.getByRole("button", {name: "Clear ideas"});
  const batch = () => page.evaluate(() =>
    JSON.parse(localStorage.getItem("beacon.map-device.v2") ?? "{}").ideaPins);
  await generate.click();
  await expect(clear).toBeVisible();
  await expect.poll(batch).toBeTruthy();
  const original = await batch();
  expect(original.length).toBeGreaterThan(0);
  await page.mouse.move(120, 370);
  await page.mouse.down();
  await page.mouse.move(280, 470, {steps: 10});
  await page.mouse.up();
  await expect(clear).toBeVisible();
  expect(await batch()).toEqual(original);
  await page.reload();
  await expect(clear).toBeVisible();
  expect(await batch()).toEqual(original);
  await clear.click();
  await expect.poll(batch).toEqual([]);
  await page.reload();
  await expect(generate).toBeEnabled();
  await expect(page.getByRole("button", {name: /^Suggested Beacon in /})).toHaveCount(0);
});
