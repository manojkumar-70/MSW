import Complaint from "../../models/Complain/Complaint.js";
import catchAsync from "../../utils/catchAsync.js";
import AppError from "../../utils/appError.js";

export function complaintFields(body) {
  const title = body.title ?? body.complaintSubject;
  const description = body.description ?? body.complaintDescription;
  const priority = body.priority ?? body.complaintSeverity ?? "Normal";
  if (typeof title !== "string" || !title.trim() || title.length > 160 ||
      typeof description !== "string" || !description.trim() || description.length > 4000 ||
      typeof priority !== "string" || priority.length > 30) {
    throw new AppError("Enter a subject (up to 160 characters) and description (up to 4000 characters)", 400);
  }
  return {
    complaintSubject: title.trim(), complaintDescription: description.trim(),
    complaintSeverity: priority, category: body.category || "Other",
    additionalComments: body.additionalComments,
  };
}

export const createComplaint = catchAsync(async (req, res) => {
  const complaint = await Complaint.create({ ...complaintFields(req.body), userId: req.user._id });
  res.status(201).json({ status: "success", data: { complaint } });
});

export const getComplaintByUserId = catchAsync(async (req, res, next) => {
  const complaint = await Complaint.findOne({ userId: req.params.userId }).sort({ createdAt: -1 });
  if (!complaint) return next(new AppError("Complaint not found", 404));
  res.json({ status: "success", data: { complaint } });
});

export const listComplaints = catchAsync(async (req, res) => {
  const filter = ["admin", "faculty"].includes(req.user.roleName) ? {} : { userId: req.user._id };
  const complaints = await Complaint.find(filter).sort({ createdAt: -1 });
  res.json({ status: "success", data: { complaints } });
});

export const editComplaint = catchAsync(async (req, res, next) => {
  const complaint = await Complaint.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id, status: { $ne: "Resolved" } },
    complaintFields(req.body), { new: true, runValidators: true }
  );
  if (!complaint) return next(new AppError("Open complaint not found", 404));
  res.json({ status: "success", data: { complaint } });
});

export const resolveComplaint = catchAsync(async (req, res, next) => {
  const complaint = await Complaint.findByIdAndUpdate(req.params.id, { status: "Resolved" }, { new: true });
  if (!complaint) return next(new AppError("Complaint not found", 404));
  res.json({ status: "success", data: { complaint } });
});

export const deleteComplaintByUserId = catchAsync(async (req, res, next) => {
  const deleted = await Complaint.findOneAndDelete({ userId: req.params.userId }, { sort: { createdAt: -1 } });
  if (!deleted) return next(new AppError("Complaint not found", 404));
  res.status(204).end();
});
