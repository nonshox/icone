"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { isDate } from "@/lib/domain/time";
import { useBookingDraft } from "@/lib/store/booking-draft";

/**
 * Copy a booking link into the draft. One grammar, documented in docs/API.md:
 * `/book?business=&branch=&any=1&services=<id>&services=<id>&date=&start=`.
 * Legacy `barber=`/`service=` links keep working. An explicit barber wins over
 * a shop's "any professional" default; `note=` exists for the sign-in round
 * trip. Invalid dates and slot starts are dropped, never trusted.
 *
 * With no booking params we leave the store alone, so a rebook seeded in the
 * store survives a client-side hop to the plain `/book` page.
 */
export function DraftSync() {
  const params = useSearchParams();
  const barber = params.get("barber") ?? "";
  const business = params.get("business") ?? "";
  const branch = params.get("branch") ?? "";
  const explicitBarber = barber && barber !== "any" ? barber : "";
  const anyBarber =
    params.get("any") === "1" ||
    barber === "any" ||
    (!explicitBarber && Boolean(business || branch));
  const serviceKey = [
    ...params.getAll("services").flatMap((value) => value.split(",")),
    ...params.getAll("service"),
  ]
    .map((value) => value.trim())
    .filter(Boolean)
    .join(",");
  const note = (params.get("note") ?? "").slice(0, 200);
  const rawDate = params.get("date") ?? "";
  const date = isDate(rawDate) ? rawDate : "";
  const rawStart = params.get("start");
  const parsedStart = rawStart === null ? Number.NaN : Number(rawStart);
  const start =
    Number.isInteger(parsedStart) && parsedStart >= 0 && parsedStart < 1440
      ? parsedStart
      : null;
  const hasDraft = Boolean(
    barber || business || branch || serviceKey || note || date || start !== null,
  );

  useEffect(() => {
    if (!hasDraft) return;
    useBookingDraft.getState().hydrate({
      business,
      branch,
      // A shop defaults to "any" only when no person was named explicitly.
      barber: explicitBarber || (anyBarber && (business || branch) ? "any" : ""),
      services: serviceKey ? serviceKey.split(",") : [],
      date,
      start,
      note,
    });
  }, [
    hasDraft,
    barber,
    explicitBarber,
    anyBarber,
    business,
    branch,
    serviceKey,
    date,
    start,
    note,
  ]);

  return null;
}
