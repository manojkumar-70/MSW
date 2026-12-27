import mongoose from "mongoose";
import catchAsync from "../../utils/catchAsync.js";
import AppError from "../../utils/appError.js";
import campusBuddy from "../../services/campusBuddy.js";
import AssistantFeedback from "../../models/AssistantFeedback.js";
import { getActiveLlmProvider } from "../../services/llmProvider.js";

export const handleUserQuery = catchAsync(async (req, res, next) => {
  const userInput = req.body.query ?? req.body.question ?? "";
  if (typeof userInput !== "string" || !userInput.trim() || userInput.length > 2000) {
    return next(new AppError("Enter a question of up to 2000 characters", 400));
  }
  const threadId = req.user?._id ? String(req.user._id) : "default";
  const result = await campusBuddy.generateRichResponse(userInput, threadId, {
    user: req.user || null,
    regenerate: Boolean(req.body.regenerate),
  });
  res.status(200).json({
    status: "success",
    answer: result.output,
    data: {
      output: result.output,
      source: result.source,
      followUps: result.followUps,
      provider: result.provider,
    },
  });
});

export const getAssistantStatus = (_req, res) => {
  res.status(200).json({
    status: "success",
    data: {
      activeProvider: getActiveLlmProvider(),
    },
  });
};

export const submitAssistantFeedback = catchAsync(async (req, res, next) => {
  const { query, response, rating, comment = "", source = "assistant" } = req.body;
  if (!query || !response || !["up", "down"].includes(rating)) {
    return next(new AppError("Query, response, and rating ('up' or 'down') are required", 400));
  }

  if (mongoose.connection?.readyState !== 1) {
    return next(new AppError("Feedback storage is unavailable. Please retry.", 503));
  }
  const feedback = await AssistantFeedback.create({
      userId: req.user?._id || null,
      userRole: req.user?.roleName || "guest",
      query: String(query).slice(0, 2000),
      response: String(response).slice(0, 8000),
      rating,
      comment: String(comment || "").slice(0, 500),
      source: String(source || "assistant").slice(0, 50),
  });

  res.status(201).json({
    status: "success",
    data: { feedback },
  });
});

export const getAssistantFeedbackStats = catchAsync(async (_req, res) => {
  if (mongoose.connection?.readyState !== 1) {
    return res.status(200).json({
      status: "success",
      data: { total: 0, upCount: 0, downCount: 0, recent: [] },
    });
  }

  const [upCount, downCount, recent] = await Promise.all([
    AssistantFeedback.countDocuments({ rating: "up" }),
    AssistantFeedback.countDocuments({ rating: "down" }),
    AssistantFeedback.find().sort({ createdAt: -1 }).limit(25).lean(),
  ]);

  res.status(200).json({
    status: "success",
    data: {
      total: upCount + downCount,
      upCount,
      downCount,
      recent,
    },
  });
});

export default handleUserQuery;
