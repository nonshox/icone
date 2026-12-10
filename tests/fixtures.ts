import type { Actor } from "@/lib/domain/access";
import type {
  Application,
  Barber,
  BookingRow,
  Profile,
  Review,
} from "@/lib/domain/types";

/** Minimal complete rows for the boundary tests. Override only what matters. */

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "tg_1",
    name: "Customer One",
    phone: "+998901112233",
    username: "customer",
    role: "client",
    locale: "uz",
    state: "active",
    prefs: { booking: true, reminder: true, business: true, phoneVerified: true },
    ...overrides,
  };
}

export function makeActor(input: {
  userId?: string;
  role?: Profile["role"];
  barberId?: string;
  staff?: boolean;
} = {}): Actor {
  const role = input.role ?? "client";
  const barber = input.barberId ? makeBarber({ id: input.barberId }) : null;
  return {
    userId: input.userId ?? "tg_1",
    profile: makeProfile({ id: input.userId ?? "tg_1", role }),
    barber,
    workspaces: barber ? [barber] : [],
    summary: {
      professional: barber !== null,
      staff: input.staff ?? barber !== null,
    },
  };
}

export function makeBarber(overrides: Partial<Barber> = {}): Barber {
  return {
    id: "b1",
    user: "b1",
    name: "Ali Barber",
    title: "Master barber",
    slug: "ali-barber",
    bio: "Precise cuts.",
    photo: "photo-1",
    photoId: "photo-1",
    cover: "",
    rating: 4.8,
    active: true,
    state: "active",
    verified: true,
    approved: true,
    featured: false,
    address: "1 Main street",
    entrance: "Second floor",
    city: "Tashkent",
    district: "Chilonzor",
    cityId: "toshkent",
    districtId: "chilonzor",
    regionId: "toshkent-shahri",
    lat: 41.3,
    lng: 69.2,
    started: "2020-01",
    years: 5,
    skills: "fade, beard",
    langs: "uz, ru",
    phone: "+998901112233",
    telegram: "ali_private_handle",
    showPhone: false,
    showTelegram: false,
    social: "ali_insta",
    policy: "Cancel at least 2 hours before.",
    confirm: false,
    buffer: 10,
    step: 15,
    cutoff: 120,
    views: 12,
    ...overrides,
  };
}

export function makeBookingRow(overrides: Partial<BookingRow> = {}): BookingRow {
  return {
    id: "bk1",
    user: "tg_1",
    contact: "contact-1",
    barber: "b1",
    service: "s1",
    items: ["s1"],
    itemDetails: [{ service: "s1", name: "Haircut", price: 50_000, time: 60 }],
    date: "2026-12-10",
    start: 600,
    end: 660,
    price: 50_000,
    status: "confirmed",
    source: "online",
    note: "Customer note",
    private: "staff-only note",
    createdby: "tg_1",
    created: "2026-12-01T10:00:00.000Z",
    customerName: "Customer One",
    customerPhone: "+998901112233",
    barberName: "Ali Barber",
    serviceName: "Haircut",
    serviceTime: 60,
    reviewed: false,
    ...overrides,
  };
}

export function makeReview(overrides: Partial<Review> = {}): Review {
  return {
    id: "r1",
    user: "tg_2",
    barber: "b1",
    booking: "bk1",
    rate: 5,
    note: "Great cut",
    reply: "Thanks",
    state: "published",
    created: "2026-12-02T10:00:00.000Z",
    userName: "Reviewer Two",
    repliedAt: 0,
    ...overrides,
  };
}

export function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "app1",
    user: "tg_1",
    model: "a",
    state: "submitted",
    consoleProcessed: false,
    target: "b1",
    name: "Ali",
    city: "Tashkent",
    district: "Chilonzor",
    address: "1 Main street",
    phone: "+998901112233",
    bio: "Barber",
    photo: "photo-1",
    portfolio: ["p1"],
    lat: 41.3,
    lng: 69.2,
    note: "Looks good",
    reason: "",
    history: [{ state: "submitted", at: "2026-12-01", by: "tg_admin", note: "internal" }],
    created: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}
