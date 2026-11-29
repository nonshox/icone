"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { isDate } from "@/lib/domain/time";
import { useBookingDraft } from "@/lib/store/booking-draft";

/**
 * Copy a booking link into the ephemeral draft. One grammar, documented in
 * docs/API.md: `/book?business=&branch=&any=1&services=<id>&services=<id>&date=&start=&note=`.
 *
 * The same URL can also carry discovery filters (`q`, `city`, `district`,
 * `lat`, `lng`, `radius`, `from`, `to`, `type`, `sort`, `limit`) sent by the
 * home screen. Those are read by the results feed and never hydration data,
 * so they cannot overwrite a draft.
 *
 * Legacy `barber=`/`service=` links keep working. An explicit barber wins over
 * a shop's "any professional" default; `note=` exists for the sign-in round
 * trip. Invalid dates and slot starts are dropped, never trusted.
 *
 * With no booking params we leave the store alone, so a rebook seeded in the
 * store survives a client-side hop to a plain `/book` page.
 */
function cleanId(value: string): string {
  const id = value.trim();
  return id.length <= 36 ? id : "";
}

export function DraftSync() {
  const params = useSearchParams();
  const barber = cleanId(params.get("barber") ?? "");
  const business = cleanId(params.get("business") ?? "");
  const branch = cleanId(params.get("branch") ?? "");
  const explicitBarber = barber && barber !== "any" ? barber : "";
  const anyBarber =
    params.get("any") === "1" ||
    barber === "any" ||
    (!explicitBarber && Boolean(business || branch));
  const serviceKey = [
    ...params.getAll("services").flatMap((value) => value.split(",")),
    ...params.getAll("service"),
  ]
    .map((value) => cleanId(value))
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
  // Discovery filters change the URL too. Only a real change to a draft field
  // may rehydrate — otherwise a filter toggle would wipe a picked slot.
  const signature = [
    business,
    branch,
    explicitBarber,
    anyBarber ? "1" : "",
    serviceKey,
    date,
    start === null ? "" : String(start),
    note,
  ].join("\u0000");
  const lastSignature = useRef("");

  useEffect(() => {
    if (lastSignature.current === signature) return;
    lastSignature.current = signature;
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
    signature,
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
