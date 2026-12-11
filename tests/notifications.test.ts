import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  count: vi.fn(),
  first: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  count: mocks.count,
  first: mocks.first,
  update: mocks.update,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));
vi.mock("@/lib/domain/account", () => ({ getProfiles: vi.fn() }));
vi.mock("@/lib/domain/directory", () => ({ formatPhone: (value: string) => value }));
vi.mock("@/lib/telegram/notify", () => ({ sendTelegramMessage: vi.fn() }));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ TELEGRAM_BOT_TOKEN: "", NEXT_PUBLIC_APP_URL: "http://localhost" }),
}));

import { markRead, unreadCount } from "@/lib/domain/notify";

const queries = (call: unknown[]) => (call[1] as string[]).join(" ");

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.count.mockResolvedValue(0);
  mocks.first.mockResolvedValue(null);
  mocks.update.mockResolvedValue({ $id: "n1" });
});

describe("notification ownership", () => {
  it("counts unread rows across both owner columns", async () => {
    await unreadCount("tg_1");

    expect(mocks.count).toHaveBeenCalledTimes(1);
    const query = queries(mocks.count.mock.calls[0]);
    expect(query).toContain("user_id");
    expect(query).toContain("tg_1");
    expect(query).toContain("read_at");
    expect(query).toContain("state");
  });

  it("marks only the caller's own row", async () => {
    mocks.first.mockResolvedValue({ $id: "n1" });

    await markRead("tg_1", "n1");

    const query = queries(mocks.first.mock.calls[0]);
    expect(query).toContain("$id");
    expect(query).toContain("user_id");
    expect(query).toContain("user");
    expect(mocks.update).toHaveBeenCalledWith(
      "notifications",
      "n1",
      expect.objectContaining({ state: "read" }),
    );
  });

  it("does nothing for a row owned by somebody else", async () => {
    await markRead("tg_1", "n2");

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("marks every unread row in one pass", async () => {
    mocks.list.mockResolvedValue([{ $id: "n1" }, { $id: "n2" }]);

    await markRead("tg_1");

    expect(mocks.update).toHaveBeenCalledTimes(2);
    const query = queries(mocks.list.mock.calls[0]);
    expect(query).toContain("user_id");
    expect(query).toContain("user");
  });
});
