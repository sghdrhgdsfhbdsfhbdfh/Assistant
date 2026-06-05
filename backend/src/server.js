"use strict";

const http = require("http");
const path = require("path");
const fs = require("fs");
const { config } = require("./config");
const { demoSegments } = require("./models/demoScript");
const { startSseDemo } = require("./services/streamSession");

const rootDir = path.resolve(__dirname, "..", "..");
const frontendDir = path.join(rootDir, "frontend");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(frontendDir, requestedPath));

  if (!filePath.startsWith(frontendDir)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(response, 404, { error: "Not found" });
      return;
    }

    const extension = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream"
    });
    response.end(content);
  });
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      mode: config.aiProvider,
      revisionWindow: config.revisionWindow
    });
    return;
  }

  if (url.pathname === "/api/demo-script") {
    sendJson(response, 200, { segments: demoSegments });
    return;
  }

  if (url.pathname === "/api/stream") {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*"
    });
    startSseDemo({ response, config });
    return;
  }

  if (url.pathname === "/api/audio-chunk" && request.method === "POST") {
    const body = await readBody(request);
    sendJson(response, 202, {
      accepted: true,
      bytes: body.length,
      note: "Audio chunk received. Demo mode uses scripted ASR; real ASR adapters can consume this endpoint."
    });
    return;
  }

  serveStatic(request, response);
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    sendJson(response, 500, { error: error.message });
  });
});

server.listen(config.port, () => {
  console.log(`AI 同声传译助手 running at http://localhost:${config.port}`);
});
