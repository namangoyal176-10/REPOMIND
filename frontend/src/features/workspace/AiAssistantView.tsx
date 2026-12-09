"use client";

import React, { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/services/api";
import type { Citation } from "@/types/repomind";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  retrieval_mode?: string;
}

const SUGGESTED_QUESTIONS = [
  "What does this repository do?",
  "Explain the project architecture.",
  "Where is the application entry point?",
  "Which files should I study first?",
  "How can I contribute to this project?",
];

export function AiAssistantView({
  analysisId,
  aiEnabled,
  onOpenFile,
}: {
  analysisId: string;
  aiEnabled: boolean;
  onOpenFile: (path: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function sendQuestion(text?: string) {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    setInput("");

    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await api.chat(analysisId, q, conversationId);
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.answer,
          citations: res.citations,
          retrieval_mode: res.retrieval_mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: err instanceof Error ? err.message : "Failed to reach AI assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function copyAnswer(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col h-[calc(100vh-11rem)] min-h-[540px] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#8B5CF6]" />
          <span className="font-semibold text-sm">Repository AI Assistant (RAG)</span>
        </div>
        <span
          className={`text-[11px] px-2.5 py-0.5 rounded-full font-mono ${
            aiEnabled
              ? "bg-[#22C55E]/15 text-[#22C55E]"
              : "bg-[#F59E0B]/15 text-[#F59E0B]"
          }`}
        >
          {aiEnabled ? "Gemini RAG Active" : "GEMINI_API_KEY Not Set"}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {!aiEnabled && (
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-xs text-[var(--text-primary)] space-y-1">
            <div className="font-semibold text-[#F59E0B]">Gemini AI Not Configured</div>
            <p className="text-[var(--text-secondary)]">
              Add <code>GEMINI_API_KEY</code> to <code>backend/.env</code> (from{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="underline text-[#22D3EE]"
              >
                Google AI Studio
              </a>
              ) and restart the backend to enable repository-aware RAG chat.
            </p>
          </div>
        )}

        {messages.length === 0 && (
          <div className="space-y-4 py-6">
            <div className="text-center space-y-1">
              <Sparkles className="w-7 h-7 text-[#8B5CF6] mx-auto" />
              <h3 className="font-semibold text-base">Ask Anything About This Codebase</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Answers are grounded in retrieved source chunks with verified file & line citations.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[#8B5CF6] text-xs transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/20 text-[#8B5CF6] flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-3xl rounded-2xl p-4 space-y-3 ${
                msg.role === "user"
                  ? "bg-[#8B5CF6] text-white text-sm"
                  : "bg-[var(--bg-secondary)] border border-[var(--border-color)] text-sm"
              }`}
            >
              {msg.role === "user" ? (
                <p>{msg.content}</p>
              ) : (
                <>
                  <div className="prose prose-invert prose-sm max-w-none text-[var(--text-primary)]">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-color)] space-y-1.5">
                      <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Verified Source Citations ({msg.retrieval_mode})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {msg.citations.map((cit, i) => (
                          <div
                            key={`${cit.file_path}-${cit.start_line}-${i}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[11px] font-mono"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenFile(cit.file_path)}
                              className="text-[#22D3EE] hover:underline cursor-pointer"
                            >
                              {cit.file_path}:{cit.start_line}-{cit.end_line}
                            </button>
                            <a
                              href={cit.github_url}
                              target="_blank"
                              rel="noreferrer"
                              aria-label="Open citation on GitHub"
                              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyAnswer(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-[#22C55E]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === msg.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                </>
              )}
            </div>

            {msg.role === "user" && (
              <div className="w-7 h-7 rounded-lg bg-[#22D3EE]/20 text-[#22D3EE] flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
            Retrieving relevant code chunks and generating grounded response...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion();
        }}
        className="p-3 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about architecture, entry points, auth, or how to contribute..."
          className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] focus:border-[#8B5CF6] rounded-xl px-4 py-2.5 text-sm focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Send
        </button>
      </form>
    </div>
  );
}
