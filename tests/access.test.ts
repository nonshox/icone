import { describe, expect, it } from "vitest";

import { bookingAudience, onBarber } from "@/lib/domain/access";

import { makeActor, makeBarber } from "./fixtures";

const booking = (user: string, barber: string) => ({ user, barber });

describe("bookingAudience", () => {
  it("returns none without an actor", () => {
    expect(bookingAudience(null, booking("tg_1", "b1"))).toBe("none");
  });

  it("lets a customer act on their own booking", () => {
    const actor = makeActor({ userId: "tg_1" });
    expect(bookingAudience(actor, booking("tg_1", "b1"))).toBe("owner");
  });

  it("refuses a customer on somebody else's booking", () => {
    const actor = makeActor({ userId: "tg_1" });
    expect(bookingAudience(actor, booking("tg_2", "b1"))).toBe("none");
  });

  it("keeps a barber's customer rights at another chair", () => {
    // The dual-role regression: staff status must not turn ownership into a 403.
    const actor = makeActor({ userId: "tg_1", role: "barber", barberId: "b1" });
    expect(bookingAudience(actor, booking("tg_1", "b2"))).toBe("owner");
  });

  it("gives staff powers only on the actor's own chair", () => {
    const actor = makeActor({ userId: "tg_1", role: "barber", barberId: "b1" });
    expect(bookingAudience(actor, booking("tg_2", "b1"))).toBe("staff");
    expect(bookingAudience(actor, booking("tg_2", "b2"))).toBe("none");
  });

  it("treats a barber's booking on their own chair as manageable", () => {
    const actor = makeActor({ userId: "tg_1", role: "barber", barberId: "b1" });
    expect(bookingAudience(actor, booking("tg_1", "b1"))).toBe("staff");
  });

  it("lets an admin read any booking", () => {
    const actor = makeActor({ userId: "tg_admin", role: "admin" });
    expect(bookingAudience(actor, booking("tg_2", "b2"))).toBe("admin");
  });

  it("recognizes every authorized workspace, not only the primary", () => {
    const primary = makeActor({ userId: "tg_1", role: "barber", barberId: "b1" });
    const actor = {
      ...primary,
      workspaces: [makeBarber({ id: "b1" }), makeBarber({ id: "b2" })],
      summary: { professional: true, staff: true },
    };

    expect(onBarber(actor, "b1")).toBe(true);
    expect(onBarber(actor, "b2")).toBe(true);
    expect(bookingAudience(actor, booking("tg_other", "b2"))).toBe("staff");
  });

  it("refuses a suspended workspace", () => {
    const primary = makeActor({ userId: "tg_1", role: "barber", barberId: "b1" });
    const actor = {
      ...primary,
      workspaces: [makeBarber({ id: "b1", state: "suspended" })],
      barber: makeBarber({ id: "b1", state: "suspended" }),
    };

    expect(onBarber(actor, "b1")).toBe(false);
    expect(bookingAudience(actor, booking("tg_other", "b1"))).toBe("none");
  });
});
