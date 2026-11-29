import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const password = "portfolio-test-password-123";
test("private workspace supports signup, investigation, evidence, history, settings and logout", async ({
  page,
}, testInfo) => {
  const email = `portfolio-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/\?signin=1$/);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByLabel("Full name").fill("Portfolio Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Hide password" }).click();
  await page.getByRole("button", { name: "Create your account" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(
    page.getByRole("heading", { name: "A clearer picture, Portfolio." }),
  ).toBeVisible();
  await expect(page.getByText("Stored orders", { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("workspace.png"),
    fullPage: true,
  });

  await page
    .getByLabel("Ask a business question")
    .fill("Why is order #4821 delayed for summit-outdoor?");
  await page.getByRole("button", { name: "Investigate", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/investigations\/[a-f0-9-]+$/);
  await expect(page.getByText("Evidence you can inspect")).toBeVisible();
  await expect(
    page.getByText(/Order #4821 is delayed because ST-200 allocation failed/),
  ).toBeVisible();
  await page
    .getByText("ALLOC-882", { exact: false })
    .filter({ hasText: "Sample allocation log" })
    .click();
  await expect(
    page.getByText("INSUFFICIENT_STOCK", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bookmark", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Bookmarked", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^bizbrain-investigation-/);
  await page.screenshot({
    path: testInfo.outputPath("answer.png"),
    fullPage: true,
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Bookmarked", exact: true }),
  ).toBeVisible();
  const investigationUrl = page.url();

  await page.getByRole("link", { name: "Source records", exact: true }).click();
  await page.getByLabel("Search orders").fill("Cedar");
  await page.getByRole("button", { name: /Order #4822/ }).click();
  await expect(
    page.getByRole("heading", { name: "Order #4822", exact: true }),
  ).toBeVisible();
  await page.getByText("ADDR-4822", { exact: false }).click();
  await expect(
    page.getByText("MISSING_POSTAL_CODE", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByLabel("Full name").fill("Portfolio Updated");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Your profile has been updated.",
  );
  await page.getByLabel("Current password").fill(password);
  await page
    .getByLabel("New password", { exact: true })
    .fill("new-long-portfolio-password");
  await page
    .getByLabel("Confirm new password")
    .fill("new-long-portfolio-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Password changed. Your other sessions have been signed out.",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto(investigationUrl);
  await expect(page).toHaveURL(/\/\?signin=1$/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in to BizBrain AI" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Email or password" }),
  ).toHaveText("Email or password is incorrect.");
  await page
    .getByLabel("Password", { exact: true })
    .fill("new-long-portfolio-password");
  await page.getByRole("button", { name: "Sign in to BizBrain AI" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await page.getByRole("link", { name: "Investigations", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks only" }).click();
  await page.getByRole("link", { name: /Why is order #4821 delayed/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete investigation", exact: true })
    .click();
  await expect(page).toHaveURL(/\/workspace\/history$/);
  await expect(page.getByText("A fresh page for your findings")).toBeVisible();
});

test("proxy rejects cross-origin writes and anonymous access", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/auth/login", {
    headers: {
      "X-BizBrain-Client": "web",
      Origin: "https://unrelated.example",
    },
    data: { email: "test@example.com", password },
  });
  expect(response.status()).toBe(403);
  expect((await request.get("/api/workspace")).status()).toBe(401);
  expect(
    (
      await request.post("/api/auth/login", {
        headers: { Origin: baseURL! },
        data: {},
      })
    ).status(),
  ).toBe(403);
});
