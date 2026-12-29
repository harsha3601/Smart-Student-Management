import { useEffect, useRef, useState } from 'react';
import { Copy, Check, Send, Trash2 } from 'lucide-react';
import { getAttendancePct, getAverageMarks } from '../data/seed';
import type { CampusDataState, ChatMessage, UserRole } from '../types';
import { buildCampusContextSummary, postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';
import { MarkdownView } from './MarkdownView';

interface CampusChatbotProps {
  data: CampusDataState;
  role: UserRole;
}

const STARTER_PROMPTS: Record<UserRole, string[]> = {
  student: [
    'Which AI & computing labs are available right now?',
    'What is the minimum attendance rule for exams?',
    'When is the Smart Campus AI Hackathon and how many seats remain?',
    'Explain the UG26AI1101 PBL evaluation rubric marks.',
  ],
  faculty: [
    'How can I support students below 75% attendance ethically?',
    'Summarize upcoming events hosted in Block A and Block C.',
    'Draft a brief reminder message for Week 14 PBL submissions.',
    'Which classrooms or seminar halls are currently booked?',
  ],
  admin: [
    'Summarize our current campus resource utilization.',
    'What are the key academic policies covered in this portal?',
    'How should we prioritize student feedback themes ethically?',
    'Give me a concise briefing of upcoming campus events.',
  ],
};

function makeWelcomeMessage(role: UserRole): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    content: `Hello! I am the GM University Smart Campus Assistant, grounded in live campus data for your **${role}** perspective. Ask me about courses, **UG26AI1101** guidelines, attendance policies, upcoming events, labs, or campus administration.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

export function CampusChatbot({ data, role }: CampusChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [makeWelcomeMessage(role)]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastPromptRef = useRef<string>('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;

    lastPromptRef.current = prompt;
    setError(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const avgMarks = data.students.length
        ? Number((data.students.reduce((s, st) => s + getAverageMarks(st), 0) / data.students.length).toFixed(1))
        : 0;
      const avgAttendance = data.students.length
        ? Number((data.students.reduce((s, st) => s + getAttendancePct(st), 0) / data.students.length).toFixed(1))
        : 0;
      const avgRating = data.feedback.length
        ? Number((data.feedback.reduce((s, f) => s + f.rating, 0) / data.feedback.length).toFixed(1))
        : 0;

      const campusContext = buildCampusContextSummary({
        studentsCount: data.students.length,
        avgMarks,
        avgAttendance,
        lowAttendanceNames: data.students
          .filter((s) => getAttendancePct(s) < 75)
          .map((s) => s.usn),
        events: data.events,
        resources: data.resources,
        feedbackCount: data.feedback.length,
        avgRating,
      });

      const response = await postJson<{ reply: string }>('/api/ai/chat', {
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        campusContext,
        role,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: response.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the Campus AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleReset = () => {
    setMessages([makeWelcomeMessage(role)]);
    setError(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Campus AI Chatbot</h1>
          <p className="text-sm text-slate-600 mt-1">
            Answers questions about GM University courses, attendance policy, events, labs, and administration.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear conversation
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Conversation Panel */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg flex flex-col min-h-[540px] max-h-[680px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-500">
                  <span className="font-medium">{msg.role === 'user' ? 'You' : 'Campus Assistant'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                </div>

                {msg.role === 'user' ? (
                  <div className="max-w-[85%] bg-maroon-800 text-white text-sm leading-relaxed px-4 py-2.5 rounded-lg">
                    {msg.content}
                  </div>
                ) : (
                  <div className="max-w-[92%] bg-slate-50 border border-slate-200 px-4 py-3 rounded-lg">
                    <MarkdownView content={msg.content} />
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-700" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex flex-col items-start">
                <div className="text-[11px] text-slate-500 mb-1">Campus Assistant</div>
                <div className="bg-slate-50 border border-slate-200 px-4 py-3 rounded-lg text-sm text-slate-500">
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <ErrorBanner
                message={error}
                onRetry={lastPromptRef.current ? () => sendMessage(lastPromptRef.current) : undefined}
              />
            )}

            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-slate-200 bg-white rounded-b-lg"
          >
            <div className="flex items-end gap-2.5">
              <label htmlFor="campus-chat-input" className="sr-only">
                Ask a campus question
              </label>
              <textarea
                id="campus-chat-input"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask about UG26AI1101, events, labs, or attendance rules..."
                className="flex-1 resize-none rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              AI responses are assistive guidance. Please verify official exam dates, fees, and attendance exemptions with your department advisor.
            </p>
          </form>
        </section>

        {/* Suggested Prompts & Grounding Context */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Suggested Questions</h2>
            <div className="space-y-2">
              {STARTER_PROMPTS[role].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => sendMessage(prompt)}
                  className="w-full text-left px-3 py-2.5 text-xs leading-snug text-slate-700 bg-slate-50 hover:bg-maroon-50 hover:text-maroon-900 border border-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-900">Grounding Scope</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Every reply incorporates anonymized live totals from this workspace:
            </p>
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2 flex justify-between">
                <dt className="text-slate-500">Events indexed</dt>
                <dd className="font-mono tabular-nums text-slate-900">{data.events.length}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-slate-500">Resources indexed</dt>
                <dd className="font-mono tabular-nums text-slate-900">{data.resources.length}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-slate-500">Attendance rule</dt>
                <dd className="font-mono tabular-nums text-slate-900">75% minimum</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-slate-500">Private student records</dt>
                <dd className="text-emerald-800 font-medium">Anonymized</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
