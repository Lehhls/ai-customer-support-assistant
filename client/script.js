/**
 * script.js — Frontend logic for the AI Customer Support Assistant
 *
 * Responsibilities:
 *  1. Capture user input and send it to our backend (/api/chat)
 *  2. Render user and AI messages in the chat area
 *  3. Manage conversation history (sent with each request for context)
 *  4. Handle dark/light mode, character counter, copy, clear
 *
 * Communication flow:
 *   User types → sendMessage() → POST /api/chat (with history) → display reply
 *
 * NOTE: The OpenAI API key is NEVER touched here. It lives only in server/.env
 *       and is used exclusively by the backend.
 */

"use strict";

// ── DOM references ──────────────────────────────────────────────────────────
const messagesArea   = document.getElementById("messagesArea");
const welcomeState   = document.getElementById("welcomeState");
const userInput      = document.getElementById("userInput");
const sendBtn        = document.getElementById("sendBtn");
const charCurrent    = document.getElementById("charCurrent");
const charCount      = document.getElementById("charCount");
const inputWrapper   = document.getElementById("inputWrapper");

// Sidebar controls
const themeToggle       = document.getElementById("themeToggle");
const themeToggleMobile = document.getElementById("themeToggleMobile");
const clearChat         = document.getElementById("clearChat");
const clearChatMobile   = document.getElementById("clearChatMobile");

// ── State ────────────────────────────────────────────────────────────────────
/**
 * conversationHistory stores the running list of messages in the format
 * OpenAI expects: [{ role: "user"|"assistant", content: "..." }, ...]
 * This is sent to the backend with every request so the AI has context.
 */
let conversationHistory = [];
let isLoading = false;

// ── Initialise ───────────────────────────────────────────────────────────────
(function init() {
  // Restore saved theme preference
  const savedTheme = localStorage.getItem("theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);

  // Wire up suggestion chips in the welcome state
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const msg = chip.dataset.msg;
      if (msg) submitMessage(msg);
    });
  });

  // Textarea auto-resize + character counter
  userInput.addEventListener("input", handleInputChange);

  // Send on Enter (but Shift+Enter inserts newline)
  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) submitMessage();
    }
  });

  // Send button click
  sendBtn.addEventListener("click", () => submitMessage());

  // Theme toggles (sidebar + mobile topbar)
  [themeToggle, themeToggleMobile].forEach((btn) =>
    btn?.addEventListener("click", toggleTheme)
  );

  // Clear chat buttons (sidebar + mobile topbar)
  [clearChat, clearChatMobile].forEach((btn) =>
    btn?.addEventListener("click", clearConversation)
  );
})();

// ── Input handling ──────────────────────────────────────────────────────────
function handleInputChange() {
  const len = userInput.value.length;

  // Update character counter
  charCurrent.textContent = len;
  charCount.classList.toggle("warn",  len > 1800);
  charCount.classList.toggle("limit", len >= 2000);

  // Enable/disable the send button
  sendBtn.disabled = len === 0 || isLoading;

  // Auto-resize textarea (max-height is controlled via CSS)
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 180) + "px";
}

// ── Send a message ──────────────────────────────────────────────────────────
/**
 * submitMessage — called when the user sends a message either by:
 *   - typing and pressing Enter / clicking the send button
 *   - clicking one of the suggestion chips (passes msg directly)
 */
