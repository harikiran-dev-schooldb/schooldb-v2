import { expect, test, type Page } from "@playwright/test";

import { expectUsablePage } from "./support";

const schoolSlug = process.env.E2E_SCHOOL_SLUG?.trim();

async function activateTab(page: Page, name: RegExp) {
  const tab = page.getByRole("tab", { name }).first();
  await expect(tab).toBeVisible();

  // A tab can be present in the server-rendered HTML before its client
  // event handlers are hydrated. Retry the click until Radix confirms that
  // the tab actually became active instead of racing hydration.
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute("data-state", "active");
  }).toPass({ timeout: 10_000 });
}

async function expectEnabledWorkflowPage(
  page: Page,
  path: string,
  heading: string | RegExp,
) {
  await expectUsablePage(page, `/${schoolSlug}/${path}`);

  const expectedHeading = page.getByRole("heading", { name: heading }).first();
  const accessDeniedHeading = page.getByRole("heading", {
    name: "School Not Found",
  });
  await expect(expectedHeading.or(accessDeniedHeading)).toBeVisible();

  test.skip(
    await accessDeniedHeading.isVisible(),
    `${path} is disabled by this school's route-access configuration.`,
  );
  await expect(expectedHeading).toBeVisible();
}

test.describe("authenticated school workflows", () => {
  test.skip(!schoolSlug, "Set E2E_SCHOOL_SLUG for authenticated workflow tests.");

  test("required student labels and unsaved dialog protection", async ({ page }) => {
    await expectEnabledWorkflowPage(page, "students", /Students/i);
    await page.getByRole("button", { name: /Add Student/i }).click();
    const dialog = page.getByRole("dialog");
    const admission = dialog.getByRole("textbox", { name: "Admission No", exact: true });
    await expect(admission).toHaveAttribute("aria-required", "true");
    await admission.fill("UNSAVED-TEST-ONLY");
    page.once("dialog", async confirmation => { await confirmation.dismiss(); });
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(admission).toHaveValue("UNSAVED-TEST-ONLY");
    page.once("dialog", async confirmation => { await confirmation.accept(); });
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).not.toBeVisible();
  });

  test("registered email status is accessible only in the authenticated school context", async ({ page }) => {
    await expectUsablePage(page, `/${schoolSlug}/dashboard`);
    const response = await page.request.get("/api/v1/profile/login-email", {
      headers: { "x-school-slug": schoolSlug! },
    });
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.supported).toBe(true);
    expect(["NOT_REGISTERED", "EXISTING", "PENDING", "VERIFIED"]).toContain(body.data.emailStatus);
    expect(typeof body.data.email).toBe("string");
  });

  test("premium command search supports keyboard navigation", async ({page})=>{
    await expectUsablePage(page,`/${schoolSlug}/dashboard`);
    await page.getByRole("button",{name:"Search SchoolDB",exact:true}).click();
    const dialog=page.getByRole("dialog");
    const search=dialog.getByRole("textbox",{name:"Search SchoolDB records"});
    await expect(search).toBeVisible();
    await dialog.getByRole("button",{name:"Pages",exact:true}).click();
    await search.fill("dashboard");
    await search.press("ArrowDown");
    await expect(dialog.locator("[aria-live=polite]")).toContainText("selected");
    await search.press("ArrowUp");
    await expect(dialog.locator("[aria-live=polite]")).toContainText("selected");
    await search.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("dashboard priority filters and details drawer use synthetic review evidence",async({page})=>{
    // Fixture affects the browser response only; no server records are modified.
    await page.route("**/api/v1/dashboard/unified",route=>route.fulfill({json:{success:true,data:{schoolSlug,asOf:"2026-12-12",financeAllowed:false,finance:null,reviewSummary:{checked:4,clear:1,attention:2,urgent:1,unavailable:1},signals:[{key:"fixture-urgent",label:"Synthetic priority review",route:"dashboard",count:2,severity:"urgent",description:"Synthetic test evidence"},{key:"fixture-routine",label:"Synthetic routine review",route:"dashboard",count:1,severity:"routine",description:"Synthetic test evidence"}]}}}));
    await expectUsablePage(page,`/${schoolSlug}/dashboard`);
    const region=page.getByRole("region",{name:"Unified operations review"});
    const coverage=region.getByLabel("Evidence review coverage");
    await expect(coverage).toContainText("Checks clear");
    await expect(coverage).toContainText("Unavailable");
    await region.getByRole("button",{name:/All signals/}).click();
    await expect(region.getByRole("button",{name:/Synthetic routine review/})).toBeVisible();
    await region.getByRole("button",{name:/Priority only/}).click();
    await expect(region.getByRole("button",{name:/Synthetic routine review/})).toHaveCount(0);
    await region.getByRole("button",{name:/Synthetic priority review/}).click();
    const drawer=page.getByRole("dialog");
    await expect(drawer.getByRole("heading",{name:"Synthetic priority review"})).toBeVisible();
    await expect(drawer.getByRole("link",{name:"Open workspace"})).toHaveAttribute("href",`/${schoolSlug}/dashboard`);
    await drawer.getByRole("button",{name:"Close"}).click();
    await expect(drawer).not.toBeVisible();
    await page.reload();
    await expect(region.getByRole("button",{name:/Priority only/})).toHaveAttribute("aria-pressed","true");
    await region.getByRole("button",{name:/All signals/}).click();
  });

  test("personal dashboard layout can be reordered, hidden, resized and restored",async({page})=>{
    await expectUsablePage(page,`/${schoolSlug}/dashboard`);
    const region=page.getByRole("region",{name:"Personal dashboard layout"});
    await region.getByRole("button",{name:"Customize dashboard"}).click();
    await region.getByRole("button",{name:"Restore default"}).click();
    await region.getByRole("button",{name:"Move School overview down"}).click();
    await region.getByRole("button",{name:"Resize School overview"}).click();
    await region.getByRole("button",{name:"Hide School overview"}).click();
    await region.getByRole("button",{name:"Save layout"}).click();
    await expect(region.locator('[data-widget-id="overview"]')).toHaveCount(0);
    await page.reload();
    await expect(region.locator('[data-widget-id="overview"]')).toHaveCount(0);
    await region.getByRole("button",{name:"Customize dashboard"}).click();
    await region.getByRole("button",{name:"Restore default"}).click();
    await region.getByRole("button",{name:"Save layout"}).click();
    await expect(region.locator('[data-widget-id="overview"]')).toBeVisible();
  });

  test("guided migration and action-window controls are available without mutation", async({page})=>{
    await expectEnabledWorkflowPage(page,"setup","Guided school setup");
    const migration=page.getByRole("heading",{name:"Bring an existing school into SchoolDB"});
    if(await migration.isVisible())await expect(page.getByText("Never upload a real school file to a demo workspace.",{exact:false})).toBeVisible();
    await expectEnabledWorkflowPage(page,"student-follow-ups?scope=action","Student Follow-Ups");
    await expect(page.getByRole("button",{name:"Due and overdue"})).toHaveAttribute("aria-pressed","true");
    await expect(page.getByLabel("Status",{exact:true})).toBeDisabled();
  });

  test("student date fields stay aligned on mobile and retain native dates", async ({ page }) => {
    await expectEnabledWorkflowPage(page, "students", /Students/i);
    const add = page.getByRole("button", { name: "Add Student", exact: true }).first();
    test.skip(!(await add.isVisible()), "Student creation permission is required.");
    await add.click();
    const dialog = page.getByRole("dialog");
    const admission = dialog.getByLabel("Admission No", { exact: true });
    const dob = dialog.getByLabel("Date of Birth", { exact: true });
    const joined = dialog.getByLabel("Joined Date", { exact: true });
    await expect(dob).toHaveAttribute("type", "date");
    await expect(joined).toHaveAttribute("type", "date");
    for (const date of [dob, joined]) {
      await date.scrollIntoViewIfNeeded();
      const field = await date.boundingBox();
      const reference = await admission.boundingBox();
      expect(field).not.toBeNull();
      expect(reference).not.toBeNull();
      expect(Math.abs(field!.width - reference!.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(field!.height - reference!.height)).toBeLessThanOrEqual(2);
      const viewport = page.viewportSize();
      expect(field!.x + field!.width).toBeLessThanOrEqual(viewport!.width + 1);
    }
    await expect(dialog.locator(".schooldb-date-field").filter({ has: dob }).getByText("Select date")).toBeVisible();
    await dob.fill("2016-06-12");
    await expect(dob).toHaveValue("2016-06-12");
    await joined.fill("2026-06-12");
    await expect(joined).toHaveValue("2026-06-12");
    // No form submission: this test does not create a student.
  });

  test("dashboard and attendance workspace load", async ({ page }) => {
    await expectUsablePage(page, `/${schoolSlug}/dashboard`);
    await expect(page).not.toHaveURL(/\/login/);

    await expectUsablePage(page, `/${schoolSlug}/attendance`);
    await expect(page).not.toHaveURL(/\/login/);
  });

  for (const workflow of [
    { path: "students", heading: /Students/i },
    { path: "exams", heading: /Exams|Examinations/i },
    { path: "failures", heading: /Failures|Failed Candidates/i },
    { path: "fees/dashboard", heading: /Fees|Fee Dashboard/i },
    { path: "student-follow-ups", heading: /Student Follow-Ups/i },
    { path: "notification-inbox", heading: /Notifications|Notification Inbox/i },
    { path: "reports", heading: /Reports/i },
  ]) {
    test(`${workflow.path} release workflow loads without mutation`, async ({ page }) => {
      await expectEnabledWorkflowPage(page, workflow.path, workflow.heading);
      await expect(page).not.toHaveURL(/\/login/);
    });
  }

  for (const workflow of [
    { path: "admissions/dashboard", heading: "Admissions dashboard" },
    { path: "admissions/pipeline", heading: "Smart Admissions" },
    { path: "admissions", heading: "Online Admissions" },
    { path: "admissions/intake", heading: "Admission enquiries" },
    { path: "admissions/age-calculator", heading: "Age Calculator" },
    { path: "admissions/fees", heading: "Admission Fee Structure" },
    { path: "admissions/planning", heading: "Seat Capacity" },
    { path: "admissions/analytics", heading: "Admissions Analytics" },
    { path: "admissions/setup", heading: "Admissions setup" },
    { path: "admissions/settings", heading: "Admission Settings" },
  ]) {
    test(`${workflow.path} admissions workflow loads without mutation`, async ({ page }) => {
      await expectEnabledWorkflowPage(page, workflow.path, workflow.heading);
      await expect(page).not.toHaveURL(/\/login/);
    });
  }

  test("staff attendance is reachable when enabled", async ({ page }) => {
    await expectEnabledWorkflowPage(
      page,
      "staff-operations",
      "Staff attendance & payroll",
    );
  });

  test("delivery audit is reachable when enabled", async ({ page }) => {
    await expectEnabledWorkflowPage(page, "whatsapp", "WhatsApp delivery");
    await expect(page.getByText(/Automatic alert history/i)).toBeVisible();
  });

  test("support queue and PWA controls load", async ({ page }) => {
    await expectUsablePage(page, `/${schoolSlug}/queries`, "Queries");
    await expect(page).not.toHaveURL(/\/login/);

    await expectUsablePage(page, `/${schoolSlug}/pwa`, "PWA & device settings");
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("results analytics and intervention workflows load", async ({ page }) => {
    await expectEnabledWorkflowPage(page, "exams/subject-performance", "Subject Performance");
    await expect(page.getByRole("navigation", { name: "Results analytics" })).toBeVisible();
    await expectEnabledWorkflowPage(page, "student-follow-ups", "Student Follow-Ups");
  });

  test("administrators can open grading policy settings", async ({ page }) => {
    await expectEnabledWorkflowPage(page, "exams/grading-policy", "Grading & annual results");
    await expect(page.getByText("Annual result rules")).toBeVisible();
    await expect(page.getByText("Annual examination weightage")).toBeVisible();
  });

  for (const workflow of [
    { path: "student-health", heading: "Student health & emergency records" },
    { path: "student-pickup", heading: "Authorized student pickup" },
    { path: "library", heading: "Library management" },
    { path: "transport", heading: "Transport management" },
  ]) {
    test(`${workflow.path} exposes the academic student filters`, async ({ page }) => {
      await expectEnabledWorkflowPage(page, workflow.path, workflow.heading);
      // Library and Transport place their student controls inside a secondary
      // tab; activate that tab before asserting its filters are available.
      if (workflow.path === "library") {
        await activateTab(page, /Issue & return/i);
      }
      if (workflow.path === "transport") {
        await activateTab(page, /Student assignments/i);
      }
      await expect(page.getByLabel("Syllabus").first()).toBeVisible();
      await expect(page.getByLabel("Branch").first()).toBeVisible();
      await expect(page.getByLabel("Class").first()).toBeVisible();
      await expect(page.getByLabel("Section").first()).toBeVisible();
      await expect(page.getByRole("combobox", { name: "Student" }).first()).toBeVisible();
    });
  }

  test("attendance mutation tests require explicit disposable-tenant opt-in", async () => {
    expect(process.env.E2E_ALLOW_ATTENDANCE_MUTATIONS).not.toBe("true");
  });
});

// Explicitly opt in with a disposable local school and synthetic contact values.
// This test does not create grants, modify student data, or request Vault keys.
test("contact privacy preview blocks unmediated student exports and phone search", async ({ page, baseURL }) => {
  test.skip(process.env.E2E_CONTACT_PREVIEW !== "true", "Requires an explicitly enabled synthetic local preview.");
  const target = new URL(baseURL ?? "");
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(target.hostname);
  expect(process.env.E2E_PRODUCTION_SERVER).not.toBe("true");
  const slug = process.env.E2E_SCHOOL_SLUG?.trim();
  const studentId = process.env.E2E_CONTACT_PREVIEW_STUDENT_ID?.trim();
  const phone = process.env.E2E_CONTACT_PREVIEW_PHONE?.trim();
  const schoolId = process.env.CONTACT_ACCESS_PREVIEW_SCHOOL_ID?.trim();
  if (!slug || !studentId || !phone || !schoolId) throw new Error("Configure the synthetic contact preview fixture and school.");
  const headers = { "x-school-slug": slug };
  await expectUsablePage(page, `/${slug}/dashboard`);
  const workspace = await page.request.get("/api/v1/contact-access", { headers });
  expect(workspace.status()).toBe(200);
  expect((await workspace.json()).data).toMatchObject({ enabled: true, isPrincipal: true, schoolId });
  expect(workspace.headers()["cache-control"]).toContain("no-store");
  const profile = await page.request.get(`/api/v1/students/${encodeURIComponent(studentId)}/profile`, { headers });
  expect(profile.status()).toBe(200);
  expect((await profile.json()).data).toMatchObject({ contactPrivacyPreview: true, phone: null, fatherPhone: null, motherPhone: null, guardianPhone: null, alternatePhone: null });
  for (const path of [
    `/api/v1/reports/${encodeURIComponent(slug)}/students`,
    `/api/v1/students/${encodeURIComponent(studentId)}/comprehensive-report`,
    `/api/v1/students/${encodeURIComponent(studentId)}/comprehensive-report?format=xlsx`,
    "/api/v1/system/export",
    `/api/v1/students/${encodeURIComponent(studentId)}/activity`,
  ]) {
    const response = await page.request.get(path, { headers, maxRedirects: 0 });
    expect(response.status()).toBe(403);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  const compliance = await page.request.get("/api/v1/compliance", { headers });
  expect(compliance.status()).toBe(200);
  const complianceData = (await compliance.json()).data;
  expect(complianceData.contactPrivacyPreview).toBe(true);
  for (const row of complianceData.identityRows) {
    expect(row.profile).toMatchObject({ fatherPhone: null, motherPhone: null, guardianPhone: null });
  }
  const query = encodeURIComponent(phone);
  const directory = await page.request.get(`/api/v1/students?search=${query}`, { headers });
  expect(directory.status()).toBe(200);
  expect((await directory.json()).data.data.map((row: { id: string }) => row.id)).not.toContain(studentId);
  const support = await page.request.get(`/api/v1/support/students?q=${query}`, { headers });
  expect(support.status()).toBe(200);
  expect((await support.json()).data.students.map((row: { id: string }) => row.id)).not.toContain(studentId);
});
