import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

async function demo(page: Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "New Beacon", exact: true }),
  ).toBeVisible();
}
async function returnToHub(page: Page) {
  await page.getByRole("button", { name: "Back", exact: true }).click();
  const create = page.getByRole("button", { name: "Create", exact: true });
  await expect(
    create.or(
      page.getByRole("button", { name: "New Beacon", exact: true }),
    ),
  ).toBeVisible();
  if (await create.isVisible()) await create.click();
  await expect(
    page.getByRole("button", { name: "New Beacon", exact: true }),
  ).toBeVisible();
}
async function blank(page: Page) {
  await demo(page);
  await page
    .getByRole("button", { name: "New Beacon", exact: true })
    .click();
  await expect(
    page.getByLabel("Activity title", { exact: true }),
  ).toBeVisible();
}
for (const width of [320, 375, 390, 430])
  for (const appearance of ["light", "dark"]) {
    test(`inline creator ${width}px ${appearance}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(
        (mode) => localStorage.setItem("beacon.appearance", mode),
        appearance,
      );
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await demo(page);
      await page.screenshot({
        path: `.expo/creation-inline/hub-${width}-${appearance}.png`,
      });
      await page
        .getByRole("button", { name: "New Beacon", exact: true })
        .click();
      const people = page.getByRole("heading", {
        name: "People & Access",
        exact: true,
      });
      await expect(people).toBeVisible();
      const heading = page.getByRole("heading", {
        name: "Create Beacon",
        exact: true,
      });
      expect(
        await heading.evaluate((node) => node.scrollWidth <= node.clientWidth),
      ).toBeTruthy();
      await expect(
        page.getByRole("button", { name: "Create Beacon", exact: true }),
      ).toBeInViewport();
      const tools = page.getByRole("dialog", { name: "Configure Beacon tools" });
      await expect(tools).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Add a description" })).toBeVisible();
      await page.screenshot({
        path: `.expo/creation-inline/editor-${width}-${appearance}.png`,
      });
      const timing = page.getByTestId("inline-beacon-timing");
      const presets = timing.getByRole("button", { name: /^Start time: (?!Choose date)/ });
      await expect(presets).toHaveCount(4);
      const positions = await presets.evaluateAll(nodes => nodes.map(node => {
        const { top, height, right } = node.getBoundingClientRect();
        return { top, height, right };
      }));
      for (const position of positions) {
        expect(position.top).toBe(positions[0].top);
        expect(position.height).toBeGreaterThanOrEqual(44);
        expect(position.right).toBeLessThanOrEqual(width);
      }
      await expect(timing.getByRole("button", {name: "Start time: Now"})).toHaveAttribute("aria-selected", "true");
      await expect(timing.getByRole("radio", {name: "1 hour", exact: true})).toBeChecked();
      await expect(page.getByRole("radio", {name: "In person", exact: true})).toBeChecked();
      await page
        .getByLabel("Activity title", { exact: true })
        .fill("A longer basketball activity title with friends");
      await page.getByLabel("Activity title", { exact: true }).press("Tab");
      await page
        .getByRole("button", { name: "Joining", exact: true })
        .click();
      await page
        .getByRole("radio", { name: "Host Approval", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Set maximum", exact: true })
        .click();
      await page.getByLabel("Maximum spots (2–500)", { exact: true }).fill("6");
      await page
        .getByRole("switch", { name: "Enforce maximum", exact: true })
        .check();
      await page.screenshot({
        path: `.expo/creation-inline/people-${width}-${appearance}.png`,
      });
      await page.getByRole("button", { name: /^Beacon tools,/ }).click();
      await page
        .getByRole("switch", { name: "Checklist", exact: true })
        .check();
      await expect(
        page.getByRole("button", { name: "Checklist settings", exact: true }),
      ).toHaveCount(0);
      await page.screenshot({
        path: `.expo/creation-inline/modules-${width}-${appearance}.png`,
      });
      await tools.getByRole("button", { name: "Done", exact: true }).click();
      await expect(tools).toHaveCount(0);
      await page.getByRole("button", { name: "Add a description", exact: true }).click();
      await page
        .getByLabel("Description & details", { exact: true })
        .fill("Bring water and comfortable shoes. ".repeat(12));
      await page.screenshot({
        path: `.expo/creation-inline/advanced-${width}-${appearance}.png`,
      });
      await page.getByRole("button", { name: /^Beacon tools,/ }).click();
      await expect(
        page.getByRole("switch", { name: "Checklist", exact: true }),
      ).toBeChecked();
      await tools.getByRole("button", { name: "Done", exact: true }).click();
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      const review = page.getByRole("dialog", {
        name: "Review your Beacon",
        exact: true,
      });
      await expect(
        review.getByText("Who can see it", { exact: true }),
      ).toBeVisible();
      await expect(review.getByText("Host approval · Limit of 6", { exact: true })).toBeVisible();
      await expect(review.getByText("Choose a place or a point on the Map.", { exact: true })).toBeVisible();
      const access = await review.getByText("Who can see it", { exact: true }).boundingBox();
      const details = await review.getByText(/^Bring water and comfortable shoes/).boundingBox();
      expect(access!.y).toBeLessThan(details!.y);
      await page.screenshot({
        path: `.expo/creation-inline/review-${width}-${appearance}.png`,
      });
      expect(errors).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBeTruthy();
    });
  }
test("Save Draft returns to the hub and restores title, modules, visibility and capacity after restart", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-11-22T23:00:00Z"));
  await blank(page);
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Restart-safe draft");
  const timing = page.getByTestId("inline-beacon-timing");
  const relativePreset = timing.getByRole("button", { name: "Start time: In 30 min", exact: true });
  await relativePreset.click();
  await timing.getByRole("radio", { name: "2 hours", exact: true }).click();
  const schedule = await timing.getByText(/^Today · /).textContent();
  await page.getByRole("button", { name: /^Beacon tools,/ }).click();
  await page.getByRole("switch", { name: "Checklist", exact: true }).check();
  await page.getByRole("dialog", { name: "Configure Beacon tools" }).getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Visibility", exact: true }).click();
  await page.getByRole("radio", { name: /^Only me\b/ }).click();
  await page
    .getByRole("button", { name: "Joining", exact: true })
    .click();
  await page.getByRole("button", { name: "Set maximum", exact: true }).click();
  await page.getByLabel("Maximum spots (2–500)", { exact: true }).fill("7");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "New Beacon", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Draft saved on this device", { exact: true }),
  ).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-11-22T23:12:00Z"));
  await page.reload();
  // Signing in restores the original saved-draft route.
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page
    .getByRole("button", {
      name: "Resume draft: Restart-safe draft",
      exact: true,
    })
    .click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Restart-safe draft",
  );
  await expect(page.getByText("Private", { exact: true })).toBeVisible();
  await expect(relativePreset).toHaveAttribute("aria-selected", "true");
  await expect(timing.getByText(/^Today · /)).toHaveText(schedule ?? "");
  await page
    .getByRole("button", { name: "Joining", exact: true })
    .click();
  await expect(
    page.getByLabel("Maximum spots (2–500)", { exact: true }),
  ).toHaveValue("7");
  await page.getByRole("button", { name: /^Beacon tools,/ }).click();
  await expect(
    page.getByRole("switch", { name: "Checklist", exact: true }),
  ).toBeChecked();
});
test("multiple draft rows resume exact tokens, confirm removal, and update without duplicates", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await demo(page);
  for (const title of ["Draft One", "Draft Two", "Draft Three", "Draft Four"]) {
    await page
      .getByRole("button", { name: "New Beacon", exact: true })
      .click();
    await page.getByLabel("Activity title", { exact: true }).fill(title);
    await page.getByRole("button", { name: "Save Draft", exact: true }).click();
    await expect(
      page.getByRole("button", { name: `Resume draft: ${title}`, exact: true }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: /^Resume draft:/ }),
  ).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "See all saved drafts", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".expo/creation-inline/draft-rows.png" });
  await page
    .getByRole("button", { name: "See all saved drafts", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Saved drafts", exact: true })
      .getByRole("button", { name: /^Resume draft:/ }),
  ).toHaveCount(4);
  await page.screenshot({ path: ".expo/creation-inline/all-drafts.png" });
  await page
    .getByRole("dialog", { name: "Saved drafts", exact: true })
    .getByRole("button", { name: "Done", exact: true })
    .click();

  await page
    .getByRole("button", { name: "Delete draft: Draft Two", exact: true })
    .click();
  await page.screenshot({
    path: ".expo/creation-inline/delete-confirmation.png",
  });
  await page.getByRole("button", { name: "Keep draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume draft: Draft Two", exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole("button", { name: "Delete draft: Draft Two", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume draft: Draft Two", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Resume draft: Draft One", exact: true })
    .click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Edited Draft One");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^Resume draft:/ }),
  ).toHaveCount(3);
  await expect(
    page.getByRole("button", {
      name: "Resume draft: Edited Draft One",
      exact: true,
    }),
  ).toBeVisible();
});
test("failed draft save stays in editor, preserves values, and permits retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).failDraftSave = true;
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("beacon.creation.") && (window as any).failDraftSave)
        throw new Error("Draft storage unavailable");
      return write.call(this, key, value);
    };
  });
  await blank(page);
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Keep these edits");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByText("Draft storage unavailable", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Keep these edits",
  );
  await page.evaluate(() => {
    (window as any).failDraftSave = false;
  });
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Resume draft: Keep these edits",
      exact: true,
    }),
  ).toBeVisible();
});
test("a phone user can edit the time and check the public audience before publishing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await blank(page);
  await page.getByLabel("Activity title", { exact: true }).fill("Gallery walk");
  const timing = page.getByTestId("inline-beacon-timing");
  const exactTime = timing.getByRole("button", { name: "Start time: Choose date", exact: true });
  await exactTime.click();
  const starts = timing.getByRole("button", { name: "Start time", exact: true });
  await expect(starts).toBeVisible();
  await timing.getByRole("button", { name: "Start time: In 30 min", exact: true }).click();
  await expect(starts).toHaveCount(0);
  await page.getByRole("button", { name: "Public listing", exact: true }).click();
  await page.getByRole("switch", { name: "Show a public preview", exact: true }).check();
  await page.getByLabel("City or general area", { exact: true }).fill("Chicago");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const review = page.getByRole("dialog", { name: "Review your Beacon" });
  await expect(review.getByText("Public preview in Chicago", { exact: true })).toBeVisible();
  await review.getByRole("button", { name: "Back to editor", exact: true }).click();
  await expect(page.getByLabel("City or general area", { exact: true })).toHaveValue("Chicago");
});

test("hidden invalid music reveals its section and focuses the field", async ({
  page,
}) => {
  await blank(page);
  await page.getByLabel("Activity title", { exact: true }).fill("Music review");
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/meeting");
  await page.getByRole("button", { name: /^Beacon tools,/ }).click();
  await page.getByRole("switch", { name: "Music link", exact: true }).check();
  await page
    .getByRole("textbox", { name: "Music URL", exact: true })
    .fill("http://invalid.example");
  const tools = page.getByRole("dialog", { name: "Configure Beacon tools" });
  await tools.getByRole("button", { name: "Done" }).click();
  await expect(tools).toHaveCount(0);
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  await expect(tools).toBeVisible();
  const music = tools.getByRole("textbox", { name: "Music URL", exact: true });
  await expect.poll(() => music.evaluate((input) => document.activeElement === input)).toBe(true);
});
test("required location, templates, real reuse, and independent blank drafts", async ({
  page,
}) => {
  await blank(page);
  await page.getByRole("button", { name: "Create Beacon", exact: true }).click();
  const titleIssue = page.getByText("Give your Beacon a title.", { exact: true });
  await expect(titleIssue).toBeVisible();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Original Beacon for reuse");
  await expect(titleIssue).toHaveCount(0);
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  const locationIssue = page.getByText("Choose a place or a point on the Map.", { exact: true });
  await expect(locationIssue).toBeVisible();
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/meeting");
  await expect(locationIssue).toHaveCount(0);
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  await page.getByRole("button", { name: "View Beacon", exact: true }).click();
  await expect(page).toHaveURL(/activity\//);
  await returnToHub(page);
  await page
    .getByRole("button", { name: "Original Beacon for reuse", exact: true })
    .click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Original Beacon for reuse",
  );
  await expect(
    page.getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Confirm reused location and access",
      exact: true,
    })
    .click();
  await returnToHub(page);
  await page
    .getByRole("button", { name: "New Beacon", exact: true })
    .click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "",
  );
});

test("recovery and unreadable drafts remain protected while healthy drafts stay usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const viewer = "demo-you",
      prefix = `beacon.creation.${Array.from(viewer)
        .map((c) => c.codePointAt(0)!.toString(16))
        .join("-")}`;
    const entries = [
      {
        token: "creation:recover",
        title: "Pending basketball",
        generation: "seed-recovery",
        chunks: 1,
        updatedAt: 3,
      },
      {
        token: "creation:broken",
        title: "Broken snapshot",
        generation: "seed-broken",
        chunks: 1,
        updatedAt: 2,
      },
      {
        token: "creation:healthy",
        title: "Healthy draft",
        generation: "seed-healthy",
        chunks: 1,
        updatedAt: 1,
      },
    ];
    localStorage.setItem(`${prefix}.index`, JSON.stringify(entries));
    for (const row of entries) {
      const fields: Record<string, unknown> = { title: row.title };
      if (row.generation === "seed-recovery")
        fields.pendingPublication = {
          action: "create_activity",
          payload: { title: row.title },
          viewer,
          requestId: "11111111-1111-4111-8111-111111111111",
        };
      localStorage.setItem(
        `${prefix}.${row.generation}.0`,
        row.generation === "seed-broken"
          ? "corrupt"
          : JSON.stringify({
              version: 1,
              viewer,
              token: row.token,
              updatedAt: row.updatedAt,
              context: { editor: "yes" },
              fields,
            }),
      );
    }
  });
  await demo(page);
  await expect(
    page.getByRole("button", {
      name: "Resume recovery: Pending basketball",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Delete draft: Pending basketball",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Delete draft: Broken snapshot",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Resume draft: Healthy draft",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: ".expo/creation-inline/protected-drafts.png" });
  await page
    .getByRole("button", {
      name: "Resume recovery: Pending basketball",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm publication", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry confirmation", exact: true }),
  ).toBeVisible();
});

test("inline people, community, joining and direct capacity entry remain independent", async ({
  page,
}) => {
  await blank(page);
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Community review");
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/meeting");
  await page.getByRole("button", { name: /^(?:Add friends|Edit invited friends)$/ }).click();
  const friends = page.getByRole("dialog", {
    name: "Invite friends",
    exact: true,
  });
  await friends.getByRole("textbox", { name: "Search friends", exact: true }).fill("Jordan");
  await friends.getByRole("checkbox", { name: "Select Jordan Ellis", exact: true }).click();
  await friends.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: /^Community, / }).click();
  const communityPicker = page.getByRole("dialog", { name: "Choose a community" });
  const choice = communityPicker.getByRole("radio").first();
  const name = (await choice.getAttribute("aria-label"))!;
  const kind = await choice.locator('div[dir="auto"]').last().innerText();
  const community = `${name} · ${kind}`;
  await choice.click();
  await expect(page.getByText(community, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Visibility", exact: true }).click();
  await page.getByRole("radio", { name: /^Only me\b/ }).click();
  await expect(page.getByText(community, { exact: true })).toBeVisible();
  await expect(page.getByText("1 selected", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Joining", exact: true })
    .click();
  await page.getByRole("radio", { name: "Host Approval", exact: true }).click();
  await page.getByRole("button", { name: "Set maximum", exact: true }).click();
  const maximum = page.getByLabel("Maximum spots (2–500)", { exact: true });
  await maximum.fill("");
  await expect(maximum).toBeVisible();
  await maximum.fill("501");
  await page
    .getByRole("button", { name: "Create Beacon", exact: true })
    .click();
  await expect(maximum).toBeFocused();
  await expect(maximum).toBeInViewport();
  await maximum.fill("6");
  await page.screenshot({ path: ".expo/creation-inline/people-selected.png" });
  await page.getByRole("button", { name: /^Community, / }).click();
  await page
    .getByRole("button", { name: "Clear community", exact: true })
    .click();
  await expect(page.getByText("1 selected", { exact: true })).toBeVisible();
  await expect(page.getByText("Private", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Remove Jordan Ellis", exact: true })
    .click();
  await expect(page.getByText("1 selected", { exact: true })).toHaveCount(0);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test("celebrates a confirmed Beacon once with motion " + reducedMotion, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion });
    await blank(page);
    await page.getByLabel("Activity title", { exact: true }).fill("Friday film club");
    await page.getByRole("radio", { name: "Online", exact: true }).click();
    await page.getByLabel("HTTPS meeting link", { exact: true }).fill("https://example.com/film");
    await expect(page.getByTestId("signal-burst")).toHaveCount(0);
    await page.getByRole("button", { name: "Create Beacon", exact: true }).click();
    const receipt = page.getByRole("dialog", { name: "Beacon created", exact: true });
    await expect(receipt.getByTestId("signal-burst")).toBeVisible();
    await expect(receipt).toContainText("Friday film club");
    await page.screenshot({ path: ".expo/scout-review/receipt-" + reducedMotion + ".png" });
    await receipt.getByRole("button", { name: "View Beacon", exact: true }).click();
    await expect(page.getByTestId("signal-burst")).toHaveCount(0);
    await expect(page).toHaveURL(/\/activity\//);
  });
}
