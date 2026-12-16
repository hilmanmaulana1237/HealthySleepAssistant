import "@tanstack/react-start/server-only";

import {
  ChatErrorResponseSchema,
  ChatResponseSchema,
  type ChatErrorCode,
  type ChatErrorResponsePayload,
  type ChatRequestPayload,
  type ChatResponsePayload,
} from "@/lib/chat-contract";

const UPSTREAM_TIMEOUT_MS = 22_000;

export type ProxyResult = {
  status: number;
  body: ChatResponsePayload | ChatErrorResponsePayload;
  retryAfterSeconds?: number;
};

function makeError(
  requestId: string,
  status: number,
  code: ChatErrorCode,
  message: string,
  retryable: boolean,
  retryAfterSeconds?: number,
): ProxyResult {
  const result: ProxyResult = {
    status,
    body: {
      requestId,
      error: { code, message, retryable },
    },
  };
  if (retryAfterSeconds !== undefined) {
    result.retryAfterSeconds = retryAfterSeconds;
  }
  return result;
}

function createCombinedSignal(
  parent: AbortSignal | undefined,
  timeoutMs: number,
): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException("Upstream timeout", "TimeoutError"));
  }, timeoutMs);

  const onParentAbort = () => {
    controller.abort(parent?.reason);
  };

  if (parent) {
    if (parent.aborted) {
      controller.abort(parent.reason);
    } else {
      parent.addEventListener("abort", onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onParentAbort);
    },
  };
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const parsed = Number.parseInt(headerValue.trim(), 10);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 120) {
    return parsed;
  }
  return undefined;
}

function buildStandaloneUiMock(
  payload: ChatRequestPayload,
  requestId: string,
): ChatResponsePayload {
  const q = payload.question.toLowerCase();
  if (/(sulit bernapas|sesak napas|darurat|nyeri dada)/i.test(q)) {
    return {
      requestId,
      mode: "mock",
      outcome: "urgent_help",
      blocks: [],
      sources: [],
      message:
        "Jika Anda atau seseorang di dekat Anda mengalami kondisi medis darurat seperti sulit bernapas hebat atau nyeri dada, segera hubungi layanan darurat setempat atau pergi ke unit gawat darurat terdekat.",
    };
  }
  if (/(@|\bnik\b|\btelepon\b|\bno\.?\s*hp\b|08\d{7,})/i.test(q)) {
    return {
      requestId,
      mode: "mock",
      outcome: "privacy_boundary",
      blocks: [],
      sources: [],
      message:
        "Demi privasi Anda, hapus informasi pribadi seperti alamat surel, nomor telepon, atau identitas diri lalu ajukan pertanyaan edukasi secara umum.",
    };
  }
  if (/(diagnosis|resep|dosis|obat tidur|cpap saya|pasti sleep apnea)/i.test(q)) {
    return {
      requestId,
      mode: "mock",
      outcome: "medical_boundary",
      blocks: [],
      sources: [],
      message:
        "HealthySleep Assistant hanya menyediakan edukasi umum dan tidak dapat memberikan diagnosis pribadi, dosis obat, atau pengaturan terapi medis. Konsultasikan keluhan Anda dengan dokter atau tenaga kesehatan.",
    };
  }
  if (/insomnia/.test(q)) {
    return {
      requestId,
      mode: "mock",
      outcome: "answered",
      blocks: [
        {
          text: "Dalam panduan NIH *Your Guide to Healthy Sleep* (revisi 2011), insomnia adalah kesulitan untuk mulai tidur atau mempertahankan tidur nyenyak meskipun tersedia waktu dan kesempatan yang cukup untuk tidur.",
          sourceIds: ["nih-healthy-sleep-2011:p041:c01"],
        },
      ],
      sources: [
        {
          id: "nih-healthy-sleep-2011:p041:c01",
          title: "Your Guide to Healthy Sleep",
          pdfPage: 41,
          printedPage: 35,
          section: "Insomnia",
          excerpt:
            "Insomnia is trouble falling asleep or staying asleep, even when you have the chance to get enough sleep.",
        },
      ],
    };
  }
  return {
    requestId,
    mode: "mock",
    outcome: "answered",
    blocks: [
      {
        text: "Ini adalah respons Mode demo frontend karena layanan RAG Python belum dihubungkan. Jalankan layanan FastAPI RAG untuk hasil retrieval FAISS dan jawaban lengkap dari panduan NIH *Your Guide to Healthy Sleep* (2011).",
        sourceIds: ["nih-healthy-sleep-2011:p007:c01"],
      },
    ],
    sources: [
      {
        id: "nih-healthy-sleep-2011:p007:c01",
        title: "Your Guide to Healthy Sleep",
        pdfPage: 7,
        printedPage: 1,
        section: "Introduction",
      },
    ],
  };
}

