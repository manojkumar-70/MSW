import { draftKey, sanitizeDraft } from "../routes/drafts.js";
import { jest } from "@jest/globals";
import { pbkdf2Sync } from "node:crypto";
import { compare, encrypt } from "../utils/passwordHelper.js";
import { staff, admin, ownOrStaff, accountUpdate } from "../utils/access.js";
import { literalSearch, noticeAudience, noticeFields, applicationStatus, scholarshipDay } from "../utils/catalog.js";
import { pageOptions, sessionFields } from "../routes/uploadHistory.js";
import { complaintFields } from "../controllers/Complain/ComplaintController.js";
import { payFee } from "../controllers/feeController.js";
import { returnBook } from "../controllers/libraryController.js";
import { saveClassAttendance } from "../controllers/classAttendanceController.js";
import { markAllRead } from "../controllers/notificationController.js";
import Fee from "../models/Fee.js";
import BookIssue from "../models/BookIssue.js";
import Notification from "../models/Notification.js";
import { calculateAttendanceNeed } from "../services/academicCalculator.js";

afterEach(() => jest.restoreAllMocks());

test("new verifiers have independent salts and work without the legacy salt", async () => {
  const password = "sample-test-only";
  const hash = await encrypt(password);
  expect(await encrypt(password)).not.toBe(hash);
  expect(await compare(password, hash)).toBe(true);
  expect(await compare("other", hash)).toBe(false);
  expect(await compare(password, "invalid")).toBe(false);
});

test("existing accounts can sign in with their configured legacy salt", async () => {
  const before = process.env.PASSWORD_SALT;
  try {
    process.env.PASSWORD_SALT = "test-fixture";
    const hash = pbkdf2Sync("example", "test-fixture", 10, 32, "sha512").toString("hex");
    expect(await compare("example", hash)).toBe(true);
  } finally {
    if (before === undefined) delete process.env.PASSWORD_SALT;
    else process.env.PASSWORD_SALT = before;
  }
});

const student = { _id: "one", roleName: "student", email: "Student@example.org" };
function check(middleware, user, id = "two", body = {}) {
  const next = jest.fn();
  middleware({ user, params: { id }, body }, {}, next);
  return next.mock.calls[0][0]?.statusCode ?? 200;
}

test("staff and account permissions respect roles and ownership", () => {
  expect(check(staff, student)).toBe(403);
  expect(check(staff, { roleName: "faculty" })).toBe(200);
  expect(check(admin, { roleName: "director" })).toBe(403);
  expect(check(admin, { roleName: "admin" })).toBe(200);
  expect(check(ownOrStaff, student, "one")).toBe(200);
  expect(check(ownOrStaff, student)).toBe(403);
  expect(check(accountUpdate, student, "one", { avatar: "" })).toBe(200);
  expect(check(accountUpdate, student, "one", { roleName: "admin" })).toBe(403);
});

test("catalog search is literal and bounded, audiences and links are validated", () => {
  expect(literalSearch("Volume (1).")).toBe("Volume \\(1\\)\\.");
  expect(() => literalSearch("a".repeat(121))).toThrow();
  expect(noticeAudience(student).targetRole.$in).toEqual(["all", null, "student"]);
  const notice = { title: "Test", description: "Exam dates", isPinned: true };
  expect(noticeFields(notice)).toMatchObject(notice);
  expect(() => noticeFields({ ...notice, attachmentUrl: "file:///tmp/a" })).toThrow();
});

test("scholarship closes at midnight after its deadline in Raichur", () => {
  const item = { deadline: new Date("2026-06-01"), status: "Open" };
  expect(applicationStatus(item, scholarshipDay(Date.parse("2026-06-01T18:29Z")))).toBe("Open");
  expect(applicationStatus(item, scholarshipDay(Date.parse("2026-06-01T18:30Z")))).toBe("Closed");
});

test("grievances support legacy and new fields without accepting owner or status", () => {
  const fields = complaintFields({ title: " Books ", description: "Late", priority: "High", status: "Resolved" });
  expect(fields).toMatchObject({ complaintSubject: "Books", complaintSeverity: "High" });
  expect(fields.status).toBeUndefined();
  expect(complaintFields(fields)).toEqual(fields);
  expect(() => complaintFields({ title: " " })).toThrow();
});

test("history clamps pagination, rejects invalid counts and derives partial status", () => {
  expect(pageOptions({ page: "-1", limit: "101" })).toEqual({ page: 1, limit: 100 });
  expect(sessionFields({ totalRows: 3, successCount: 2, errorCount: 1 }).status).toBe("partial");
  expect(() => sessionFields({ totalRows: -1 })).toThrow();
});

function invoke(handler, body = {}) {
  return new Promise(resolve => {
    const res = { status() { return this; }, end: resolve, json: resolve };
    handler({ user: student, params: { id: "fee" }, body }, res, resolve);
  });
}

test("payment update matches a pending fee belonging to the signed-in student", async () => {
  const update = jest.spyOn(Fee, "findOneAndUpdate").mockResolvedValue(null);
  expect((await invoke(payFee)).statusCode).toBe(404);
  expect(update.mock.calls[0][0]).toEqual({ _id: "fee", studentEmail: "student@example.org", status: "Pending" });
  expect(update.mock.calls[0][1].transactionId).toMatch(/^TXN-/);
});

test("an already returned issue does not increment inventory", async () => {
  const update = jest.spyOn(BookIssue, "findOneAndUpdate").mockResolvedValue(null);
  expect((await invoke(returnBook)).statusCode).toBe(409);
  expect(update.mock.calls[0][0].status).toBe("Issued");
});

test("read status is persisted for the current inbox", async () => {
  const update = jest.spyOn(Notification, "updateMany").mockResolvedValue({});
  await invoke(markAllRead);
  expect(update).toHaveBeenCalledWith({ userId: "one", isUnread: true }, { isUnread: false });
});

test("attendance rejects duplicate students, fractional classes and impossible totals", async () => {
  const row = { student: "one", status: "P" };
  expect((await invoke(saveClassAttendance, { date: "2026-05-01", timeSlot: "A", records: [row, row] })).statusCode).toBe(400);
  expect(calculateAttendanceNeed(1.5, 3)).toBeNull();
  expect(calculateAttendanceNeed(1, 0).invalid).toBe(true);
});

test("draft ownership comes from the account and nested password fields are omitted", () => {
  const key = draftKey({ user: student, params: { formType: "profile" }, query: { scopeId: "current" } });
  expect(key).toEqual({ owner: "one", formType: "profile", scopeId: "current" });
  expect(sanitizeDraft({ rows: [{ name: "One", passwordConfirm: "private" }] })).toEqual({ rows: [{ name: "One" }] });
});
