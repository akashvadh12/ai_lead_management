import { onCall, HttpsError } from "firebase-functions/v2/https";
import { requireAuth } from "./lib/auth";
import { assertSafeExternalUrl } from "./lib/ssrf";
import { requireString } from "./lib/util";

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/**
 * Stateless CORS relay for BYOK AI provider requests (Anthropic, OpenAI, Groq,
 * Grok, custom OpenAI-compatible). Never persists or logs API keys.
 */
export const proxyAiRequest = onCall({ timeoutSeconds: 180, memory: "512MiB" }, async (request) => {
  requireAuth(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const urlStr = requireString(data, "url", { max: 1000 });
  const method = (requireString(data, "method", { max: 10, optional: true }) || "POST").toUpperCase();

  let parsed: URL;
  try {
    parsed = await assertSafeExternalUrl(urlStr, {
      allowLocalhost: process.env.FUNCTIONS_EMULATOR === "true",
    });
  } catch (err) {
    throw new HttpsError("invalid-argument", err instanceof Error ? err.message : "Invalid target URL.");
  }

  if (!["GET", "POST"].includes(method)) {
    throw new HttpsError("invalid-argument", "Only GET and POST are supported.");
  }

  const headers: Record<string, string> = {};
  if (data.headers && typeof data.headers === "object") {
    for (const [k, v] of Object.entries(data.headers as Record<string, unknown>)) {
      if (typeof v === "string" && k.length <= 100 && v.length <= 2000) {
        headers[k] = v;
      }
    }
  }

  let body: FormData | string | undefined;
  const multipart = data.multipartAudio as
    | { fileBase64?: unknown; fileName?: unknown; mimeType?: unknown; fields?: unknown }
    | undefined;

  if (multipart && typeof multipart === "object" && typeof multipart.fileBase64 === "string") {
    const form = new FormData();
    const bytes = Buffer.from(multipart.fileBase64, "base64");
    const fileName = typeof multipart.fileName === "string" ? multipart.fileName : "audio.webm";
    const mimeType = typeof multipart.mimeType === "string" ? multipart.mimeType : "audio/webm";
    form.append("file", new Blob([bytes], { type: mimeType }), fileName);
    if (multipart.fields && typeof multipart.fields === "object") {
      for (const [k, v] of Object.entries(multipart.fields as Record<string, unknown>)) {
        if (typeof v === "string") form.append(k, v);
      }
    }
    delete headers["Content-Type"];
    delete headers["content-type"];
    body = form;
  } else if (method === "POST" && data.body !== undefined) {
    if (typeof data.body === "string") {
      body = data.body;
    } else {
      headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
      body = JSON.stringify(data.body);
    }
  }

  const res = await fetch(parsed.toString(), {
    method,
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
  });
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_RESPONSE_BYTES) {
    throw new HttpsError("resource-exhausted", "AI provider response exceeded 8 MB limit.");
  }
  const text = Buffer.from(buf).toString("utf8");
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return {
    status: res.status,
    ok: res.ok,
    data: json,
    text: json === null ? text : undefined,
  };
});
