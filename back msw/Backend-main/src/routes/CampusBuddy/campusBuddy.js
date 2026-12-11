import { Router } from "express";
import { ragAnswer } from "../../rag.js";
import handleUserQuery from "../../controllers/CampusBuddy/campusBuddy.js";

const router = Router();

router.post("/", async (req, res) => {
  const userInput = req.body.question || req.body.query;
  if (!userInput || !String(userInput).trim()) {
    return res.status(400).json({ error: 'Missing "question" in request body' });
  }

  try {
    const answer = await ragAnswer(String(userInput));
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

router.post("/query", handleUserQuery);

export default router;
