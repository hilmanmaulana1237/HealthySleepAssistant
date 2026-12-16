import { z } from "zod";

export const MAX_BODY_BYTES = 32 * 1024;
export const MAX_QUESTION_CHARS = 1000;
export const MAX_HISTORY_ITEMS = 4;
export const MAX_HISTORY_CONTENT_CHARS = 1000;
export const MAX_ANSWER_BLOCK_CHARS = 1000;
export const MAX_ANSWER_BLOCKS = 4;
export const PDF_PAGE_MIN = 1;
export const PDF_PAGE_MAX = 72;

export const SOURCE_PDF_PATH = "/sources/healthy_sleep.pdf";

export const SOURCE_INFO = {
  sourceId: "nih-healthy-sleep-2011",
  title: "Your Guide to Healthy Sleep",
  publisher:
    "National Institutes of Health (NIH) / National Heart, Lung, and Blood Institute (NHLBI)",
  edition: "Revisi Agustus 2011 · NIH Publication No. 11-5271",
  pageCount: 72,
  byteSize: 2_362_874,
  sha256: "11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751",
  nhlbiCatalogUrl: "https://www.nhlbi.nih.gov/resources/your-guide-healthy-sleep",
} as const;

export function countCodePoints(text: string): number {
  let count = 0;
  for (const _ of text) {
    count += 1;
  }
  return count;
}

const trimmedBoundedString = (maxChars: number, label: string) =>
  z
    .string()
    .transform((s) => s.trim())
    .refine((s) => countCodePoints(s) >= 1, {
      message: `${label} tidak boleh kosong.`,
    })
    .refine((s) => countCodePoints(s) <= maxChars, {
      message: `${label} maksimal ${maxChars} karakter.`,
    });

export const ChatHistoryItemSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: trimmedBoundedString(MAX_HISTORY_CONTENT_CHARS, "Isi riwayat"),
  })
  .strict();

export const ChatRequestSchema = z
  .object({
    question: trimmedBoundedString(MAX_QUESTION_CHARS, "Pertanyaan"),
    history: z.array(ChatHistoryItemSchema).max(MAX_HISTORY_ITEMS).default([]),
  })
  .strict();

export type ChatHistoryItem = z.infer<typeof ChatHistoryItemSchema>;
export type ChatRequestPayload = z.infer<typeof ChatRequestSchema>;

export const ChatOutcomeSchema = z.enum([
  "answered",
  "outside_scope",
  "clarification",
  "medical_boundary",
  "urgent_help",
  "privacy_boundary",
]);

export type ChatOutcome = z.infer<typeof ChatOutcomeSchema>;

export const ChatModeSchema = z.enum(["live", "mock"]);
export type ChatMode = z.infer<typeof ChatModeSchema>;

export const ChatBlockSchema = z
  .object({
    text: trimmedBoundedString(MAX_ANSWER_BLOCK_CHARS, "Blok jawaban"),
    sourceIds: z.array(z.string().min(1)).min(1),
  })
  .strict();

export const ChatSourceSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    pdfPage: z.number().int().min(PDF_PAGE_MIN).max(PDF_PAGE_MAX),
    printedPage: z.number().int().min(1).max(PDF_PAGE_MAX).nullable(),
    section: z.string().nullable(),
    excerpt: z.string().max(600).optional(),
  })
  .strict();

export type ChatBlock = z.infer<typeof ChatBlockSchema>;
export type ChatSource = z.infer<typeof ChatSourceSchema>;

export const ChatResponseSchema = z
  .object({
    requestId: z.string().min(1),
    mode: ChatModeSchema,
    outcome: ChatOutcomeSchema,
    blocks: z.array(ChatBlockSchema).max(MAX_ANSWER_BLOCKS),
    sources: z.array(ChatSourceSchema),
    message: z.string().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.outcome === "answered") {
      if (val.blocks.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Outcome answered wajib memiliki minimal satu blok jawaban.",
        });
      }
      const sourceIds = new Set(val.sources.map((s) => s.id));
      if (sourceIds.size !== val.sources.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Daftar sumber mengandung ID duplikat.",
        });
      }
      const referencedIds = new Set<string>();
      for (const block of val.blocks) {
        for (const sid of block.sourceIds) {
          referencedIds.add(sid);
          if (!sourceIds.has(sid)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Blok merujuk ID sumber yang tidak ada: ${sid}.`,
            });
          }
        }
      }
      for (const sid of sourceIds) {
        if (!referencedIds.has(sid)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Daftar sumber memuat ID yang tidak dirujuk blok: ${sid}.`,
          });
        }
      }
    } else {
      if (val.blocks.length !== 0 || val.sources.length !== 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Outcome non-answered harus memiliki blocks dan sources kosong.",
        });
      }
      if (!val.message || !val.message.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Outcome non-answered wajib memiliki message.",
        });
      }
    }
  });

export type ChatResponsePayload = z.infer<typeof ChatResponseSchema>;

export const ChatErrorCodeSchema = z.enum([
  "INVALID_REQUEST",
  "ORIGIN_DENIED",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "INVALID_UPSTREAM_RESPONSE",
  "SERVICE_UNAVAILABLE",
  "TIMEOUT",
]);

export type ChatErrorCode = z.infer<typeof ChatErrorCodeSchema>;

export const ChatErrorResponseSchema = z
  .object({
    requestId: z.string().min(1),
    error: z
      .object({
        code: ChatErrorCodeSchema,
        message: z.string().min(1),
        retryable: z.boolean(),
      })
      .strict(),
  })
  .strict();

export type ChatErrorResponsePayload = z.infer<typeof ChatErrorResponseSchema>;

export function buildPdfPageUrl(pdfPage: number): string {
  const clamped = Math.max(PDF_PAGE_MIN, Math.min(PDF_PAGE_MAX, Math.trunc(pdfPage)));
  return `${SOURCE_PDF_PATH}#page=${clamped}`;
}

export function formatSourceLabel(source: Pick<ChatSource, "pdfPage" | "printedPage">): string {
  if (source.printedPage !== null) {
    return `PDF hlm. ${source.pdfPage} · buku hlm. ${source.printedPage}`;
  }
  return `PDF hlm. ${source.pdfPage}`;
}

export function dedupeSourcesByPage(sources: readonly ChatSource[]): ChatSource[] {
  const seen = new Set<number>();
  const out: ChatSource[] = [];
  for (const source of sources) {
    if (seen.has(source.pdfPage)) continue;
    seen.add(source.pdfPage);
    out.push(source);
  }
  return out;
}
