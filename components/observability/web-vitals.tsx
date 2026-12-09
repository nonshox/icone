"use client";

import { useEffect } from "react";
import { useReportWebVitals } from "next/web-vitals";

import { reportClientEvent } from "@/lib/observability/client";

export function WebVitals() {
  useEffect(() => {
    if (process.env.NODE_ENV === "development") return;

    const onError = (event: ErrorEvent) => {
      reportClientEvent({
        kind: "error",
        name: "window_error",
        message: event.message,
        path: window.location.pathname,
      });
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason);
      reportClientEvent({
        kind: "unhandledrejection",
        name: "unhandled_rejection",
        message: reason,
        path: window.location.pathname,
      });
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  useReportWebVitals((metric) => {
    if (process.env.NODE_ENV === "development") return;
    // Only report poor/interesting metrics to keep noise low.
    const poor =
      (metric.name === "LCP" && metric.value > 2500) ||
      (metric.name === "INP" && metric.value > 200) ||
      (metric.name === "CLS" && metric.value > 0.1) ||
      (metric.name === "FCP" && metric.value > 1800) ||
      (metric.name === "TTFB" && metric.value > 800);
    if (!poor) return;
    reportClientEvent({
      kind: "webvital",
      name: metric.name,
      durationMs: Math.round(metric.value),
      meta: { rating: metric.rating, id: metric.id },
    });
  });
  return null;
}
