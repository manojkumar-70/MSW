function toFinite(val) {
  if (!["string", "number"].includes(typeof val) || !String(val).trim()) return null;
  const num = Number(String(val).trim());
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/**
 * Summarizes Internal Assessment (IAT) subjects (each out of 50)
 * and calculates pending IAT 2 targets for Pass (40%) and First Class (60%).
 */
export function summarizeIatSubjects(subjects = [], maxPerTest = 50) {
  if (!Array.isArray(subjects) || subjects.length === 0) return null;

  if (!Number.isFinite(maxPerTest) || maxPerTest <= 0) return null;

  let avgSum = 0;
  let avgCount = 0;
  const pendingTargets = [];

  for (const s of subjects) {
    if (!s) continue;
    const m1 = toFinite(s.iat1);
    const m2 = toFinite(s.iat2);
    const storedAvg = toFinite(s.avg);

    if (m1 > maxPerTest || m2 > maxPerTest) continue;
    const subjectAvg = m1 !== null && m2 !== null ? (m1 + m2) / 2 : m1 ?? m2 ?? storedAvg;
    if (subjectAvg > maxPerTest) continue;
    if (subjectAvg !== null) {
      avgSum += subjectAvg;
      avgCount += 1;
    }

    if (m1 !== null && m2 === null) {
      const passTarget = Math.max(0, 2 * (0.4 * maxPerTest) - m1);
      const firstClassTarget = Math.max(0, 2 * (0.6 * maxPerTest) - m1);
      pendingTargets.push({
        subjectName: s.subjectName || s.subjectCode || "Subject",
        iat1: m1,
        needForPass: passTarget > maxPerTest ? null : Number(passTarget.toFixed(1)),
        needForFirstClass: firstClassTarget > maxPerTest ? null : Number(firstClassTarget.toFixed(1)),
      });
    }
  }

  if (avgCount === 0 && pendingTargets.length === 0) return null;

  const averageScore = avgCount > 0 ? Number((avgSum / avgCount).toFixed(2)) : 0;
  const averagePercent = Number(((averageScore / maxPerTest) * 100).toFixed(2));

  return {
    subjectCount: subjects.length,
    averageScore,
    averagePercent,
    maxPerTest,
    pendingTargets,
  };
}

/**
 * Summarizes External/Semester subject totals (each out of 100) with grade tier.
 */
export function summarizeExternalSubjects(subjects = []) {
  if (!Array.isArray(subjects) || subjects.length === 0) return null;

  let totalObtained = 0;
  let scoredCount = 0;
  let passedCount = 0;
  let failedCount = 0;

  for (const s of subjects) {
    if (!s) continue;
    const intM = toFinite(s.internalMarks);
    const extM = toFinite(s.externalMarks);
    const total = intM !== null && extM !== null ? intM + extM
      : intM === null && extM === null ? toFinite(s.total) : null;
    if (total === null || total > 100) continue;

    totalObtained += total;
    scoredCount += 1;

    const result = String(s.result ?? "").trim().toUpperCase();
    const isPass = result ? result === "PASS" : total >= 40;
    if (isPass) passedCount += 1;
    else failedCount += 1;
  }

  if (scoredCount === 0) return null;

  const totalMax = scoredCount * 100;
  const overallPercent = Number(((totalObtained / totalMax) * 100).toFixed(2));
  let gradeLabel = "Needs Improvement";
  if (failedCount === 0) {
    if (overallPercent >= 75) gradeLabel = "Distinction";
    else if (overallPercent >= 60) gradeLabel = "First Class";
    else if (overallPercent >= 50) gradeLabel = "Second Class";
    else if (overallPercent >= 40) gradeLabel = "Pass";
  } else {
    gradeLabel = `${failedCount} Backlog`;
  }

  return {
    scoredCount,
    totalObtained: Number(totalObtained.toFixed(2)),
    totalMax,
    overallPercent,
    passedCount,
    failedCount,
    gradeLabel,
  };
}

export function semesterSubjects(records, semester) {
  const rows = records?.find(row => row?.semester === semester)?.subjects;
  if (!Array.isArray(rows)) return [];
  const subjects = new Map();
  rows.forEach((row, index) => {
    if (!row) return;
    const key = row.subjectCode || row.subjectName || index;
    subjects.set(key, row);
  });
  return Array.from(subjects.values());
}
