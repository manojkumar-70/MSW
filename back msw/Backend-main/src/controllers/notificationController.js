import Notification from "../models/Notification.js";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";

export const getNotifications = catchAsync(async (req, res, next) => {
  if (String(req.user._id) !== req.params.userId) return next(new AppError("Access denied", 403));
  const filter = { userId: req.user._id };
  if (req.query.unread === "true") {
    filter.isUnread = true;
  }
  const notifications = await Notification.find(filter).sort({ createdAt: -1 });
  res.status(200).json({ notifications });
});

export const createNotification = catchAsync(async (req, res, next) => {
  const { userId, title, description, type } = req.body;
  const notification = await Notification.create({
    userId,
    title,
    description,
    type,
    isUnread: true,
  });
  if (!notification) {
    return next(new AppError("Failed to create notification", 500));
  }
  res.status(201).json({ notification });
});

export const markAllRead = catchAsync(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isUnread: true }, { isUnread: false });
  res.status(204).end();
});
