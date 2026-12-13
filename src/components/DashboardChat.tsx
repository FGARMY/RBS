"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Send, Sparkles, Loader2, Download, ArrowUpRight } from "lucide-react";

interface ActionLink {
  label: string;
  href: string;
  download?: boolean;
}

interface ChatMsg {
  id: number;
  role: "user" | "assistant";
  text: string;
  links?: ActionLink[];
}

const SUGGESTIONS = [
  "Sync my GitHub repos",
  "Find remote DevOps jobs",
  "Add Docker Swarm & Helm skills",
  "Download my Master Resume PDF",
];

export function DashboardChat({
  onActionComplete,
}: {
  onActionComplete?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 0,
      role: "assistant",
      text: "Tell me what to do — add skills/internships/projects, sync a GitHub repo, fetch matching jobs, tailor a resume to a JD, or export a PDF.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");
    const userMsg: ChatMsg = { id: Date.now(), role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Request failed");

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: json.reply || "Done!",
          links: json.links || [],
        },
      ]);

      if (json.mutated && onActionComplete) {
        onActionComplete();
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: `Error: ${err instanceof Error ? err.message : "Could not complete task"}`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Sparkles className="w-4 h-4 text-indigo-500" /> AI Assistant — Type a Task
        </div>
        <span className="text-[11px] text-slate-500">Powered by Gemini</span>
      </div>

      {/* Messages */}
      <div className="p-4 space-y-3 max-h-72 overflow-y-auto">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              }`}
            >
              {m.text}
            </div>
            {m.links && m.links.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {m.links.map((l, idx) =>
                  l.download ? (
                    <a
                      key={idx}
                      href={l.href}
                      download
                      className="min-h-9 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> {l.label}
                    </a>
                  ) : (
                    <Link
                      key={idx}
                      href={l.href}
                      className="min-h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1"
                    >
                      {l.label} <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Performing task...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Chips */}
      <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => sendMessage(s)}
            className="min-h-8 px-3 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 hover:border-indigo-400"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
      >
        <input
          className="flex-1 min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
          placeholder='Ask anything... e.g. "Add AWS CCP cert" or "Find SRE jobs"'
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send command"
          className="min-h-11 min-w-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
    </section>
  );
}