async function submitMessage(prefillText) {
  const text = (prefillText || userInput.value).trim();
  if (!text || isLoading) return;

  // Hide welcome state on first message
  if (welcomeState) welcomeState.remove();

  // Clear input field and reset height
  userInput.value = "";
  userInput.style.height = "auto";
  charCurrent.textContent = "0";
  charCount.classList.remove("warn", "limit");
  sendBtn.disabled = true;

  // Render the user's message in the chat
  appendMessage("user", text);

  // Push to history (the AI will see this as context)
  conversationHistory.push({ role: "user", content: text });

  // Show typing indicator while waiting
  const typingEl = showTypingIndicator();
  isLoading = true;

  try {
    // ── Network request to our backend ──────────────────────────────
    // The backend forwards this to OpenAI, appending the system prompt.
    // We include the full history so the model has conversation context.
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: conversationHistory.slice(0, -1), // exclude the just-added user msg (server adds it)
      }),
    });

    // Remove typing indicator
    typingEl.remove();

    if (!response.ok) {
      // Parse error message from backend
      let errorMsg = "Something went wrong. Please try again.";
      try {
        const data = await response.json();
        errorMsg = data.error || errorMsg;
      } catch (_) {}
      showError(errorMsg);
      // Remove the failed user message from history
      conversationHistory.pop();
      return;
    }

    const data = await response.json();
    const reply = data.reply;

    // Push AI reply to history for future context
    conversationHistory.push({ role: "assistant", content: reply });

    // Render AI reply
    appendMessage("ai", reply);

  } catch (err) {
    typingEl.remove();

    if (err.name === "TypeError" && err.message.includes("fetch")) {
      showError("Cannot connect to the server. Make sure the backend is running on port 3000.");
    } else {
      showError("An unexpected error occurred. Please try again.");
    }

    // Roll back the user message from history since we didn't get a reply
    conversationHistory.pop();
  } finally {
    isLoading = false;
    sendBtn.disabled = userInput.value.trim().length === 0;
  }
}

// ── Render functions ────────────────────────────────────────────────────────

/**
 * appendMessage — creates and inserts a chat bubble into the messages area.
 * @param {"user"|"ai"} role
 * @param {string} content  Raw message text
 */
function appendMessage(role, content) {
  const row = document.createElement("div");
  row.className = `message-row ${role}`;
  row.setAttribute("role", "article");
  row.setAttribute("aria-label", role === "user" ? "Your message" : "AI response");

  // Avatar
  const avatar = document.createElement("div");
  avatar.className = `avatar ${role === "ai" ? "ai-avatar" : "user-avatar"}`;
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = role === "ai" ? "AI" : "You";

  // Bubble wrapper (bubble + meta row)
  const wrap = document.createElement("div");
  wrap.className = "bubble-wrap";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  // Use simple markdown rendering for AI responses
  bubble.innerHTML = role === "ai" ? renderMarkdown(content) : escapeHtml(content).replace(/\n/g, "<br>");

  // Meta row: timestamp + copy button
  const meta = document.createElement("div");
  meta.className = "bubble-meta";

  const ts = document.createElement("span");
  ts.className = "timestamp";
  ts.textContent = formatTime(new Date());

  meta.appendChild(ts);

  // Copy button (only on AI messages)
  if (role === "ai") {
    const copyBtn = document.createElement("button");
    copyBtn.className = "copy-btn";
    copyBtn.setAttribute("aria-label", "Copy response to clipboard");
    copyBtn.innerHTML = `
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      Copy
    `;
    copyBtn.addEventListener("click", () => copyToClipboard(content, copyBtn));
    meta.appendChild(copyBtn);
  }

  wrap.appendChild(bubble);
  wrap.appendChild(meta);

  row.appendChild(avatar);
  row.appendChild(wrap);

  messagesArea.appendChild(row);
  scrollToBottom();
}

/**
 * showTypingIndicator — inserts the animated "…" typing bubble.
 * Returns the element so the caller can remove it later.
 */
function showTypingIndicator() {
  const row = document.createElement("div");
  row.className = "typing-row";
  row.setAttribute("aria-label", "AI is typing");
  row.setAttribute("role", "status");

  const avatar = document.createElement("div");
  avatar.className = "avatar ai-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "AI";

  const bubble = document.createElement("div");
  bubble.className = "typing-bubble";
  bubble.innerHTML = `
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
  `;

  row.appendChild(avatar);
  row.appendChild(bubble);
  messagesArea.appendChild(row);
  scrollToBottom();
  return row;
}

/**
 * showError — displays an inline error banner in the chat area.
 */
function showError(message) {
  const banner = document.createElement("div");
  banner.className = "error-banner";
  banner.setAttribute("role", "alert");
  banner.innerHTML = `
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;width:18px;height:18px;">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
    ${escapeHtml(message)}
  `;
  messagesArea.appendChild(banner);
  scrollToBottom();

  // Auto-dismiss after 6 s
  setTimeout(() => banner.remove(), 6000);
}

// ── Helper: simple Markdown-ish renderer ─────────────────────────────────────
/**
 * renderMarkdown — converts a subset of Markdown to HTML.
 * Handles: bold, italic, inline code, code blocks, unordered/ordered lists,
 *          and line-breaks. Good enough for customer support replies.
 */
