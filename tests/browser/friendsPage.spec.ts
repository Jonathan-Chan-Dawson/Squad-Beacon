import { expect, test, type Page } from "@playwright/test";
import { mockOnboardingAccount } from "./onboardingAccount";
import { startDemoFromEntry } from "./demoEntry";

test("collapsed Groups counts still include matches by friend name", { tag: "@release" }, async ({ page }) => {
  await mockOnboardingAccount(page, {
    configureSnapshot(data, viewer) {
      const friend = "92222222-2222-4222-8222-222222222222";
      data.profiles.push({ ...data.profiles[0], id: friend, name: "Emery Quinn", viewer_can_view_full_profile: true });
      data.friendships.push({ id: "emery-friendship", sender_id: viewer, recipient_id: friend, status: "accepted" });
      for (const [id, name] of [["climbing", "Climbing Crew"], ["coffee", "Coffee Club"]]) {
        data.squads.push({ id, name, owner_id: viewer, description: "" });
        data.squad_members.push({ squad_id: id, user_id: viewer, role: "owner" });
      }
      data.squad_members.push({ squad_id: "climbing", user_id: friend, role: "member" });
    },
  });
  await page.goto("/friends");
  const screen = page.getByTestId("friends-screen");
  const groups = screen.getByRole("button", { name: /^Groups \(/ });
  await expect(groups).toHaveAccessibleName("Groups (2)");
  await expect(groups).toHaveAttribute("aria-expanded", "false");
  await screen.getByLabel("Search people and groups").fill("Emery Quinn");
  await expect(groups).toHaveAccessibleName("Groups (1)");
  await groups.click();
  await expect(screen.getByRole("button", { name: "Filter friends in Coffee Club" })).toHaveCount(0);
  await screen.getByRole("button", { name: "Filter friends in Climbing Crew" }).click();
  await expect(screen.getByRole("button", { name: "Select Emery Quinn for planning" })).toHaveCount(2);
});

async function home(page: Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await expect(page.getByTestId("friends-right-now")).toBeAttached();
  await page.getByRole("button", { name: "People options" }).click();
  await page
    .getByTestId("friends-right-now")
    .getByRole("button", { name: "All", exact: true })
    .click();
}

for (const width of [320, 375, 430, 1024]) {
  test(`Friends page keeps planning compact and accessible at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await home(page);
    const preview = page.getByTestId("friends-right-now");
    expect(
      await preview.getByTestId(/^social-friend-/).count(),
    ).toBeGreaterThan(0);
    await preview.getByRole("button", { name: "Plan with friends", exact: true }).click();
    await expect(
      preview.getByRole("button", { name: /Show more|Show less/ }),
    ).toHaveCount(0);
    const all = preview.getByRole("button", {
      name: /^See all \d+ friends$/,
      exact: true,
    });
    const box = await all.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    await preview.screenshot({ path: `.expo/friends-page/home-${width}.png` });
    await preview
      .getByRole("button", { name: /^Select .+ for planning$/ })
      .first()
      .click();
    await preview
      .getByRole("button", { name: /^Select .+ for planning$/ })
      .first()
      .click();
    await all.click();
    const screen = page.getByTestId("friends-screen");
    await expect(page).toHaveURL(/\/friends$/);
    await expect(
      screen.getByRole("heading", { name: "Friends", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("dialog", { name: "All friends", exact: true }),
    ).toHaveCount(0);
    await expect(screen.getByTestId("social-plan-action")).toHaveCount(1);
    const plan = screen.getByRole("button", {
      name: "Beacon",
      exact: true,
    });
    await expect(plan).toBeInViewport();
    const search = screen.getByLabel("Search people and groups", {
      exact: true,
    });
    await search.fill("no-match-example");
    await expect(
      screen.getByText("No matches with these filters.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(plan).toBeInViewport();
    await screen
      .getByRole("button", { name: /^Remove .+ from plan$/ })
      .first()
      .click();
    await expect(
      screen.getByRole("button", { name: "Beacon", exact: true }),
    ).toBeInViewport();
    await search.fill("");
    await page.screenshot({ path: `.expo/friends-page/friends-${width}.png` });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await screen
      .getByRole("button", { name: "Back to Beacons", exact: true })
      .click();
    await expect(
      preview.getByRole("button", { name: "Beacon", exact: true }),
    ).toBeVisible();
    await all.click();
    await expect(search).toHaveValue("");
    await screen
      .getByRole("button", { name: "Clear selection", exact: true })
      .click();
    await expect(screen.getByTestId("friends-planning-footer")).toHaveCount(0);
    await search.fill("Jordan");
    await expect(screen.getByTestId(/^social-friend-/).first()).toBeVisible();
    await screen
      .getByRole("button", { name: /^Select .+ for planning$/ })
      .first()
      .click();
    await screen.getByRole("button", { name: "Beacon", exact: true }).click();
    await expect(
      page.getByText("1 selected", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("Friends filters, list position, detail/profile return and selection survive navigation", async ({
  page,
}) => {
  await home(page);
  const preview = page.getByTestId("friends-right-now");
  const homePosition = await preview.boundingBox();
  await preview
    .getByRole("button", { name: /^See all \d+ friends$/, exact: true })
    .click();
  const screen = page.getByTestId("friends-screen");
  const search = screen.getByLabel("Search people and groups", { exact: true });
  await search.fill("Jordan");
  await screen.getByRole("button", { name: "Available", exact: true }).click();
  await screen
    .getByRole("button", { name: "Back to Beacons", exact: true })
    .click();
  const returnedPosition = await preview.boundingBox();
  expect(Math.abs(returnedPosition!.y - homePosition!.y)).toBeLessThan(2);
  await preview
    .getByRole("button", { name: /^See all \d+ friends$/, exact: true })
    .click();
  await expect(search).toHaveValue("Jordan");
  await screen.getByRole("button", { name: "All", exact: true }).click();
  await search.fill("");
  const scroll = screen.getByTestId("friends-list");
  await expect
    .poll(() =>
      scroll.evaluate((node) => node.scrollHeight - node.clientHeight),
    )
    .toBeGreaterThan(900);
  await scroll.evaluate((node) => {
    node.scrollTop = 900;
  });
  await expect
    .poll(() => scroll.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(850);
  const visibleProfile = screen
    .getByRole("button", { name: /^View .+'s profile$/ })
    .filter({ visible: true });
  // Pick a row actually inside the list viewport rather than forcing another scroll.
  const profiles = await visibleProfile.all();
  let chosen = profiles[0];
  for (const profile of profiles) {
    const box = await profile.boundingBox();
    if (box && box.y > 120 && box.y < 700) {
      chosen = profile;
      break;
    }
  }
  const before = await scroll.evaluate((node) => node.scrollTop);
  await chosen.click();
  await expect(page).toHaveURL(/\/person\//);
  await page.goBack();
  await expect(screen).toBeVisible();
  await expect
    .poll(() => scroll.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(before - 3);
  await screen
    .getByRole("button", { name: "Back to Beacons", exact: true })
    .click();
  await preview
    .getByRole("button", { name: /^See all \d+ friends$/, exact: true })
    .click();
  await expect
    .poll(() => scroll.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(before - 3);
  await scroll.evaluate((node) => {
    node.scrollTop = 0;
  });
  await search.fill("Jordan");
  await screen
    .getByRole("button", { name: /shared status$/ })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: "Status & activity", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "More Status actions", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Select for planning", exact: true })
    .click();
  await expect(
    screen.getByRole("button", { name: "Beacon", exact: true }),
  ).toBeInViewport();
});

test("direct Friends entry has a working Beacons fallback", async ({
  page,
}) => {
  await page.goto("/friends");
  await startDemoFromEntry(page);
  await expect(page.getByTestId("friends-screen")).toBeVisible();
  await page
    .getByRole("button", { name: "Back to Beacons", exact: true })
    .click();
  await expect(page.getByTestId("friends-right-now")).toBeAttached();
  await page
    .getByTestId("friends-right-now")
    .getByRole("button", { name: "All", exact: true })
    .click();
});
test("full-network search and private/favorite filters stay distinct", async ({
  page,
}) => {
  await home(page);
  const seeAll = page.getByRole("button", { name: /^See all \d+ friends$/, exact: true });
  const count = Number((await seeAll.getAttribute("aria-label"))?.match(/\d+/)?.[0]);
  expect(count).toBeGreaterThan(30);
  await seeAll.click();
  const screen = page.getByTestId("friends-screen");
  await expect(screen.getByTestId("friends-summary")).toContainText(
    `${count} friends`,
  );
  expect(await screen.getByTestId(/^social-friend-/).count()).toBeLessThan(count);
  const search = screen.getByLabel("Search people and groups", { exact: true });
  await search.fill("Zoe Chen");
  await expect(
    screen.getByRole("button", {
      name: "Select Zoe Chen for planning",
      exact: true,
    }),
  ).toBeVisible();
  await search.fill("");
  await screen.getByRole("button", { name: "Friends", exact: true }).click();
  await screen.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(screen.getByTestId(/^social-friend-/)).toHaveCount(1);
  await expect(
    screen.getByRole("button", {
      name: "Select Casey Nguyen for planning",
      exact: true,
    }),
  ).toBeVisible();
  await screen.getByRole("button", { name: "All", exact: true }).click();
  await screen.getByRole("button", { name: "Friends", exact: true }).click();
  await screen
    .getByRole("button", { name: "Manage Private Lists", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Private Lists", exact: true })
    .getByRole("button", {
      name: "Filter people by Close Friends",
      exact: true,
    })
    .click();
  await expect(
    screen.getByText("No matches with these filters.", {
      exact: true,
    }),
  ).toBeVisible();
  await screen
    .getByRole("button", { name: "Back to Beacons", exact: true })
    .click();
  await page
    .getByRole("button", { name: /^See all \d+ friends$/, exact: true })
    .click();
  await expect(screen.getByTestId(/^social-friend-/)).toHaveCount(0);
  await screen.getByRole("button", { name: "Clear list", exact: true }).click();
  await expect(screen.getByTestId(/^social-friend-/).first()).toBeVisible();
});

test("large text and a long name fit the narrow Friends page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await home(page);
  await page
    .getByRole("button", { name: /^See all \d+ friends$/, exact: true })
    .click();
  const screen = page.getByTestId("friends-screen");
  await screen
    .getByRole("button", { name: /^Select .+ for planning$/ })
    .first()
    .click();
  await screen
    .getByTestId(/^social-friend-/)
    .first()
    .getByText(/.+/)
    .first()
    .evaluate((node) => {
      node.textContent =
        "Amara Alexandria Alvarez with an exceptionally long name";
    });
  await screen.evaluate((node) => {
    node.querySelectorAll<HTMLElement>('[dir="auto"]').forEach((text) => {
      const style = getComputedStyle(text);
      text.style.fontSize = `${parseFloat(style.fontSize) * 1.5}px`;
      if (style.lineHeight !== "normal")
        text.style.lineHeight = `${parseFloat(style.lineHeight) * 1.5}px`;
    });
  });
  await expect(
    screen.getByRole("button", { name: "Beacon", exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".expo/friends-page/large-text-320.png" });
});
