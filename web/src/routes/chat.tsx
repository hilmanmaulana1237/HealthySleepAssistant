import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BookOpenCheck,
  ChevronDown,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Lock,
  RotateCcw,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import {
  buildPdfPageUrl,
  ChatErrorResponseSchema,
  ChatResponseSchema,
  countCodePoints,
  dedupeSourcesByPage,
  formatSourceLabel,
  MAX_HISTORY_ITEMS,
  MAX_QUESTION_CHARS,
  type ChatBlock,
  type ChatHistoryItem,
  type ChatMode,
  type ChatOutcome,
  type ChatSource,
} from "@/lib/chat-contract";

type TopicSlug = "insomnia" | "rem" | "kafein" | "apnea";

const TOPIC_TO_QUESTION: Record<TopicSlug, string> = {
  insomnia: "Apa itu insomnia?",
  rem: "Apa bedanya REM dan non-REM?",
  kafein: "Mengapa kafein dapat mengganggu tidur?",
  apnea: "Apa itu sleep apnea menurut panduan NIH?",
};

export const Route = createFileRoute("/chat")({
  validateSearch: (search: Record<string, unknown>): { topik?: TopicSlug } => {
    const raw = typeof search["topik"] === "string" ? search["topik"] : undefined;
    if (raw === "insomnia" || raw === "rem" || raw === "kafein" || raw === "apnea") {
      return { topik: raw };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Tanya AI — HealthySleep Assistant" },
      {
        name: "description",
        content:
          "Tanya jawab edukasi kesehatan tidur berbahasa Indonesia berbasis RAG dari panduan NIH Your Guide to Healthy Sleep (2011).",
      },
    ],
  }),
  component: ChatPage,
});

const QUICK_QUESTIONS = [
  "Apa itu insomnia?",
  "Apa bedanya REM dan non-REM?",
  "Mengapa kafein dapat mengganggu tidur?",
  "Apa itu sleep apnea menurut panduan NIH?",
] as const;

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  outcome?: ChatOutcome;
  mode?: ChatMode;
  text?: string;
  blocks?: ChatBlock[];
  sources?: ChatSource[];
  pending?: boolean;
};

type RequestErrorState = {
  question: string;
  code: string;
  message: string;
  retryable: boolean;
};

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  outcome: "answered",
  text: "Tanyakan topik seputar tidur. Jawaban merujuk pada panduan NIH Your Guide to Healthy Sleep, revisi 2011.",
};

const OUTCOME_BADGE: Record<
  Exclude<ChatOutcome, "answered">,
  { label: string; className: string; icon: typeof Info }
> = {
  outside_scope: {
    label: "Di luar cakupan panduan",
    className: "border-indigo-200 bg-indigo-50 text-indigo-950",
    icon: Info,
  },
  clarification: {
    label: "Perlu pertanyaan lebih spesifik",
    className: "border-violet-200 bg-violet-50 text-violet-950",
    icon: HelpCircle,
  },
  medical_boundary: {
    label: "Batas edukasi medis",
    className: "border-amber-300 bg-amber-50 text-amber-950",
    icon: AlertTriangle,
  },
  urgent_help: {
    label: "Prioritas bantuan darurat",
    className: "border-destructive/50 bg-red-50 text-red-950",
    icon: ShieldAlert,
  },
  privacy_boundary: {
    label: "Privasi & data pribadi",
    className: "border-slate-300 bg-slate-50 text-slate-900",
    icon: Lock,
  },
};

function buildHistoryForRequest(messages: ChatMessage[]): ChatHistoryItem[] {
  const successfulTurns: ChatHistoryItem[] = [];
  for (const msg of messages) {
    if (msg.id === "welcome" || msg.pending) continue;
    if (msg.role === "user" && msg.text) {
      successfulTurns.push({ role: "user", content: msg.text });
      continue;
    }
    if (msg.role === "assistant" && msg.outcome === "answered") {
      const joined = (msg.blocks ?? [])
        .map((b) => b.text)
        .join("\n\n")
        .trim();
      if (joined) {
        successfulTurns.push({
          role: "assistant",
          content: [...joined].slice(0, MAX_QUESTION_CHARS).join(""),
        });
      }
    }
  }
  return successfulTurns.slice(-MAX_HISTORY_ITEMS);
}

