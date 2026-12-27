import { Router } from "express";
import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";
import { admin } from "../utils/access.js";

const UploadSession = mongoose.model("UploadSession", new mongoose.Schema({
  adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: "Users", required: true },
  tabType: { type: String, required: true, maxlength: 64 },
  fileName: { type: String, maxlength: 255 },
  source: { type: String, default: "dashboard-ui" },
  status: String,
  totalRows: Number,
  successCount: Number,
  errorCount: Number,
  rowErrors: [String],
  affectedUserIds: [String],
  createdUserIds: [String],
}, { timestamps: true }));

export function sessionFields(body) {
  const { totalRows, successCount, errorCount, tabType, fileName } = body;
  if (![totalRows, successCount, errorCount].every(n => Number.isSafeInteger(n) && n >= 0) ||
      successCount > totalRows || errorCount > totalRows) {
    throw new AppError("Check the upload row counts", 400);
  }
  const strings = (values, limit, length) => Array.isArray(values)
    ? values.slice(0, limit).filter(v => typeof v === "string").map(v => v.slice(0, length)) : [];
  return {
    totalRows, successCount, errorCount, tabType, fileName,
    status: errorCount ? (successCount ? "partial" : "failed") : "success",
    rowErrors: strings(body.errors, 200, 300),
    affectedUserIds: strings(body.affectedUserIds, 10000, 64),
    createdUserIds: strings(body.createdUserIds, 10000, 64),
  };
}

export function pageOptions(query) {
  const bounded = (value, fallback, max) =>
    Number.isSafeInteger(Number(value)) ? Math.min(max, Math.max(1, Number(value))) : fallback;
  return { page: bounded(query.page, 1, 10000), limit: bounded(query.limit, 25, 100) };
}

const router = Router();
router.use(admin);
router.post("/", catchAsync(async (req, res) => {
  const session = await UploadSession.create({ ...sessionFields(req.body), adminUserId: req.user._id });
  res.status(201).json({ status: "success", data: { session } });
}));

router.get("/", catchAsync(async (req, res) => {
  const { page, limit } = pageOptions(req.query);
  const filter = {};
  for (const key of ["source", "status", "tabType"]) {
    if (typeof req.query[key] === "string") filter[key] = req.query[key];
  }
  const [sessions, total] = await Promise.all([
    UploadSession.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit)
      .limit(limit).populate("adminUserId", "name email").lean(),
    UploadSession.countDocuments(filter),
  ]);
  const rows = sessions.map(({ rowErrors, ...row }) => ({ ...row, errors: rowErrors, restoreAvailable: false }));
  res.json({ status: "success", data: { sessions: rows }, pagination: { page, limit, total } });
}));

export default router;
