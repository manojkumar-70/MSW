import { describe, expect, it } from "vitest";
import { semesterSubjects, summarizeExternalSubjects, summarizeIatSubjects } from "./scoreCalculator";

describe("scoreCalculator", () => {
  it("computes IAT average percentage and pending IAT 2 score targets", () => {
    const summary = summarizeIatSubjects([
      { subjectName: "Social Casework", iat1: "40", iat2: "44", avg: "42" },
      { subjectName: "Social Group Work", iat1: "18", iat2: "", avg: "" },
    ]);

    expect(summary.subjectCount).toBe(2);
    expect(summary.averageScore).toBe(30);
    expect(summary.averagePercent).toBe(60);
    expect(summary.pendingTargets).toEqual([
      {
        subjectName: "Social Group Work",
        iat1: 18,
        needForPass: 22,
        needForFirstClass: 42,
      },
    ]);
  });

  it("summarizes External subject totals, pass counts, and grade tier", () => {
    const summary = summarizeExternalSubjects([
      { subjectCode: "MSW101", internalMarks: 24, externalMarks: 52, total: 76, result: "PASS" },
      { subjectCode: "MSW102", internalMarks: 20, externalMarks: 44, total: 64, result: "PASS" },
    ]);

    expect(summary).toEqual({
      scoredCount: 2,
      totalObtained: 140,
      totalMax: 200,
      overallPercent: 70,
      passedCount: 2,
      failedCount: 0,
      gradeLabel: "First Class",
    });
  });

  it("returns null for empty inputs", () => {
    expect(summarizeIatSubjects([])).toBeNull();
    expect(summarizeExternalSubjects([])).toBeNull();
  });
});

it("keeps zero marks and ignores stale averages, missing marks and invalid maxima", () => {
  expect(summarizeIatSubjects([null, { iat1: 0, iat2: " ", avg: 42 }])).toMatchObject({
    averageScore: 0, pendingTargets: [{ iat1: 0, needForPass: 40 }],
  });
  expect(summarizeIatSubjects([{ iat1: 10 }], 0)).toBeNull();
  expect(summarizeExternalSubjects([{ internalMarks: 20, externalMarks: " ", total: 20 }])).toBeNull();
  expect(summarizeExternalSubjects([{ internalMarks: 0, externalMarks: 44, result: "Pass" }]))
    .toMatchObject({ passedCount: 1, totalObtained: 44 });
});

it("retains distinct uncoded subjects and tolerates a missing semester list", () => {
  const rows = [{ subjectName: "A" }, { subjectName: "B" }];
  expect(semesterSubjects([{ semester: 1, subjects: rows }], 1)).toEqual(rows);
  expect(semesterSubjects([{ semester: 2 }], 2)).toEqual([]);
});
