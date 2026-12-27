/* eslint-disable node/file-extension-in-import */
import mongoose from "mongoose";
import Attendance from "../models/Student/Attendance.js";
import ClassAttendance from "../models/ClassAttendance.js";
import Iat from "../models/Admin/IatMarks.js";
import External from "../models/Admin/ExternalMarks.js";
import User from "../models/User.js";

const DEFAULT_ATTENDANCE_TARGET = 75;
const GRADE_MILESTONES = [
  { label: "Pass (40%)", percent: 40 },
  { label: "Second Class (50%)", percent: 50 },
  { label: "First Class (60%)", percent: 60 },
  { label: "Distinction (75%)", percent: 75 },
];

const FACULTY_ROLES = new Set(["admin", "faculty", "hod", "director"]);

function isDbConnected() {
  return mongoose.connection?.readyState === 1;
}

export function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMarkValue(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

/**
 * Computes exact attendance status and consecutive classes needed (or skippable)
 * using integer-scaled arithmetic to avoid floating-point rounding drift.
 */
export function calculateAttendanceNeed(attended, total, targetPercent = DEFAULT_ATTENDANCE_TARGET) {
  if ([attended, total, targetPercent].some(value =>
    !["number", "string"].includes(typeof value) || !String(value).trim()
  )) return null;
  const a = Number(attended);
  const t = Number(total);
  const p = Number(targetPercent);

  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(t) || !Number.isFinite(p) || a < 0 || t < 0 || p <= 0 || p > 100) {
    return null;
  }

  const currentPercent = t > 0 ? Number(((a / t) * 100).toFixed(2)) : 0;

  if (t === 0 && a === 0) {
    return {
      attended: 0,
      total: 0,
      targetPercent: p,
      currentPercent: 0,
      isEligible: false,
      classesNeeded: 1,
      canSkip: 0,
      projectedAttended: 1,
      projectedTotal: 1,
      projectedPercent: 100,
    };
  }

  if (a > t) {
    return {
      attended: a,
      total: t,
      targetPercent: p,
      currentPercent,
      invalid: true,
    };
  }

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
      projectedAttended: a,
      projectedTotal: t,
      projectedPercent: currentPercent,
    };
  }

  if (p >= 100) {
    return {
      attended: a,
      total: t,
      targetPercent: p,
      currentPercent,
      isEligible: false,
      classesNeeded: null,
      canSkip: 0,
      projectedAttended: a,
      projectedTotal: t,
      projectedPercent: currentPercent,
    };
  }

  const classesNeeded = Math.max(0, Math.ceil((p * t - 100 * a) / (100 - p)));
  const projectedAttended = a + classesNeeded;
  const projectedTotal = t + classesNeeded;
  const projectedPercent = Number(((projectedAttended / projectedTotal) * 100).toFixed(2));

  return {
    attended: a,
    total: t,
    targetPercent: p,
    currentPercent,
    isEligible: false,
    classesNeeded,
    canSkip: 0,
    projectedAttended,
    projectedTotal,
    projectedPercent,
  };
}

export function isAttendanceCalculationQuery(rawQuery) {
  const lower = String(rawQuery || "").toLowerCase();
  const mentionsAttendanceDomain = /\b(attend\w*|classes?|lectures?|bunk|skip|leaves?|absences?)\b/i.test(lower);
  if (!mentionsAttendanceDomain) return false;

  // Allow faculty "how to take attendance" workflow questions to still hit portal FAQ unless calculation/personal data asked
  const isWorkflowOnly = /\b(faculty|take attendance|mark attendance)\b/i.test(lower) &&
    !/\b(my|how many|how much|eligib\w*|need|calculat\w*|percent|%|\d+\s*(?:out of|\/)\s*\d+)\b/i.test(lower);
  if (isWorkflowOnly) return false;

  return (
    /\b(how many|how much|need\w*|eligib\w*|reach|calculat\w*|shortage|deficit|bunk|skip|miss|take|minimum|my attendance|check attendance|attendance status|percent|percentage)\b/i.test(lower) ||
    /(\d+)\s*(?:out of|\/)\s*(\d+)/i.test(lower) ||
    /%/.test(lower)
  );
}

