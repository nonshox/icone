"use client";

import { usePolling } from "@/lib/store/realtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  Barber,
  BookingRow,
  BreakRow,
  DayRow,
  HourRow,
  PortfolioItem,
  Review,
  Role,
  Service,
  Status,
} from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./queries";

export type { BookingRow, Service, Status } from "@/lib/domain/types";

/** Shapes returned by the admin routes. Kept here so client hooks stay typed. */
export type AdminBarber = Barber;
export type AdminUser = {
  id: string;
  name: string;
  phone: string;
  role: Role;
  locale: string;
  state: "active" | "suspended";
  created?: string;
  barber?: string;
};
export type BookingDetail = {
  booking: BookingRow;
  review: Record<string, unknown> | null;
  history: Array<Record<string, unknown>>;
};
export type DashboardData = Record<string, number | string>;
export type AdminHour = HourRow & { id: string; barber: string; scope?: string };
export type AdminDay = DayRow & { id: string; barber: string };
export type AdminBreak = BreakRow & { id: string; barber: string; scope?: string };
export type ReportPoint = { label: string; value: number };
export type { BreakRow, PortfolioItem, Review };

export type NewBarber = { name: string; title: string; bio: string };
export type NewService = {
  name: string;
  note: string;
  price: number;
  time: number;
  barber?: string;
};
export type NewHour = { barber: string; day: number; start: number; end: number };
export type NewDay = {
  barber: string;
  date: string;
  open: boolean;
  start: number;
  end: number;
  note: string;
};

export type AdminReview = {
  id: string;
  user: string;
  barber: string;
  booking: string;
  rate: number;
  note: string;
  reply?: string;
  state: "pending" | "published" | "hidden";
  created: string;
  userName?: string;
  repliedAt?: number;
};

export const adminKeys = {
  barbers: ["admin", "barbers"] as const,
  services: ["admin", "services"] as const,
  hours: ["admin", "hours"] as const,
  days: ["admin", "days"] as const,
  breaks: ["admin", "breaks"] as const,
  reviews: ["admin", "reviews"] as const,
  users: ["admin", "users"] as const,
  dashboard: ["admin", "dashboard"] as const,
  appointments: (filter: AppointmentFilter) =>
    ["admin", "appointments", filter.status ?? "", filter.date ?? "", filter.barber ?? ""] as const,
  appointmentDetail: (id: string) => ["admin", "appointment", id] as const,
  portfolio: (barber: string) => ["admin", "portfolio", barber] as const,
};

export type AppointmentFilter = {
  status?: string;
  date?: string;
  barber?: string;
};

/* ------------------------------------------------------------------ reads */

export function useAdminBarbers() {
  return useQuery({
    queryKey: adminKeys.barbers,
    queryFn: () =>
      api<{ barbers: AdminBarber[] }>("/api/admin/barbers").then((result) => result.barbers),
  });
}

export function useAdminNotice() {
  return useQuery({
    queryKey: ["admin", "announcements"],
    queryFn: () => api<{ notice: string }>("/api/admin/announcements"),
  });
}

export function useSaveNotice() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (notice: string) =>
      api<{ notice: string }>("/api/admin/announcements", {
        method: "POST",
        body: JSON.stringify({ notice }),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", "announcements"] });
    },
  });
}

export function useAdminServices() {
  return useQuery({
    queryKey: adminKeys.services,
    queryFn: () =>
      api<{ services: Service[] }>("/api/admin/services").then((result) => result.services),
  });
}

export function useAdminHours() {
  return useQuery({
    queryKey: adminKeys.hours,
    queryFn: () => api<{ hours: AdminHour[] }>("/api/admin/hours").then((result) => result.hours),
  });
}

export function useAdminDays() {
  return useQuery({
    queryKey: adminKeys.days,
    queryFn: () => api<{ days: AdminDay[] }>("/api/admin/days").then((result) => result.days),
  });
}

export function useAdminBreaks() {
  return useQuery({
    queryKey: adminKeys.breaks,
    queryFn: () =>
      api<{ breaks: AdminBreak[] }>("/api/admin/breaks").then((result) => result.breaks),
  });
}

export function useAdminReviews() {
  return useQuery({
    queryKey: adminKeys.reviews,
    queryFn: () =>
      api<{ reviews: AdminReview[] }>("/api/admin/reviews").then((result) => result.reviews),
  });
}

export function useAdminUsers() {
  return useQuery({
    queryKey: adminKeys.users,
    queryFn: () => api<{ users: AdminUser[] }>("/api/admin/users").then((result) => result.users),
  });
}

export function useAdminDashboard() {
  return useQuery({
    queryKey: adminKeys.dashboard,
    queryFn: () =>
      api<{ stats: DashboardData }>("/api/admin/dashboard").then((result) => result.stats),
    staleTime: 15_000,
    refetchInterval: usePolling(30_000),
    refetchOnWindowFocus: true,
  });
}

export function useAdminAppointments(filter: AppointmentFilter = {}) {
  const params = new URLSearchParams();
  if (filter.status) params.set("status", filter.status);
  if (filter.date) params.set("date", filter.date);
  if (filter.barber) params.set("barber", filter.barber);
  const suffix = params.toString();

  return useQuery({
    queryKey: adminKeys.appointments(filter),
    queryFn: () =>
      api<{ bookings: BookingRow[] }>(`/api/admin/appointments${suffix ? `?${suffix}` : ""}`).then(
        (result) => result.bookings,
      ),
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
  });
}

