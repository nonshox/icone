import { expect, test } from "@playwright/test";

test("home page loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/icone/i);
  await expect(page.locator("body")).toContainText(/./);
});

test("book page loads", async ({ page }) => {
  await page.goto("/book");
  await expect(page.locator("body")).toContainText(/./);
});

test("sign-in page loads", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator("body")).toContainText(/./);
});
