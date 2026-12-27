import { expect, test } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

async function createHome(page: import("@playwright/test").Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "New Beacon", exact: true }),
  ).toBeVisible();
}

async function returnToHub(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /^(Back|Back to Beacons)$/ }).click();
  if (
    await page
      .getByRole("heading", { name: /^(Beacon Templates|My Templates)$/ })
      .isVisible()
  )
    await page.goBack();
  const create = page.getByRole("button", { name: "Create", exact: true }),
    blank = page.getByRole("button", {
      name: "New Beacon",
      exact: true,
    });
  await expect(create.or(blank)).toBeVisible();
  if (await create.isVisible()) await create.click();
  await expect(blank).toBeVisible();
}
test("Create stays compact and app templates prefill the Beacon Quick Editor", async ({
  page,
}) => {
  await createHome(page);
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "See All Templates", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("Basketball");
  await page.getByRole("button", { name: "Basketball", exact: true }).click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Basketball",
  );
  await expect(
    page.getByRole("button", { name: "Create Beacon", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Search aspirations", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: /^Connect an aspiration, / })
    .click();
  await expect(
    page.getByLabel("Search aspirations", { exact: true }),
  ).toBeVisible();
});

test("Plan timeline can create a reusable manual Routine", async ({ page }) => {
  await createHome(page);
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await page
    .getByLabel("Plan name", { exact: true })
    .fill("Friday test itinerary");
  await page.getByRole("button", { name: "Add existing", exact: true }).click();
  await page
    .getByLabel("Search Beacons and decisions", { exact: true })
    .fill("Dinner together");
  await page
    .getByRole("button", { name: "Dinner together", exact: true })
    .click();
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await page.getByRole("button", { name: "Plan details", exact: true }).click();
  await page.getByRole("button", { name: "Repeat Plan", exact: true }).click();
  await page
    .getByRole("button", { name: "End date & reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reuse manually instead", exact: true })
    .click();
  await page.getByRole("button", { name: "Save Repeat", exact: true }).click();
  const sourceUrl = page.url();
  await page
    .getByRole("button", { name: "Repeat options", exact: true })
    .click();
  await page.getByRole("button", { name: "Run Now", exact: true }).click();
  await expect(page).toHaveURL(/\/plan\//);
  await expect(page).not.toHaveURL(sourceUrl);
  await expect(page.getByRole("button", { name: "Dinner together", exact: true })).toBeVisible();
});

test("Create Plan opens the full editor without a standalone Routine setup picker", async ({
  page,
}) => {
  await createHome(page);
  await expect(
    page.getByRole("button", { name: "Create Routine", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Create Plan", exact: true }).click();
  await expect(page.getByLabel("Plan name", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Create Plan", exact: true }),
  ).toBeVisible();
});

for (const kind of ["Vote", "Draw"]) {
test(`a Suggested Beacon creates a ${kind} and can add another suggestion with the Quick Editor`, async ({
  page,
}) => {
  await createHome(page);
  await page
    .getByLabel("Search activities or templates", { exact: true })
    .fill("Coffee together");
  await page
    .getByRole("button", { name: "Coffee together", exact: true })
    .click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Coffee suggestion test");
  await page.getByRole("button", { name: "Start time: In 30 min", exact: true }).click();
  await page
    .getByRole("button", { name: "Suggest for a Vote or Draw", exact: true })
    .click();
  await page.getByRole("dialog", { name: "Suggest for a Vote or Draw", exact: true })
    .getByRole("button", { name: kind, exact: true }).click();
  await page
    .getByLabel("Decision name (optional)", { exact: true })
    .fill("Friday choices test");
  await page
    .getByRole("dialog", { name: "Suggest for a Vote or Draw", exact: true })
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Submit Council Option", exact: true })
    .click();
  await expect(page).toHaveURL(/\/council\//);
  const decisionUrl = page.url();
  const choices = page.getByRole("button", { name: "Eligible choices", exact: true });
  if (kind === "Draw") await choices.click();
  await expect(
    page.getByText("Coffee suggestion test", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Suggest an option", exact: true }).click();
  await page
    .getByRole("button", { name: "Use Beacon editor", exact: true })
    .click();
  const decisionId = new URL(decisionUrl).pathname.split("/").pop();
  await expect.poll(() => new URL(page.url()).searchParams.get("threadId")).toEqual(decisionId);
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Bowling suggestion test");
  await page
    .getByRole("button", { name: "Submit Council Option", exact: true })
    .click();
  await expect(page).toHaveURL(decisionUrl);
  if (kind === "Draw") await choices.click();
  await expect(
    page
      .getByText("Bowling suggestion test", { exact: true })
      .filter({ visible: true }).first(),
  ).toBeVisible();
});
}

test("launcher preserves blank first, recommendations, search, and compact family navigation", async ({
  page,
}) => {
  await createHome(page);
  const blank = page.getByRole("button", {
    name: "New Beacon",
    exact: true,
  });
  const forYou = page.getByText("Quick starts", { exact: true });
  expect((await blank.boundingBox())!.y).toBeLessThan(
    (await forYou.boundingBox())!.y,
  );
  await page
    .getByLabel("Search activities or templates", { exact: true })
    .fill("groceries");
  await expect(
    page.getByRole("button", { name: "Grocery Run", exact: true }),
  ).toBeVisible();
  await expect(forYou).toHaveCount(0);
  await page
    .getByLabel("Search activities or templates", { exact: true })
    .fill("");
  await page.screenshot({ path: "test-results/create-launcher-390.png" });
  await page.getByRole("button", { name: "See All Templates", exact: true }).click();
  await expect(page).toHaveURL(/beacon-templates/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const browser = page;
  await expect(
    browser.getByRole("button", { name: "Hangout", exact: true }),
  ).toBeVisible();
  await expect(
    browser.getByRole("button", { name: "Photography & Content", exact: true }),
  ).toHaveCount(1);
  await browser
    .getByRole("button", { name: "Errands & Shopping", exact: true })
    .click();
  await expect(
    browser.getByRole("button", { name: "Grocery Run", exact: true }),
  ).toBeVisible();
  await browser
    .getByRole("button", { name: "Back to categories", exact: true })
    .click();
  await browser
    .getByRole("button", { name: "Photography & Content", exact: true })
    .click();
  await expect(
    browser.getByRole("button", { name: "Outdoor Photography", exact: true }),
  ).toBeVisible();
  await browser
    .getByRole("button", { name: "Back to categories", exact: true })
    .click();
  await browser
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("movie night");
  await browser.getByRole("button", { name: "Movie", exact: true }).click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Movie",
  );
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Movie at mine");
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Movie at mine",
  );
});

for (const preset of ["Grocery Run", "General Hangout"]) {
  test(`${preset} creates a Beacon with appropriate sheet tools`, async ({
    page,
  }) => {
    await createHome(page);
    await page
      .getByLabel("Search activities or templates", { exact: true })
      .fill(preset);
    await page.getByRole("button", { name: preset, exact: true }).click();
    await page.getByRole("radio", { name: "Online", exact: true }).click();
    await page
      .getByLabel("HTTPS meeting link", { exact: true })
      .fill("https://example.com/meeting");
    await page
      .getByRole("button", { name: "Create Beacon", exact: true })
      .click();
    await expect(page).toHaveURL(/activity-created/);
    const success = page.getByRole("dialog", {
      name: "Beacon created",
      exact: true,
    });
    await expect(success).toBeVisible();
    await expect
      .poll(() =>
        success.evaluate(
          (node) => getComputedStyle(node.parentElement!).opacity,
        ),
      )
      .toBe("1");
    await expect(page.getByTestId("activity-detail-hero")).toHaveCount(1);
    await page.screenshot({
      path: `.expo/prompt3-success-${preset.replaceAll(" ", "-")}.png`,
    });
    const audience = success.getByRole("button", {
      name: "Choose audience",
      exact: true,
    });
    if (await audience.count()) {
      await audience.click();
      await expect(page.getByRole("dialog")).toHaveCount(1);
      await success
        .getByRole("radio", { name: "Only me · Private to you", exact: true })
        .click();
      await expect(audience).toContainText("Only me");
    }
    await success.getByRole("button", { name: "View Beacon", exact: true }).click();
    await expect(page.getByTestId("activity-detail-hero")).toBeVisible();
    const panel = page;
    await panel.getByRole("tab", { name: "Tools", exact: true }).click();
    if (preset === "Grocery Run") {
      await panel.getByRole("tab", { name: "Checklist", exact: true }).click();
      await expect(
        panel.getByLabel("Add a checklist item", { exact: true }),
      ).toBeVisible();
    } else
      await expect(
        panel.getByRole("tab", { name: "Checklist", exact: true }),
      ).toHaveCount(0);
    await returnToHub(page);
    await expect(
      page.getByText("RECENT BEACONS", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: preset, exact: true }).first(),
    ).toBeVisible();
  });
}

test("My Templates saves, reuses, and edits the existing configuration", async ({
  page,
}) => {
  await createHome(page);
  await page
    .getByLabel("Search activities or templates", { exact: true })
    .fill("Grocery Run");
  await page.getByRole("button", { name: "Grocery Run", exact: true }).click();
  await page.getByRole("button", { name: "More creation actions", exact: true }).click();
  await page.getByRole("button", { name: "Save as template", exact: true }).click();
  await page
    .getByLabel("Template name", { exact: true })
    .fill("Weekly groceries");
  await page
    .getByRole("button", { name: "Save as template", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "Save as template", exact: true })).toHaveCount(0);
  await returnToHub(page);
  await page.getByRole("button", { name: "My Templates", exact: true }).click();
  await page
    .getByRole("button", { name: "Weekly groceries", exact: true })
    .click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Grocery Run",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await returnToHub(page);
  await page.getByRole("button", { name: "My Templates", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Edit template Weekly groceries",
      exact: true,
    })
    .click();
  await expect(page.getByRole("switch", { name: "Require host approval" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Visibility", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("inline-beacon-timing")).toHaveCount(0);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const review = page.getByRole("dialog", { name: "Review your Beacon", exact: true });
  await expect(review.getByText("Invitations & notifications")).toHaveCount(0);
  await expect(review.getByText("Who can see it")).toHaveCount(0);
  await page.screenshot({ path: ".expo/creation-inline/template-review.png" });
  await review.getByRole("button", { name: "Back to editor" }).click();
  await page
    .getByLabel("Activity title", { exact: true })
    .fill("Groceries and supplies");
  await page
    .getByRole("button", { name: "Save Template", exact: true })
    .click();
  await returnToHub(page);
  await page.getByRole("button", { name: "My Templates", exact: true }).click();
  await page
    .getByRole("button", { name: "Weekly groceries", exact: true })
    .click();
  await expect(page.getByLabel("Activity title", { exact: true })).toHaveValue(
    "Groceries and supplies",
  );
});

test("a preset Beacon can join an existing Plan through the same editor", async ({
  page,
}) => {
  await createHome(page);
  await page
    .getByLabel("Search activities or templates", { exact: true })
    .fill("Grocery Run");
  await page.getByRole("button", { name: "Grocery Run", exact: true }).click();
  await page
    .getByRole("button", { name: "Add to a Plan", exact: true })
    .click();
  await page
    .getByRole("button", { name: /^Friday Night Routine.*First plan$/ })
    .click();
  await page.getByRole("button", { name: "Before stop 1", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Add to a Plan", exact: true })
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await page
    .getByLabel("HTTPS meeting link", { exact: true })
    .fill("https://example.com/meeting");
  await page
    .getByRole("button", { name: "Add Beacon Step", exact: true })
    .click();
  await expect(page).toHaveURL(/\/plan\//);
  await expect(page.getByRole("button", { name: "Grocery Run", exact: true })).toBeVisible();
  await expect(page.getByRole("slider", { name: /^Reorder / }).first()).toHaveAccessibleName("Reorder Grocery Run");
});
