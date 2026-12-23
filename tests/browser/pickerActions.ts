import type { Page } from "@playwright/test";
export async function chooseBirthday(page: Page, iso: string) {
  await page
    .getByRole("button", { name: "Date of birth", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Date of birth" });
  const year = dialog.getByRole("button", {
    name: iso.slice(0, 4),
    exact: true,
  });
  while (!(await year.count())) {
    const last = Number(
      (await dialog.getByText(/^\d{4} – \d{4}$/).innerText()).slice(-4),
    );
    await dialog
      .getByRole("button", {
        name: last < Number(iso.slice(0, 4)) ? "Next years" : "Previous years",
      })
      .click();
  }
  await year.click();
  await dialog.getByRole("button", { name: "Jan", exact: true }).click();
  await dialog.getByRole("button", { name: iso, exact: true }).click();
}
export async function chooseGuestBirthday(page: Page) {
  await page.getByLabel("Birth year").selectOption("1990");
  await page.getByLabel("Birth month").selectOption("01");
  await page.getByLabel("Birth day").selectOption("01");
}
