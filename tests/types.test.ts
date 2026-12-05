import { describe, expect, it } from "vitest";

import {
  CANCELLABLE,
  COMPLETED_STATUSES,
  DISMISSED_STATUSES,
  HOLDING_STATUSES,
  isCancellable,
  isCompleted,
  isDismissed,
  isHolding,
  isVisit,
} from "@/lib/domain/types";

describe("booking status helpers", () => {
  it("treats pending/confirmed as holding", () => {
    expect(HOLDING_STATUSES).toEqual(["pending", "confirmed"]);
    expect(isHolding("pending")).toBe(true);
    expect(isHolding("confirmed")).toBe(true);
    expect(isHolding("done")).toBe(false);
    expect(isHolding("cancelled")).toBe(false);
  });

  it("treats holding statuses as cancellable", () => {
    expect(CANCELLABLE).toEqual(["pending", "confirmed"]);
    expect(isCancellable("pending")).toBe(true);
    expect(isCancellable("rejected")).toBe(false);
  });

  it("counts visits and completed/dismissed correctly", () => {
    expect(isVisit("pending")).toBe(true);
    expect(isVisit("done")).toBe(true);
    expect(isVisit("cancelled")).toBe(false);
    expect(COMPLETED_STATUSES).toEqual(["done"]);
    expect(isCompleted("done")).toBe(true);
    expect(isDismissed("cancelled")).toBe(true);
    expect(isDismissed("rejected")).toBe(true);
    expect(isDismissed("noshow")).toBe(true);
    expect(DISMISSED_STATUSES).toHaveLength(3);
  });
});
