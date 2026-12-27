import { applicationStatus, scholarshipDay, literalSearch } from "../utils/catalog.js";
import Scholarship from "../models/Scholarship.js";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";

export const getAllScholarships = catchAsync(async (req, res) => {
  const { status, search } = req.query;
  const filter = {};

  const today = scholarshipDay();
  if (status === "Open") {
    filter.status = "Open";
    filter.deadline = { $gte: today };
  } else if (status === "Closed") {
    filter.$and = [{ $or: [{ status: "Closed" }, { deadline: { $lt: today } }] }];
  }
  if (search) {
    filter.$or = [
      { name: { $regex: literalSearch(search), $options: "i" } },
      { provider: { $regex: literalSearch(search), $options: "i" } },
      { eligibility: { $regex: literalSearch(search), $options: "i" } },
    ];
  }

  const scholarships = await Scholarship.find(filter).sort({ deadline: 1, createdAt: -1 }).lean();
  for (const item of scholarships) item.status = applicationStatus(item, today);

  res.status(200).json({
    status: "success",
    results: scholarships.length,
    data: { scholarships },
  });
});

export const createScholarship = catchAsync(async (req, res, next) => {
  const { name, provider, eligibility, amount, deadline, applyLink, status } = req.body;
  if (!name || !provider || !eligibility || !amount || !deadline) {
    return next(new AppError("All required scholarship fields must be provided", 400));
  }

  if (applyLink && (typeof applyLink !== "string" || !URL.canParse(applyLink) || new URL(applyLink).protocol !== "https:")) {
    return next(new AppError("Use an HTTPS application link", 400));
  }
  const scholarship = await Scholarship.create({
    name,
    provider,
    eligibility,
    amount,
    deadline,
    applyLink,
    status: status || "Open",
    createdBy: req.user?._id,
  });

  res.status(201).json({
    status: "success",
    data: { scholarship },
  });
});

export const updateScholarshipStatus = catchAsync(async (req, res, next) => {
  if (!["Open", "Closed"].includes(req.body.status)) {
    return next(new AppError("Choose Open or Closed", 400));
  }
  const scholarship = await Scholarship.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!scholarship) {
    return next(new AppError("No scholarship found with that ID", 404));
  }

  res.status(200).json({
    status: "success",
    data: { scholarship },
  });
});

export const deleteScholarship = catchAsync(async (req, res, next) => {
  const scholarship = await Scholarship.findByIdAndDelete(req.params.id);
  if (!scholarship) {
    return next(new AppError("No scholarship found with that ID", 404));
  }

  res.status(204).json({
    status: "success",
    data: null,
  });
});
