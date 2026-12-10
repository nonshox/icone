"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { isDate } from "@/lib/domain/time";
import { useBookingDraft } from "@/lib/store/booking-draft";

/**
 * Copy a barber booking link into the ephemeral draft. One grammar, documented
 * in docs/API.md: `/book?barber=&services=<id>&services=<id>&date=&start=&note=`.
 *
 * The same URL can also carry discovery filters (`q`, `city`, `district`,
 * `lat`, `lng`, `radius`, `from`, `to`, `type`, `sort`, `limit`) sent by the
 * home screen. Those are read by the results feed and never hydration data,
 * so they cannot overwrite a draft.
 *
 * The legacy single `service=` form remains supported; `note=` exists for the
 * sign-in round trip. Invalid dates and slot starts are dropped, never trusted.
 *
 * With no booking params we leave the store alone, so a rebook seeded in the
 * store survives a client-side hop to a plain `/book` page.
 */
function cleanId(value: string): string {
  const id = value.trim();
  return id.length <= 36 ? id : "";
}

/** The barber key may be a slug (up to 64 chars) or a legacy document id. */
function cleanBarber(value: string): string {
  const key = value.trim();
  return key.length <= 64 ? key : "";
}

export function DraftSync() {
  const params = useSearchParams();
  const barber = cleanBarber(params.get("barber") ?? "");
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
    Number.isInteger(parsedStart) && parsedStart >= 0 && parsedStart < 1440 ? parsedStart : null;
  const hasDraft = Boolean(barber || serviceKey || note || date || start !== null);
  // Discovery filters change the URL too. Only a real change to a draft field
  // may rehydrate — otherwise a filter toggle would wipe a picked slot.
  const signature = [barber, serviceKey, date, start === null ? "" : String(start), note].join(
    "\u0000",
  );
  const lastSignature = useRef("");

  useEffect(() => {
    if (lastSignature.current === signature) return;
    lastSignature.current = signature;
    if (!hasDraft) return;
    useBookingDraft.getState().hydrate({
      barber,
      services: serviceKey ? serviceKey.split(",") : [],
      date,
      start,
      note,
    });
  }, [hasDraft, signature, barber, serviceKey, date, start, note]);

  return null;
}
