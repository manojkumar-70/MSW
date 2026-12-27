import { Router } from "express";
import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, required: true },
  formType: String,
  scopeId: String,
  draftData: mongoose.Schema.Types.Mixed,
  version: Number,
  checksum: String,
}, { timestamps: true });
schema.index({ owner: 1, formType: 1, scopeId: 1 }, { unique: true });
schema.index({ updatedAt: 1 }, { expireAfterSeconds: 604800 });
const Draft = mongoose.model("FormDraft", schema);

export function draftKey(req) {
  const { formType } = req.params;
  const scopeId = (req.method === "PUT" ? req.body : req.query).scopeId || "default";
  if (typeof scopeId !== "string" || scopeId.length > 160 || !/^[\w-]{1,100}$/.test(formType)) {
    throw new AppError("Invalid draft scope", 400);
  }
  return { owner: req.user._id, scopeId, formType };
}

export function sanitizeDraft(data) {
  if (Array.isArray(data)) return data.map(sanitizeDraft);
  if (!data || typeof data !== "object") return data;
  return Object.fromEntries(Object.entries(data)
    .filter(([name]) => !/(password|passcode|secret|token|otp|pin|__proto__|constructor)/i.test(name))
    .map(([name, value]) => [name, sanitizeDraft(value)]));
}

const router = Router();
router.get("/:formType", catchAsync(async (req, res) => {
  const draft = await Draft.findOne(draftKey(req)).lean();
  res.json({ status: "success", data: { draft } });
}));
router.put("/:formType", catchAsync(async (req, res) => {
  const { draftData, version, checksum } = req.body;
  if (!draftData || typeof draftData !== "object" || JSON.stringify(req.body).length > 200000) {
    throw new AppError("Draft is missing or too large", 400);
  }
  await Draft.findOneAndUpdate(draftKey(req), { draftData: sanitizeDraft(draftData), version, checksum },
    { upsert: true, runValidators: true });
  res.status(204).end();
}));
router.delete("/:formType", catchAsync(async (req, res) => {
  await Draft.deleteOne(draftKey(req));
  res.status(204).end();
}));
export default router;
