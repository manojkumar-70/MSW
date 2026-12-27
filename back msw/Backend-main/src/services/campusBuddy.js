import { noticeAudience, applicationStatus } from "../utils/catalog.js";
/* eslint-disable node/file-extension-in-import */
import mongoose from "mongoose";
import logger from "../utils/logger.js";
import geminiService from "./geminiApi.js";
import { getActiveLlmProvider, queryOpenLlm } from "./llmProvider.js";
import Notice from "../models/Notice.js";
import Scholarship from "../models/Scholarship.js";
import Book from "../models/Book.js";
import Fee from "../models/Fee.js";
import Mentorship from "../models/Mentorship.js";
import Meeting from "../models/Meeting.js";
import User from "../models/User.js";
import {
  isAttendanceCalculationQuery,
  isMarksCalculationQuery,
  resolveAttendanceQuery,
  resolveMarksQuery,
} from "./academicCalculator.js";

const GREETING_RESPONSES = {
  hi: "Hello! Welcome to MSW Assistant. Ask me anything about SEVA MSW College, notices, scholarships, library books, attendance, fees, MSW subjects, or general questions!",
  hello: "Hi there! I'm your MSW Assistant. How can I help you today?",
  hey: "Hey! How can I assist you today?",
  "good morning": "Good morning! How can I help you today?",
  "good afternoon": "Good afternoon! How can I assist you?",
  "good evening": "Good evening! What would you like to check or learn?",
  "how are you": "I'm doing great and ready to help! Ask me about notices, scholarships, library books, fees, MSW studies, or any topic.",
  thanks: "You're welcome! Let me know if you need anything else.",
  "thank you": "You're welcome! Happy to help anytime.",
  bye: "Goodbye! Have a great day ahead.",
};

const PORTAL_FAQS = [
  {
    pattern: /\b(who (are|r) you|your name|what is msw assistant|what can you do|capabilities)\b/i,
    answer:
      "I'm MSW Assistant for SEVA Master of Social Work College, Raichur. I can calculate your attendance eligibility & classes needed, calculate required subject marks (IAT / Internal / External), fetch live Notices, Scholarships, Library Books, and Fee status, answer MSW subject questions, solve math, and look up general knowledge topics!",
  },
  {
    pattern: /\b(developer|developers|who made|who built|who created|author|team|sunil|manoj|manojkumar|sushant)\b/i,
    answer:
      "The MSW Portal and MSW Assistant were built for SEVA Master of Social Work College, Raichur by Sunil Kumar (1CR24IS171), Manojkumar (1CR24IS190), and Sushant (1CR24IS172). You can also view team info on the 'Developers' page.",
  },
  {
    pattern: /\b(attendance|present|absent|mark attendance|take attendance)\b/i,
    answer:
      "Faculty can mark one-click Present (P) / Absent (A) attendance by Date, Time Slot, Class, and Section under 'Take Attendance'. Students can check their marked attendance records anytime under 'Attendance' in the sidebar.",
  },
  {
    pattern: /\b(grievance|complaint|complain|helpdesk|support)\b/i,
    answer:
      "You can submit campus grievances and track their resolution status (Open / Resolved) under 'Grievance' in the sidebar, or contact Admin support at manojkumar.yeli@gmail.com or sevamsw@gmail.com.",
  },
  {
    pattern: /\b(location|address|where is seva|where is college|seva msw|raichur university|college info|contact number|phone|email|office timing|timings|hours)\b/i,
    answer:
      "SEVA Master of Social Work College (Affiliated to Raichur University, Raichur) is located at Veerashaiva Samaja Building, 2nd Floor, Lingsugur Road, Raichur - 584101. Contact: +91 9448815926 | Email: sevamsw@gmail.com | Campus & Library hours: 9:00 AM – 5:00 PM (Monday to Saturday).",
  },
  {
    pattern: /\b(internal|external|exam|exams|examination|scorecard|marks|result|results|po attainment|timetable)\b/i,
    answer:
      "For Internal (IA) & External (Raichur University semester) examination schedules and circulars, open 'Notices' in the sidebar. Students can view their scores in 'Scorecard' and 'Academic', while faculty can manage marks via Upload/Scorecard views.",
  },
  {
    pattern: /\b(mentor|mentee|mentorship|ptm|meeting|meetings|hod|faculty|department|course|specialization|specializations)\b/i,
    answer:
      "SEVA MSW College offers the Master of Social Work (MSW) postgraduate program affiliated to Raichur University, with key tracks in Community Development, Medical & Psychiatric Social Work, and Human Resource Management. Check 'Faculty', 'Mentor Allocation', 'Mentor-Mentee', or 'PTM' in the sidebar for faculty & mentoring tools.",
  },
  {
    pattern: /\b(placement|placements|internship|internships|career review|project|projects|mooc|hobby|hobbies)\b/i,
    answer:
      "Students can manage Internships, Placements, Mini Projects, MOOCs, Career Reviews, and Activities inside the Student Dashboard sections in the sidebar.",
  },
  {
    pattern: /\b(report|reports|excel|export|upload history)\b/i,
    answer:
      "Admins and HODs can view and export Notices, Scholarships, and Library data to Excel (.xlsx) from the 'Reports' page, and audit bulk data imports under 'Upload History'.",
  },
  {
    pattern: /\b(login|sign in|signup|password|forgot password|reset password|theme|dark mode|light mode|setting|settings)\b/i,
    answer:
      "Sign in with your registered institutional email and password. If you forgot your password, use 'Forgot Password?' on the Login page. You can update your theme (Light/Dark) and preferences under 'Settings' in the sidebar.",
  },
];

