import { Router } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../../models/User.js";
import { ragAnswer } from "../../rag.js";
import campusBuddy from "../../services/campusBuddy.js";
import handleUserQuery, {
  getAssistantFeedbackStats,
  getAssistantStatus,
  submitAssistantFeedback,
} from "../../controllers/CampusBuddy/campusBuddy.js";
import { protect, restrictTo } from "../../controllers/authController.js";

const router = Router();

/**
 * Attaches req.user when a valid JWT Bearer token is supplied without rejecting public callers.
 */
async function optionalAuth(req, _res, next) {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }
    if (token && process.env.JWT_SECRET && mongoose.connection?.readyState === 1) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded?.id) {
        const user = await User.findById(decoded.id)
          .select("_id name email usn roleName department sem section")
          .lean();
        if (user) req.user = user;
      }
    }
  } catch {
    // Ignore invalid/expired token for public or anonymous queries
  }
  next();
}

router.post("/", optionalAuth, async (req, res) => {
  const userInput = req.body.question || req.body.query;
  if (!userInput || !String(userInput).trim()) {
    return res.status(400).json({ error: 'Missing "question" in request body' });
  }

  try {
    const answer = await ragAnswer(String(userInput), { user: req.user || null });
    return res.json({
      status: "success",
      answer,
      data: { output: answer },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Assistant request failed" });
  }
});

router.get("/status", getAssistantStatus);
router.post("/query", optionalAuth, handleUserQuery);
router.post("/clear", optionalAuth, (req, res) => {
  const threadId = req.user?._id ? String(req.user._id) : "default";
  return res.json({ status: "success", ...campusBuddy.clearConversation(threadId) });
});
router.post("/feedback", optionalAuth, submitAssistantFeedback);
router.get("/feedback", protect, restrictTo("admin", "hod", "director"), getAssistantFeedbackStats);

export default router;
