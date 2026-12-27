import { describe, expect, it } from "vitest";
import { computeAttendanceEligibility, semesterTotalsFor } from "./attendanceEligibility";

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

it("does not count missing or fractional classes and accepts numeric strings", () => {
  expect(computeAttendanceEligibility("", 3)).toBeNull();
  expect(computeAttendanceEligibility(1.2, 2)).toBeNull();
  expect(computeAttendanceEligibility("3", "4")).toMatchObject({ isEligible: true, canSkip: 0 });
  const sem = { months: [{ subjects: [
    { subjectName: "A", attendedClasses: "2", totalClasses: "3" },
    { subjectName: "B", attendedClasses: 1, totalClasses: 1 },
    { subjectName: "B", attendedClasses: null, totalClasses: 3 },
  ] }] };
  expect(semesterTotalsFor(sem)).toEqual({ attended: 3, total: 4 });
  expect(semesterTotalsFor(sem, "A")).toEqual({ attended: 2, total: 3 });
});
