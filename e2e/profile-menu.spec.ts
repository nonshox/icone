import { expect, test, type Page } from "@playwright/test";

/**
 * Navbar/profile/notification regression.
 *
 * Real components render in Chromium; only `/api/me`, search, notifications and
 * context selection are intercepted, so no Telegram session or production data
 * is touched. Server-side authorization is covered by the unit/route tests.
 */

const session = {
  ok: true,
  profile: {
    id: "tg_1",
    name: "Test User",
    phone: "",
    username: "test",
    role: "admin",
    locale: "uz",
    state: "active",
    prefs: { booking: true, reminder: true, business: true, phoneVerified: false },
  },
  user: {
    id: "tg_1",
    name: "Test User",
    phone: null,
    telegramId: "1",
  },
  professional: true,
  workspaces: [
    { id: "ws_1", slug: "first-workspace", name: "First Workspace", state: "active" },
    { id: "ws_2", slug: "second-workspace", name: "Second Workspace", state: "suspended" },
  ],
  activeWorkspace: { id: "ws_1", slug: "first-workspace", name: "First Workspace" },
  capabilities: ["admin"],
  context: "customer",
  home: "/account",
};

const customerOnly = {
  ...session,
  profile: { ...session.profile, role: "client" },
  professional: false,
  workspaces: [],
  activeWorkspace: null,
  capabilities: [],
  context: "customer",
  home: "/account",
};

const guest = {
  ok: true,
  profile: null,
  user: null,
  professional: false,
  workspaces: [],
  activeWorkspace: null,
  capabilities: [],
  context: null,
  home: "/",
};

const notifications = [
  {
    id: "n1",
    user: "tg_1",
    title: "New booking",
    body: "Tomorrow at 10:00",
    kind: "booking",
    state: "new",
    link: "/book",
    source: "",
    target: "",
    readat: 0,
    created: "2026-12-10T09:00:00.000Z",
  },
  {
    id: "n2",
    user: "tg_1",
    title: "Visit completed",
    body: "Thanks for coming",
    kind: "booking",
    state: "read",
    link: "",
    source: "",
    target: "",
    readat: 1,
    created: "2026-12-09T09:00:00.000Z",
  },
];

async function mockApi(page: Page, payload: unknown = session) {
  await page.route("**/api/me", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });
  await page.route("**/api/search*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, results: [] }),
    });
  });
  await page.route("**/api/notifications*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, notifications: [], unread: 0 }),
    });
  });
}

async function mockContextSelect(page: Page) {
  await page.route("**/api/context/select", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { context?: string };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        context: body.context,
        workspace: body.context === "barber" ? session.activeWorkspace : null,
      }),
    });
  });
}

async function mockNotifications(
  page: Page,
  initial: Array<Record<string, unknown>> = notifications.map((item) => ({ ...item })),
) {
  const items = initial;
  let unread = items.filter((item) => item.state === "new").length;
  const patched: Array<Record<string, unknown>> = [];
  const deleted = { count: 0 };

  await page.route("**/api/notifications*", async (route) => {
    if (route.request().method() === "DELETE") {
      for (let index = items.length - 1; index >= 0; index -= 1) {
        if (items[index].state === "read") items.splice(index, 1);
      }
      deleted.count += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, removed: 1 }),
      });
      return;
    }

    if (route.request().method() === "PATCH") {
      const body = JSON.parse(route.request().postData() ?? "{}") as {
        id?: string;
        all?: boolean;
      };
      patched.push(body);
      if (body.all) {
        for (const item of items) item.state = "read";
        unread = 0;
      } else if (body.id) {
        const hit = items.find((item) => item.id === body.id);
        if (hit?.state === "new") {
          hit.state = "read";
          unread = Math.max(0, unread - 1);
        }
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, count: 1 }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, notifications: items, unread }),
    });
  });

  return { patched, deleted };
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    // Self-hosted builds have no Vercel Analytics endpoint; that 404 is noise.
    const url = message.location().url ?? "";
    if (url.includes("/_vercel/insights") || message.text().includes("_vercel/insights")) return;
    errors.push(`console: ${message.text()}`);
  });
  return errors;
}

