import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  listBarbers: vi.fn(),
  reviewsWithAuthors: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));

vi.mock("@/lib/domain/professional", () => ({
  listBarbers: mocks.listBarbers,
  createBarber: vi.fn(),
  getBarber: vi.fn(),
}));

vi.mock("@/lib/domain/account", () => ({ setRole: vi.fn() }));

vi.mock("@/lib/domain/review", () => ({
  reviewsWithAuthors: mocks.reviewsWithAuthors,
  createReview: vi.fn(),
  refreshBarberRating: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({
  requireUser: vi.fn(),
  requireCap: vi.fn(),
  requireAdmin: vi.fn(),
}));

import { GET as getBarbers } from "@/app/api/barbers/route";
import { GET as getReviews } from "@/app/api/reviews/route";

import { makeBarber, makeReview } from "./fixtures";

beforeEach(() => {
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
  mocks.listBarbers.mockReset();
  mocks.reviewsWithAuthors.mockReset();
});

describe("GET /api/barbers", () => {
  it("never returns contact fields the barber hid", async () => {
    mocks.listBarbers.mockResolvedValue([makeBarber({ showPhone: false, showTelegram: false })]);

    const response = await getBarbers(new NextRequest("http://localhost/api/barbers"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.barbers[0].phone).toBe("");
    expect(body.barbers[0].telegram).toBe("");
    expect(JSON.stringify(body)).not.toContain("+998901112233");
    expect(JSON.stringify(body)).not.toContain("ali_private_handle");
  });

  it("keeps contact fields that are intentionally public", async () => {
    mocks.listBarbers.mockResolvedValue([makeBarber({ showPhone: true, showTelegram: true })]);

    const response = await getBarbers(new NextRequest("http://localhost/api/barbers"));
    const body = await response.json();

    expect(body.barbers[0].phone).toBe("+998901112233");
    expect(body.barbers[0].telegram).toBe("ali_private_handle");
  });
});

describe("GET /api/reviews", () => {
  it("never returns reviewer ids or booking ids", async () => {
    mocks.reviewsWithAuthors.mockResolvedValue([makeReview()]);

    const response = await getReviews(new NextRequest("http://localhost/api/reviews?barber=b1"));
    const body = await response.json();
    const json = JSON.stringify(body);

    expect(response.status).toBe(200);
    expect(body.reviews[0]).toMatchObject({ id: "r1", rate: 5, userName: "Reviewer Two" });
    expect(json).not.toContain("tg_2");
    expect(json).not.toContain("bk1");
    expect(body.reviews[0]).not.toHaveProperty("user");
    expect(body.reviews[0]).not.toHaveProperty("booking");
  });
});
