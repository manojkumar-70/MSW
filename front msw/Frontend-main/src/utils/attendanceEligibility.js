/**
 * Computes attendance percentage, eligibility status, and exact consecutive classes
 * required to hit targetPercent (or classes safely skippable when already eligible).
 */
export function computeAttendanceEligibility(attended, total, targetPercent = 75) {
  if ([attended, total, targetPercent].some(value =>
    !["number", "string"].includes(typeof value) || !String(value).trim()
  )) return null;
  const a = Number(attended);
  const t = Number(total);
  const p = Number(targetPercent);

  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(t) || !Number.isFinite(p) || a < 0 || t <= 0 || a > t || p <= 0 || p > 100) {
    return null;
  }

  const currentPercent = Number(((a / t) * 100).toFixed(2));
  const isEligible = a * 100 >= p * t;

  if (isEligible) {
    const canSkip = Math.max(0, Math.floor((100 * a - p * t) / p));
    return {
      attended: a,
      total: t,
      targetPercent: p,
      currentPercent,
      isEligible: true,
      classesNeeded: 0,
      canSkip,
    };
  }

  const classesNeeded = p >= 100 ? null : Math.max(0, Math.ceil((p * t - 100 * a) / (100 - p)));
  return {
    attended: a,
    total: t,
    targetPercent: p,
    currentPercent,
    isEligible: false,
    classesNeeded,
    canSkip: 0,
  };
}

export function semesterTotalsFor(semester, name) {
  let attended = 0;
  let total = 0;
  for (const month of semester?.months || []) {
    for (const row of month?.subjects || []) {
      if (!row || (name && row.subjectName !== name)) continue;
      const counts = computeAttendanceEligibility(row.attendedClasses, row.totalClasses);
      if (!counts) continue;
      attended += counts.attended;
      total += counts.total;
    }
  }
  return { attended, total };
}
