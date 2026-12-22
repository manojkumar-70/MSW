import campusBuddy from "../services/campusBuddy.js";
import { getActiveLlmProvider } from "../services/llmProvider.js";

describe("MSW Assistant (campusBuddy) responses", () => {
  test("drafts SEVA MSW leave letter without routing to college address FAQ", async () => {
    const res = await campusBuddy.generateResponse("write a leave letter to HOD", "test-thread");
    expect(res).toContain("Leave Application Template");
    expect(res).toContain("SEVA Master of Social Work College");
  });

  test("answers MSW career options instead of unrelated Wikipedia articles", async () => {
    const res = await campusBuddy.generateResponse("career options after MSW", "test-thread");
    expect(res).toContain("Career Opportunities after MSW");
    expect(res).not.toContain("Windows 2000");
  });

  test("answers viva preparation guide instead of Viva Pinata game", async () => {
    const res = await campusBuddy.generateResponse("tips for viva preparation", "test-thread");
    expect(res).toContain("Viva Preparation Guide");
    expect(res).not.toContain("Xbox");
  });

  test("guides anonymous user on mentor lookup and summarizes thread history", async () => {
    const mentorRes = await campusBuddy.generateResponse("who is my mentor", "test-thread");
    expect(mentorRes).toContain("Please sign in");

    const summaryRes = await campusBuddy.generateResponse("summarize my conversation", "test-thread");
    expect(summaryRes).toContain("Recent chat summary");
    campusBuddy.closeThread("test-thread");
  });

  test("returns rich metadata with follow-ups and reports built-in provider without keys", async () => {
    const rich = await campusBuddy.generateRichResponse("I attended 18 out of 30 classes", "rich-thread");
    expect(rich.output).toContain("Need 18 consecutive class(es)");
    expect(rich.source).toBe("calculator");
    expect(Array.isArray(rich.followUps)).toBe(true);
    expect(rich.followUps.length).toBeGreaterThan(0);
    expect(getActiveLlmProvider()).toBe("built-in");
    campusBuddy.closeThread("rich-thread");
  });
});