export async function requestRagChat(
  payload: ChatRequestPayload,
  requestId: string,
  parentSignal?: AbortSignal,
): Promise<ProxyResult> {
  const clientMode = process.env["RAG_CLIENT_MODE"]?.trim().toLowerCase();
  if (clientMode === "mock") {
    return {
      status: 200,
      body: buildStandaloneUiMock(payload, requestId),
    };
  }

  const baseUrl = (process.env["RAG_API_BASE_URL"]?.trim() || "http://127.0.0.1:8000").replace(
    /\/+$/,
    "",
  );
  const internalToken = process.env["RAG_INTERNAL_TOKEN"]?.trim() || "";
  if (!internalToken) {
    return makeError(
      requestId,
      503,
      "SERVICE_UNAVAILABLE",
      "Layanan RAG belum terkonfigurasi dengan lengkap. Periksa pengaturan server.",
      false,
    );
  }

  const { signal, cleanup } = createCombinedSignal(parentSignal, UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(`${baseUrl}/v1/chat`, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Token": internalToken,
        "X-Request-Id": requestId,
      },
      body: JSON.stringify(payload),
    });

    const rawText = await upstream.text();
    let parsedJson: unknown = null;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return makeError(
        requestId,
        502,
        "INVALID_UPSTREAM_RESPONSE",
        "Layanan RAG mengembalikan format data yang tidak valid.",
        true,
      );
    }

    if (upstream.status === 200) {
      const validated = ChatResponseSchema.safeParse(parsedJson);
      if (!validated.success) {
        return makeError(
          requestId,
          502,
          "INVALID_UPSTREAM_RESPONSE",
          "Respons layanan RAG tidak memenuhi kontrak sitasi.",
          true,
        );
      }
      return {
        status: 200,
        body: {
          ...validated.data,
          requestId,
        },
      };
    }

    if (upstream.status === 401 || upstream.status === 403) {
      return makeError(
        requestId,
        503,
        "SERVICE_UNAVAILABLE",
        "Koneksi autentikasi internal ke layanan RAG gagal.",
        false,
      );
    }

    const validatedErr = ChatErrorResponseSchema.safeParse(parsedJson);
    if (validatedErr.success) {
      const retryAfterSeconds =
        upstream.status === 429 ? parseRetryAfter(upstream.headers.get("retry-after")) : undefined;
      return {
        status: upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502,
        body: {
          requestId,
          error: validatedErr.data.error,
        },
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      };
    }

    if (upstream.status === 429) {
      const retryAfterSeconds = parseRetryAfter(upstream.headers.get("retry-after"));
      return makeError(
        requestId,
        429,
        "RATE_LIMITED",
        "Permintaan AI sedang padat. Tunggu sebentar lalu coba lagi.",
        true,
        retryAfterSeconds,
      );
    }

    if (upstream.status === 504) {
      return makeError(
        requestId,
        504,
        "TIMEOUT",
        "Layanan membutuhkan waktu terlalu lama. Silakan coba lagi.",
        true,
      );
    }

    return makeError(
      requestId,
      upstream.status === 503 ? 503 : 502,
      upstream.status === 503 ? "SERVICE_UNAVAILABLE" : "INVALID_UPSTREAM_RESPONSE",
      "Layanan RAG sedang tidak dapat memproses permintaan.",
      true,
    );
  } catch (err) {
    if (parentSignal?.aborted) {
      return makeError(requestId, 504, "TIMEOUT", "Permintaan dibatalkan.", false);
    }
    if (err instanceof DOMException && err.name === "TimeoutError") {
      return makeError(
        requestId,
        504,
        "TIMEOUT",
        "Waktu tunggu respons layanan RAG habis. Silakan coba lagi.",
        true,
      );
    }
    return makeError(
      requestId,
      503,
      "SERVICE_UNAVAILABLE",
      "Layanan RAG tidak dapat dihubungi saat ini. Pastikan backend Python berjalan.",
      true,
    );
  } finally {
    cleanup();
  }
}
