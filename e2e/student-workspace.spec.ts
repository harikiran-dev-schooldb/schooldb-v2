import { expect, test, type Page } from "@playwright/test";

import { dismissOptionalPwaPrompts, expectUsablePage } from "./support";

async function openStudentWorkspace(page: Page) {
  const schoolSlug = process.env.E2E_SCHOOL_SLUG?.trim();
  if (!schoolSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(schoolSlug)) {
    throw new Error("Set E2E_SCHOOL_SLUG to the school of the test student.");
  }

  await expectUsablePage(page, `/${schoolSlug}/my`, "Student dashboard");
  await dismissOptionalPwaPrompts(page);
  await expect(page.getByRole("banner").getByText("Student workspace", { exact: true })).toBeVisible();
  return page.getByRole("navigation", { name: "Student workspace" });
}

test("student dashboard exposes the agenda, summary and account controls", async ({ page }) => {
  const navigation = await openStudentWorkspace(page);

  await expect(navigation.getByRole("link", { name: "Overview", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Student summary" }).getByRole("link")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "Next 7 days" })).toBeVisible();

  await page.getByRole("button", { name: "Workspace and account options" }).click();
  await expect(page.getByRole("menuitem", { name: "Switch account" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Account settings" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
});

test("student can reach documents and filter homework through the shared navigation", async ({ page }) => {
  const navigation = await openStudentWorkspace(page);
  const documents = navigation.getByRole("link", { name: "Documents", exact: true });
  await documents.click();
  await expect(page.getByRole("heading", { name: "Documents", exact: true, level: 1 })).toBeVisible();
  await expect(documents).toHaveAttribute("aria-current", "page");

  const homework = navigation.getByRole("link", { name: "Homework", exact: true });
  await homework.click();
  await expect(page.getByRole("heading", { name: "Homework", exact: true, level: 1 })).toBeVisible();
  await expect(homework).toHaveAttribute("aria-current", "page");

  await page.getByRole("combobox", { name: "Due date", exact: true }).click();
  await page.getByRole("option", { name: "Past due date", exact: true }).click();
  await expect(page).toHaveURL(/[?&]status=PAST(?:&|$)/);
  await expect(page.getByRole("combobox", { name: "Due date", exact: true })).toContainText("Past due date");
  await expect.poll(
    () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    { message: "homework filters should fit the viewport" },
  ).toBeLessThanOrEqual(1);
});
