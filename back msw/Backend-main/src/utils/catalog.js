import AppError from "./appError.js";

export function literalSearch(value) {
  if (typeof value !== "string" || value.length > 120) {
    throw new AppError("Enter up to 120 characters to search.", 400);
  }
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function noticeAudience(user) {
  return { targetRole: { $in: ["all", null, user?.roleName || "all"] } };
}

export function noticeFields(body) {
  const { title, description, category, targetRole, isPinned, attachmentUrl = "" } = body;
  if (!title?.trim?.() || !description?.trim?.()) {
    throw new AppError("Title and description are required", 400);
  }
  if (attachmentUrl && (typeof attachmentUrl !== "string" ||
      !URL.canParse(attachmentUrl) || new URL(attachmentUrl).protocol !== "https:")) {
    throw new AppError("Use an HTTPS attachment link.", 400);
  }
  return { title, description, category, targetRole, isPinned: isPinned === true, attachmentUrl };
}

// Deadlines are calendar dates stored as UTC midnight. Include the whole day in Raichur.
export function scholarshipDay(now = Date.now()) {
  const local = new Date(now + 330 * 60000);
  local.setUTCHours(0, 0, 0, 0);
  return local;
}

export function applicationStatus(item, today = scholarshipDay()) {
  return item.deadline < today ? "Closed" : item.status;
}
