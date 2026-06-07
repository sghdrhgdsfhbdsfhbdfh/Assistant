"use strict";

const http = require("http");
const path = require("path");
const fs = require("fs");
const { config } = require("./config");
const { demoSegments } = require("./models/demoScript");
const { LiveSession } = require("./services/liveSession");
const { SseHub } = require("./services/sseHub");
const { startSseDemo } = require("./services/streamSession");
const { translateTextWithMock, translateWithOpenAI } = require("./services/translator");

const rootDir = path.resolve(__dirname, "..", "..");
const frontendDir = path.join(rootDir, "frontend");
const liveHub = new SseHub();
const liveSession = new LiveSession({ hub: liveHub, config });

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": config.allowedOrigin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-Audio-File-Name"
  };
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    ...corsHeaders(),
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

function sendError(response, statusCode, message, details = {}) {
  sendJson(response, statusCode, {
    ok: false,
    error: message,
    ...details
  });
}

function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  let requestedPath;

  try {
    requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  } catch {
    sendError(response, 400, "Invalid URL path.");
    return;
  }

  const filePath = path.normalize(path.join(frontendDir, requestedPath));
  const relativePath = path.relative(frontendDir, filePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    sendError(response, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendError(response, 404, "Not found");
      return;
    }

    const extension = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream"
    });
    response.end(content);
  });
}

function readBody(request, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let rejected = false;

    request.on("data", (chunk) => {
      if (rejected) {
        return;
      }

      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        rejected = true;
        const error = new Error(`Request body exceeds ${maxBytes} bytes.`);
        error.statusCode = 413;
        reject(error);
        request.destroy();
        return;
      }

      chunks.push(chunk);
    });
    request.on("end", () => {
      if (!rejected) {
        resolve(Buffer.concat(chunks));
      }
    });
    request.on("error", reject);
  });
}

async function readJsonBody(request, maxBytes) {
  const body = await readBody(request, maxBytes);
  if (body.length === 0) {
    return {};
  }

  try {
    return JSON.parse(body.toString("utf8"));
  } catch {
    const error = new Error("Invalid JSON body.");
    error.statusCode = 400;
    throw error;
  }
}

function isSupportedAudioContentType(contentType) {
  return /^audio\/|^application\/octet-stream/.test(contentType);
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "OPTIONS") {
    response.writeHead(204, corsHeaders());
    response.end();
    return;
  }

  if (url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      mode: config.aiProvider,
      revisionWindow: config.revisionWindow,
      liveClients: liveHub.count()
    });
    return;
  }

  if (url.pathname === "/api/demo-script") {
    sendJson(response, 200, { segments: demoSegments });
    return;
  }

  if (url.pathname === "/api/stream") {
    const mode = url.searchParams.get("mode") || "demo";
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
      ...corsHeaders()
    });
    response.flushHeaders?.();

    if (mode === "live") {
      liveSession.attach(response);
      return;
    }

    startSseDemo({ response, config });
    return;
  }

  if (url.pathname === "/api/audio-chunk" && request.method === "POST") {
    const contentType = request.headers["content-type"] || "application/octet-stream";
    if (!isSupportedAudioContentType(contentType)) {
      sendError(response, 415, "Unsupported media type. Expected audio/* or application/octet-stream.");
      return;
    }

    const body = await readBody(request, config.maxAudioBytes);
    const rawFileName = request.headers["x-audio-file-name"] || "";
    const fileName = rawFileName ? decodeURIComponent(String(rawFileName)) : "";
    const result = liveSession.acceptAudioChunk({
      bytes: body.length,
      mimeType: contentType,
      fileName
    });
    sendJson(response, 202, result);
    return;
  }

  if (url.pathname === "/api/translate-text" && request.method === "POST") {
    const payload = await readJsonBody(request, 64 * 1024);
    const text = String(payload.text || "").trim();
    if (!text) {
      sendError(response, 400, "Text is required.");
      return;
    }

    const segment = {
      id: String(payload.id || `mic-${Date.now()}`),
      index: Number.isFinite(Number(payload.index)) ? Number(payload.index) : 1,
      startMs: 0,
      endMs: 0,
      source: text,
      target: "",
      status: payload.status === "final" ? "final" : "partial",
      confidence: Number.isFinite(Number(payload.confidence)) ? Number(payload.confidence) : 0.82,
      revisionId: payload.status === "final" ? 1 : 0,
      changed: false,
      changeReason: ""
    };

    if (config.aiProvider === "openai") {
      segment.target = await translateWithOpenAI({
        text,
        context: [],
        config
      });
    } else {
      segment.target = translateTextWithMock(text);
    }

    sendJson(response, 200, {
      ok: true,
      mode: config.aiProvider === "openai" ? "openai" : "browser-speech-mock-translate",
      segment
    });
    return;
  }

  if (url.pathname === "/api/live/reset" && request.method === "POST") {
    liveSession.reset();
    sendJson(response, 200, {
      ok: true,
      mode: "live-mock",
      revisionWindow: config.revisionWindow
    });
    return;
  }

  if (url.pathname === "/api/live/finish" && request.method === "POST") {
    const result = liveSession.finishPending();
    sendJson(response, 200, {
      ok: true,
      mode: "live-mock",
      ...result
    });
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    sendError(response, 404, "API endpoint not found.");
    return;
  }

  serveStatic(request, response);
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    if (!response.headersSent) {
      sendError(response, error.statusCode || 500, error.message);
      return;
    }

    response.end();
  });
});

server.listen(config.port, () => {
  console.log(`AI 同声传译助手 running at http://localhost:${config.port}`);
});

module.exports = { server };