export function isMarksCalculationQuery(rawQuery) {
  const lower = String(rawQuery || "").toLowerCase();
  const mentionsMarksDomain = /\b(marks?|scores?|iat\s*[12]?|ia\s*[12]?|internals?|externals?|subject|subjects|grade|grades|cgpa|sgpa|scorecard|result|results)\b/i.test(lower);
  if (!mentionsMarksDomain) return false;

  const isWorkflowOnly = /\b(timetable|circular|where|po attainment)\b/i.test(lower) &&
    !/\b(how much|how many|need\w*|requir\w*|pass|passing|target|score|scored|got|my marks|my scores?|my scorecard|my result|calculat\w*)\b/i.test(lower);
  if (isWorkflowOnly) return false;

  return (
    /\b(how much|how many|need\w*|requir\w*|target|score|scored|got|calculat\w*|my marks|my scores?|my scorecard|my result|pass|passing|distinction|first class|eligib\w*|avg|average|total)\b/i.test(lower) ||
    /\b(?:iat\s*[12]?|internal|external)\s*(?:is|of|:|=)?\s*\d+/i.test(lower) ||
    /\b\d+\s+(?:marks?|in\s+(?:iat\s*[12]?|internal|external))/i.test(lower) ||
    /(\d+)\s*(?:out of|\/)\s*(\d+)/i.test(lower)
  );
}

function extractLocalClause(text, startIdx, endIdx) {
  const beforeRaw = text.slice(Math.max(0, startIdx - 50), startIdx);
  const afterRaw = text.slice(endIdx, Math.min(text.length, endIdx + 40));

  // Trim at clause separators so adjacent clauses don't cross-contaminate
  const beforeParts = beforeRaw.split(/(?:[,;.]|\b(?:and|but|if)\b)/i);
  const afterParts = afterRaw.split(/(?:[,;.]|\b(?:and|but|if)\b)/i);

  const beforeLocal = beforeParts[beforeParts.length - 1] || "";
  const afterLocal = afterParts[0] || "";
  return `${beforeLocal} ${afterLocal}`.toLowerCase().trim();
}

