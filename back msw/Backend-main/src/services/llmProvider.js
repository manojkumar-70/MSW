/* eslint-disable node/file-extension-in-import */
import logger from "../utils/logger.js";
import geminiService from "./geminiApi.js";

const SYSTEM_PROMPT =
  "You are MSW Assistant for SEVA Master of Social Work College, Raichur (Affiliated to Raichur University). " +
  "Be clear, helpful, accurate, and concise. Answer questions on Master of Social Work (MSW) studies, fieldwork, campus guidance, writing templates, and general knowledge.";

function hasUsableKey(value) {
  return Boolean(value && typeof value === "string" && value.trim() && !value.startsWith("replace_with_"));
}

/**
 * Reports which hosted LLM provider is configured via environment variables.
 */
export function getActiveLlmProvider() {
  if (hasUsableKey(process.env.GROQ_API_KEY)) return "groq";
  if (hasUsableKey(process.env.HUGGINGFACE_API_KEY)) return "huggingface";
  if (hasUsableKey(process.env.GOOGLE_GEMINI_API_KEY)) return "gemini";
  return "built-in";
}

async function callOpenAiCompatibleEndpoint({ url, apiKey, model, query, history = [], regenerate = false }) {
  const messages = [{ role: "system", content: SYSTEM_PROMPT }];
  for (const item of history.slice(-6)) {
    if (item?.query) messages.push({ role: "user", content: String(item.query) });
    if (item?.response) messages.push({ role: "assistant", content: String(item.response) });
  }
  messages.push({ role: "user", content: query });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: regenerate ? 0.8 : 0.4,
      max_tokens: 550,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`LLM HTTP ${res.status}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  return content ? String(content).trim() : null;
}

/**
 * Attempts open-source / cloud LLM inference (Groq -> Hugging Face -> Gemini) when configured.
 * Returns null cleanly when no API key is set or providers fail.
 */
export async function queryOpenLlm({ query, history = [], threadId = "default", regenerate = false }) {
  if (hasUsableKey(process.env.GROQ_API_KEY)) {
    try {
      const output = await callOpenAiCompatibleEndpoint({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        query,
        history,
        regenerate,
      });
      if (output) return { output, source: "groq" };
    } catch (err) {
      logger.warn("Groq fallback triggered:", err.message);
    }
  }

  if (hasUsableKey(process.env.HUGGINGFACE_API_KEY)) {
    try {
      const output = await callOpenAiCompatibleEndpoint({
        url: "https://router.huggingface.co/v1/chat/completions",
        apiKey: process.env.HUGGINGFACE_API_KEY,
        model: process.env.HUGGINGFACE_MODEL || "Qwen/Qwen2.5-7B-Instruct",
        query,
        history,
        regenerate,
      });
      if (output) return { output, source: "huggingface" };
    } catch (err) {
      logger.warn("HuggingFace fallback triggered:", err.message);
    }
  }

  if (hasUsableKey(process.env.GOOGLE_GEMINI_API_KEY)) {
    try {
      const output = await geminiService.generateResponse(query, threadId);
      if (output) return { output: String(output).trim(), source: "gemini" };
    } catch (err) {
      logger.warn("Gemini fallback triggered:", err.message);
    }
  }

  return null;
}
