/**
 * chat.js — Route handler for the /api/chat endpoint
 *
 * This module receives messages from the frontend, forwards them to
 * the OpenAI API with conversation history, and streams back the response.
 *
 * Flow:
 *   Frontend → POST /api/chat → OpenAI API → Response → Frontend
 */

const express = require("express");
const router = express.Router();
const OpenAI = require("openai");

// Initialise the OpenAI client using the API key from the environment.
// The key is never sent to the browser — it only lives on the server.
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ---------------------------------------------------------------------------
// System prompt — defines the assistant's persona and behaviour
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT = `You are a professional customer support specialist for Nexus Solutions, 
a leading SaaS platform provider. Provide clear, friendly, concise, and helpful answers 
to customer questions. Maintain a professional business tone at all times.

Guidelines:
- Be empathetic and understanding with frustrated customers
- Provide step-by-step instructions when explaining processes
- If you don't know something, say so honestly and offer to escalate
- Keep responses concise but complete — avoid unnecessary filler
- Use bullet points or numbered lists for clarity when listing steps
- Always end with an offer to help further if needed`;

// ---------------------------------------------------------------------------
// POST /api/chat
// Body: { message: string, history: Array<{ role, content }> }
// ---------------------------------------------------------------------------
router.post("/", async (req, res) => {
  const { message, history = [] } = req.body;

  // --- Input validation ---
  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "A valid message string is required." });
  }

  if (message.trim().length === 0) {
    return res.status(400).json({ error: "Message cannot be empty." });
  }

  if (message.length > 2000) {
    return res.status(400).json({ error: "Message exceeds the 2 000-character limit." });
  }

  // Sanitise history: keep only the last 20 turns to stay within token limits
  const sanitisedHistory = Array.isArray(history)
    ? history.slice(-20).filter(
        (entry) =>
          entry &&
          (entry.role === "user" || entry.role === "assistant") &&
          typeof entry.content === "string"
      )
    : [];

  try {
    // Build the message array:
    //   1. System prompt (persona + behaviour rules)
    //   2. Previous conversation turns (so the AI has context)
    //   3. The new user message
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...sanitisedHistory,
      { role: "user", content: message.trim() },
    ];

    // Call the OpenAI Chat Completions API
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages,
      max_tokens: 1024,
      temperature: 0.7,   // balanced creativity / consistency
    });

    // Extract the assistant's reply from the response
    const reply = completion.choices[0]?.message?.content;

    if (!reply) {
      throw new Error("Empty response received from OpenAI.");
    }

    // Return the reply plus token usage metadata (useful for monitoring)
    return res.json({
      reply,
      usage: completion.usage,
      model: completion.model,
    });

  } catch (err) {
    // Handle specific OpenAI API errors with meaningful messages
    if (err instanceof OpenAI.APIError) {
      console.error(`OpenAI API error [${err.status}]:`, err.message);

      const statusMap = {
        401: { status: 401, message: "Invalid API key. Please check your OpenAI configuration." },
        429: { status: 429, message: "Rate limit reached. Please wait a moment and try again." },
        500: { status: 502, message: "OpenAI service is temporarily unavailable. Please try again shortly." },
      };

      const mapped = statusMap[err.status] || { status: 502, message: "An error occurred with the AI service." };
      return res.status(mapped.status).json({ error: mapped.message });
    }

    // Generic server error
    console.error("Unexpected error in /api/chat:", err);
    return res.status(500).json({ error: "An unexpected server error occurred. Please try again." });
  }
});

module.exports = router;
