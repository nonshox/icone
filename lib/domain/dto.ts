import "server-only";

import type {
  Barber,
  BookingItemSnapshot,
  BookingRow,
  HourRow,
  OfferedService,
  PortfolioItem,
  Review,
  Source,
  Status,
} from "./types";
import type { SupportMessage } from "./support";

/**
 * Response boundaries.
 *
 * Domain functions return rich rows that several audiences share: the public,
 * the customer who owns a record, the professional workspace and the admin
 * console. A route must never serialize the rich row directly to a less
 * privileged audience. Every serializer here is an explicit allow-list, so a
 * field added to a domain type later is private until somebody deliberately
 * publishes it.
 */

/* ------------------------------------------------------------------ public */

export type PublicBarber = Omit<Barber, "phone" | "telegram" | "user"> & {
  /** Empty unless the barber chose to publish it. */
  phone: string;
  /** Empty unless the barber chose to publish it. */
  telegram: string;
};

/**
 * A barber as an anonymous visitor may see them. Contact details follow the
 * profile's own visibility switches; everything else is the public profile.
 */
export function publicBarber(barber: Barber): PublicBarber {
  // Contact details belong to a publicly bookable profile. A pending/draft
  // workspace can still be previewed, but its phone and Telegram stay private
  // (same rule as `isBookable()` in the professional domain).
  const publicProfile =
    barber.state === "active" || (barber.verified && barber.state !== "suspended");
  return {
    id: barber.id,
    name: barber.name,
    title: barber.title,
    slug: barber.slug,
    bio: barber.bio,
    photo: barber.photo,
    photoId: barber.photoId,
    cover: barber.cover,
    rating: barber.rating,
    active: barber.active,
    state: barber.state,
    verified: barber.verified,
    approved: barber.approved,
    featured: barber.featured,
    placeId: barber.placeId,
    region: barber.region,
    entrance: barber.entrance,
    city: barber.city,
    district: barber.district,
    lat: barber.lat,
    lng: barber.lng,
    started: barber.started,
    years: barber.years,
    skills: barber.skills,
    langs: barber.langs,
    phone: barber.showPhone && publicProfile ? barber.phone : "",
    telegram: barber.showTelegram && publicProfile ? barber.telegram : "",
    showPhone: barber.showPhone,
    showTelegram: barber.showTelegram,
    social: barber.social,
    policy: barber.policy,
    confirm: barber.confirm,
    buffer: barber.buffer,
    step: barber.step,
    cutoff: barber.cutoff,
    views: barber.views,
  };
}

export type PublicReview = {
  id: string;
  rate: number;
  note: string;
  reply: string;
  created: string;
  userName: string;
};

/** A review without the reviewer's account id or the booking it came from. */
export function publicReview(review: Review): PublicReview {
  return {
    id: review.id,
    rate: review.rate,
    note: review.note,
    reply: review.reply,
    created: review.created,
    userName: review.userName || "Member",
  };
}

/**
 * The whole public barber profile document. Kept next to the field serializers
 * so a nested object (reviews) cannot bypass them.
 */
export function publicBarberProfile(input: {
  barber: Barber;
  hours: HourRow[];
  reviews: Review[];
  services: OfferedService[];
  portfolio: PortfolioItem[];
}) {
  return {
    barber: publicBarber(input.barber),
    hours: input.hours,
    reviews: input.reviews.map(publicReview),
    services: input.services,
    portfolio: input.portfolio,
  };
}

/* ---------------------------------------------------------------- customer */

export type CustomerBooking = {
  id: string;
  barber: string;
  service: string;
  items: string[];
  /** Names, prices and durations as agreed at booking time. */
  itemDetails: BookingItemSnapshot[];
  date: string;
  start: number;
  end: number;
  price: number;
  status: Status;
  note: string;
  created: string;
  customerName: string;
  customerPhone: string;
  barberName: string;
  serviceName: string;
  serviceTime: number;
  reviewed?: boolean;
};

/**
 * A booking as the customer who owns it may see it. The private staff note,
 * CRM ids and the creating actor are deliberately absent.
 */
export function customerBooking(row: BookingRow): CustomerBooking {
  return {
    id: row.id,
    barber: row.barber,
    service: row.service,
    items: row.items,
    itemDetails: row.itemDetails,
    date: row.date,
    start: row.start,
    end: row.end,
    price: row.price,
    status: row.status,
    note: row.note,
    created: row.created,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    barberName: row.barberName,
    serviceName: row.serviceName,
    serviceTime: row.serviceTime,
    reviewed: row.reviewed,
  };
}

export type StaffBooking = CustomerBooking & {
  user: string;
  source: Source;
  /** Internal note written by the professional; never sent to the customer. */
  private: string;
};

/** A booking on the professional's own chair (or the admin console). */
export function staffBooking(row: BookingRow): StaffBooking {
  return {
    ...customerBooking(row),
    user: row.user,
    source: row.source,
    private: row.private,
  };
}

/* ----------------------------------------------------------------- support */

export type SupportReceipt = {
  id: string;
  status: SupportMessage["status"];
  created: string;
};

/** What the sender needs back: their ticket id and state, no routing data. */
export function supportReceipt(message: SupportMessage): SupportReceipt {
  return { id: message.id, status: message.status, created: message.created };
}