export function ChatPage({ initialTopik }: { initialTopik?: TopicSlug } = {}) {
  const search = useSearch({ strict: false }) as { topik?: TopicSlug };
  const topik = initialTopik ?? search?.topik;
  const [msgs, setMsgs] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState(() => (topik ? TOPIC_TO_QUESTION[topik] : ""));
  const [busy, setBusy] = useState(false);
  const [lastMode, setLastMode] = useState<ChatMode | null>(null);
  const [errorState, setErrorState] = useState<RequestErrorState | null>(null);
  const [expandedExcerpts, setExpandedExcerpts] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionEpochRef = useRef(0);

  useEffect(() => {
    if (topik) {
      setInput(TOPIC_TO_QUESTION[topik]);
    }
  }, [topik]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [msgs, errorState]);

  useEffect(() => {
    return () => {
      sessionEpochRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  const resetChat = () => {
    sessionEpochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setErrorState(null);
    setExpandedExcerpts({});
    setMsgs([INITIAL_MESSAGE]);
  };

  const sendQuestion = async (rawText: string, options?: { isRetry?: boolean }) => {
    const trimmed = rawText.trim();
    if (!trimmed || busy) return;

    if (countCodePoints(trimmed) > MAX_QUESTION_CHARS) {
      setErrorState({
        question: trimmed,
        code: "INVALID_REQUEST",
        message: `Pertanyaan maksimal ${MAX_QUESTION_CHARS} karakter.`,
        retryable: false,
      });
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorState({
        question: trimmed,
        code: "OFFLINE",
        message:
          "Perangkat sedang offline. Sambungkan ke internet untuk mengajukan pertanyaan baru.",
        retryable: true,
      });
      return;
    }

    const epoch = sessionEpochRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => {
      controller.abort(new DOMException("Client timeout", "TimeoutError"));
    }, 25_000);

    const history = buildHistoryForRequest(msgs);
    const assistantId = crypto.randomUUID();
    const nextMsgs: ChatMessage[] = options?.isRetry
      ? [...msgs, { id: assistantId, role: "assistant", pending: true }]
      : [
          ...msgs,
          { id: crypto.randomUUID(), role: "user", text: trimmed },
          { id: assistantId, role: "assistant", pending: true },
        ];

    setMsgs(nextMsgs);
    if (!options?.isRetry) {
      setInput("");
    }
    setErrorState(null);
    setBusy(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ question: trimmed, history }),
      });

      const data: unknown = await res.json().catch(() => null);
      if (sessionEpochRef.current !== epoch) return;

      if (!res.ok) {
        const parsedErr = ChatErrorResponseSchema.safeParse(data);
        setMsgs((prev) => prev.filter((m) => m.id !== assistantId));
        setErrorState({
          question: trimmed,
          code: parsedErr.success ? parsedErr.data.error.code : "SERVICE_UNAVAILABLE",
          message: parsedErr.success
            ? parsedErr.data.error.message
            : "Layanan mengalami gangguan. Silakan coba lagi.",
          retryable: parsedErr.success ? parsedErr.data.error.retryable : true,
        });
        return;
      }

      const parsedOk = ChatResponseSchema.safeParse(data);
      if (!parsedOk.success) {
        setMsgs((prev) => prev.filter((m) => m.id !== assistantId));
        setErrorState({
          question: trimmed,
          code: "INVALID_UPSTREAM_RESPONSE",
          message: "Format jawaban dari server tidak valid. Rujukan tidak dapat diverifikasi.",
          retryable: true,
        });
        return;
      }

      const payload = parsedOk.data;
      setLastMode(payload.mode);
      setMsgs((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                id: assistantId,
                role: "assistant",
                outcome: payload.outcome,
                mode: payload.mode,
                ...(payload.message !== undefined ? { text: payload.message } : {}),
                blocks: payload.blocks,
                sources: payload.sources,
                pending: false,
              }
            : m,
        ),
      );
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setMsgs((prev) => prev.filter((m) => m.id !== assistantId));
      const isTimeout = err instanceof DOMException && err.name === "TimeoutError";
      setErrorState({
        question: trimmed,
        code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
        message: isTimeout
          ? "Permintaan melebihi batas waktu 25 detik. Silakan coba lagi."
          : "Gagal terhubung ke server HealthySleep. Periksa koneksi Anda lalu coba lagi.",
        retryable: true,
      });
    } finally {
      clearTimeout(timeoutId);
      if (sessionEpochRef.current === epoch) {
        setBusy(false);
      }
    }
  };

  const toggleExcerpt = (key: string) => {
    setExpandedExcerpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const charCount = countCodePoints(input);
  const headerBadge =
    lastMode === "mock" ? "Mode demo" : lastMode === "live" ? "RAG · Gemini" : "NIH 2011 · RAG";

  return (
    <div className="flex min-h-[calc(100vh-8.5rem)] flex-col pb-36">
      <PageHeader
        title="Tanya AI"
        sub="Edukasi kesehatan tidur berbasis panduan NIH (Revisi 2011)"
        badge={headerBadge}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-secondary/45 px-4 py-2 text-[11px] text-secondary-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
          Untuk edukasi umum · riwayat bersifat sementara
        </span>
        {msgs.length > 1 && (
          <button
            type="button"
            onClick={resetChat}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm transition hover:bg-secondary"
          >
            <RotateCcw className="h-3 w-3" />
            Chat baru
          </button>
        )}
      </div>

      {lastMode === "mock" && (
        <div
          role="status"
          className="mx-4 mt-3 flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/90 px-3.5 py-2 text-xs text-indigo-950"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            <strong>Mode demo</strong> aktif — jawaban berasal dari fixture contoh lokal, bukan
            generasi Gemini live.
          </span>
        </div>
      )}

      <div className="sr-only" role="status" aria-live="polite">
        {busy ? "Sedang mencari bukti di panduan NIH dan menyusun jawaban." : ""}
      </div>

      <div className="flex-1 space-y-3.5 p-4">
        {msgs.map((m) => {
          const isUser = m.role === "user";
          const uniqueSources = m.sources ? dedupeSourcesByPage(m.sources) : [];
          const boundaryStyle =
            m.outcome && m.outcome !== "answered" ? OUTCOME_BADGE[m.outcome] : null;
          const BoundaryIcon = boundaryStyle?.icon;

          return (
            <div
              key={m.id}
              className={`animate-fade-up ${
                isUser ? "flex justify-end" : "flex items-start gap-2.5"
              }`}
            >
              {!isUser && (
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                  <Sparkles className="h-4 w-4" />
                </span>
              )}

              <div
                className={
                  isUser
                    ? "max-w-[82%] break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm"
                    : "surface-card min-w-0 flex-1 space-y-2.5 break-words rounded-2xl rounded-tl-md px-4 py-3 text-sm leading-relaxed"
                }
              >
                {isUser ? (
                  <p className="whitespace-pre-line">{m.text}</p>
                ) : m.pending ? (
                  <div className="flex items-center gap-1.5 py-1" aria-label="Menyusun jawaban">
                    <span className="animate-dot-1 h-2 w-2 rounded-full bg-primary" />
                    <span className="animate-dot-2 h-2 w-2 rounded-full bg-primary" />
                    <span className="animate-dot-3 h-2 w-2 rounded-full bg-primary" />
                  </div>
                ) : (
                  <>
                    {m.mode === "mock" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-primary">
                        Mode demo
                      </span>
                    )}

                    {boundaryStyle && BoundaryIcon && (
                      <div
                        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${boundaryStyle.className}`}
                      >
                        <BoundaryIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{boundaryStyle.label}</span>
                      </div>
                    )}

                    {m.blocks && m.blocks.length > 0 ? (
                      <div className="space-y-2.5">
                        {m.blocks.map((block, bIdx) => (
                          <p key={`${m.id}-b-${bIdx}`} className="whitespace-pre-line">
                            {block.text}
                          </p>
                        ))}
                      </div>
                    ) : (
                      m.text && <p className="whitespace-pre-line">{m.text}</p>
                    )}

                    {uniqueSources.length > 0 && (
                      <div className="space-y-2 border-t pt-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          Rujukan Panduan NIH (2011)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {uniqueSources.map((src) => (
                            <a
                              key={src.id}
                              href={buildPdfPageUrl(src.pdfPage)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/20 bg-secondary px-3 py-1 text-[11px] font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
                            >
                              <FileText className="h-3 w-3 shrink-0" />
                              <span>{formatSourceLabel(src)}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>

                        {uniqueSources.some((s) => Boolean(s.excerpt)) && (
                          <div className="space-y-1.5 pt-0.5">
                            {uniqueSources.map((src) => {
                              if (!src.excerpt) return null;
                              const key = `${m.id}:${src.id}`;
                              const isOpen = Boolean(expandedExcerpts[key]);
                              return (
                                <div key={key} className="rounded-xl border bg-background/60">
                                  <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => toggleExcerpt(key)}
                                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-semibold text-foreground"
                                  >
                                    <span className="truncate">
                                      Cuplikan asli (Inggris) · {formatSourceLabel(src)}
                                      {src.section ? ` — ${src.section}` : ""}
                                    </span>
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                                        isOpen ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                  {isOpen && (
                                    <p className="border-t px-3 py-2 text-xs italic leading-relaxed text-muted-foreground">
                                      “{src.excerpt}”
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <p className="text-[10px] leading-snug text-muted-foreground">
                          Jika penampil PDF tidak otomatis melompat ke halaman, buka nomor halaman
                          PDF yang tertera secara manual.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {errorState && (
          <div
            role="alert"
            aria-live="assertive"
            className="animate-fade-up rounded-2xl border border-destructive/40 bg-red-50/90 p-3.5 text-xs text-red-950"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-semibold">{errorState.message}</p>
                <div className="flex flex-wrap gap-2">
                  {errorState.retryable && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendQuestion(errorState.question, { isRetry: true })}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Coba lagi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setErrorState(null)}
                    className="inline-flex min-h-[36px] items-center rounded-xl border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {msgs.length === 1 && !errorState && (
          <div className="space-y-2 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Pertanyaan Cepat
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent("healthysleep-tour-tried", { detail: "chat-input" }),
                    );
                    sendQuestion(q);
                  }}
                  className="surface-card interactive-card flex min-h-[52px] items-center justify-between gap-2 rounded-2xl p-3 text-left text-xs font-semibold text-foreground transition hover:border-primary/40 disabled:opacity-50"
                >
                  <span className="leading-snug">{q}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={endRef} className="h-2 scroll-mb-40" />
      </div>

      <div
        data-tour="chat-input"
        className="fixed bottom-[calc(6.3rem+env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-[416px] -translate-x-1/2 space-y-1.5"
      >
        <p className="px-1 text-center text-[10px] font-medium text-muted-foreground">
          Untuk edukasi umum. Hindari menyertakan data pribadi atau riwayat medis.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="surface-card flex items-center gap-2 rounded-2xl border bg-card/95 p-1.5 pl-3.5 shadow-soft backdrop-blur-md"
        >
          <input
            aria-label="Pertanyaan kesehatan tidur"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_QUESTION_CHARS}
            placeholder="Tanyakan seputar kesehatan tidur…"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {charCount > 800 && (
            <span className="shrink-0 text-[10px] font-semibold text-muted-foreground">
              {charCount}/{MAX_QUESTION_CHARS}
            </span>
          )}
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Kirim pertanyaan"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm transition active:scale-95 disabled:opacity-40"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
