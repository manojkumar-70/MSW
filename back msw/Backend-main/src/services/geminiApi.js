import { GoogleGenerativeAI } from "@google/generative-ai";
import logger from "../utils/logger.js";
import { getGeminiApiKey } from "../utils/envHelper.js";

class GeminiService {
  constructor() {
    this.apiKey = getGeminiApiKey();
    
    // Initialize the Google Generative AI client
    this.genAI = new GoogleGenerativeAI(this.apiKey);
    
    // Configure the model
    this.modelName = "gemini-2.5-pro";
    this.model = this.genAI.getGenerativeModel({ model: this.modelName });
    
    console.log(`Initialized Google Gemini API with model: ${this.modelName}`);
    
    // Store conversation history
    this.conversations = {};
  }
  
  /**
   * Generates a response using the Google Gemini model
   * @param {string} query - The user's query
   * @param {string} threadId - A unique identifier for the conversation
   * @returns {Promise<string>} - The model's response
   */
  async generateResponse(query, threadId) {
    try {
      // Create conversation history if it doesn't exist
      if (!this.conversations[threadId]) {
        this.conversations[threadId] = [];
      }
      
      // Prepare system prompt
      const systemPrompt = `You are MSW Assistant, the official academic and campus assistant for SEVA Master of Social Work College, Raichur (Affiliated to Raichur University, Raichur).

Response Guidelines:
1. Be clear, helpful, accurate, and concise (2-5 sentences unless more detail is requested).
2. Answer campus, MSW curriculum/fieldwork, portal navigation, and general knowledge questions directly without refusing benign topics.
3. Avoid robotic meta-phrases like "As an AI language model".
4. Never mention VTU or Bangalore — SEVA MSW College is in Raichur, Karnataka (Veerashaiva Samaja Building, 2nd Floor, Lingsugur Road, Raichur - 584101 | Phone: +91 9448815926 | Email: sevamsw@gmail.com) and is affiliated to Raichur University.

MSW Portal Features:
Notices & Circulars, Scholarships, Library Catalog & ISBN Scanner, Faculty Take Attendance & Student Attendance, Fees & Library Fines, Grievance Tracking, Mentor-Mentee Guidance, Scorecard & Academic Records, Career Review & Placements, and Excel Reports.`;

      // Create the chat session
      const chat = this.model.startChat({
        history: this.conversations[threadId],
        systemInstruction: systemPrompt,
      });

      // Get the response
      const result = await chat.sendMessage(query);
      const response = result.response.text();
      
      // Store conversation for future context
      this.conversations[threadId].push({
        role: "user", 
        parts: [{ text: query }] // Store original query without modification
      });
      this.conversations[threadId].push({
        role: "model", 
        parts: [{ text: response }]
      });
      
      // Limit conversation history to last 10 exchanges to prevent context overflow
      if (this.conversations[threadId].length > 20) {
        this.conversations[threadId] = this.conversations[threadId].slice(-20);
      }
      
      console.log(`Generated response with ${this.modelName} for query: "${query}"`);
      return response;
    } catch (error) {
      logger.error("Error in Google Gemini API call", {
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }
  
  /**
   * Clears the conversation history for a specific thread
   * @param {string} threadId - The thread ID to clear
   */
  clearConversation(threadId) {
    if (this.conversations[threadId]) {
      this.conversations[threadId] = [];
      console.log(`Cleared conversation history for thread ${threadId}`);
    }
  }
}

// Create and export a singleton instance
const geminiService = new GeminiService();
export default geminiService; 