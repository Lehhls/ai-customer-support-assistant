/**
 * server.js — Entry point for the AI Customer Support Assistant backend
 *
 * Architecture overview:
 *   ┌─────────────┐      HTTP POST /api/chat      ┌──────────────┐
 *   │  Browser    │  ──────────────────────────►  │  Express.js  │
 *   │  (client/)  │  ◄──────────────────────────  │  (this file) │
 *   └─────────────┘        JSON response           └──────┬───────┘
 *                                                         │ openai npm package
 *                                                         ▼
 *                                                  ┌──────────────┐
 *                                                  │  OpenAI API  │
 *                                                  └──────────────┘
 *
 * The API key is loaded from .env — it never touches the browser.
 */

"use strict";

// Load environment variables from .env BEFORE anything else
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

// Route handlers
const chatRouter = require("./routes/chat");

// ---------------------------------------------------------------------------
// Validate required environment variables on startup
// ---------------------------------------------------------------------------
if (!process.env.OPENAI_API_KEY) {
  console.error("❌  OPENAI_API_KEY is not set. Create a .env file (see .env.example).");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Create Express app
// ---------------------------------------------------------------------------
const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

// Parse incoming JSON bodies (required for reading req.body)
app.use(express.json({ limit: "50kb" }));

// Enable CORS — in production you would lock this to your frontend domain
app.use(
  cors({
    origin: process.env.NODE_ENV === "production" ? process.env.FRONTEND_URL : "*",
    methods: ["GET", "POST"],
  })
);

// Serve the static frontend files from the client/ directory
app.use(express.static(path.join(__dirname, "../client")));

// Simple request logger for development
if (process.env.NODE_ENV !== "production") {
  app.use((req, res, next) => {
    const ts = new Date().toISOString();
    console.log(`[${ts}] ${req.method} ${req.url}`);
    next();
  });
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------
app.use("/api/chat", chatRouter);

// Health-check endpoint — useful for uptime monitors and deployment checks
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
  });
});

// Catch-all: serve index.html for any unknown routes (SPA fallback)
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/index.html"));
});

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------
app.use((err, req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "An unexpected server error occurred." });
});

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`\n✅  AI Customer Support Assistant is running`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Mode:    ${process.env.NODE_ENV || "development"}`);
  console.log(`   Model:   ${process.env.OPENAI_MODEL || "gpt-4o-mini"}\n`);
});

module.exports = app; // exported for testing
