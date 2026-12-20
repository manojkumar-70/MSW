import { describe, expect, it } from "vitest";
import { summarizeExternalSubjects, summarizeIatSubjects } from "./scoreCalculator";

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
