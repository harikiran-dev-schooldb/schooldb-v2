import { expect, test } from "@playwright/test";

import { expectUsablePage } from "./support";

test.describe("public and PWA smoke checks", () => {
  test("marketing home renders without browser errors or overflow", async ({ page }) => {
    await expectUsablePage(page, "/", /Your school,/i);
  });

  test("premium brand layout stays within viewport and captures review evidence", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("heading", {level:1})).toBeVisible();
    await expect(page.getByRole("link",{name:"Try interactive demo"})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    await testInfo.attach("brand-layout",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  });

  for (const theme of ["light", "dark"] as const) {
    test(`Universal login matches the branded sign-in shell (${theme})`, async ({ page }, testInfo) => {
      await page.addInitScript(value => localStorage.setItem("theme", value), theme);
      await expectUsablePage(page, "/login", "Welcome to SchoolDB");
      await expect(page.locator("html")).toHaveClass(new RegExp("(?:^| )" + theme + "(?: |$)"));
      const heading = page.getByRole("heading", { level: 1, name: "Welcome to SchoolDB" });
      await expect(heading).toBeVisible();
      await expect(page.getByRole("link", { name: /SchoolDB Smarter schools/ })).toBeVisible();
      const google = page.getByRole("button", { name: "Continue with Google" });
      const otp = page.getByRole("link", { name: /School-specific login/ });
      await expect(google).toBeEnabled();
      await expect(otp).toHaveAttribute("href", "/choose-school");
      for (const action of [google, otp]) {
        const rect = await action.boundingBox();
        expect(rect).not.toBeNull();
        expect(rect!.height).toBeGreaterThanOrEqual(44);
      }
      const hero = page.getByRole("region", { name: "Connected school platform" });
      if (await page.evaluate(() => window.innerWidth >= 1280)) await expect(hero).toBeVisible();
      else await expect(hero).toBeHidden();
      await testInfo.attach(`universal-login-${theme}`, { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
      // Intercept the navigation so no real Google login is initiated.
      await page.route("**/api/v1/public/auth/google/start", route => route.fulfill({ contentType: "text/html", body: "<h1>Mock Google handoff</h1>" }));
      await google.click();
      await expect(page.getByRole("heading", { name: "Mock Google handoff" })).toBeVisible();
    });

    test(`Google workspace chooser has a responsive, themed account layout (${theme})`, async ({ page }, testInfo) => {
      await page.addInitScript(value => localStorage.setItem("theme", value), theme);
      await page.route("**/api/v1/public/auth/google/redeem", async route => {
        // Synthetic browser-only response; never redeem a real login or select an account.
        expect(route.request().postDataJSON()).toMatchObject({ action: "list-workspaces" });
        await route.fulfill({ json: { accounts: [
          { id: "fixture-a", schoolSlug: "synthetic-school", schoolName: "Example Public School", name: "Sample Student One", role: "STUDENT", detail: "Class 8 · Section A" },
          { id: "fixture-b", schoolSlug: "synthetic-school", schoolName: "Example Public School", name: "Sample Student With A Longer Display Name", role: "STUDENT", detail: "Class 6 · Section B" },
        ] } });
      });
      await expectUsablePage(page, "/login?status=choose", "Choose your workspace");
      await expect(page.locator("html")).toHaveClass(new RegExp("(?:^| )" + theme + "(?: |$)"));
      const option = page.getByRole("button", { name: /Sample Student With A Longer Display Name/ });
      await expect(option).toBeVisible();
      await expect(option).toBeEnabled();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      const rect = await option.boundingBox();
      expect(rect).not.toBeNull();
      expect(rect!.height).toBeGreaterThanOrEqual(44);
      await testInfo.attach(`workspace-chooser-${theme}`, { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
    });
  }

  test("login error recovery retains both sign-in paths at compact width", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await expectUsablePage(page, "/login?status=denied", "Welcome to SchoolDB");
    await expect(page.getByRole("alert").filter({ hasText: "No eligible workspace" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
    await expect(page.getByRole("link", { name: /School-specific login/ })).toHaveAttribute("href", "/choose-school");
    await expect(page.locator(".schooldb-aurora").first()).toBeHidden();
    await testInfo.attach("login-denied-320-dark", { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
  });

  test("brand site exposes module choices and a prepared demo enquiry", async ({ page }) => {
    await page.goto("/");
    const solutions = page.locator("#solutions");
    await expect(solutions.getByRole("heading", { name: "Admissions", exact: true })).toBeVisible();
    await expect(solutions.getByRole("heading", { name: "School Support", exact: true })).toBeVisible();
    await expect(solutions.getByRole("heading", { name: "Complete School ERP", exact: true })).toBeVisible();
    await page.getByLabel("School name (optional)").fill("Example School");
    await page.getByLabel("Number of students").selectOption("300–800");
    await page.getByRole("checkbox", { name: "Admissions", exact: true }).check();
    await page.getByRole("checkbox", { name: "School Support", exact: true }).check();
    const link = await page.getByRole("link", { name: "WhatsApp", exact: true }).getAttribute("href");
    expect(link).toBeTruthy();
    const message = new URL(link!).searchParams.get("text");
    expect(message).toContain("School: Example School");
    expect(message).toContain("Student count: 300–800");
    expect(message).toContain("Interested in: Admissions, School Support");
    await expect(page.getByRole("link", { name: "Email enquiry" })).toHaveAttribute("href", /^mailto:/);
    const mobileMenu = page.getByRole("button", { name: "Open navigation" });
    if (await mobileMenu.isVisible()) {
      await mobileMenu.click();
      await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Solutions" }).click();
      await expect(mobileMenu).toHaveAttribute("aria-expanded", "false");
    }
  });

  test("business enquiry requires consent and does not send during smoke test", async ({ page }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: "Request a callback" });
    await expect(form).toHaveAttribute("data-hydrated", "true");
    const submit = page.getByRole("button", { name: "Submit demo enquiry" });
    await expect(submit).toBeDisabled();
    await page.getByLabel("School name (optional)").fill("Fictional test school");
    await page.getByLabel("Contact name").fill("Sample contact");
    await page.getByLabel("Work email").fill("sample@example.test");
    await page.getByLabel("Contact phone").fill("0000000000");
    await expect(submit).toBeDisabled();
    await page.getByLabel(/I agree to SchoolDB storing/).check();
    await expect(submit).toBeEnabled();
    await page.route("**/api/v1/public/business/enquiry", async route => {
      expect(route.request().postDataJSON()).toMatchObject({ school: "Fictional test school", consent: true });
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ success: true, message: "Test enquiry received." }) });
    });
    await submit.click();
    await expect(page.getByRole("status").filter({ hasText: "Test enquiry received." })).toBeVisible();
  });

  test("fictional demo can be reset without a school account", async ({ page }) => {
    await expectUsablePage(page, "/marketing/demo", "Explore SchoolDB");
    const stage = page.getByLabel("Sample stage DEMO-001");
    await stage.selectOption("Interview");
    await expect(stage).toHaveValue("Interview");
    await page.getByRole("button", { name: "Reset sample" }).click();
    await expect(stage).toHaveValue("Enquiry");
  });

  test("anonymous callers cannot access owner business pages or trigger renewal job", async ({ request }) => {
    const business = await request.get("/marketing/business", { maxRedirects: 0 });
    expect([302, 303, 307, 308, 401, 403, 404]).toContain(business.status());
    const document = await request.get("/marketing/business/documents/fictional", { maxRedirects: 0 });
    expect([302, 303, 307, 308, 401, 403, 404]).toContain(document.status());
    const cron = await request.get("/api/cron/business-renewals");
    expect(cron.status()).toBe(401);
  });

  test("school chooser remains usable on desktop and mobile", async ({ page }) => {
    await expectUsablePage(page, "/choose-school", "Enter your school slug");
    const input = page.getByRole("textbox");
    await expect(input).toBeVisible();
    await expect(page.getByRole("button", { name: /continue/i })).toBeVisible();
    // Keyboard focus belongs to the entire compound field, not its inner edges.
    await input.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("outline-style", "none");
    const group = page.locator("[data-focus-group]").filter({ has: input });
    await expect(group).toHaveCSS("outline-style", "solid");
    await expect(group).toHaveCSS("outline-width", "2px");
  });

  test("manifest contains installable PWA metadata", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest");
    expect(response.ok()).toBeTruthy();

    const manifest = await response.json();
    expect(manifest).toMatchObject({
      name: "SchoolDB School Management",
      short_name: "SchoolDB",
      display: "standalone",
      start_url: "/choose-school",
    });
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192" }),
        expect.objectContaining({ sizes: "512x512" }),
      ]),
    );
  });

  test("service worker is available", async ({ request }) => {
    const response = await request.get("/sw.js");
    expect(response.ok()).toBeTruthy();
    const worker = await response.text();
    expect(worker).toContain('self.addEventListener("push"');
    expect(worker).not.toContain('self.addEventListener("fetch"');
  });

  test("security policy is enforced", async ({ request }) => {
    const response = await request.get("/");
    expect(response.ok()).toBeTruthy();
    expect(response.headers()["content-security-policy"]).toContain(
      "default-src 'self'",
    );
    expect(response.headers()["content-security-policy-report-only"]).toBeUndefined();
  });

  test("health endpoint confirms the application database", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      status: "healthy",
      checks: { database: "up" },
    });
  });
});

test.describe("unauthenticated tenant boundary", () => {
  const schoolSlug = process.env.E2E_SCHOOL_SLUG?.trim();

  test.skip(!schoolSlug, "Set E2E_SCHOOL_SLUG to exercise tenant redirects.");

  test("tenant login page is publicly reachable", async ({ page }) => {
    await expectUsablePage(page, `/${schoolSlug}/login`);
    await expect(page).toHaveURL(new RegExp(`/${schoolSlug}/login`));
  });

  test("protected attendance redirects to tenant login", async ({ page }) => {
    await page.goto(`/${schoolSlug}/attendance`);
    await expect(page).toHaveURL(new RegExp(`/${schoolSlug}/login`));
  });

  test("protected APIs reject an anonymous request", async ({ request }) => {
    const response = await request.get("/api/v1/students", {
      headers: { "x-school-slug": schoolSlug! },
      maxRedirects: 0,
    });
    // Clerk may reject an anonymous API request with a redirect to sign-in
    // before the route handler runs. Treat that as the same protected boundary
    // as an explicit 401/403 (and keep 404 for deployments that omit the route).
    expect([307, 308, 401, 403, 404]).toContain(response.status());
  });
});
