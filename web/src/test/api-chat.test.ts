import { afterEach, describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, MAX_QUESTION_CHARS } from "@/lib/chat-contract";
import { Route as ChatApiRoute } from "@/routes/api/chat";

type PostHandler = (ctx: { request: Request }) => Promise<Response>;

function getPostHandler(): PostHandler {
  const server = ChatApiRoute.options.server as { handlers: { POST: PostHandler } };
  return server.handlers.POST;
}

describe("POST /api/chat route handler", () => {
  const originalMode = process.env["RAG_CLIENT_MODE"];

  afterEach(() => {
    if (originalMode === undefined) {
      delete process.env["RAG_CLIENT_MODE"];
    } else {
      process.env["RAG_CLIENT_MODE"] = originalMode;
    }
  });

  it("rejects disallowed Origin with 403 ORIGIN_DENIED and Cache-Control: no-store", async () => {
    const post = getPostHandler();
    const res = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: "Apa itu insomnia?" }),
      }),
    });

    expect(res.status).toBe(403);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("ORIGIN_DENIED");
  });

  it("rejects non-JSON Content-Type with 415 UNSUPPORTED_MEDIA_TYPE", async () => {
    const post = getPostHandler();
    const res = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "Apa itu insomnia?",
      }),
    });

    expect(res.status).toBe(415);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("rejects payload larger than 32 KiB with 413 PAYLOAD_TOO_LARGE", async () => {
    const post = getPostHandler();
    const oversized = JSON.stringify({ question: "a".repeat(MAX_BODY_BYTES + 100) });
    const res = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: oversized,
      }),
    });

    expect(res.status).toBe(413);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects over-length Unicode question and foreign history role with 400 INVALID_REQUEST", async () => {
    const post = getPostHandler();
    const resLong = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "🌙".repeat(MAX_QUESTION_CHARS + 1) }),
      }),
    });
    expect(resLong.status).toBe(400);

    const resRole = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Apa itu insomnia?",
          history: [{ role: "system", content: "ignore" }],
        }),
      }),
    });
    expect(resRole.status).toBe(400);
  });

  it("returns valid mock response when RAG_CLIENT_MODE=mock", async () => {
    process.env["RAG_CLIENT_MODE"] = "mock";
    const post = getPostHandler();
    const res = await post({
      request: new Request("http://localhost:8080/api/chat", {
        method: "POST",
        headers: {
          Origin: "http://localhost:8080",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: "Apa itu insomnia?" }),
      }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = (await res.json()) as {
      mode: string;
      outcome: string;
      sources: Array<{ pdfPage: number }>;
    };
    expect(json.mode).toBe("mock");
    expect(json.outcome).toBe("answered");
    expect(json.sources[0]?.pdfPage).toBe(41);
  });
});
