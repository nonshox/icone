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

/** Canonical booking states (v2). Legacy values are normalized on read. */
export const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
export type Status = (typeof STATUSES)[number];

/** Statuses that hold a slot open on the calendar. */
export const HOLDING_STATUSES: readonly Status[] = ["pending", "confirmed"];
export const BUSY_STATUSES: readonly Status[] = HOLDING_STATUSES;

/**
 * Every stored spelling that normalizes to a holding status. Raw Appwrite
 * queries must match all of them; domain logic compares the canonical values
 * above after `normalizeStatus()`.
 */
export const HOLDING_STATUS_VALUES: readonly string[] = [
  "pending",
  "confirmed",
  "booked",
  "accepted",
];

export function isHolding(status: Status): boolean {
  return HOLDING_STATUSES.includes(status);
}

/** Statuses a customer can still walk away from. */
export const CANCELLABLE: readonly Status[] = HOLDING_STATUSES;

export function isCancellable(status: Status): boolean {
  return CANCELLABLE.includes(status);
}

/**
 * The one appointment state machine, shared by the server transition and the
 * client action buttons so they can never disagree.
 */
const TRANSITIONS: Record<Status, readonly Status[]> = {
  pending: ["confirmed", "cancelled", "no_show"],
  confirmed: ["completed", "cancelled", "no_show"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function canTransition(from: Status, to: Status): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Every status this one may move to; the UI renders actions from it. */
export function allowedTransitions(from: Status): Status[] {
  return [...TRANSITIONS[from]];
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

/** Dictionary key for the action that moves `source` to `target`. */
export function statusActionKey(target: Status, source: Status): string {
  switch (target) {
    case "confirmed":
      return "work.agenda.accept";
    case "completed":
      return "work.agenda.done";
    case "no_show":
      return "work.agenda.noshow";
    case "cancelled":
      return source === "pending" ? "work.agenda.reject" : "work.agenda.cancel";
    default:
      return statusLabelKey(target);
  }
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
  updates: true,
} as const;

export type NotificationPrefs = {
  booking: boolean;
  reminder: boolean;
  updates: boolean;
  phoneVerified: boolean;
};

export type SessionUser = {
  id: string;
  name: string;
  phone: string | null;
  telegramId: string | null;
};

/* ------------------------------------------------------ professional side */

/** Lifecycle of a professional account. */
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
  /** The one stored address key: the most specific place id. */
  placeId: string;
  /** Names resolved from `placeId` for display; never columns. */
  region: string;
  city: string;
  district: string;
  entrance: string;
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

/** A service resolved to what one specific employee actually charges. */
export type OfferedService = Service & {
  /** The employee-specific price, or the catalogue price when not overridden. */
  ownPrice: number;
  ownTime: number;
  assigned: boolean;
};

/* --------------------------------------------------------------- schedule */

export type Window = { start: number; end: number };

export type HourRow = Window & { day: number };

export type BreakRow = Window & { day: number; note: string; id?: string };

export type DayRow = Window & {
  date: string;
  open: boolean;
  note: string;
};

/* ---------------------------------------------------------- appointments */

export type Booking = {
  id: string;
  /** Customer auth id. */
  user: string;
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

/** One barber agenda row with the rules and derived timing the UI needs. */
export type AgendaBooking = BookingRow & {
  /** Transitions this status permits, from the domain state machine. */
  allowedTransitions: Status[];
  /** End of the services themselves, before the trailing buffer. */
  serviceEnd: number;
  /** Minutes between the service end and the booked end. */
  bufferMinutes: number;
  /** Minutes the visit is already past its end (0 when on time). */
  overrunMinutes: number;
  /** True when the next holding visit starts before this one ends. */
  conflictsWithNext: boolean;
};

export type AgendaSummary = {
  bookedMinutes: number;
  workingMinutes: number;
  utilizationPct: number;
  revenueUzs: number;
  completed: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  noShow: number;
  next: {
    id: string;
    start: number;
    customerName: string;
    serviceName: string;
  } | null;
};

/** Full day read model for the barber workspace. */
export type AgendaResponse = {
  date: string;
  nowMinutes: number;
  workspace: { id: string; name: string; step: number; buffer: number; cutoff: number };
  windows: Window[];
  breaks: BreakRow[];
  bookings: AgendaBooking[];
  summary: AgendaSummary;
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

/* --------------------------------------------------------------- platform */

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
