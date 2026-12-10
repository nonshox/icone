import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  get: vi.fn(),
  first: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  create: mocks.create,
  get: mocks.get,
  first: mocks.first,
  update: mocks.update,
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  clean: (value: unknown, size = 64) => String(value ?? "").trim().slice(0, size),
  phone: (value: unknown) => {
    const digits = String(value ?? "").replace(/[^\d]/g, "");
    if (digits.startsWith("998") && digits.length === 12) return digits;
    if (digits.length === 9) return `998${digits}`;
    return "";
  },
}));

import { createService, listBarberServices } from "@/lib/domain/catalog";
import { upsertCustomer } from "@/lib/domain/customers";

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.first.mockResolvedValue(null);
  mocks.get.mockResolvedValue(null);
  mocks.update.mockResolvedValue({});
});

describe("workspace data isolation", () => {
  it("creates a service under the requested workspace", async () => {
    mocks.create.mockResolvedValue({
      $id: "s1",
      barber_id: "workspace-a",
      name: "Cut",
      price: 10_000,
      duration_min: 30,
    });

    await createService({ barber: "workspace-a", name: "Cut", price: 10_000, time: 30 });

    expect(mocks.create.mock.calls[0][1]).toMatchObject({
      barber: "workspace-a",
      barber_id: "workspace-a",
    });
  });

  it("lists services only for the requested workspace", async () => {
    await listBarberServices("workspace-b");

    const query = mocks.list.mock.calls[0][1].join(" ");
    expect(query).toContain("barber_id");
    expect(query).toContain("workspace-b");
  });

  it("keeps CRM contacts per workspace even for the same phone", async () => {
    mocks.create
      .mockResolvedValueOnce({
        $id: "c-a",
        barber_id: "workspace-a",
        owner: "workspace-a",
        phone: "998901112233",
        name: "Ali",
        state: "active",
        status: "active",
      })
      .mockResolvedValueOnce({
        $id: "c-b",
        barber_id: "workspace-b",
        owner: "workspace-b",
        phone: "998901112233",
        name: "Ali",
        state: "active",
        status: "active",
      });

    const a = await upsertCustomer({ business: "workspace-a", phone: "+998901112233", name: "Ali" });
    const b = await upsertCustomer({ business: "workspace-b", phone: "+998901112233", name: "Ali" });

    expect(a?.business).toBe("workspace-a");
    expect(b?.business).toBe("workspace-b");
    expect(mocks.create.mock.calls[0][1]).toMatchObject({ barber_id: "workspace-a" });
    expect(mocks.create.mock.calls[1][1]).toMatchObject({ barber_id: "workspace-b" });
  });
});
