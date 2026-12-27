import AppError from "./appError.js";

export const staffRoles = ["admin", "hod", "director", "faculty"];
export const portalRoles = [...staffRoles, "student"];

export const allow = (...names) => (req, res, next) =>
  names.includes(req.user?.roleName)
    ? next()
    : next(new AppError("You do not have permission to perform this action", 403));

export const staff = allow(...staffRoles);
export const admin = allow("admin");

export function ownOrStaff(req, res, next) {
  const id = req.params.menteeId ?? req.params.studentId ?? req.params.userId ?? req.params.id;
  if (id && String(req.user?._id) === id) return next();
  return staff(req, res, next);
}

export function accountUpdate(req, res, next) {
  if (req.user?.roleName === "admin") return next();
  const fields = Object.keys(req.body);
  if (String(req.user?._id) === req.params.id && fields.length &&
      fields.every(key => ["name", "phone", "avatar"].includes(key))) return next();
  return next(new AppError("Only administrators can change account settings for other users or assign roles.", 403));
}
