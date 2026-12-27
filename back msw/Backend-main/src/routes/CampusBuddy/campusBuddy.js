import { ragAnswer } from "../../rag.js";
import catchAsync from "../../utils/catchAsync.js";
import { Router } from "express";
import campusBuddy from "../../services/campusBuddy.js";
import handleUserQuery, {
  getAssistantFeedbackStats,
  getAssistantStatus,
  submitAssistantFeedback,
} from "../../controllers/CampusBuddy/campusBuddy.js";
import { protect, restrictTo } from "../../controllers/authController.js";

const router = Router();

router.use(protect);
router.post("/", catchAsync(async (req, res) => {
  const question = req.body.question ?? req.body.query;
  if (typeof question !== "string" || !question.trim() || question.length > 2000) {
    return res.status(400).json({ error: "Enter a question of up to 2000 characters" });
  }
  const answer = await ragAnswer(question, { user: req.user });
  res.json({ status: "success", answer, data: { output: answer } });
}));
router.get("/status", getAssistantStatus);
router.post("/query", handleUserQuery);
router.post("/clear", (req, res) => {
  const threadId = req.user?._id ? String(req.user._id) : "default";
  return res.json({ status: "success", ...campusBuddy.clearConversation(threadId) });
});
router.post("/feedback", submitAssistantFeedback);
router.get("/feedback", restrictTo("admin", "hod", "director"), getAssistantFeedbackStats);

export default router;