const LETTER_TEMPLATES = [
  {
    pattern: /\b(leave letter|leave application|sick leave|medical leave|permission letter|absence letter|half day leave)\b/i,
    answer:
      "Leave Application Template (edit brackets before sending):\n\n" +
      "To,\nThe Head of Department / Principal,\nSEVA Master of Social Work College, Raichur\n\n" +
      "Subject: Request for [Sick / Personal / Fieldwork] Leave on [Date(s)]\n\n" +
      "Respected Sir/Madam,\n" +
      "I am [Your Name] (USN: [Your USN]), studying in [Semester/Section] MSW. Kindly grant me leave on [Date(s)] due to [reason]. I assure you I will cover missed classes and fieldwork hours.\n\n" +
      "Thanking you.\nSincerely,\n[Your Name] | [USN]",
  },
];

const MSW_TOPICS = [
  {
    pattern: /\b(career|careers|jobs?|scope|salary|opportunities|future)\b.*\b(msw|social work)\b|\bafter msw\b/i,
    answer:
      "Career Opportunities after MSW (Master of Social Work):\n" +
      "1. Healthcare & Mental Health: Medical Social Worker, Psychiatric Social Worker (Hospitals, NIMHANS, Rehab Centers)\n" +
      "2. NGOs & Development Sector: Project Coordinator, CSR Executive, Community Development Officer, Advocacy Lead\n" +
      "3. Corporate & Industry: HR Executive, Employee Welfare Officer, Industrial Relations, CSR Manager\n" +
      "4. Government & International Agencies: CDPO / ICDS, Child Protection Officer, Probation Officer, UNICEF / WHO / UNDP\n" +
      "5. Academics & Research: UGC-NET, Research Associate, Lecturer / Ph.D. in Social Work.",
  },
  {
    pattern: /\b(viva|oral exam|project defense|viva tips|viva questions?)\b/i,
    answer:
      "Viva Preparation Guide (MSW Fieldwork & Portal Project):\n" +
      "• MSW Fieldwork Viva: Clearly explain your agency profile, target beneficiaries, social work methods applied (Casework, Group Work, Community Organization), ethical principles (Biestek), and measurable outcomes.\n" +
      "• MSW Portal Mini-Project Viva: Highlight the React + Material-UI frontend, Node.js/Express + MongoDB Atlas backend, JWT Role-Based Access (Admin/HOD/Faculty/Student), Class Attendance (P/A), Scorecard, Library QR/ISBN Scanner, Fees, Notices, Scholarships, and MSW Assistant calculators.\n" +
      "• Tip: Keep answers structured (Problem → Action/Method → Outcome).",
  },
  {
    pattern: /\b(fieldwork report|recording|process recording|summary recording|case record)\b/i,
    answer:
      "MSW Fieldwork Recording Format:\n" +
      "1. Agency & Visit Details (Date, Duration, Setting)\n" +
      "2. Objectives of the Visit\n" +
      "3. Work Done / Observations (Chronological activities or Process Recording verbatim)\n" +
      "4. Social Work Methods, Skills & Principles Applied\n" +
      "5. Reflections, Challenges Faced & Plan for Next Visit.",
  },
  {
    pattern: /\b(what is msw|master of social work|about msw|social work definition|what is social work)\b/i,
    answer:
      "Master of Social Work (MSW) is a two-year postgraduate professional degree focused on empowering individuals, families, groups, and communities to enhance social well-being and resolve social problems. It combines theoretical coursework with supervised concurrent fieldwork, rural camps, and block placements.",
  },
  {
    pattern: /\b(methods of social work|six methods|primary methods|secondary methods)\b/i,
    answer:
      "The six classic methods of social work are divided into Primary (Direct) Methods — Social Casework, Social Group Work, and Community Organization — and Secondary (Auxiliary) Methods — Social Welfare Administration, Social Work Research, and Social Action.",
  },
  {
    pattern: /\b(casework|case work|4 ?p'?s|perlman)\b/i,
    answer:
      "Social Casework is a primary method of social work focused on helping individuals cope effectively with personal, family, or environmental problems through a one-to-one therapeutic and supportive relationship. Helen Harris Perlman described its core elements as the 4 Ps: Person, Problem, Place, and Process.",
  },
  {
    pattern: /\b(group work|social group work)\b/i,
    answer:
      "Social Group Work is a primary method of social work that uses purposeful group experiences to help members develop social functioning, leadership, mutual aid, and coping skills under a social worker's guidance.",
  },
  {
    pattern: /\b(community organization|community development)\b/i,
    answer:
      "Community Organization is a macro social work method in which communities identify shared needs, mobilize internal and external resources, build collective leadership, and take collaborative action to solve social and civic problems.",
  },
  {
    pattern: /\b(field ?work|concurrent field ?work|block placement|rural camp|study tour)\b/i,
    answer:
      "Fieldwork is the signature pedagogy of the MSW program, bridging classroom theory and practice. Students complete weekly Concurrent Fieldwork in NGOs/hospitals/schools/industries, a Rural Camp for community immersion, and a final Block Placement before graduation.",
  },
  {
    pattern: /\b(social action|social welfare administration|social policy|social legislation)\b/i,
    answer:
      "Social Welfare Administration translates social policy into effective agency programs through planning, staffing, budgeting, and evaluation, whereas Social Action mobilizes collective advocacy and peaceful pressure to challenge unjust structures and bring policy or legislative reform.",
  },
  {
    pattern: /\b(social work research|research methods|hypothesis|sampling)\b/i,
    answer:
      "Social Work Research applies scientific qualitative and quantitative inquiry to assess community needs, study social issues, and evaluate intervention outcomes so social work practice remains evidence-based.",
  },
  {
    pattern: /\b(principles of social work|biestek|code of ethics|ethics of social work|values of social work)\b/i,
    answer:
      "Core social work values include service, social justice, dignity and worth of the person, integrity, competence, and human relationships. Biestek's classic casework principles are Individualization, Purposeful Expression of Feelings, Controlled Emotional Involvement, Acceptance, Non-judgmental Attitude, Client Self-Determination, and Confidentiality.",
  },
  {
    pattern: /\b(medical social work|psychiatric social work|counselling|counseling)\b/i,
    answer:
      "Medical and Psychiatric Social Work specializes in healthcare and mental health settings, supporting patients and families through psychosocial assessment, crisis counseling, rehabilitation planning, community mental health awareness, and linkage to welfare schemes.",
  },
  {
    pattern: /\b(human resource|hrm|industrial social work|labour welfare|labor welfare)\b/i,
    answer:
      "HRM & Industrial Social Work focuses on employee welfare, workplace counseling, grievance redressal, industrial relations, labour laws, occupational safety, and Corporate Social Responsibility (CSR) within organizations.",
  },
];

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "in", "on", "at", "for", "of",
  "to", "and", "or", "with", "do", "does", "you", "have", "any", "show", "me",
  "list", "find", "available", "about", "book", "books", "library", "please",
]);