const trigger = (page: Page) => page.getByRole("button", { name: /profil menyusi|profile menu/i });
const content = (page: Page) => page.locator('[data-slot="dropdown-menu-content"]');
const headerNav = (page: Page) => page.locator("header nav").first();

async function switchContext(page: Page, name: string) {
  if ((await content(page).count()) === 0) await trigger(page).click();
  await content(page).getByRole("button", { name }).click();
}

test("profile menu opens, highlights, closes by Escape/outside and fits the viewport", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  await page.goto("/");

  await trigger(page).click();
  await expect(content(page)).toBeVisible();
  expect(
    await content(page).evaluate((element) => getComputedStyle(element).borderTopWidth),
  ).not.toBe("0px");

  const box = await content(page).boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280);

  await page.keyboard.press("Escape");
  await expect(content(page)).toHaveCount(0);

  await trigger(page).click();
  await expect(content(page)).toBeVisible();
  const highlighted = page.locator('[role="menuitem"][data-highlighted]');
  await page.keyboard.press("ArrowDown");
  await expect(highlighted.first()).toBeVisible();

  await page.mouse.click(20, 400);
  await expect(content(page)).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("context switcher lists authorized contexts in one row", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  await page.goto("/");
  await trigger(page).click();

  const menu = content(page);
  await expect(menu.getByText("Akkauntlar")).toBeVisible();
  await expect(menu.getByRole("button", { name: "Mijoz" })).toHaveAttribute("aria-pressed", "true");
  await expect(menu.getByRole("button", { name: "Sartarosh" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(menu.getByRole("button", { name: "Admin" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const tops = await menu
    .getByRole("button", { name: /^(Mijoz|Sartarosh|Admin)$/ })
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await expect(trigger(page)).toContainText("T");

  expect(errors).toEqual([]);
});

test("keeps the selected barber context on the public home", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page, { ...session, context: "barber", home: "/workspace" });
  await page.goto("/");

  const nav = headerNav(page);
  await expect(nav.getByRole("link", { name: "Bronlar" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Statistika" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Portfolio" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Boshqarish" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Xizmatlar" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Jadval" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Bron qilish" })).toHaveCount(0);

  await trigger(page).click();
  await expect(content(page).getByRole("button", { name: "Sartarosh" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const settings = await content(page).getByRole("menuitem", { name: "Sozlamalar" }).boundingBox();
  const customers = await content(page).getByRole("menuitem", { name: "Mijozlar" }).boundingBox();
  expect(customers!.y).toBeGreaterThan(settings!.y);
  // Account belongs to the customer context only.
  await expect(content(page).locator('a[href="/account"]')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("switching context changes the interface in place", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page, { ...session, context: "barber", home: "/workspace" });
  await mockContextSelect(page);
  await page.goto("/");

  await expect(headerNav(page).getByRole("link", { name: "Bronlar" })).toBeVisible();

  await switchContext(page, "Mijoz");
  await expect(page).toHaveURL(/\/$/);
  await expect(headerNav(page).getByRole("link", { name: "Bron qilish" })).toBeVisible();
  await expect(headerNav(page).getByRole("link", { name: "Bronlar" })).toHaveCount(0);

  await switchContext(page, "Sartarosh");
  await expect(headerNav(page).getByRole("link", { name: "Bronlar" })).toBeVisible();

  await switchContext(page, "Admin");
  await expect(headerNav(page).getByRole("link", { name: "Foydalanuvchilar" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});

test("customer-only accounts get no switcher", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page, customerOnly);
  await page.goto("/");
  await trigger(page).click();

  const menu = content(page);
  await expect(menu.getByText("Akkauntlar")).toHaveCount(0);
  await expect(menu.getByRole("button", { name: "Sartarosh" })).toHaveCount(0);
  await expect(menu.getByRole("button", { name: "Admin" })).toHaveCount(0);
  await expect(menu.locator('a[href="/account"]')).toHaveCount(1);
  await expect(menu.getByRole("button", { name: "English" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("language stays in one row and changes the locale", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  await page.goto("/");
  await trigger(page).click();

  const buttons = content(page).locator("button[aria-pressed]", { hasText: /^(UZ|RU|EN)$/ });
  await expect(buttons).toHaveCount(3);
  const tops = await buttons.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);

  await content(page).getByRole("button", { name: "English" }).click();
  await expect
    .poll(async () => page.evaluate(() => localStorage.getItem("icone_locale")))
    .toBe("en");
  await expect(page.getByRole("button", { name: /profile menu/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test("theme icon toggles light and dark", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  await page.goto("/");

  if ((await content(page).count()) === 0) await trigger(page).click();
  const toggle = content(page).getByRole("button", { name: "Yorug'lik rejimini almashtirish" });
  await toggle.click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
    .toBe(true);

  if ((await content(page).count()) === 0) await trigger(page).click();
  await content(page).getByRole("button", { name: "Yorug'lik rejimini almashtirish" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
    .toBe(false);

  expect(errors).toEqual([]);
});

test("notification bell opens a blurred panel instead of navigating, and marks all read", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  const { patched, deleted } = await mockNotifications(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const bell = page.getByRole("button", { name: "Bildirishnomalar" });
  await bell.click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("New booking")).toBeVisible();
  await expect(bell.getByText("1", { exact: true })).toBeVisible();

  const panel = page.locator('[data-slot="popover-content"]');
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox();
  expect(panelBox).not.toBeNull();
  expect(panelBox!.x).toBeGreaterThanOrEqual(0);
  expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(390);
  expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(844);
  expect(await panel.evaluate((element) => getComputedStyle(element).borderTopWidth)).not.toBe(
    "0px",
  );
  expect(
    await page
      .locator("button", { hasText: "New booking" })
      .first()
      .evaluate((element) => getComputedStyle(element).borderLeftWidth),
  ).toBe("2px");
  const blur = await panel.evaluate((element) => getComputedStyle(element).backdropFilter);
  expect(blur).toContain("blur");

  await page.getByRole("button", { name: "Barchasini o'qilgan deb belgilash" }).click();
  await expect.poll(() => patched.some((body) => body.all === true)).toBe(true);
  await expect(bell.getByText("1", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "O'qilganlarni tozalash" }).click();
  await expect.poll(() => deleted.count).toBe(1);
  await expect(page.getByText("Hammasi o'qildi")).toBeVisible();

  expect(errors).toEqual([]);
});

test("clicking a notification opens its destination and marks it read", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  const { patched } = await mockNotifications(page);
  await page.goto("/");

  await page.getByRole("button", { name: "Bildirishnomalar" }).click();
  await page.getByText("New booking").click();

  await expect(page).toHaveURL(/\/book$/);
  await expect.poll(() => patched.some((body) => body.id === "n1")).toBe(true);
  expect(errors).toEqual([]);
});

test("notification panel has a real empty state", async ({ page }) => {
  test.setTimeout(90_000);
  await mockApi(page);
  await mockNotifications(page, []);
  await page.goto("/");

  await page.getByRole("button", { name: "Bildirishnomalar" }).click();
  await expect(page.getByText("Hammasi o'qildi")).toBeVisible();
});

test("header has no general menu; marketing links live in the footer", async ({ page }) => {
  test.setTimeout(90_000);
  await mockApi(page);
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Menyu ochish" })).toHaveCount(0);

  const footer = page.locator("footer");
  await expect(footer.getByRole("region", { name: "Kompaniya" })).toBeVisible();
  await expect(footer.getByRole("region", { name: "Blog" })).toBeVisible();
  await expect(footer.getByRole("region", { name: "Huquqiy" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Biz haqimizda" })).toBeVisible();
});

test("customer desktop and mobile navigation stay customer-only", async ({ page }) => {
  test.setTimeout(90_000);
  await mockApi(page, customerOnly);
  await page.goto("/");

  // The home page is the breadcrumb root; its bar must not render.
  await expect(page.getByRole("navigation", { name: "Yo'l" })).toHaveCount(0);

  const nav = headerNav(page);
  await expect(nav.getByRole("link", { name: "Bron qilish" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Tashriflarim" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Mijoz" })).toHaveCount(0);
  const search = page.getByRole("search");
  await expect(search).toBeVisible();
  expect(await search.evaluate((element) => getComputedStyle(element).borderTopWidth)).not.toBe(
    "0px",
  );
  const submit = await search.getByRole("button", { name: "Qidirish" }).boundingBox();
  expect(Math.round(submit!.width)).toBe(Math.round(submit!.height));

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = page.locator("nav.fixed");
  await expect(mobile.getByRole("link", { name: "Bron qilish" })).toBeVisible();
  await expect(mobile.getByRole("link", { name: "Tashriflarim" })).toBeVisible();
  await expect(mobile.getByRole("link", { name: "Boshqaruv" })).toHaveCount(0);
  await expect(mobile.getByRole("button", { name: "Boshqa", exact: true })).toHaveCount(0);
});

test("barber mobile navigation stays compact", async ({ page }) => {
  test.setTimeout(90_000);
  await mockApi(page, { ...session, context: "barber", home: "/workspace" });
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });

  const mobile = page.locator("nav.fixed");
  await expect(mobile.getByRole("link", { name: "Bronlar" })).toBeVisible();
  await expect(mobile.getByRole("link", { name: "Statistika" })).toBeVisible();
  await expect(mobile.getByRole("link", { name: "Portfolio" })).toBeVisible();
  await expect(mobile.getByRole("button", { name: "Boshqarish" })).toHaveCount(0);
  await expect(mobile.getByRole("link", { name: "Mijozlar" })).toHaveCount(0);
  // Nothing is left for a More sheet in Barber context.
  await expect(mobile.getByRole("button", { name: "Boshqa", exact: true })).toHaveCount(0);
});

test("admin mobile navigation includes Barbers", async ({ page }) => {
  test.setTimeout(90_000);
  await mockApi(page, { ...session, context: "admin", home: "/admin" });
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });

  const mobile = page.locator("nav.fixed");
  await expect(mobile.getByRole("link", { name: "Sartaroshlar" })).toHaveAttribute(
    "href",
    "/admin/barbers",
  );

  await mobile.getByRole("button", { name: "Boshqa", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("link", { name: "Foydalanuvchilar" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Jadval" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Secondary admin destinations live in the profile dropdown.
  await trigger(page).click();
  await expect(content(page).getByRole("menuitem", { name: "Support" })).toBeVisible();
  await expect(content(page).getByRole("menuitem", { name: "Sozlamalar" })).toBeVisible();
  await expect(content(page).locator('a[href="/account"]')).toHaveCount(0);
});

test("logs out through the single logout action", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await mockApi(page);
  let loggedOut = false;
  await page.route("**/api/auth/logout", async (route) => {
    loggedOut = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.goto("/");
  await trigger(page).click();
  await page.getByRole("button", { name: /chiqish|log out/i }).click();

  await expect.poll(() => loggedOut).toBe(true);
  expect(errors).toEqual([]);
});

test("fits the mobile viewport and keeps the guest menu grouped", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, guest);
  await page.goto("/");

  await page.getByRole("button", { name: /kirish|sign in/i }).click();
  const menu = content(page);
  await expect(menu).toBeVisible();

  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);

  await expect(menu.getByText("Til")).toBeVisible();
  await expect(menu.getByRole("button", { name: "O‘zbekcha" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Yorug'lik rejimini almashtirish" })).toBeVisible();

  expect(errors).toEqual([]);
});
