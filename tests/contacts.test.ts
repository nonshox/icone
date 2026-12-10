import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  first: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  first: mocks.first,
  get: mocks.get,
  create: mocks.create,
  update: mocks.update,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  clean: (value: unknown, size = 64) => String(value ?? "").trim().slice(0, size),
  phone: (value: unknown) => {
    const digits = String(value ?? "").replace(/[^\d]/g, "");
    if (digits.startsWith("998") && digits.length === 12) return digits;
    if (digits.length === 9) return `998${digits}`;
    return "";
  },
}));

import { findCustomerRow, toCustomer, upsertCustomer } from "@/lib/domain/customers";

const row = (overrides: Record<string, unknown> = {}) => ({
  $id: "c1",
  owner: "b1",
  barber_id: "b1",
  user: "u1",
  user_id: "u1",
  phone: "998901112233",
  name: "Ali",
  note: "",
  state: "active",
  status: "active",
  ...overrides,
});

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.first.mockResolvedValue(null);
  mocks.get.mockResolvedValue(null);
  mocks.create.mockResolvedValue(row());
  mocks.update.mockResolvedValue(row());
});

describe("contacts schema compatibility", () => {
  it("writes only deployed attributes when creating a contact", async () => {
    const created = await upsertCustomer({
      business: "b1",
      user: "u1",
      phone: "+998 90 111 22 33",
      name: "Ali",
    });

    expect(created?.id).toBe("c1");
    const data = mocks.create.mock.calls[0][1] as Record<string, unknown>;
    expect(data).toMatchObject({
      owner: "b1",
      barber_id: "b1",
      user: "u1",
      user_id: "u1",
      phone: "998901112233",
      state: "active",
      status: "active",
    });
    expect(data).not.toHaveProperty("business");
    expect(data).not.toHaveProperty("active");
  });

  it("does not create a phoneless contact that would collide with the unique index", async () => {
    const created = await upsertCustomer({ business: "b1", user: "u2", name: "No Phone" });

    expect(created).toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("still updates an existing phoneless account contact", async () => {
    mocks.first.mockResolvedValue(row({ phone: "", note: "old" }));
    mocks.update.mockResolvedValue(row({ phone: "", note: "new" }));

    const saved = await upsertCustomer({
      business: "b1",
      user: "u1",
      name: "Ali",
      note: "new",
    });

    expect(saved?.note).toBe("new");
    expect(mocks.update).toHaveBeenCalled();
  });

  it("converges on the existing row after a duplicate-phone 409", async () => {
    mocks.first.mockResolvedValueOnce(null).mockResolvedValueOnce(row());
    mocks.create.mockRejectedValue({ code: 409 });

    const saved = await upsertCustomer({ business: "b1", phone: "998901112233", name: "Ali" });

    expect(saved?.id).toBe("c1");
  });

  it("scopes lookups to the workspace and keeps account/contact identity distinct", async () => {
    mocks.first.mockResolvedValue(row());

    const found = await findCustomerRow({ business: "b1", user: "u1" });
    const query = mocks.first.mock.calls[0][1].join(" ");

    expect(query).toContain("barber_id");
    expect(query).toContain("b1");
    expect(found).toMatchObject({ business: "b1", user: "u1", id: "c1" });
    expect(toCustomer(row({ user_id: "", user: "legacy" }) as never).user).toBe("legacy");
  });
});
