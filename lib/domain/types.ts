/**
 * Domain types. Every entity the product knows about lives here so route
 * handlers, views and queries all speak the same language.
 *
 * Internal names stay stable where practical; converters in lib/domain map
 * them to the deployed v2 Appwrite schema (see docs/DATA.md and
 * docs/icone_v2_schema.json).
 */

/* ------------------------------------------------------------- primitives */

export type Role = "client" | "barber" | "admin";

export type Locale = "uz" | "ru" | "en";

/** Business membership roles, most privileged first. */
export const TEAM_ROLES = ["owner", "manager", "reception", "barber"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** Canonical booking states (v2). Legacy values are normalized on read. */
export const STATUSES = [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
] as const;
export type Status = (typeof STATUSES)[number];

/** Statuses that hold a slot open on the calendar. */
export const HOLDING_STATUSES: readonly Status[] = ["pending", "confirmed"];
export const BUSY_STATUSES: readonly Status[] = HOLDING_STATUSES;

export function isHolding(status: Status): boolean {
  return HOLDING_STATUSES.includes(status);
}

/** Statuses a customer can still walk away from. */
export const CANCELLABLE: readonly Status[] = HOLDING_STATUSES;

export function isCancellable(status: Status): boolean {
  return CANCELLABLE.includes(status);
}

/** Statuses that count as a visit in CRM/history. */
export const VISIT_STATUSES: readonly Status[] = ["pending", "confirmed", "completed"];

export function isVisit(status: Status): boolean {
  return VISIT_STATUSES.includes(status);
}

/** A visit that actually finished. */
export const COMPLETED_STATUSES: readonly Status[] = ["completed"];

export function isCompleted(status: Status): boolean {
  return COMPLETED_STATUSES.includes(status);
}

/** Terminal states where the appointment will not take place. */
export const DISMISSED_STATUSES: readonly Status[] = ["cancelled", "no_show"];

export function isDismissed(status: Status): boolean {
  return DISMISSED_STATUSES.includes(status);
}

export type StatusLabel = Record<Status, string>;

export const STATUS_LABEL: StatusLabel = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

/** Dictionary key for a canonical status label (the UI has two legacy aliases). */
export function statusLabelKey(status: Status): string {
  if (status === "completed") return "status.done";
  if (status === "no_show") return "status.noshow";
  return `status.${status}`;
}

/** Where an appointment came from (v2). */
export type Source = "online" | "staff" | "admin";

/* --------------------------------------------------------------- accounts */

export type Profile = {
  id: string;
  name: string;
  phone: string;
  username: string;
  role: Role;
  locale: Locale;
  state: "active" | "suspended";
  /** Notification toggles stored in dedicated users columns. */
  prefs: NotificationPrefs;
};

/** Defaults applied when a member has never saved preferences. */
export const DEFAULT_PREFS = {
  booking: true,
  reminder: true,
  business: true,
} as const;

export type NotificationPrefs = {
  booking: boolean;
  reminder: boolean;
  business: boolean;
  phoneVerified: boolean;
};

export type SessionUser = {
  id: string;
  name: string;
  phone: string | null;
  telegramId: string | null;
};

/* ------------------------------------------------------ professional side */

/** Lifecycle of a professional or business account. */
export const PRO_STATES = ["pending", "active", "suspended", "draft"] as const;
export type ProState = (typeof PRO_STATES)[number];

export type Barber = {
  id: string;
  /** Owner auth user id; same as id in v2. */
  user: string;
  name: string;
  title: string;
  slug: string;
  bio: string;
  /** Storage file id. */
  photo: string;
  photoId: string;
  cover?: string;
  rating: number;
  active?: boolean;
  state: ProState;
  verified: boolean;
  approved: boolean;
  featured: boolean;
  address: string;
  entrance: string;
  city: string;
  district: string;
  /** Structured place ids (optional, for hierarchy filtering/SEO). */
  cityId?: string;
  districtId?: string;
  regionId?: string;
  lat: number;
  lng: number;
  started: string;
  years?: number;
  skills: string;
  langs?: string;
  phone: string;
  telegram: string;
  showPhone: boolean;
  showTelegram: boolean;
  social: string;
  policy: string;
  /** true = barber approves each request. */
  confirm: boolean;
  buffer: number;
  step: number;
  /** Minutes before start when customers can self-cancel/reschedule. */
  cutoff: number;
  views: number;
};

export type Business = {
  id: string;
  owner: string;
  name: string;
  slug: string;
  logo: string;
  cover: string;
  about: string;
  phone: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  facilities: string;
  policy: string;
  web: string;
  confirm: boolean;
  state: "draft" | "review" | "active" | "suspended";
  verified: boolean;
  active: boolean;
  plan: string;
  rating: number;
  seats: number;
  buffer: number;
  step: number;
  views: number;
};

export type Branch = {
  id: string;
  business: string;
  name: string;
  slug: string;
  phone: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  note: string;
  active: boolean;
  primary: boolean;
  sort: number;
};

export type Membership = {
  id: string;
  business: string;
  user: string;
  barber: string;
  branch: string;
  role: TeamRole;
  state: "invited" | "active" | "suspended" | "removed";
  perms: Record<string, boolean>;
  active: boolean;
};

export type Invite = {
  id: string;
  business: string;
  role: TeamRole;
  to: string;
  phone: string;
  name: string;
  token: string;
  by: string;
  branch: string;
  state: "pending" | "accepted" | "declined" | "revoked" | "expired";
  expires: string;
};

/* --------------------------------------------------------------- services */

export type Service = {
  id: string;
  barber: string;
  name: string;
  note: string;
  price: number;
  /** Duration in minutes. */
  time: number;
  buffer: number;
  active: boolean;
  /** Storage file id. */
  image: string;
  category: string;
  featured: boolean;
  sort: number;
};

/** A shared service as one employee offers it. -1 means "inherit". */
export type EmployeeService = {
  id: string;
  business: string;
  barber: string;
  service: string;
  price: number;
  time: number;
  active: boolean;
  sort: number;
};

/** A service resolved to what one specific employee actually charges. */
export type OfferedService = Service & {
  /** The employee-specific price, or the catalogue price when not overridden. */
  ownPrice: number;
  ownTime: number;
  assigned: boolean;
};

/** Flat offer shape used when a booking item is stored with its own details. */
export type Offer = {
  id: string;
  barber: string;
  service: string;
  business: string;
  price: number;
  time: number;
  active: boolean;
  sort: number;
};

/* --------------------------------------------------------------- schedule */

/** Who a schedule row belongs to. */
export type Scope = "barber" | "branch";

export type Window = { start: number; end: number };

export type HourRow = Window & { day: number; scope?: string };

export type BreakRow = Window & { day: number; note: string; scope?: string; id?: string };

export type DayRow = Window & {
  date: string;
  open: boolean;
  note: string;
  scope?: string;
};

/* ---------------------------------------------------------- appointments */

export type Booking = {
  id: string;
  /** Customer auth id. */
  user: string;
  contact: string;
  barber: string;
  /** Primary service id (denormalized). */
  service: string;
  /** Every service booked in this visit, primary first. */
  items: string[];
  /** Item snapshots as stored when the visit was created. */
  itemDetails: BookingItemSnapshot[];
  date: string;
  start: number;
  end: number;
  price: number;
  status: Status;
  source: Source;
  note: string;
  private: string;
  createdby: string;
  created: string;
  customerName: string;
  customerPhone: string;
  /** @deprecated compat */
  client?: string;
};

/** A booking with the names the UI needs, resolved server-side. */
export type BookingRow = Booking & {
  barberName: string;
  serviceName: string;
  serviceTime: number;
  customerName: string;
  customerPhone: string;
  reviewed?: boolean;
};

export type AppointmentLogEntry = {
  id: string;
  booking: string;
  from: Status | "";
  to: Status;
  actor: string;
  note: string;
  kind: string;
  at: number | string;
};

/**
 * One service as it looked when the appointment was created. Stored on the
 * booking so an old visit keeps its name and price after the catalogue changes.
 */
export type BookingItemSnapshot = {
  service: string;
  name: string;
  price: number;
  time: number;
};

/** A customer without an account — walk-ins and phone bookings. */
export type Client = {
  id: string;
  business: string;
  barber: string;
  user: string;
  name: string;
  phone: string;
  note: string;
  active: boolean;
};

/** CRM view of one customer, with the account ids that resolve to them. */
export type CustomerRecord = {
  id: string;
  business: string;
  user: string;
  phone: string;
  name: string;
  note: string;
  active: boolean;
  aliases: string[];
};

/** A direct-message thread between two accounts. */
export type ConversationRecord = {
  id: string;
  pair: string;
  id1: string;
  id2: string;
  last: string;
  /** Epoch milliseconds in Appwrite; ISO string only in the public DTO. */
  lastAt: string | number;
  unread1: number;
  unread2: number;
};

/* -------------------------------------------------------------- discovery */

export type Review = {
  id: string;
  user: string;
  barber: string;
  booking: string;
  /** 1-5 */
  rate: number;
  note: string;
  reply: string;
  state: "pending" | "published" | "hidden";
  created: string;
  userName: string;
  repliedAt: number;
};

export type Slot = {
  start: number;
  end: number;
  label: string;
};

export type PortfolioItem = {
  id: string;
  barber: string;
  /** Storage file id (v2 file_id). */
  url: string;
  fileId: string;
  note: string;
  group: string;
  sort: number;
  featured: boolean;
  public: boolean;
};

export type Place = {
  id: string;
  name: string;
  ru: string;
  en: string;
  kind: "region" | "city" | "district" | "town" | "village" | "mahalla";
  parent: string;
  lat: number;
  lng: number;
  sort: number;
  active: boolean;
};

/* ------------------------------------------------------------- onboarding */

export const APP_STATES = [
  "draft",
  "submitted",
  "review",
  "info",
  "approved",
  "rejected",
  "suspended",
] as const;
export type AppState = (typeof APP_STATES)[number];

export type Application = {
  id: string;
  user: string;
  /** Applications create one solo barber profile. */
  model: "a";
  state: AppState;
  consoleProcessed: boolean;
  target: string;
  name: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  bio: string;
  photo: string;
  portfolio: string[];
  lat: number;
  lng: number;
  note: string;
  reason: string;
  history: ApplicationStep[];
  created: string;
};

export type ApplicationStep = {
  state: AppState;
  at: string;
  by: string;
  note: string;
};

/* --------------------------------------------------------------- platform */

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  kind: string;
  target: string;
  detail: string;
  at: string;
};

export type Notification = {
  id: string;
  user: string;
  title: string;
  body: string;
  kind: string;
  state: "new" | "read";
  /** Route path (v2 route). */
  link: string;
  source: string;
  target: string;
  readat: number;
  created: string;
};


export type Report = {
  id: string; reporter: string; kind: string; target: string; note: string; detail: string;
  state: "open" | "review" | "resolved" | "rejected"; actor: string; created: string;
};
export type Ticket = {
  id: string; user: string; topic: string; body: string; reply: string;
  state: "open" | "answered" | "closed"; actor: string; created: string;
};
