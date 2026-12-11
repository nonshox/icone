import {
  isHolding,
  type AgendaBooking,
  type AgendaResponse,
  type BreakRow,
  type BookingRow,
  type Status,
  type Window,
} from "./types";

/**
 * Build the barber's day read model from rows the domain already owns.
 *
 * Pure on purpose: the route only fetches, the timeline only renders, and the
 * rules (holding statuses, conflicts, buffers) stay testable here.
 */
export function buildAgenda(input: {
  date: string;
  today: string;
  nowMinutes: number;
  workspace: AgendaResponse["workspace"];
  windows: Window[];
  breaks: BreakRow[];
  bookings: BookingRow[];
  allowed: (status: Status) => Status[];
}): AgendaResponse {
  const sorted = [...input.bookings].sort((a, b) => a.start - b.start);

  const holding = sorted.filter((booking) => isHolding(booking.status));
  const conflicts = new Set<string>();
  for (let index = 0; index < holding.length - 1; index += 1) {
    if (holding[index].end > holding[index + 1].start) conflicts.add(holding[index].id);
  }

  const isToday = input.date === input.today;
  const bookings: AgendaBooking[] = sorted.map((booking) => {
    const serviceTime = booking.itemDetails.reduce(
      (total, item) => total + Math.max(0, item.time),
      0,
    );
    const serviceEnd = serviceTime > 0 ? booking.start + serviceTime : booking.end;
    const bufferMinutes = Math.max(0, booking.end - serviceEnd);
    const overrunMinutes =
      isToday && isHolding(booking.status) && input.nowMinutes > booking.end
        ? input.nowMinutes - booking.end
        : 0;

    return {
      ...booking,
      allowedTransitions: input.allowed(booking.status),
      serviceEnd,
      bufferMinutes,
      overrunMinutes,
      conflictsWithNext: conflicts.has(booking.id),
    };
  });

  const bookedMinutes = holding.reduce(
    (total, booking) => total + (booking.end - booking.start),
    0,
  );
  const workingMinutes = input.windows.reduce(
    (total, window) => total + (window.end - window.start),
    0,
  );
  const revenueUzs = bookings
    .filter((booking) => booking.status === "confirmed" || booking.status === "completed")
    .reduce((total, booking) => total + booking.price, 0);

  const nextBooking =
    input.date < input.today
      ? null
      : (holding.find((booking) => input.date > input.today || booking.end > input.nowMinutes) ??
        null);

  return {
    date: input.date,
    nowMinutes: input.nowMinutes,
    workspace: input.workspace,
    windows: input.windows,
    breaks: input.breaks,
    bookings,
    summary: {
      bookedMinutes,
      workingMinutes,
      utilizationPct: workingMinutes > 0 ? Math.round((bookedMinutes / workingMinutes) * 100) : 0,
      revenueUzs,
      completed: bookings.filter((booking) => booking.status === "completed").length,
      pending: bookings.filter((booking) => booking.status === "pending").length,
      confirmed: bookings.filter((booking) => booking.status === "confirmed").length,
      cancelled: bookings.filter((booking) => booking.status === "cancelled").length,
      noShow: bookings.filter((booking) => booking.status === "no_show").length,
      next: nextBooking
        ? {
            id: nextBooking.id,
            start: nextBooking.start,
            customerName: nextBooking.customerName,
            serviceName: nextBooking.serviceName,
          }
        : null,
    },
  };
}