function stripHtmlAndCollapse(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Safe recursive-descent arithmetic evaluator supporting +, -, *, /, %, parentheses, decimals.
 */
function tryEvaluateMath(rawQuery) {
  const pctOfMatch = rawQuery.match(
    /^\s*(?:what is|whats|what's|calculate|compute|find)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(\d+(?:\.\d+)?)\b/i
  );
  if (pctOfMatch) {
    const pct = Number(pctOfMatch[1]);
    const base = Number(pctOfMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const value = (pct / 100) * base;
      const rounded = Number.isInteger(value) ? value : Number(value.toFixed(6));
      return `${pct}% of ${base} = ${rounded}`;
    }
  }

  let expr = rawQuery
    .toLowerCase()
    .replace(/^(what is|whats|what's|calculate|compute|solve|evaluate|find)\s+/i, "")
    .replace(/[?=]+$/g, "")
    .trim();

  // Avoid treating plain dates (e.g. 2026-12-11) or single numbers as math expressions
  if (!expr || /^\d{4}-\d{1,2}-\d{1,2}$/.test(expr)) {
    return null;
  }
  if (!/^[0-9+\-*/%().\s]+$/.test(expr) || !/[+\-*/%]/.test(expr) || !/\d/.test(expr)) {
    return null;
  }

  let pos = 0;
  const peek = () => expr[pos];
  const skipWs = () => {
    while (pos < expr.length && /\s/.test(expr[pos])) pos += 1;
  };

  function parseExpression() {
    let value = parseTerm();
    skipWs();
    while (peek() === "+" || peek() === "-") {
      const op = expr[pos++];
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
      skipWs();
    }
    return value;
  }

  function parseTerm() {
    let value = parseFactor();
    skipWs();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = expr[pos++];
      const right = parseFactor();
      if ((op === "/" || op === "%") && right === 0) {
        throw new Error("Division by zero");
      }
      if (op === "*") value *= right;
      else if (op === "/") value /= right;
      else value %= right;
      skipWs();
    }
    return value;
  }

  function parseFactor() {
    skipWs();
    if (peek() === "+" || peek() === "-") {
      const sign = expr[pos++] === "-" ? -1 : 1;
      return sign * parseFactor();
    }
    if (peek() === "(") {
      pos += 1;
      const inner = parseExpression();
      skipWs();
      if (expr[pos] !== ")") throw new Error("Mismatched parenthesis");
      pos += 1;
      return inner;
    }
    const start = pos;
    while (pos < expr.length && /[0-9.]/.test(expr[pos])) pos += 1;
    if (start === pos) throw new Error("Unexpected token");
    const num = Number(expr.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Invalid number");
    return num;
  }

  try {
    const result = parseExpression();
    skipWs();
    if (pos !== expr.length || !Number.isFinite(result)) {
      return null;
    }
    const rounded = Number.isInteger(result) ? result : Number(result.toFixed(6));
    return `${expr} = ${rounded}`;
  } catch (err) {
    if (err.message === "Division by zero") {
      return "Cannot divide by zero.";
    }
    return null;
  }
}

function isGenerativeWritingPrompt(rawQuery) {
  return /^\s*(write|draft|compose|create|generate|prepare|tips\s+for|suggest|how\s+to\s+prepare)\b/i.test(
    rawQuery
  );
}

async function fetchGeneralKnowledgeAnswer(rawQuery, { preferAlternate = false } = {}) {
  if (isGenerativeWritingPrompt(rawQuery)) {
    return null;
  }

  let searchQuery = rawQuery
    .replace(
      /^(who is|who was|who are|what is|what was|what are|what does|where is|when was|when did|why is|why are|how does|how do|meaning of|difference between|explain|define|tell me about|give me info on|about)\s+/i,
      ""
    )
    .replace(/[?!.]+$/g, "")
    .trim();

  // Expand MSW to avoid Wikipedia/DDG resolving to Microsoft Windows / unrelated software
  searchQuery = searchQuery.replace(/\bmsw\b/gi, "Master of Social Work");

  const effectiveQuery = searchQuery || rawQuery.trim();
  if (!effectiveQuery || effectiveQuery.length < 2) {
    return null;
  }

  const headers = { "User-Agent": "MSW-Assistant/1.0 (https://msw-frontend-five.vercel.app)" };

  const ddgPromise = (async () => {
    try {
      const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(effectiveQuery)}&format=json&no_html=1&skip_disambig=1`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500), headers });
      if (!res.ok) return null;
      const data = await res.json();
      const text = stripHtmlAndCollapse(data?.AbstractText || data?.Answer || data?.Definition);
      if (!text) return null;
      const heading = stripHtmlAndCollapse(data?.Heading);
      return heading && !text.toLowerCase().startsWith(heading.toLowerCase())
        ? `${heading}: ${text}`
        : text;
    } catch {
      return null;
    }
  })();

  const wikiPromise = (async () => {
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(effectiveQuery)}&format=json&srlimit=1`;
      const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(3500), headers });
      if (!searchRes.ok) return null;
      const searchData = await searchRes.json();
      const topHit = searchData?.query?.search?.[0];
      if (!topHit?.title) return null;

      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topHit.title.replace(/\s+/g, "_"))}`;
      const summaryRes = await fetch(summaryUrl, { signal: AbortSignal.timeout(3500), headers });
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        const extract = stripHtmlAndCollapse(summaryData?.extract);
        if (extract && summaryData?.type !== "disambiguation") {
          return extract;
        }
      }

      const snippet = stripHtmlAndCollapse(topHit.snippet);
      return snippet ? `${topHit.title}: ${snippet}...` : null;
    } catch {
      return null;
    }
  })();

  const [ddgAnswer, wikiAnswer] = await Promise.all([ddgPromise, wikiPromise]);
  if (preferAlternate) {
    if (wikiAnswer) return wikiAnswer;
    if (ddgAnswer) return ddgAnswer;
  } else {
    if (ddgAnswer) return ddgAnswer;
    if (wikiAnswer) return wikiAnswer;
  }
  return null;
}

function suggestFollowUps(rawQuery, source) {
  const lower = String(rawQuery || "").toLowerCase();
  let pool;

  if (source === "calculator" && /\b(attend|class|leave)\b/i.test(lower)) {
    pool = [
      "I attended 18 out of 30 classes",
      "How many classes can I miss if 20/25?",
      "Calculate my subject marks",
    ];
  } else if (source === "calculator") {
    pool = [
      "I scored 18 out of 50 in IAT 1 for 60%",
      "Internal 20 out of 30, how much needed in external to pass?",
      "Calculate my attendance eligibility",
    ];
  } else if (source === "database" || /\b(notice|scholarship|library|book|fee)\b/i.test(lower)) {
    pool = ["Latest notices", "What scholarships are open?", "Fees and fines"];
  } else if (source === "msw-curriculum" || source === "template" || /\b(msw|social|viva|leave|career)\b/i.test(lower)) {
    pool = ["What are the methods of social work?", "Career options after MSW", "Tips for viva preparation"];
  } else {
    pool = ["Summarize my conversation", "What are the methods of social work?", "Calculate my attendance eligibility"];
  }

  return pool.filter((item) => item.toLowerCase() !== lower).slice(0, 3);
}

class CampusBuddy {
  constructor() {
    this.conversations = {};
  }

  isDbConnected() {
    return mongoose.connection?.readyState === 1;
  }

  matchGreeting(query) {
    const cleaned = query.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned) return null;
    if (GREETING_RESPONSES[cleaned]) {
      return GREETING_RESPONSES[cleaned];
    }
    const shortMatch = Object.keys(GREETING_RESPONSES).find(
      (key) => cleaned.startsWith(`${key} `) && cleaned.split(" ").length <= 3
    );
    return shortMatch ? GREETING_RESPONSES[shortMatch] : null;
  }

  addToConversation(threadId = "default", query, response) {
    if (!this.conversations[threadId]) {
      this.conversations[threadId] = [];
    }
    this.conversations[threadId].push({
      query,
      response,
      timestamp: new Date().toISOString(),
    });
    if (this.conversations[threadId].length > 10) {
      this.conversations[threadId].shift();
    }
  }

  getConversation(threadId = "default") {
    return this.conversations[threadId] || [];
  }

  clearConversation(threadId = "default") {
    this.conversations[threadId] = [];
    geminiService.clearConversation(threadId);
    return { message: "Conversation history cleared" };
  }

  async resolveDatabaseIntents(rawQuery, lower, user = null) {
    if (/\b(notices?|circulars?|announcements?)\b/i.test(lower)) {
      if (!this.isDbConnected()) {
        return "You can view the latest Notices & Circulars in the 'Notices' section from the sidebar.";
      }
      const notices = await Notice.find(noticeAudience(user)).sort({ isPinned: -1, createdAt: -1 }).limit(5).lean();
      if (!notices.length) {
        return "There are no notices posted right now. Check the Notices section in the sidebar for updates.";
      }
      const list = notices
        .map((n, i) => `${i + 1}. [${n.category}] ${n.title} — ${n.description}`)
        .join("\n");
      return `Here are the latest Notices & Circulars:\n${list}`;
    }

    if (/\b(scholarships?|grants?|fellowships?|stipends?)\b/i.test(lower)) {
      if (!this.isDbConnected()) {
        return "Visit the 'Scholarships' section in the sidebar to see open scholarships, eligibility, amounts, and deadlines.";
      }
      const scholarships = await Scholarship.find().sort({ deadline: 1 }).limit(5).lean();
      if (!scholarships.length) {
        return "No scholarships are currently listed. Visit the Scholarships page in the sidebar for upcoming updates.";
      }
      const list = scholarships
        .map(
          (s, i) =>
            `${i + 1}. ${s.name} (${s.provider}) — ${s.amount} | Status: ${applicationStatus(s)} | Deadline: ${new Date(s.deadline).toLocaleDateString()}`
        )
        .join("\n");
      return `Scholarships:\n${list}`;
    }

    if (/\b(library|books?|isbn)\b/i.test(lower)) {
      const timingPrefix = /\b(timing|timings|hours|open|close|schedule)\b/i.test(lower)
        ? "Library Timings: 9:00 AM to 5:00 PM (Monday to Saturday).\n\n"
        : "";
      if (!this.isDbConnected()) {
        return `${timingPrefix}You can browse the Library Catalog and scan book ISBN/QR codes inside the 'Library' section from the sidebar.`;
      }

      const keywords = rawQuery
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

      let books = [];
      if (keywords.length > 0) {
        const pattern = new RegExp(keywords.join("|"), "i");
        books = await Book.find({
          $or: [{ title: pattern }, { author: pattern }, { category: pattern }, { isbn: pattern }],
        })
          .limit(6)
          .lean();
      }
      if (!books.length) {
        books = await Book.find().sort({ createdAt: -1 }).limit(6).lean();
      }
      if (!books.length) {
        return `${timingPrefix}No books are currently in the library catalog. Open Library in the sidebar to add, search, or scan books.`;
      }
      const list = books
        .map(
          (b, i) =>
            `${i + 1}. "${b.title}" by ${b.author} (${b.category || "Social Work"}) — ${b.availableCopies}/${b.totalCopies} available`
        )
        .join("\n");
      return `${timingPrefix}Library Catalog Highlights:\n${list}\n\nYou can also search or scan ISBN/QR codes in the Library page.`;
    }

    if (/\b(fees?|fines?|penalt(?:y|ies)|tuition|receipt)\b/i.test(lower)) {
      if (this.isDbConnected()) {
        if (user?.email) {
          const userFees = await Fee.find({ studentEmail: user.email.toLowerCase() })
            .sort({ dueDate: 1 })
            .lean();
          if (userFees.length > 0) {
            const pending = userFees.filter((f) => f.status === "Pending");
            const paid = userFees.filter((f) => f.status === "Paid");
            const lines = userFees.slice(0, 6).map(
              (f, i) =>
                `${i + 1}. ${f.title} (${f.category}) — Rs. ${f.amount} | ${f.status} | Due: ${new Date(f.dueDate).toLocaleDateString()}`
            );
            return (
              `Fee Summary for ${user.name || user.email} (${pending.length} pending, ${paid.length} paid):\n` +
              `${lines.join("\n")}\n\nOpen 'Fees' in the sidebar to view tabs or complete payment for an instant Receipt ID.`
            );
          }
        }
        const [pendingCount, paidCount] = await Promise.all([
          Fee.countDocuments({ status: "Pending" }),
          Fee.countDocuments({ status: "Paid" }),
        ]);
        return `Currently tracked in portal: ${pendingCount} pending fee record(s) and ${paidCount} paid record(s).\nOpen 'Fees' in the sidebar to view Academic Fees, Exam Fees, and Library Fines, and pay to generate an instant Receipt ID.`;
      }
      return "Open 'Fees' in the sidebar to view Academic Fees, Exam Fees, and Library Fines, and pay to generate an instant Receipt ID.";
    }

    if (/\b(my mentor|who is my mentor|my mentees|assigned mentor|mentorship)\b/i.test(lower)) {
      if (!user?._id) {
        return "Please sign in with your institutional account so I can look up your assigned Faculty Mentor or Mentees. Once logged in, you can also view mentors under 'Mentor Allocation' in the sidebar.";
      }
      if (this.isDbConnected()) {
        const asMentee = await Mentorship.find({ menteeId: user._id }).lean();
        if (asMentee.length > 0) {
          const mentors = await User.find({ _id: { $in: asMentee.map((m) => m.mentorId) } })
            .select("name email department phone")
            .lean();
          if (mentors.length > 0) {
            const list = mentors
              .map((m, i) => `${i + 1}. ${m.name} (${m.department || "MSW"}) — ${m.email}${m.phone ? ` | ${m.phone}` : ""}`)
              .join("\n");
            return `Your Assigned Faculty Mentor:\n${list}`;
          }
        }
        const asMentor = await Mentorship.find({ mentorId: user._id }).lean();
        if (asMentor.length > 0) {
          const mentees = await User.find({ _id: { $in: asMentor.map((m) => m.menteeId) } })
            .select("name email usn sem section")
            .lean();
          if (mentees.length > 0) {
            const list = mentees
              .slice(0, 8)
              .map((s, i) => `${i + 1}. ${s.name}${s.usn ? ` (${s.usn})` : ""} — ${s.email}`)
              .join("\n");
            return `Your Assigned Mentees (${mentees.length}):\n${list}`;
          }
        }
        return "No mentor or mentee allocation is linked to your account yet. Check 'Mentor Allocation' or contact your HOD.";
      }
    }

    if (/\b(my meetings?|upcoming meetings?|scheduled meetings?|next meeting)\b/i.test(lower)) {
      if (!user?._id) {
        return "Please sign in to view your upcoming meetings, or open 'Meetings' / 'PTM' in the sidebar.";
      }
      if (this.isDbConnected()) {
        const meetings = await Meeting.find({ recipients: user._id }).sort({ start: 1 }).limit(5).lean();
        if (meetings.length > 0) {
          const list = meetings
            .map((m, i) => `${i + 1}. ${m.title} (${m.type}) — ${m.start} to ${m.end} @ ${m.location}`)
            .join("\n");
          return `Your Scheduled Meetings:\n${list}`;
        }
        return "You have no meetings scheduled right now. Check the 'Meetings' calendar in the sidebar for updates.";
      }
    }

    return null;
  }

  async buildSmartResponseWithMeta(query, context = {}, threadId = "default") {
    const rawQuery = String(query || "").trim();
    const lower = rawQuery.toLowerCase();

    if (/\b(summarize|summary|recap)\b/i.test(lower) && /\b(chat|conversation|history|discussion|messages)\b/i.test(lower)) {
      return { output: await this.generateThreadSummary(threadId), source: "summary" };
    }

    const letterMatch = LETTER_TEMPLATES.find((item) => item.pattern.test(lower));
    if (letterMatch) return { output: letterMatch.answer, source: "template" };

    const wantsAttendance = isAttendanceCalculationQuery(rawQuery);
    const wantsMarks = isMarksCalculationQuery(rawQuery);
    if (wantsAttendance || wantsMarks) {
      const calcResults = await Promise.all([
        wantsMarks ? resolveMarksQuery(rawQuery, context.user) : null,
        wantsAttendance ? resolveAttendanceQuery(rawQuery, context.user) : null,
      ]);
      const combined = calcResults.filter(Boolean).join("\n\n");
      if (combined) return { output: combined, source: "calculator" };
    }

    const dbAnswer = await this.resolveDatabaseIntents(rawQuery, lower, context.user);
    if (dbAnswer) return { output: dbAnswer, source: "database" };

    const mswMatch = MSW_TOPICS.find((item) => item.pattern.test(lower));
    if (mswMatch) return { output: mswMatch.answer, source: "msw-curriculum" };

    const faqMatch = PORTAL_FAQS.find((item) => item.pattern.test(lower));
    if (faqMatch) return { output: faqMatch.answer, source: "portal-faq" };

    const mathAnswer = tryEvaluateMath(rawQuery);
    if (mathAnswer) return { output: mathAnswer, source: "calculator" };

    return null;
  }

  async buildSmartResponse(query, context = {}, threadId = "default") {
    const res = await this.buildSmartResponseWithMeta(query, context, threadId);
    return res ? res.output : null;
  }

  getDefaultHelpMessage() {
    return (
      "I'm MSW Assistant for SEVA Master of Social Work College, Raichur! I didn't find an exact match for that phrasing, so try asking clearly — here's what I can answer:\n" +
      "• Calculators: 'my attendance eligibility', 'I attended 18 out of 30 classes for 75%', 'calculate my subject marks', or 'IAT 1 18 out of 50 how much needed in IAT 2?'\n" +
      "• Live Portal Data: 'latest notices', 'open scholarships', 'library books', 'fees and fines'\n" +
      "• Campus & Portal Guides: 'college location', 'attendance', 'grievance', 'exam info', 'reports'\n" +
      "• MSW Curriculum & Writing: 'what is MSW', 'methods of social work', 'career options after MSW', 'write a leave letter to HOD', 'tips for viva preparation'\n" +
      "• General Knowledge & Math: 'Who is Dr. B.R. Ambedkar?', 'What is 75% of 40?', or connect a Groq/HuggingFace/Gemini API key for open AI chat!"
    );
  }

  async generateRichResponse(query, threadId = "default", context = {}) {
    const rawQuery = String(query || "").trim();
    const activeProvider = getActiveLlmProvider();

    if (!rawQuery) {
      return {
        output:
          "Please type a question — I can help with attendance & marks calculations, MSW Portal features, live Notices, Scholarships, Library books, SEVA MSW College details, MSW academics, and general knowledge!",
        source: "guide",
        followUps: suggestFollowUps("", "guide"),
        provider: activeProvider,
      };
    }

    try {
      const greetingResponse = this.matchGreeting(rawQuery);
      if (greetingResponse) {
        this.addToConversation(threadId, rawQuery, greetingResponse);
        return {
          output: greetingResponse,
          source: "greeting",
          followUps: suggestFollowUps(rawQuery, "greeting"),
          provider: activeProvider,
        };
      }

      // 1. Calculators + Live MSW database + Templates + MSW curriculum + FAQs + Safe math
      const smartMatch = await this.buildSmartResponseWithMeta(rawQuery, context, threadId);
      if (smartMatch && !context.regenerate) {
        this.addToConversation(threadId, rawQuery, smartMatch.output);
        return {
          output: smartMatch.output,
          source: smartMatch.source,
          followUps: suggestFollowUps(rawQuery, smartMatch.source),
          provider: activeProvider,
        };
      }

      // For factual calculators/DB, keep exact facts even on regenerate
      if (smartMatch && (smartMatch.source === "calculator" || smartMatch.source === "database" || smartMatch.source === "summary")) {
        return {
          output: smartMatch.output,
          source: smartMatch.source,
          followUps: suggestFollowUps(rawQuery, smartMatch.source),
          provider: activeProvider,
        };
      }

      // 2. Try hosted open-source / cloud LLM (Groq -> Hugging Face -> Gemini) if configured
      const llmResult = await queryOpenLlm({
        query: rawQuery,
        history: this.getConversation(threadId),
        threadId,
        regenerate: Boolean(context.regenerate),
      });
      if (llmResult?.output) {
        this.addToConversation(threadId, rawQuery, llmResult.output);
        return {
          output: llmResult.output,
          source: llmResult.source,
          followUps: suggestFollowUps(rawQuery, llmResult.source),
          provider: activeProvider,
        };
      }

      if (smartMatch) {
        this.addToConversation(threadId, rawQuery, smartMatch.output);
        return {
          output: smartMatch.output,
          source: smartMatch.source,
          followUps: suggestFollowUps(rawQuery, smartMatch.source),
          provider: activeProvider,
        };
      }

      // 3. Open General-Knowledge lookup (DuckDuckGo + Wikipedia) when no LLM key is present
      const webAnswer = await fetchGeneralKnowledgeAnswer(rawQuery, {
        preferAlternate: Boolean(context.regenerate),
      });
      if (webAnswer) {
        this.addToConversation(threadId, rawQuery, webAnswer);
        return {
          output: webAnswer,
          source: "web-knowledge",
          followUps: suggestFollowUps(rawQuery, "web-knowledge"),
          provider: activeProvider,
        };
      }

      const fallback = this.getDefaultHelpMessage();
      this.addToConversation(threadId, rawQuery, fallback);
      return {
        output: fallback,
        source: "fallback",
        followUps: suggestFollowUps(rawQuery, "fallback"),
        provider: activeProvider,
      };
    } catch (error) {
      logger.error("Error in MSW Assistant response", { error: error.message });
      return {
        output: this.getDefaultHelpMessage(),
        source: "fallback",
        followUps: suggestFollowUps(rawQuery, "fallback"),
        provider: activeProvider,
      };
    }
  }

  async generateResponse(query, threadId = "default", context = {}) {
    const result = await this.generateRichResponse(query, threadId, context);
    return result.output;
  }

  async generateThreadSummary(threadId = "default") {
    const conversation = this.conversations[threadId];
    if (!conversation || conversation.length === 0) {
      return "No conversation history found.";
    }
    const topics = conversation.map((c) => c.query).slice(-3).join("; ");
    return `Recent chat summary (${conversation.length} exchange(s)): Discussed ${topics}.`;
  }

  closeThread(threadId = "default") {
    if (this.conversations[threadId]) {
      this.conversations[threadId] = [];
    }
  }
}

export default new CampusBuddy();
