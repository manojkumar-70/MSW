import {
  calculateAttendanceNeed,
  isAttendanceCalculationQuery,
  isMarksCalculationQuery,
  parseAttendanceQuery,
  parseMarksQuery,
  resolveAttendanceQuery,
  resolveMarksQuery,
} from "../services/academicCalculator.js";

describe("academicCalculator", () => {
  test("calculates classes needed to reach 75% attendance", () => {
    const res = calculateAttendanceNeed(18, 30, 75);
    expect(res.currentPercent).toBe(60);
    expect(res.isEligible).toBe(false);
    expect(res.classesNeeded).toBe(18);
    expect(res.projectedPercent).toBe(75);
  });

  test("calculates classes skippable when already eligible", () => {
    const res = calculateAttendanceNeed(20, 25, 75);
    expect(res.currentPercent).toBe(80);
    expect(res.isEligible).toBe(true);
    expect(res.classesNeeded).toBe(0);
    expect(res.canSkip).toBe(1);
  });

  test("parses combined attendance and marks prompt without cross-contamination", () => {
    const prompt =
      "I attended 15 out of 25 classes and scored 18 out of 50 in IAT 1 for 60%";
    expect(isAttendanceCalculationQuery(prompt)).toBe(true);
    expect(isMarksCalculationQuery(prompt)).toBe(true);

    const att = parseAttendanceQuery(prompt);
    expect(att.attended).toBe(15);
    expect(att.total).toBe(25);
    expect(att.targetPercent).toBe(75);

    const marks = parseMarksQuery(prompt);
    expect(marks.scored).toBe(18);
    expect(marks.outOf).toBe(50);
    expect(marks.targetPercent).toBe(60);
    expect(marks.mentionsIat).toBe(true);

    const prompt2 =
      "calculate subject marks how much i need to score if internal 20 out of 30 and how need of attendance should i get to eligible if attended 14 out of 25";
    const att2 = parseAttendanceQuery(prompt2);
    const marks2 = parseMarksQuery(prompt2);
    expect(marks2.scored).toBe(20);
    expect(marks2.outOf).toBe(30);
    expect(att2.attended).toBe(14);
    expect(att2.total).toBe(25);
  });

  test("computes IAT 2 and Internal+External marks requirements", async () => {
    const iatReply = await resolveMarksQuery(
      "I scored 18 out of 50 in IAT 1, how much do I need in IAT 2 for 60%?",
      null
    );
    expect(iatReply).toContain("Need 42/50 in IAT 2");

    const extReply = await resolveMarksQuery(
      "My internal marks is 18 out of 30, how much do I need in external to pass?",
      null
    );
    expect(extReply).toContain("Need 22/70");
    expect(extReply).toContain("Pass (40%)");
  });

  test("formats attendance shortage reply accurately", async () => {
    const reply = await resolveAttendanceQuery(
      "I attended 18 out of 30 classes, how many classes do I need to attend?",
      null
    );
    expect(reply).toContain("18/30 (60%)");
    expect(reply).toContain("Need 18 consecutive class(es) to reach 75%");

    const pctReply = await resolveAttendanceQuery(
      "my attendance is 62%, how many classes to reach 75%?",
      null
    );
    expect(pctReply).toContain("75%");
    expect(pctReply).toContain("currently at 62%");
  });

  test("handles leaves trigger, scorecard trigger, and paired IAT/Internal+External scores", async () => {
    expect(isAttendanceCalculationQuery("how many leaves can I take if attended 22 out of 25 classes")).toBe(true);
    expect(isMarksCalculationQuery("show my scorecard")).toBe(true);
    expect(isMarksCalculationQuery("Internal 22 and external 48")).toBe(true);

    const pairedIat = await resolveMarksQuery("I got 18 in IAT 1 and 24 in IAT 2", null);
    expect(pairedIat).toContain("Average: 21/50 (42%)");

    const pairedTotal = await resolveMarksQuery("Internal 22 and external 48", null);
    expect(pairedTotal).toContain("22/30 + External: 48/70 = 70/100 (70%)");
    expect(pairedTotal).toContain("First Class");
  });
});
