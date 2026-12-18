import { describe, expect, it } from "vitest";
import { computeAttendanceEligibility } from "./attendanceEligibility";

describe("computeAttendanceEligibility", () => {
  it("calculates shortage and required classes to reach 75%", () => {
    const res = computeAttendanceEligibility(18, 30, 75);
    expect(res).toEqual({
      attended: 18,
      total: 30,
      targetPercent: 75,
      currentPercent: 60,
      isEligible: false,
      classesNeeded: 18,
      canSkip: 0,
    });
  });

  it("calculates skip margin when already above eligibility threshold", () => {
    const res = computeAttendanceEligibility(20, 25, 75);
    expect(res).toEqual({
      attended: 20,
      total: 25,
      targetPercent: 75,
      currentPercent: 80,
      isEligible: true,
      classesNeeded: 0,
      canSkip: 1,
    });
  });

  it("returns null for empty or invalid counts", () => {
    expect(computeAttendanceEligibility(0, 0)).toBeNull();
    expect(computeAttendanceEligibility(12, 10)).toBeNull();
  });
});
