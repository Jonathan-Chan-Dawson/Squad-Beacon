import { expect, test, type Page } from "@playwright/test";
import { startDemoFromEntry } from "./demoEntry";

test.describe.configure({ timeout: 90_000 });

async function chats(page: Page) {
  await page.goto("/auth/sign-in");
  await startDemoFromEntry(page);
  await page.getByRole("tab", { name: "Squads", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Responses & Invitations, \d+ pending/ }),
  ).toHaveCount(0);
}

test("Beacons opens the filtered planning inbox while Chats stays focused", async ({
  page,
}) => {
  await chats(page);
  await expect(page.getByTestId(/^planning-prompt-/)).toHaveCount(0);
  await page.screenshot({ path: "test-results/planning-chats-390.png" });
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await page
    .getByRole("button", { name: /Responses & Invitations, \d+ pending/ })
    .click();
  await expect(page).toHaveURL(/\/responses/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Decisions", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Decisions", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page
    .getByRole("button", {
      name: "Open Which weekend plan sounds best?",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/\/responses/);
  await expect(
    page.getByRole("button", {
      name: "Open Which weekend plan sounds best?",
      exact: true,
    }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("button", { name: "Resolve vote", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Suggest an option", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use Beacon editor", exact: true })
    .click();
  await expect(page).toHaveURL(/\/create\?.*threadId=demo-vote-weekend/);
});

test("Interested After saves availability independently and allows removal", async ({
  page,
}) => {
  await chats(page);
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await page
    .getByRole("button", { name: /Responses & Invitations, \d+ pending/ })
    .click();
  await page.getByRole("button", { name: "Pings", exact: true }).click();
  const id = await page.getByTestId(/^decision-row-/).first().getAttribute("data-testid");
  expect(id).toBeTruthy();
  const row = page.getByTestId(id!);
  await row.getByRole("button", { name: /^Open / }).click();
  await row.getByRole("button", { name: "Interested", exact: true }).click();
  await expect(row.getByText("Interested · Response saved", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Edit response", exact: true }).click();
  await row.getByRole("button", { name: "Availability preferences", exact: true }).click();
  await page
    .getByRole("button", { name: "Available after…", exact: true })
    .click();
  await page.getByRole("button", { name: "In one hour", exact: true }).click();
  await page
    .getByRole("button", { name: "Save Interested", exact: true })
    .click();
  await expect(row.getByText(/^Available after /)).toBeVisible();
  await expect(
    row.getByRole("checkbox", { name: /Auto-RSVP/ }),
  ).toHaveAttribute("aria-checked", "false");
  await page
    .getByRole("button", { name: "Available after…", exact: true })
    .click();
  await page
    .getByRole("button", { name: "No restriction", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save Interested", exact: true })
    .click();
  await expect(
    row.getByRole("button", { name: "Interested", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("small-phone inbox and New Message keep conversations accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await chats(page);
  await page
    .getByRole("button", { name: "New conversation", exact: true })
    .click();
  await page.getByRole("button", { name: "New message", exact: true }).click();
  await expect(
    page.getByRole("textbox", {
      name: "Search conversations",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Message / }).first(),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/planning-chats-320.png" });
  await page.getByRole("tab", { name: "Beacons", exact: true }).click();
  await page
    .getByRole("button", { name: /Responses & Invitations, \d+ pending/ })
    .click();
  await expect(page).toHaveURL(/\/responses/);
  await page.screenshot({ path: "test-results/planning-inbox-320.png" });
});
