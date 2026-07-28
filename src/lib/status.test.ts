import { describe, expect, it } from "vitest";

import { canTransitionStatus, isRequestStatus } from "@/lib/status";

describe("status transitions", () => {
  it("allows the required forward-only workflow", () => {
    expect(canTransitionStatus("Reviewing", "Approved")).toBe(true);
    expect(canTransitionStatus("Approved", "Release")).toBe(true);
  });

  it("blocks skipping, regression, and repeated terminal transitions", () => {
    expect(canTransitionStatus("Reviewing", "Release")).toBe(false);
    expect(canTransitionStatus("Approved", "Reviewing")).toBe(false);
    expect(canTransitionStatus("Release", "Approved")).toBe(false);
    expect(canTransitionStatus("Release", "Release")).toBe(false);
  });

  it("recognizes only supported statuses", () => {
    expect(isRequestStatus("Reviewing")).toBe(true);
    expect(isRequestStatus("Declined")).toBe(false);
  });
});
