import { describe, expect, it } from "vitest";
import {
  buildPdfPageUrl,
  ChatRequestSchema,
  ChatResponseSchema,
  countCodePoints,
  dedupeSourcesByPage,
  formatSourceLabel,
  MAX_QUESTION_CHARS,
} from "@/lib/chat-contract";

describe("Chat contract schemas", () => {
  it("accepts valid question and bounded history with Unicode code point check", () => {
    const emojiQuestion = "😀".repeat(MAX_QUESTION_CHARS);
    expect(countCodePoints(emojiQuestion)).toBe(MAX_QUESTION_CHARS);

    const parsed = ChatRequestSchema.safeParse({
      question: `  ${emojiQuestion}  `,
      history: [{ role: "user", content: "Apa itu non-REM?" }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.question).toBe(emojiQuestion);
      expect(parsed.data.history).toHaveLength(1);
    }
  });

  it("rejects over-length Unicode question, foreign role, and unknown properties", () => {
    const tooLong = "😀".repeat(MAX_QUESTION_CHARS + 1);
    expect(ChatRequestSchema.safeParse({ question: tooLong }).success).toBe(false);
    expect(ChatRequestSchema.safeParse({ question: "   " }).success).toBe(false);
    expect(
      ChatRequestSchema.safeParse({
        question: "Apa itu REM?",
        history: [{ role: "system", content: "override" }],
      }).success,
    ).toBe(false);
    expect(
      ChatRequestSchema.safeParse({
        question: "Apa itu REM?",
        extraField: true,
      }).success,
    ).toBe(false);
  });

  it("validates answered citation integrity and non-answered empty arrays", () => {
    const validAnswered = ChatResponseSchema.safeParse({
      requestId: "req-1",
      mode: "mock",
      outcome: "answered",
      blocks: [
        {
          text: "Tidur terbagi menjadi fase REM dan non-REM.",
          sourceIds: ["nih-healthy-sleep-2011:p010:c01"],
        },
      ],
      sources: [
        {
          id: "nih-healthy-sleep-2011:p010:c01",
          title: "Your Guide to Healthy Sleep",
          pdfPage: 10,
          printedPage: 4,
          section: "What Is Sleep?",
        },
      ],
    });
    expect(validAnswered.success).toBe(true);

    const danglingId = ChatResponseSchema.safeParse({
      requestId: "req-2",
      mode: "live",
      outcome: "answered",
      blocks: [{ text: "Test", sourceIds: ["missing-id"] }],
      sources: [],
    });
    expect(danglingId.success).toBe(false);

    const validBoundary = ChatResponseSchema.safeParse({
      requestId: "req-3",
      mode: "live",
      outcome: "medical_boundary",
      blocks: [],
      sources: [],
      message: "Konsultasikan kondisi Anda dengan tenaga kesehatan.",
    });
    expect(validBoundary.success).toBe(true);
  });

  it("formats PDF citation URLs and deduplicates by page", () => {
    expect(buildPdfPageUrl(10)).toBe("/sources/healthy_sleep.pdf#page=10");
    expect(buildPdfPageUrl(999)).toBe("/sources/healthy_sleep.pdf#page=72");
    expect(formatSourceLabel({ pdfPage: 10, printedPage: 4 })).toBe("PDF hlm. 10 · buku hlm. 4");
    expect(formatSourceLabel({ pdfPage: 60, printedPage: null })).toBe("PDF hlm. 60");

    const deduped = dedupeSourcesByPage([
      {
        id: "a",
        title: "Your Guide to Healthy Sleep",
        pdfPage: 10,
        printedPage: 4,
        section: "What Is Sleep?",
      },
      {
        id: "b",
        title: "Your Guide to Healthy Sleep",
        pdfPage: 10,
        printedPage: 4,
        section: "What Is Sleep?",
      },
      {
        id: "c",
        title: "Your Guide to Healthy Sleep",
        pdfPage: 12,
        printedPage: 6,
        section: "REM Sleep",
      },
    ]);
    expect(deduped.map((s) => s.id)).toEqual(["a", "c"]);
  });
});
