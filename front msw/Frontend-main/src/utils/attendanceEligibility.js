/**
 * Computes attendance percentage, eligibility status, and exact consecutive classes
 * required to hit targetPercent (or classes safely skippable when already eligible).
 */
export function computeAttendanceEligibility(attended, total, targetPercent = 75) {
  const a = Number(attended);
  const t = Number(total);
  const p = Number(targetPercent);

  if (!Number.isFinite(a) || !Number.isFinite(t) || !Number.isFinite(p) || a < 0 || t <= 0 || a > t || p <= 0 || p > 100) {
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