function renderMarkdown(text) {
  // Escape HTML first to prevent XSS
  let html = escapeHtml(text);

  // Code blocks (``` ... ```)
  html = html.replace(/```[\w]*\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>");

  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold **text** or __text__
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/__(.+?)__/g, "<strong>$1</strong>");

  // Italic *text* or _text_
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  html = html.replace(/_([^_]+)_/g, "<em>$1</em>");

  // Convert lines starting with "- " or "* " to <ul>
  html = html.replace(/((?:^|\n)[*-] .+)+/g, (match) => {
    const items = match.trim().split("\n").map((l) =>
      `<li>${l.replace(/^[*-] /, "")}</li>`
    );
    return `<ul>${items.join("")}</ul>`;
  });

  // Ordered lists: "1. " "2. " etc.
  html = html.replace(/((?:^|\n)\d+\. .+)+/g, (match) => {
    const items = match.trim().split("\n").map((l) =>
      `<li>${l.replace(/^\d+\. /, "")}</li>`
    );
    return `<ol>${items.join("")}</ol>`;
  });

  // Paragraphs (double newline)
  html = html.replace(/\n\n/g, "</p><p>");

  // Single newlines (inside paragraphs)
  html = html.replace(/\n/g, "<br>");

  return `<p>${html}</p>`;
}

// ── Utility helpers ─────────────────────────────────────────────────────────

/** Prevent XSS by escaping HTML special characters */
function escapeHtml(str) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(str).replace(/[&<>"']/g, (m) => map[m]);
}

/** Format a Date as "HH:MM" */
function formatTime(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Scroll the messages area to the very bottom */
function scrollToBottom() {
  messagesArea.scrollTo({ top: messagesArea.scrollHeight, behavior: "smooth" });
}

/**
 * copyToClipboard — copies text and briefly marks the button as "Copied".
 * Falls back to a textarea trick if the Clipboard API isn't available.
 */
async function copyToClipboard(text, btn) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      // Fallback for older browsers
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }

    btn.classList.add("copied");
    btn.innerHTML = `
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      Copied!
    `;

    setTimeout(() => {
      btn.classList.remove("copied");
      btn.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
        </svg>
        Copy
      `;
    }, 2000);

  } catch (err) {
    console.error("Copy failed:", err);
  }
}

// ── Theme toggle ─────────────────────────────────────────────────────────────
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next    = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
}

// ── Clear conversation ────────────────────────────────────────────────────────
function clearConversation() {
  if (!confirm("Clear the conversation? This cannot be undone.")) return;

  // Remove all chat messages (but keep the area element itself)
  messagesArea.innerHTML = "";
  conversationHistory = [];

  // Re-insert the welcome state
  const welcome = buildWelcomeState();
  messagesArea.appendChild(welcome);
}

/** Rebuild the welcome state DOM (needed after clearing) */
function buildWelcomeState() {
  const div = document.createElement("div");
  div.className = "welcome-state";
  div.id = "welcomeState";
  div.innerHTML = `
    <div class="welcome-icon" aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 28 28" fill="none">
        <rect width="28" height="28" rx="8" fill="url(#wg2)"/>
        <path d="M8 14h4l2-5 4 10 2-5h4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <defs>
          <linearGradient id="wg2" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stop-color="#6366F1"/><stop offset="1" stop-color="#8B5CF6"/>
          </linearGradient>
        </defs>
      </svg>
    </div>
    <h2 class="welcome-title">How can I help you today?</h2>
    <p class="welcome-sub">Ask me anything about your account, our products, or technical issues.</p>
    <div class="suggestion-chips" role="list">
      <button class="chip" data-msg="How do I reset my password?">Reset my password</button>
      <button class="chip" data-msg="What plans do you offer and what's included?">View pricing plans</button>
      <button class="chip" data-msg="I'm having trouble connecting the API. Can you help?">API troubleshooting</button>
      <button class="chip" data-msg="How do I cancel my subscription?">Cancel subscription</button>
      <button class="chip" data-msg="Can I export my data?">Export my data</button>
      <button class="chip" data-msg="How do I add team members to my account?">Add team members</button>
    </div>
  `;

  // Rewire chip click handlers
  div.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const msg = chip.dataset.msg;
      if (msg) submitMessage(msg);
    });
  });

  return div;
}
