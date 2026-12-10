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
  statusLabelKey,
} from "@/lib/domain/types";

describe("booking status helpers", () => {
  it("treats pending/confirmed as holding", () => {
    expect(HOLDING_STATUSES).toEqual(["pending", "confirmed"]);
    expect(isHolding("pending")).toBe(true);
    expect(isHolding("confirmed")).toBe(true);
    expect(isHolding("completed")).toBe(false);
    expect(isHolding("cancelled")).toBe(false);
  });

  it("treats holding statuses as cancellable", () => {
    expect(CANCELLABLE).toEqual(["pending", "confirmed"]);
    expect(isCancellable("pending")).toBe(true);
    expect(isCancellable("cancelled")).toBe(false);
  });

  it("counts visits and completed/dismissed correctly", () => {
    expect(isVisit("pending")).toBe(true);
    expect(isVisit("completed")).toBe(true);
    expect(isVisit("cancelled")).toBe(false);
    expect(COMPLETED_STATUSES).toEqual(["completed"]);
    expect(isCompleted("completed")).toBe(true);
    expect(isDismissed("cancelled")).toBe(true);
    expect(isDismissed("no_show")).toBe(true);
    expect(DISMISSED_STATUSES).toHaveLength(2);
  });

  it("maps every status to an existing dictionary key", () => {
    expect(statusLabelKey("completed")).toBe("status.done");
    expect(statusLabelKey("no_show")).toBe("status.noshow");
    expect(statusLabelKey("confirmed")).toBe("status.confirmed");
    expect(statusLabelKey("cancelled")).toBe("status.cancelled");
  });
});