export function useAdminAppointmentDetail(id: string | null) {
  return useQuery({
    queryKey: adminKeys.appointmentDetail(id ?? ""),
    queryFn: () =>
      api<{ detail: BookingDetail }>(
        `/api/admin/appointments/${encodeURIComponent(id ?? "")}`,
      ).then((result) => result.detail),
    enabled: Boolean(id),
    staleTime: 5_000,
    refetchInterval: usePolling(10_000),
    refetchOnWindowFocus: true,
  });
}

export function useAdminPortfolio(barber = "") {
  const suffix = barber ? `?barber=${encodeURIComponent(barber)}` : "";
  return useQuery({
    queryKey: adminKeys.portfolio(barber),
    queryFn: () =>
      api<{ items: PortfolioItem[] }>(`/api/admin/portfolio${suffix}`).then(
        (result) => result.items,
      ),
  });
}

export function useSetBarberActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; active: boolean }) =>
      api<{ barber: AdminBarber }>("/api/admin/barbers", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.barber),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.barbers });
      void client.invalidateQueries({ queryKey: keys.barbers });
    },
  });
}

export type BarberEdit = {
  id: string;
  name?: string;
  title?: string;
  bio?: string;
  photo?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  skills?: string;
  phone?: string;
  social?: string;
  policy?: string;
  confirm?: boolean;
};

export function useUpdateBarber() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BarberEdit) =>
      api<{ barber: AdminBarber }>("/api/admin/barbers", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.barber),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.barbers });
      void client.invalidateQueries({ queryKey: adminKeys.users });
      void client.invalidateQueries({ queryKey: keys.barbers });
    },
  });
}

export function useCreateService() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewService) =>
      api<{ service: Service }>("/api/admin/services", {
        method: "POST",
        body: JSON.stringify(input),
      }).then((result) => result.service),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.services });
      void client.invalidateQueries({ queryKey: keys.services });
      // The professional menu is cached under its own ["barber"] root.
      void client.invalidateQueries({ queryKey: ["barber"] });
    },
  });
}

export function useSetServiceActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; active: boolean }) =>
      api<{ service: Service }>("/api/admin/services", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.service),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.services });
      void client.invalidateQueries({ queryKey: keys.services });
      // The professional menu is cached under its own ["barber"] root.
      void client.invalidateQueries({ queryKey: ["barber"] });
    },
  });
}

export type ServiceEdit = {
  id: string;
  name?: string;
  note?: string;
  price?: number;
  time?: number;
};

export function useUpdateService() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ServiceEdit) =>
      api<{ service: Service }>("/api/admin/services", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.service),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.services });
      void client.invalidateQueries({ queryKey: keys.services });
      // The professional menu is cached under its own ["barber"] root.
      void client.invalidateQueries({ queryKey: ["barber"] });
    },
  });
}

export function useCreateHour() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewHour) =>
      api<{ ok: true }>("/api/admin/hours", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.hours });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useDeleteHour() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/admin/hours?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.hours });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useSaveDay() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewDay) =>
      api<{ ok: true }>("/api/admin/days", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.days });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useDeleteDay() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/admin/days?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.days });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useCreateAdminBreak() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      barber: string;
      day: number;
      start: number;
      end: number;
      note?: string;
    }) =>
      api<{ ok: true; id: string }>("/api/admin/breaks", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.breaks });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useDeleteAdminBreak() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/admin/breaks?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.breaks });
      void client.invalidateQueries({ queryKey: ["availability"] });
      void client.invalidateQueries({ queryKey: ["availability-quote"] });
    },
  });
}

export function useSetReviewState() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; state: "published" | "hidden" }) =>
      api<{ ok: true }>("/api/admin/reviews", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.reviews });
      void client.invalidateQueries({ queryKey: ["reviews"] });
      void client.invalidateQueries({ queryKey: keys.barbers });
    },
  });
}

export function useSetUserRole() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; role: Role }) =>
      api<{ ok: true }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.users });
      void client.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export function useLinkBarberUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; barber: string; reassign?: boolean }) =>
      api<{ ok: true }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.users });
      void client.invalidateQueries({ queryKey: adminKeys.barbers });
      void client.invalidateQueries({ queryKey: keys.barbers });
      void client.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export function useUnlinkBarberUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (barberId: string) =>
      api<{ ok: true }>(`/api/admin/users?barber=${encodeURIComponent(barberId)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.users });
      void client.invalidateQueries({ queryKey: adminKeys.barbers });
      void client.invalidateQueries({ queryKey: keys.barbers });
      void client.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export function useSetUserStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; active: boolean }) =>
      api<{ ok: true }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.users });
      void client.invalidateQueries({ queryKey: adminKeys.dashboard });
    },
  });
}

export function useSetBarberFeatured() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; featured: boolean }) =>
      api<{ barber: AdminBarber }>("/api/admin/barbers", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.barber),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminKeys.barbers });
      void client.invalidateQueries({ queryKey: keys.barbers });
      void client.invalidateQueries({ queryKey: adminKeys.dashboard });
    },
  });
}

export function useSetAppointmentStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; status: Status }) =>
      api<{ booking: BookingRow }>("/api/admin/appointments", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((result) => result.booking),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", "appointments"] });
      void client.invalidateQueries({ queryKey: ["admin", "appointment"] });
      void client.invalidateQueries({ queryKey: adminKeys.dashboard });
      void client.invalidateQueries({ queryKey: ["admin", "reports"] });
      void client.invalidateQueries({ queryKey: ["bookings"] });
      void client.invalidateQueries({ queryKey: ["agenda"] });
    },
  });
}

export function useDeletePortfolioItem() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/admin/portfolio?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", "portfolio"] });
    },
  });
}
