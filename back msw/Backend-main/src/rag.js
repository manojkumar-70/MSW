// rag.js
import { MongoClient } from "mongodb";
import OpenAI from "openai";
import "dotenv/config";
import campusBuddy from "./services/campusBuddy.js";

const mongoUri = process.env.MONGODB_URI2 || process.env.MONGODB_URI;
const mongoClient = mongoUri ? new MongoClient(mongoUri, { serverSelectionTimeoutMS: 4000, socketTimeoutMS: 6000 }) : null;
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 6000, maxRetries: 0 })
  : null;

export async function semanticSearch(queryText) {
  if (!mongoClient || !openai) {
    return [];
  }
  await mongoClient.connect();
  try {
    const col = mongoClient.db("sample_mflix").collection("help_content");

    const embedding = (
      await openai.embeddings.create({
        model: "text-embedding-ada-002",
        input: queryText,
      })
    ).data[0].embedding;

    const pipeline = [
      {
        $vectorSearch: {
          index: "msw_index",
          path: "embedding",
          queryVector: embedding,
          limit: 20,
          numCandidates: 50,
        },
      },
      { $project: { category: 1, option: 1, text: 1, _id: 0 } },
    ];

    return await col.aggregate(pipeline).toArray();
  } finally {
    await mongoClient.close().catch(() => {});
  }
}

export async function ragAnswer(userQuestion, context = {}) {
  // Prefer MSW Assistant (calculators + live DB + MSW curriculum + Gemini/web fallback) for reliable answers
  const assistantAnswer = await campusBuddy.generateResponse(
    userQuestion,
    context.user?._id ? String(context.user._id) : "default",
    context
  );

  if (openai && mongoClient && assistantAnswer.startsWith("I'm MSW Assistant for SEVA")) {
    try {
      const hits = await semanticSearch(userQuestion);
      if (hits.length > 0) {
        const context = hits
          .map((h) => `— [${h.category} • ${h.option}]: ${h.text}`)
          .join("\n");

        const resp = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "You are MSW Assistant for SEVA Master of Social Work College, Raichur. Be helpful, clear, and concise.",
            },
            { role: "system", content: `Use the following retrieved snippets:\n${context}` },
            { role: "user", content: userQuestion },
          ],
        });
        const gptText = resp?.choices?.[0]?.message?.content;
        if (gptText) return gptText;
      }
    } catch {
      // Fallback safely to campusBuddy answer
    }
  }

  return assistantAnswer;
}