function findContextualPercent(text, includePattern, excludePattern, minVal = 1) {
  const matches = [...String(text || "").matchAll(/(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/gi)];
  let fallback = null;
  for (const pm of matches) {
    const val = Number(pm[1]);
    if (!Number.isFinite(val) || val < minVal || val > 100) continue;
    const clause = extractLocalClause(text, pm.index, pm.index + pm[0].length);
    if (excludePattern.test(clause)) continue;
    const isCurrentStatusPhrase =
      /\b(currently|current attendance|my attendance is|attendance is)\b/i.test(clause) &&
      !/\b(target|reach|need|eligib\w*|minimum|to get)\b/i.test(clause);
    if (isCurrentStatusPhrase) continue;
    if (includePattern.test(clause)) return val;
    if (!fallback && !/\b(at)\b/i.test(clause)) {
      fallback = val;
    }
  }
  return fallback;
}

function findContextualRatio(text, includePattern, excludePattern) {
  const matches = [...String(text || "").matchAll(/(?<![\d/])(\d{1,4}(?:\.\d+)?)\s*(?:out of|\/)\s*(\d{1,4}(?:\.\d+)?)(?![\d/])/gi)];
  let fallback = null;
  for (const m of matches) {
    const clause = extractLocalClause(text, m.index, m.index + m[0].length);
    if (excludePattern.test(clause)) {
      continue;
    }
    if (includePattern.test(clause)) {
      return { left: Number(m[1]), right: Number(m[2]) };
    }
    if (!fallback) {
      fallback = { left: Number(m[1]), right: Number(m[2]) };
    }
  }
  return fallback;
}

export function parseAttendanceQuery(rawQuery) {
  const text = String(rawQuery || "");
  const explicitTarget = findContextualPercent(
    text,
    /\b(attend\w*|classes?|eligib\w*|target|reach|need|minimum|for|get)\b/i,
    /\b(iat|marks?|score|scored|internal|external)\b/i,
    50
  );
  const targetPercent = explicitTarget || DEFAULT_ATTENDANCE_TARGET;

  const ratio = findContextualRatio(
    text,
    /\b(attend\w*|classes?|lectures?|present)\b/i,
    /\b(iat|marks?|score|scored|internal|external)\b/i
  );
  if (ratio) {
    return { attended: ratio.left, total: ratio.right, targetPercent, currentPercentMentioned: null };
  }

  const attendedMatch = text.match(/\b(?:attended|present|attend(?:ing)?)\D{0,15}(\d{1,4})\b/i);
  const totalMatch = text.match(/\b(?:total|held|conducted|classes held|out of)\D{0,15}(\d{1,4})\b/i);
  if (attendedMatch && totalMatch) {
    return {
      attended: Number(attendedMatch[1]),
      total: Number(totalMatch[1]),
      targetPercent,
      currentPercentMentioned: null,
    };
  }

  const currentPctMatch = text.match(/\b(?:currently|current attendance|my attendance is|attendance is|have|at)\D{0,12}(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/i);
  return {
    attended: null,
    total: null,
    targetPercent,
    currentPercentMentioned: currentPctMatch ? Number(currentPctMatch[1]) : null,
  };
}

function extractLabeledScore(text, labelSource) {
  // Prefix: "IAT 1 [=:] 18 (/50 | out of 50)?" without matching "external out of 70" as score=70
  const afterRegex = new RegExp(
    `\\b(?:${labelSource})(?:\\s+marks?|\\s+score)?(?:\\s+(?:is|of|was|got|scored)|\\s*[:=])?\\s+(?!out\\s+of\\b)(\\d+(?:\\.\\d+)?)(?:\\s*(?:out of|\\/)\\s*(\\d+(?:\\.\\d+)?))?`,
    "i"
  );
  const afterMatch = text.match(afterRegex);
  if (afterMatch) {
    return { score: Number(afterMatch[1]), max: afterMatch[2] ? Number(afterMatch[2]) : null };
  }

  // Postfix: "18 (/50 | out of 50)? (in|for) IAT 1"
  const beforeRegex = new RegExp(
    `(\\d+(?:\\.\\d+)?)(?:\\s*(?:out of|\\/)\\s*(\\d+(?:\\.\\d+)?))?\\s*(?:marks?|score)?\\s*(?:in|for)\\s+(?:${labelSource})\\b`,
    "i"
  );
  const beforeMatch = text.match(beforeRegex);
  if (beforeMatch) {
    return { score: Number(beforeMatch[1]), max: beforeMatch[2] ? Number(beforeMatch[2]) : null };
  }
  return { score: null, max: null };
}

export function parseMarksQuery(rawQuery) {
  const text = String(rawQuery || "");
  const lower = text.toLowerCase();

  const targetPercent = findContextualPercent(
    text,
    /\b(target|get|reach|need|score|pass|want|for|grade|marks?|iat)\b/i,
    /\b(attend\w*|classes?|lectures?|eligib\w*)\b/i,
    1
  );

  const targetMarksMatch = text.match(
    /(?:target|reach|get|score|need|total of|average of|avg of)\D{0,12}(\d{1,3}(?:\.\d+)?)\s*(?:marks?|avg|average)\b/i
  );
  const explicitTargetMarks = targetMarksMatch ? Number(targetMarksMatch[1]) : null;

  const mentionsIat = /\b(iat\s*[12]?|internal assessment)\b/i.test(lower);
  const mentionsInternal = /\binternal\b/i.test(lower);
  const mentionsExternal = /\bexternal\b/i.test(lower);

  const ratio = findContextualRatio(
    text,
    /\b(iat|marks?|score|scored|internal|external|subject)\b/i,
    /\b(classes?|attended|attendance|lectures?)\b/i
  );
  const singleScoreMatch = text.match(/\b(?:scored|got|have|is|marks?|internal|iat\s*1)\D{0,12}(\d+(?:\.\d+)?)\b/i);

  const iat1 = extractLabeledScore(text, "iat\\s*1");
  const iat2 = extractLabeledScore(text, "iat\\s*2");
  const intScore = extractLabeledScore(text, "internal");
  const extScore = extractLabeledScore(text, "external");

  const extOutOfMatch = text.match(/\bexternal\D{0,15}out of\s*(\d+(?:\.\d+)?)\b/i);
  const totalOutOfMatch = text.match(/\btotal\D{0,15}(?:out of|is|marks)?\s*(\d+(?:\.\d+)?)\b/i);

  let scored = null;
  let outOf = null;

  if (ratio) {
    scored = ratio.left;
    outOf = ratio.right;
  } else if (singleScoreMatch && /\b(marks?|scores?|scored|got|iat|internal|external)\b/i.test(lower)) {
    const candidate = Number(singleScoreMatch[1]);
    const afterCandidate = text.slice(singleScoreMatch.index + singleScoreMatch[0].length, singleScoreMatch.index + singleScoreMatch[0].length + 12);
    if (!/^\s*(?:%|percent\b)/i.test(afterCandidate) && !/\battend\w*|classes?\b/i.test(afterCandidate)) {
      scored = candidate;
    }
  }

  return {
    scored,
    outOf,
    iat1Score: iat1.score,
    iat1Max: iat1.max,
    iat2Score: iat2.score,
    iat2Max: iat2.max,
    internalScore: intScore.score,
    internalMax: intScore.max,
    externalScore: extScore.score,
    externalScoreMax: extScore.max,
    externalMax: extOutOfMatch ? Number(extOutOfMatch[1]) : null,
    totalMax: totalOutOfMatch ? Number(totalOutOfMatch[1]) : null,
    targetPercent,
    explicitTargetMarks,
    mentionsIat,
    mentionsInternal,
    mentionsExternal,
  };
}

async function resolveTargetStudentUser(currentUser, rawQuery) {
  if (!currentUser) return null;
  const role = String(currentUser.roleName || "").toLowerCase();

  // Only allow looking up another student if authenticated user is faculty/admin/hod/director
  if (FACULTY_ROLES.has(role) && isDbConnected()) {
    const usnMatch = String(rawQuery || "").match(/\b([0-9][a-z]{2}[0-9]{2}[a-z]{2,3}[0-9]{3}|[a-z0-9]{6,15})\b/i);
    if (usnMatch && /\b(usn|student|for)\b/i.test(rawQuery)) {
      const target = await User.findOne({ usn: new RegExp(`^${usnMatch[1]}$`, "i"), roleName: "student" })
        .select("_id name email usn sem section")
        .lean();
      if (target) return target;
    }
  }

  return currentUser;
}

function formatAttendanceLine(label, calc) {
  if (!calc) return "";
  if (calc.invalid) {
    return `• ${label}: ${calc.attended}/${calc.total} — Attended count cannot exceed total classes.`;
  }
  if (calc.isEligible) {
    const skipNote =
      calc.canSkip > 0
        ? `You can miss up to ${calc.canSkip} upcoming class(es) and stay ≥ ${calc.targetPercent}%.`
        : "Attend upcoming classes to maintain your percentage.";
    return `• ${label}: ${calc.attended}/${calc.total} (${calc.currentPercent}%) — Eligible for ${calc.targetPercent}%! ${skipNote}`;
  }
  if (calc.classesNeeded === null) {
    return `• ${label}: ${calc.attended}/${calc.total} (${calc.currentPercent}%) — 100% cannot be reached once a class was missed.`;
  }
  return `• ${label}: ${calc.attended}/${calc.total} (${calc.currentPercent}%) — Need ${calc.classesNeeded} consecutive class(es) to reach ${calc.targetPercent}% (${calc.projectedAttended}/${calc.projectedTotal} = ${calc.projectedPercent}%).`;
}

function buildDirectAttendanceResponse(parsed) {
  const { attended, total, targetPercent, currentPercentMentioned } = parsed;

  if (attended !== null && total !== null) {
    const primary = calculateAttendanceNeed(attended, total, targetPercent);
    if (!primary || primary.invalid) {
      return `Please check your numbers: attended classes (${attended}) cannot exceed total classes (${total}).`;
    }

    const lines = [
      `Attendance Eligibility Calculator (${targetPercent}% target):`,
      formatAttendanceLine("Overall", primary),
    ];

    if (targetPercent < 85) {
      const calc85 = calculateAttendanceNeed(attended, total, 85);
      if (calc85 && !calc85.isEligible) {
        lines.push(`• Bonus milestone (85%): Need ${calc85.classesNeeded} consecutive class(es) (${calc85.projectedAttended}/${calc85.projectedTotal} = ${calc85.projectedPercent}%).`);
      }
    }

    return lines.join("\n");
  }

  if (currentPercentMentioned !== null) {
    const p = targetPercent;
    if (currentPercentMentioned >= p) {
      return `At ${currentPercentMentioned}%, you already meet the ${p}% attendance eligibility requirement!`;
    }
    const sampleTotals = [20, 30, 40, 50];
    const examples = sampleTotals
      .map((tot) => {
        const estAtt = Math.round((currentPercentMentioned / 100) * tot);
        const res = calculateAttendanceNeed(estAtt, tot, p);
        return `  - Out of ${tot} total classes (~${estAtt} attended): attend ${res.classesNeeded} more class(es)`;
      })
      .join("\n");
    return (
      `Standard exam attendance eligibility is ${p}% (you are currently at ${currentPercentMentioned}%).\n` +
      `Exact classes needed depends on total classes held so far:\n${examples}\n\n` +
      `Share your exact numbers (e.g. "attended 18 out of 30") for an exact count.`
    );
  }

  return null;
}

async function fetchDbAttendanceData(userId) {
  const [classSessions, semesterDoc] = await Promise.all([
    ClassAttendance.find({ "records.student": userId }).lean(),
    Attendance.findOne({ userId }).lean(),
  ]);

  const subjects = [];
  let overallAttended = 0;
  let overallTotal = 0;

  if (classSessions.length > 0) {
    const bySubject = new Map();
    for (const session of classSessions) {
      const rec = session.records.find((r) => String(r.student) === String(userId));
      if (!rec) continue;
      const subj = session.subject || "General";
      const cur = bySubject.get(subj) || { subjectName: subj, attended: 0, total: 0 };
      cur.total += 1;
      if (rec.status === "P") cur.attended += 1;
      bySubject.set(subj, cur);

      overallTotal += 1;
      if (rec.status === "P") overallAttended += 1;
    }
    for (const item of bySubject.values()) {
      subjects.push({ source: "Class Attendance", ...item });
    }
  }

  let semAttended = 0;
  let semTotal = 0;
  const semSubjects = [];
  let semesterNumber = null;

  if (semesterDoc?.semesters?.length > 0) {
    const latestSem = [...semesterDoc.semesters].sort((a, b) => b.semester - a.semester)[0];
    semesterNumber = latestSem.semester;
    const bySemSubject = new Map();

    for (const monthData of latestSem.months || []) {
      for (const sub of monthData.subjects || []) {
        const key = sub.subjectName || sub.subjectCode || "Subject";
        const cur = bySemSubject.get(key) || {
          subjectName: key,
          subjectCode: sub.subjectCode || "",
          attended: 0,
          total: 0,
        };
        const a = Number(sub.attendedClasses) || 0;
        const t = Number(sub.totalClasses) || 0;
        cur.attended += a;
        cur.total += t;
        bySemSubject.set(key, cur);

        semAttended += a;
        semTotal += t;
      }
    }
    for (const item of bySemSubject.values()) {
      semSubjects.push({ source: `Semester ${semesterNumber}`, ...item });
    }
  }

  return {
    classOverall: overallTotal > 0 ? { attended: overallAttended, total: overallTotal } : null,
    classSubjects: subjects,
    semOverall: semTotal > 0 ? { attended: semAttended, total: semTotal, semester: semesterNumber } : null,
    semSubjects,
  };
}

export async function resolveAttendanceQuery(rawQuery, user) {
  const parsed = parseAttendanceQuery(rawQuery);
  const direct = buildDirectAttendanceResponse(parsed);
  if (direct) return direct;

  const targetPercent = parsed.targetPercent;
  const targetUser = await resolveTargetStudentUser(user, rawQuery);

  if (targetUser?._id && isDbConnected()) {
    const dbAtt = await fetchDbAttendanceData(targetUser._id);
    const lines = [];

    if (dbAtt.classOverall) {
      const calc = calculateAttendanceNeed(dbAtt.classOverall.attended, dbAtt.classOverall.total, targetPercent);
      lines.push(`Attendance Eligibility Report for ${targetUser.name || "Student"} (${targetPercent}% minimum):`);
      lines.push(formatAttendanceLine("Faculty Marked Class Attendance", calc));

      for (const subj of dbAtt.classSubjects) {
        const sCalc = calculateAttendanceNeed(subj.attended, subj.total, targetPercent);
        lines.push(`  ${formatAttendanceLine(subj.subjectName, sCalc)}`);
      }
    }

    if (dbAtt.semOverall) {
      const calc = calculateAttendanceNeed(dbAtt.semOverall.attended, dbAtt.semOverall.total, targetPercent);
      if (lines.length === 0) {
        lines.push(`Attendance Eligibility Report for ${targetUser.name || "Student"} (${targetPercent}% minimum):`);
      } else {
        lines.push("");
      }
      lines.push(formatAttendanceLine(`Semester ${dbAtt.semOverall.semester} Overall`, calc));

      for (const subj of dbAtt.semSubjects) {
        if (subj.total > 0) {
          const sCalc = calculateAttendanceNeed(subj.attended, subj.total, targetPercent);
          const title = subj.subjectCode ? `${subj.subjectCode} (${subj.subjectName})` : subj.subjectName;
          lines.push(`  ${formatAttendanceLine(title, sCalc)}`);
        }
      }
    }

    if (lines.length > 0) {
      return lines.join("\n");
    }
  }

  return (
    `Attendance Eligibility Guide (${targetPercent}% standard rule):\n` +
    `• Minimum Required: Most university exams require at least ${targetPercent}% attendance (some courses recommend 85%).\n` +
    `• No saved attendance records were found for your account yet, so I can calculate it instantly if you share your numbers!\n` +
    `• Example: Type "I attended 18 out of 30 classes, how many classes do I need for ${targetPercent}%?"`
  );
}

function buildIat2CalculationLines(iat1Score, maxPerTest = 50, customTargetPercent = null, customTargetAvgMarks = null) {
  const pctList = [...GRADE_MILESTONES];
  if (customTargetPercent && !pctList.some((m) => m.percent === customTargetPercent)) {
    pctList.unshift({ label: `Target (${customTargetPercent}%)`, percent: customTargetPercent });
  }

  const lines = [];
  if (customTargetAvgMarks !== null) {
    const needed = Math.max(0, 2 * customTargetAvgMarks - iat1Score);
    const status =
      needed > maxPerTest
        ? `Not reachable in IAT 2 alone (max ${maxPerTest})`
        : needed === 0
          ? "Already achieved!"
          : `Need ${formatMarkValue(needed)}/${maxPerTest} in IAT 2`;
    lines.push(`  - Target avg ${formatMarkValue(customTargetAvgMarks)}/${maxPerTest}: ${status}`);
  }

  for (const m of pctList) {
    const targetAvg = (m.percent / 100) * maxPerTest;
    const needed = Math.max(0, 2 * targetAvg - iat1Score);
    const status =
      needed > maxPerTest
        ? `Exceeds max (${formatMarkValue(needed)}/${maxPerTest})`
        : needed === 0
          ? "Already secured!"
          : `Need ${formatMarkValue(needed)}/${maxPerTest} in IAT 2`;
    lines.push(`  - ${m.label} avg (${formatMarkValue(targetAvg)}/${maxPerTest}): ${status}`);
  }
  return lines;
}

function buildExternalFromInternalLines(internalScore, internalMax, externalMax, customTargetPercent = null) {
  const totalMax = internalMax + externalMax;
  const pctList = [...GRADE_MILESTONES];
  if (customTargetPercent && !pctList.some((m) => m.percent === customTargetPercent)) {
    pctList.unshift({ label: `Target (${customTargetPercent}%)`, percent: customTargetPercent });
  }

  const minExtPass = Math.ceil(0.35 * externalMax);
  const lines = [];

  for (const m of pctList) {
    const targetTotal = (m.percent / 100) * totalMax;
    const rawNeeded = Math.max(0, targetTotal - internalScore);
    const effectiveNeed = m.percent === 40 ? Math.max(rawNeeded, minExtPass) : rawNeeded;
    if (effectiveNeed > externalMax) {
      lines.push(`  - ${m.label} (${formatMarkValue(targetTotal)}/${totalMax}): Not reachable (would require ${formatMarkValue(effectiveNeed)}/${externalMax})`);
    } else if (m.percent === 40 && rawNeeded < minExtPass) {
      lines.push(
        `  - ${m.label} (${formatMarkValue(targetTotal)}/${totalMax}): Need ${formatMarkValue(rawNeeded)}/${externalMax} aggregate (or ${minExtPass}/${externalMax} if 35% external minimum applies)`
      );
    } else {
      lines.push(`  - ${m.label} (${formatMarkValue(targetTotal)}/${totalMax}): Need ${formatMarkValue(rawNeeded)}/${externalMax} in External`);
    }
  }
  return lines;
}

function buildDirectMarksResponse(parsed) {
  const {
    scored,
    outOf,
    iat1Score,
    iat1Max,
    iat2Score,
    iat2Max,
    internalScore,
    internalMax,
    externalScore,
    externalScoreMax,
    externalMax,
    totalMax,
    targetPercent,
    explicitTargetMarks,
    mentionsIat,
    mentionsInternal,
    mentionsExternal,
  } = parsed;

  // Case 0A: Both IAT 1 & IAT 2 supplied -> calculate average and percentage
  if (iat1Score !== null && iat2Score !== null) {
    const maxPerTest = iat1Max || iat2Max || outOf || 50;
    const avg = (iat1Score + iat2Score) / 2;
    const pct = Number(((avg / maxPerTest) * 100).toFixed(2));
    return (
      `IAT Average Result (Max ${maxPerTest} each):\n` +
      `• IAT 1: ${formatMarkValue(iat1Score)}/${maxPerTest} | IAT 2: ${formatMarkValue(iat2Score)}/${maxPerTest}\n` +
      `• Average: ${formatMarkValue(avg)}/${maxPerTest} (${pct}%) — ${pct >= 40 ? "Pass-eligible internal average" : "Below 40%"}`
    );
  }

  // Case 0B: Both Internal & External supplied -> calculate total, grade tier, and pass status
  if (internalScore !== null && externalScore !== null) {
    const intMax = internalMax || (internalScore <= 20 ? 20 : internalScore <= 30 ? 30 : 50);
    const extMax = externalScoreMax || externalMax || Math.max(50, 100 - intMax);
    const effectiveTotal = intMax + extMax;
    const total = internalScore + externalScore;
    const pct = Number(((total / effectiveTotal) * 100).toFixed(2));
    const status = pct >= 75 ? "PASS — Distinction" : pct >= 60 ? "PASS — First Class" : pct >= 50 ? "PASS — Second Class" : pct >= 40 ? "PASS" : "FAIL (Below 40%)";
    return (
      `Combined Subject Result:\n` +
      `• Internal: ${formatMarkValue(internalScore)}/${intMax} + External: ${formatMarkValue(externalScore)}/${extMax} = ${formatMarkValue(total)}/${effectiveTotal} (${pct}%)\n` +
      `• Status: ${status}`
    );
  }

  if (scored === null) return null;

  // Case 1: IAT 1 -> IAT 2 calculation
  if (mentionsIat && !mentionsExternal) {
    const maxPerTest = outOf || 50;
    const lines = [
      `IAT Marks Target Calculator (IAT 1: ${formatMarkValue(scored)}/${maxPerTest}):`,
      ...buildIat2CalculationLines(scored, maxPerTest, targetPercent, explicitTargetMarks),
    ];
    return lines.join("\n");
  }

  // Case 2: Internal + External -> Total out of 100 (or custom total)
  if (mentionsInternal || mentionsExternal) {
    let intMax = outOf;
    let extMax = externalMax;

    if (!intMax) {
      if (totalMax && extMax) intMax = totalMax - extMax;
      else if (scored <= 20) intMax = 20;
      else if (scored <= 30) intMax = 30;
      else intMax = 50;
    }

    if (!extMax) {
      extMax = totalMax && totalMax > intMax ? totalMax - intMax : Math.max(50, 100 - intMax);
    }

    const effectiveTotal = intMax + extMax;
    const lines = [
      `Subject Marks Calculator (Internal: ${formatMarkValue(scored)}/${intMax}, External Max: ${extMax}, Total: ${effectiveTotal}):`,
      ...buildExternalFromInternalLines(scored, intMax, extMax, targetPercent),
    ];
    return lines.join("\n");
  }

  // Case 3: General score "X out of Y"
  const maxMarks = outOf || 100;
  const currentPct = Number(((scored / maxMarks) * 100).toFixed(2));
  const pctList = [...GRADE_MILESTONES];
  if (targetPercent && !pctList.some((m) => m.percent === targetPercent)) {
    pctList.unshift({ label: `Target (${targetPercent}%)`, percent: targetPercent });
  }

  const lines = [
    `Subject Score Breakdown (${formatMarkValue(scored)}/${maxMarks} = ${currentPct}%):`,
  ];

  if (explicitTargetMarks !== null) {
    const diff = Math.max(0, explicitTargetMarks - scored);
    lines.push(
      diff === 0
        ? `• Target ${formatMarkValue(explicitTargetMarks)}/${maxMarks}: Already achieved!`
        : `• Target ${formatMarkValue(explicitTargetMarks)}/${maxMarks}: Need ${formatMarkValue(diff)} more mark(s).`
    );
  }

  for (const m of pctList) {
    const targetVal = (m.percent / 100) * maxMarks;
    const diff = targetVal - scored;
    if (diff <= 0) {
      lines.push(`• ${m.label} (${formatMarkValue(targetVal)}): Already achieved!`);
    } else {
      lines.push(`• ${m.label} (${formatMarkValue(targetVal)}): Need ${formatMarkValue(diff)} more mark(s).`);
    }
  }
  return lines.join("\n");
}

function matchesRequestedSubject(subject, rawQuery) {
  const q = String(rawQuery || "").toLowerCase();
  const code = String(subject.subjectCode || "").toLowerCase();
  const name = String(subject.subjectName || "").toLowerCase();
  if (code && code.length >= 3 && q.includes(code)) return true;
  const words = name.split(/\s+/).filter((w) => w.length > 3);
  return words.some((w) => q.includes(w));
}

async function fetchDbMarksSummary(userId, rawQuery, targetPercent) {
  const [iatDoc, externalDoc] = await Promise.all([
    Iat.findOne({ userId }).lean(),
    External.findOne({ userId }).lean(),
  ]);

  const sections = [];

  if (externalDoc?.semesters?.length > 0) {
    const latestSem = [...externalDoc.semesters].sort((a, b) => b.semester - a.semester)[0];
    let subjects = latestSem.subjects || [];
    const filtered = subjects.filter((s) => matchesRequestedSubject(s, rawQuery));
    if (filtered.length > 0) subjects = filtered;

    if (subjects.length > 0) {
      const extLines = [`External / Semester ${latestSem.semester} Marks Summary:`];
      for (const s of subjects) {
        const intM = toFiniteNumber(s.internalMarks);
        const extM = toFiniteNumber(s.externalMarks);
        const tot = toFiniteNumber(s.total);
        const title = `${s.subjectCode ? `${s.subjectCode} ` : ""}${s.subjectName}`;

        if (intM !== null && extM === null) {
          const calcLines = buildExternalFromInternalLines(intM, 30, 70, targetPercent);
          extLines.push(`• ${title}: Internal ${formatMarkValue(intM)} (External pending)`);
          extLines.push(...calcLines);
        } else if (tot !== null) {
          const passDeficit = Math.max(0, 40 - tot);
          const statusNote =
            s.result === "FAIL" || tot < 40
              ? `Need ${formatMarkValue(passDeficit)} more mark(s) to reach 40/100 Pass.`
              : `PASS (60% First Class target: ${tot >= 60 ? "Achieved" : `need ${formatMarkValue(60 - tot)} more`}, 75% Distinction: ${tot >= 75 ? "Achieved" : `need ${formatMarkValue(75 - tot)} more`}).`;
          extLines.push(
            `• ${title}: Internal ${formatMarkValue(intM ?? 0)} + External ${formatMarkValue(extM ?? 0)} = ${formatMarkValue(tot)}/100 [${s.result || (tot >= 40 ? "PASS" : "FAIL")}] — ${statusNote}`
          );
        }
      }
      sections.push(extLines.join("\n"));
    }
  }

  if (iatDoc?.semesters?.length > 0) {
    const latestSem = [...iatDoc.semesters].sort((a, b) => b.semester - a.semester)[0];
    let subjects = latestSem.subjects || [];
    const filtered = subjects.filter((s) => matchesRequestedSubject(s, rawQuery));
    if (filtered.length > 0) subjects = filtered;

    if (subjects.length > 0) {
      const iatLines = [`Internal (IAT) Semester ${latestSem.semester} Marks & Targets (Out of 50):`];
      for (const s of subjects) {
        const m1 = toFiniteNumber(s.iat1);
        const m2 = toFiniteNumber(s.iat2);
        const avgStored = toFiniteNumber(s.avg);
        const title = `${s.subjectCode ? `${s.subjectCode} ` : ""}${s.subjectName}`;

        if (m1 !== null && m2 === null) {
          iatLines.push(`• ${title}: IAT 1 = ${formatMarkValue(m1)}/50 (IAT 2 pending)`);
          iatLines.push(...buildIat2CalculationLines(m1, 50, targetPercent));
        } else {
          const avg = avgStored !== null ? avgStored : m1 !== null && m2 !== null ? (m1 + m2) / 2 : m1 ?? m2;
          if (avg !== null) {
            const pct = Number(((avg / 50) * 100).toFixed(2));
            const neededIn50Ext = Math.max(0, 40 - avg);
            iatLines.push(
              `• ${title}: IAT 1 = ${m1 ?? "-"}, IAT 2 = ${m2 ?? "-"}, Avg = ${formatMarkValue(avg)}/50 (${pct}%) — External marks needed (out of 50 for 40% pass / 60% / 75% total): ${formatMarkValue(neededIn50Ext)} / ${formatMarkValue(Math.max(0, 60 - avg))} / ${formatMarkValue(Math.max(0, 75 - avg))}.`
            );
          }
        }
      }
      sections.push(iatLines.join("\n"));
    }
  }

  return sections.length > 0 ? sections.join("\n\n") : null;
}

export async function resolveMarksQuery(rawQuery, user) {
  const parsed = parseMarksQuery(rawQuery);
  const direct = buildDirectMarksResponse(parsed);
  if (direct) return direct;

  const targetUser = await resolveTargetStudentUser(user, rawQuery);
  if (targetUser?._id && isDbConnected()) {
    const dbSummary = await fetchDbMarksSummary(targetUser._id, rawQuery, parsed.targetPercent);
    if (dbSummary) return dbSummary;
  }

  return (
    "Subject Marks & Passing Score Calculator:\n" +
    "No saved subject marks were found for your account yet, so share your marks right here and I'll calculate everything instantly!\n" +
    "Examples you can try:\n" +
    '• "I scored 18 out of 50 in IAT 1, how much do I need in IAT 2 for 60%?"\n' +
    '• "My internal marks is 18 out of 30, how much do I need in external to pass?"\n' +
    '• "I got 32 out of 100 marks, how much more to pass?"'
  );
}
