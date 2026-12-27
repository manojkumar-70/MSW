import { literalSearch, noticeAudience, noticeFields } from "../utils/catalog.js";
import Notice from "../models/Notice.js";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";

export const getAllNotices = catchAsync(async (req, res) => {
  const { category, search } = req.query;
  const filter = noticeAudience(req.user);

  if (category && category !== "All") {
    filter.category = category;
  }
  if (search) {
    filter.$or = [
      { title: { $regex: literalSearch(search), $options: "i" } },
      { description: { $regex: literalSearch(search), $options: "i" } },
    ];
  }

  const notices = await Notice.find(filter)
    .sort({ isPinned: -1, createdAt: -1 });

  res.status(200).json({
    status: "success",
    results: notices.length,
    data: { notices },
  });
});

export const createNotice = catchAsync(async (req, res) => {
  const notice = await Notice.create({ ...noticeFields(req.body), createdBy: req.user._id });
  res.status(201).json({ status: "success", data: { notice } });
});

export const updateNotice = catchAsync(async (req, res, next) => {
  const notice = await Notice.findByIdAndUpdate(req.params.id, noticeFields(req.body), {
    new: true, runValidators: true,
  });
  if (!notice) return next(new AppError("Notice not found", 404));
  res.status(200).json({ status: "success", data: { notice } });
});

export const deleteNotice = catchAsync(async (req, res, next) => {
  const notice = await Notice.findByIdAndDelete(req.params.id);
  if (!notice) {
    return next(new AppError("No notice found with that ID", 404));
  }

  res.status(204).json({
    status: "success",
    data: null,
  });
});
