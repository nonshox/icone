import { describe, expect, it } from "vitest";

import {
  customerApplication,
  customerBooking,
  publicBarber,
  publicBarberProfile,
  publicReview,
  staffBooking,
  supportReceipt,
} from "@/lib/domain/dto";
import type { OfferedService, PortfolioItem } from "@/lib/domain/types";

import { makeApplication, makeBarber, makeBookingRow, makeReview } from "./fixtures";

describe("publicBarber", () => {
  it("hides contact fields the barber did not publish", () => {
    const dto = publicBarber(makeBarber({ showPhone: false, showTelegram: false }));

    expect(dto.phone).toBe("");
    expect(dto.telegram).toBe("");
    expect(JSON.stringify(dto)).not.toContain("+998901112233");
    expect(JSON.stringify(dto)).not.toContain("ali_private_handle");
  });

  it("keeps contact fields the barber chose to publish", () => {
    const dto = publicBarber(makeBarber({ showPhone: true, showTelegram: true }));

    expect(dto.phone).toBe("+998901112233");
    expect(dto.telegram).toBe("ali_private_handle");
  });
});

describe("publicReview", () => {
  it("drops the reviewer account id and the booking it came from", () => {
    const dto = publicReview(makeReview());

    expect(dto).toEqual({
      id: "r1",
      rate: 5,
      note: "Great cut",
      reply: "Thanks",
      created: "2026-12-02T10:00:00.000Z",
      userName: "Reviewer Two",
    });
    expect(dto).not.toHaveProperty("user");
    expect(dto).not.toHaveProperty("booking");
    expect(dto).not.toHaveProperty("state");
    expect(dto).not.toHaveProperty("repliedAt");
  });
});

describe("publicBarberProfile", () => {
  it("keeps nested reviews and the barber on their public DTOs", () => {
    const service: OfferedService = {
      id: "s1",
      barber: "b1",
      name: "Haircut",
      note: "",
      price: 50_000,
      time: 60,
      buffer: 0,
      active: true,
      image: "",
      category: "Hair",
      featured: false,
      sort: 0,
      ownPrice: 50_000,
      ownTime: 60,
      assigned: true,
    };
    const portfolio: PortfolioItem = {
      id: "p1",
      barber: "b1",
      url: "file-1",
      fileId: "file-1",
      note: "",
      group: "",
      sort: 0,
      featured: false,
      public: true,
    };

    const bundle = publicBarberProfile({
      barber: makeBarber(),
      hours: [{ day: 1, start: 600, end: 660 }],
      reviews: [makeReview()],
      services: [service],
      portfolio: [portfolio],
    });
    const json = JSON.stringify(bundle);

    expect(bundle.reviews).toHaveLength(1);
    expect(json).not.toContain("+998901112233");
    expect(json).not.toContain("ali_private_handle");
    expect(json).not.toContain("tg_2");
    expect(json).not.toContain('"booking"');
  });
});

describe("booking DTOs", () => {
  it("gives the customer their visit without internal fields", () => {
    const dto = customerBooking(makeBookingRow());

    expect(dto.note).toBe("Customer note");
    expect(dto.itemDetails).toEqual([{ service: "s1", name: "Haircut", price: 50_000, time: 60 }]);
    expect(dto).not.toHaveProperty("private");
    expect(dto).not.toHaveProperty("contact");
    expect(dto).not.toHaveProperty("createdby");
    expect(dto).not.toHaveProperty("user");
    expect(dto).not.toHaveProperty("source");
    expect(JSON.stringify(dto)).not.toContain("staff-only note");
    expect(JSON.stringify(dto)).not.toContain("contact-1");
  });

  it("gives the professional the operational fields they need", () => {
    const dto = staffBooking(makeBookingRow());

    expect(dto.private).toBe("staff-only note");
    expect(dto.customerPhone).toBe("+998901112233");
    expect(dto.user).toBe("tg_1");
    expect(dto.contact).toBe("contact-1");
    expect(dto.source).toBe("online");
    expect(dto.customerName).toBe("Customer One");
  });
});

describe("customerApplication", () => {
  it("maps the canonical state and drops the admin review trail", () => {
    const dto = customerApplication(makeApplication());

    expect(dto.state).toBe("pending");
    expect(dto.appState).toBe("submitted");
    expect(dto.note).toBe("Looks good");
    expect(dto).not.toHaveProperty("history");
    expect(dto).not.toHaveProperty("target");
    expect(dto).not.toHaveProperty("consoleProcessed");
    expect(dto).not.toHaveProperty("user");
    expect(JSON.stringify(dto)).not.toContain("tg_admin");
  });

  it("falls back to the rejection reason", () => {
    const dto = customerApplication(makeApplication({ note: "", reason: "Missing photo" }));
    expect(dto.note).toBe("Missing photo");
  });
});

describe("supportReceipt", () => {
  it("returns only the ticket identity, not its routing metadata", () => {
    const dto = supportReceipt({
      id: "sp1",
      user: "tg_1",
      name: "Customer One",
      phone: "+998901112233",
      message: "Help me",
      status: "open",
      note: "internal note",
      reply: "",
      created: "2026-12-01T10:00:00.000Z",
    });

    expect(dto).toEqual({
      id: "sp1",
      status: "open",
      created: "2026-12-01T10:00:00.000Z",
    });
    expect(JSON.stringify(dto)).not.toContain("internal note");
    expect(JSON.stringify(dto)).not.toContain("+998901112233");
  });
});
