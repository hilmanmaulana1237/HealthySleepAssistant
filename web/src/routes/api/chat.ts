import { createFileRoute } from "@tanstack/react-router";
import {
  ChatRequestSchema,
  MAX_BODY_BYTES,
  type ChatErrorCode,
  type ChatErrorResponsePayload,
} from "@/lib/chat-contract";
import { requestRagChat } from "@/lib/rag-client.server";

function jsonResponse(
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function errorResponse(
  requestId: string,
  status: number,
  code: ChatErrorCode,
  message: string,
  retryable: boolean,
): Response {
  const payload: ChatErrorResponsePayload = {
    requestId,
    error: { code, message, retryable },
  };
  return jsonResponse(status, payload);
}

function isAllowedOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return true;

  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  if (originHeader === expectedOrigin) return true;

  const configured = process.env["ALLOWED_ORIGIN"]?.trim();
  if (!configured) return false;
  const allowList = configured
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return allowList.includes(originHeader);
}

async function readBoundedBody(
  request: Request,
  limitBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; reason: "too_large" | "read_error" }> {
  if (!request.body) {
    return { ok: true, text: "" };
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > limitBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "read_error" };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder("utf-8", { fatal: false }).decode(merged) };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const requestId = crypto.randomUUID();

        if (!isAllowedOrigin(request)) {
          return errorResponse(
            requestId,
            403,
            "ORIGIN_DENIED",
            "Origin permintaan tidak diizinkan.",
            false,
          );
        }

        const contentType = request.headers.get("content-type") ?? "";
        if (!contentType.toLowerCase().includes("application/json")) {
          return errorResponse(
            requestId,
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Content-Type harus application/json.",
            false,
          );
        }

        const bodyRead = await readBoundedBody(request, MAX_BODY_BYTES);
        if (!bodyRead.ok) {
          if (bodyRead.reason === "too_large") {
            return errorResponse(
              requestId,
              413,
              "PAYLOAD_TOO_LARGE",
              "Ukuran permintaan melebihi batas 32 KiB.",
              false,
            );
          }
          return errorResponse(
            requestId,
            400,
            "INVALID_REQUEST",
            "Gagal membaca isi permintaan.",
            false,
          );
        }

        let rawJson: unknown;
        try {
          rawJson = JSON.parse(bodyRead.text);
        } catch {
          return errorResponse(
            requestId,
            400,
            "INVALID_REQUEST",
            "Format JSON permintaan tidak valid.",
            false,
          );
        }

        const parsed = ChatRequestSchema.safeParse(rawJson);
        if (!parsed.success) {
          return errorResponse(
            requestId,
            400,
            "INVALID_REQUEST",
            parsed.error.issues[0]?.message || "Struktur permintaan tidak valid.",
            false,
          );
        }

        const result = await requestRagChat(parsed.data, requestId, request.signal);
        const extraHeaders =
          result.retryAfterSeconds !== undefined
            ? { "Retry-After": String(result.retryAfterSeconds) }
            : undefined;
        return jsonResponse(result.status, result.body, extraHeaders);
      },
    },
  },
});
