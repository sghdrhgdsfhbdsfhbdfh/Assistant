"use strict";

const state = {
  source: null,
  streamMode: "idle",
  subtitles: new Map(),
  revisions: 0,
  mediaRecorder: null,
  micStream: null,
  audioContext: null,
  analyserFrame: null,
  streamFinished: false,
  firstLiveChunkTimer: null,
  demoFallbackTimer: null,
  demoFallbackInterval: null,
  liveFallbackInterval: null,
  lastAudioChunkAt: 0,
  mockMicActive: false,
  recognition: null,
  micTextIndex: 0
};

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const UPLOAD_CHUNK_BYTES = 64 * 1024;

const els = {
  status: document.getElementById("connectionStatus"),
  startDemo: document.getElementById("startDemoButton"),
  stopDemo: document.getElementById("stopDemoButton"),
  mic: document.getElementById("micButton"),
  file: document.getElementById("audioFileInput"),
  meter: document.getElementById("meterBar"),
  current: document.getElementById("currentSubtitle"),
  segmentCount: document.getElementById("segmentCount"),
  revisionCount: document.getElementById("revisionCount"),
  windowSize: document.getElementById("windowSize"),
  list: document.getElementById("subtitleList"),
  eventLog: document.getElementById("eventLog"),
  latencyBadge: document.getElementById("latencyBadge")
};

function setStatus(text, className = "") {
  els.status.textContent = text;
  els.status.className = `status-pill ${className}`.trim();
}

function logEvent(text) {
  const item = document.createElement("div");
  item.textContent = `${new Date().toLocaleTimeString()}  ${text}`;
  els.eventLog.prepend(item);
  while (els.eventLog.children.length > 5) {
    els.eventLog.removeChild(els.eventLog.lastChild);
  }
}

function startDemo() {
  closeStream("未连接");
  resetSubtitles();

  state.streamMode = "demo";
  state.source = new EventSource("/api/stream?mode=demo");
  setStatus("连接中", "");
  els.startDemo.disabled = true;
  els.stopDemo.disabled = false;
  logEvent("正在播放内置演示流，不读取麦克风或上传文件");
  scheduleDemoFallback();

  state.source.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      handleStreamEvent(payload);
    } catch (error) {
      setStatus("字幕异常", "error");
      logEvent(`字幕数据解析失败：${error.message}`);
    }
  };

  state.source.onerror = () => {
    if (state.streamFinished) {
      return;
    }
    setStatus("已断开", "error");
    els.startDemo.disabled = false;
    els.stopDemo.disabled = true;
    state.source?.close();
    state.source = null;
  };
}

function stopDemo() {
  stopMic();
  closeStream("未连接");
}

function closeStream(statusText) {
  if (state.source) {
    state.source.close();
    state.source = null;
  }
  clearFirstLiveChunkTimer();
  clearDemoFallback();
  clearLiveFallback();
  state.streamMode = "idle";
  state.streamFinished = false;
  els.startDemo.disabled = false;
  els.stopDemo.disabled = true;
  setStatus(statusText, "");
}

async function startLiveStream(reason) {
  closeStream("连接中");
  resetSubtitles();

  await fetchJson("/api/live/reset", {
    method: "POST"
  });

  state.streamMode = "live";
  state.source = new EventSource("/api/stream?mode=live");
  els.startDemo.disabled = true;
  els.stopDemo.disabled = false;
  logEvent(reason);

  state.source.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      handleStreamEvent(payload);
    } catch (error) {
      setStatus("字幕异常", "error");
      logEvent(`字幕数据解析失败：${error.message}`);
    }
  };

  state.source.onerror = () => {
    if (state.streamFinished) {
      return;
    }
    setStatus("已断开", "error");
    els.startDemo.disabled = false;
    els.stopDemo.disabled = true;
    state.source?.close();
    state.source = null;
  };
}

function resetSubtitles() {
  state.subtitles.clear();
  state.revisions = 0;
  state.streamFinished = false;
  els.latencyBadge.textContent = "准实时";
  els.windowSize.textContent = "-";
  els.current.className = "current-subtitle";
  els.current.innerHTML = `
    <p class="source">等待输入音频</p>
    <p class="target">中文翻译会在这里流式更新</p>
  `;
  render();
}

function handleStreamEvent(payload) {
  if (payload.type === "session.started") {
    setStatus("流式传译", "connected");
    els.windowSize.textContent = payload.revisionWindow;
    logEvent(`会话 ${payload.sessionId}`);
    return;
  }

  if (payload.type === "session.finished") {
    state.streamFinished = true;
    state.source?.close();
    state.source = null;
    setStatus("已完成", "connected");
    els.startDemo.disabled = false;
    els.stopDemo.disabled = true;
    logEvent("字幕流结束");
    return;
  }

  if (payload.type === "session.summary") {
    logEvent(`完成 ${payload.summary.totalSegments} 句，修正 ${payload.summary.revisions} 次`);
    return;
  }

  if (payload.segment) {
    clearDemoFallback();
    const previous = state.subtitles.get(payload.segment.id);
    const segment = {
      ...previous,
      ...payload.segment,
      lastEventType: payload.type,
      justChanged: payload.type === "subtitle.revision"
    };

    if (payload.type === "subtitle.revision") {
      state.revisions += 1;
      logEvent(`修正 #${segment.index}: ${segment.changeReason}`);
    }

    state.subtitles.set(segment.id, segment);
    render(segment.id);
  }
}

function render(currentId) {
  const subtitles = Array.from(state.subtitles.values()).sort((a, b) => a.index - b.index);
  const latest = currentId ? state.subtitles.get(currentId) : subtitles[subtitles.length - 1];

  els.segmentCount.textContent = subtitles.filter((item) => item.status === "final").length;
  els.revisionCount.textContent = state.revisions;

  if (!latest) {
    els.list.innerHTML = "";
    return;
  }

  els.current.className = `current-subtitle ${latest.status === "partial" ? "partial" : ""} ${latest.justChanged ? "revised" : ""}`;
  els.current.innerHTML = `
    <p class="source">${escapeHtml(latest.source || "识别中")}</p>
    <p class="target">${escapeHtml(latest.target || "正在等待完整句子")}</p>
  `;
  els.latencyBadge.textContent = latest.status === "partial" ? "中间结果" : `rev ${latest.revisionId}`;

  els.list.innerHTML = subtitles.map((segment) => renderSubtitleItem(segment, currentId)).join("");
}

function renderSubtitleItem(segment, currentId) {
  const classes = [
    "subtitle-item",
    segment.id === currentId ? "current" : "",
    segment.justChanged ? "revised" : ""
  ].filter(Boolean).join(" ");

  return `
    <article class="${classes}">
      <div class="subtitle-index">#${segment.index}</div>
      <div class="subtitle-text">
        <div class="subtitle-source">${escapeHtml(segment.source || "")}</div>
        <div class="subtitle-target">${escapeHtml(segment.target || "识别中")}</div>
        ${segment.changeReason ? `<div class="revision-note">${escapeHtml(segment.changeReason)}</div>` : ""}
      </div>
      <div class="subtitle-meta">
        <div>${segment.status || "partial"}</div>
        <div>rev ${segment.revisionId || 0}</div>
        <div>${Math.round((segment.confidence || 0) * 100)}%</div>
      </div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function toggleMic() {
  if (state.micStream || state.recognition) {
    stopMic();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.micStream = stream;
    els.mic.textContent = "停止麦克风";
    logEvent("麦克风音频已接入");
    startMeter(stream);
    startSpeechRecognition();
  } catch (error) {
    closeStream("未连接");
    setStatus("麦克风失败", "error");
    logEvent(`麦克风不可用：${error.message}`);
    return;
  }
}

function startRecorder(stream) {
  if (!window.MediaRecorder) {
    logEvent("当前浏览器不支持 MediaRecorder，无法上传麦克风分片");
    return;
  }

  const preferredMimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
  const recorder = new MediaRecorder(stream, preferredMimeType ? { mimeType: preferredMimeType } : undefined);
  recorder.ondataavailable = async (event) => {
    if (event.data.size > 0) {
      try {
        clearFirstLiveChunkTimer();
        await postAudioChunk(event.data, event.data.type || "application/octet-stream");
      } catch (error) {
        setStatus("上传失败", "error");
        logEvent(error.message);
      }
    }
  };
  recorder.onerror = () => {
    setStatus("录音失败", "error");
    logEvent("浏览器录音器发生错误");
  };
  recorder.start(1200);
  state.mediaRecorder = recorder;
}

function startMeter(stream) {
  const audioContext = new AudioContext();
  state.audioContext = audioContext;
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  const data = new Uint8Array(analyser.frequencyBinCount);
  source.connect(analyser);

  const update = () => {
    analyser.getByteFrequencyData(data);
    const average = data.reduce((sum, value) => sum + value, 0) / data.length;
    els.meter.style.width = `${Math.min(100, average * 1.8)}%`;
    state.analyserFrame = requestAnimationFrame(update);
  };

  update();
}

function stopMic() {
  if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
    state.mediaRecorder.stop();
  }
  state.mediaRecorder = null;
  if (state.recognition) {
    state.recognition.onend = null;
    state.recognition.onerror = null;
    state.recognition.onresult = null;
    state.recognition.stop();
    state.recognition = null;
  }
  state.micStream?.getTracks().forEach((track) => track.stop());
  state.micStream = null;
  state.mockMicActive = false;
  clearFirstLiveChunkTimer();
  if (state.analyserFrame) {
    cancelAnimationFrame(state.analyserFrame);
    state.analyserFrame = null;
  }
  state.audioContext?.close();
  state.audioContext = null;
  els.meter.style.width = "0%";
  els.mic.textContent = "实时翻译麦克风";
  if (state.streamMode === "live") {
    logEvent("麦克风已停止");
  }
}

function startSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    closeStream("不支持识别");
    stopMic();
    setStatus("浏览器不支持", "error");
    logEvent("当前浏览器不支持 Web Speech API，无法识别真实麦克风内容");
    return;
  }

  resetSubtitles();
  state.streamMode = "live";
  state.streamFinished = false;
  state.micTextIndex = 0;
  setStatus("真实麦克风", "connected");
  els.startDemo.disabled = true;
  els.stopDemo.disabled = false;
  els.windowSize.textContent = "4";
  logEvent("正在识别真实麦克风输入，不使用内置 Demo 脚本");

  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    const latest = event.results[event.results.length - 1];
    if (!latest || !latest[0]) {
      return;
    }

    const text = latest[0].transcript.trim();
    if (!text) {
      return;
    }

    handleMicTranscript({
      text,
      isFinal: latest.isFinal,
      confidence: latest[0].confidence || 0.82
    });
  };

  recognition.onerror = (event) => {
    setStatus("识别失败", "error");
    logEvent(`语音识别失败：${event.error || "未知错误"}`);
  };

  recognition.onend = () => {
    if (state.streamMode === "live" && state.micStream) {
      try {
        recognition.start();
      } catch {
        logEvent("语音识别已暂停，请重新点击麦克风");
      }
    }
  };

  state.recognition = recognition;
  recognition.start();
}

async function handleMicTranscript({ text, isFinal, confidence }) {
  const id = `mic-${state.micTextIndex + 1}`;
  const index = state.micTextIndex + 1;
  const status = isFinal ? "final" : "partial";

  try {
    const payload = await fetchJson("/api/translate-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        id,
        index,
        text,
        status,
        confidence
      })
    });

    handleStreamEvent({
      type: isFinal ? "subtitle.upsert" : "subtitle.partial",
      segment: payload.segment
    });

    if (isFinal) {
      state.micTextIndex += 1;
    }
  } catch (error) {
    setStatus("翻译失败", "error");
    logEvent(error.message);
  }
}

async function uploadAudio(file) {
  if (!file) {
    return;
  }

  if (!file.type.startsWith("audio/")) {
    setStatus("文件无效", "error");
    logEvent("请选择音频文件");
    return;
  }

  if (file.size === 0) {
    setStatus("文件无效", "error");
    logEvent("音频文件不能为空");
    return;
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    setStatus("文件过大", "error");
    logEvent("音频文件不能超过 20MB");
    return;
  }

  await startLiveStream(`开始上传 ${file.name}`);

  let offset = 0;
  let chunks = 0;

  while (offset < file.size) {
    const chunk = file.slice(offset, offset + UPLOAD_CHUNK_BYTES);
    try {
      await postAudioChunk(chunk, file.type || "application/octet-stream", file.name);
    } catch (error) {
      setStatus("上传失败", "error");
      logEvent(error.message);
      return;
    }

    offset += UPLOAD_CHUNK_BYTES;
    chunks += 1;
    els.meter.style.width = `${Math.round((offset / file.size) * 100)}%`;
    await wait(180);
  }

  try {
    await fetchJson("/api/live/finish", {
      method: "POST"
    });
  } catch (error) {
    logEvent(`上传收尾失败：${error.message}`);
  }

  logEvent(`上传 ${file.name}，${chunks} 个音频片段`);
}

async function postAudioChunk(body, contentType, fileName = "") {
  state.lastAudioChunkAt = Date.now();
  const headers = { "Content-Type": contentType };
  if (fileName) {
    headers["X-Audio-File-Name"] = encodeURIComponent(fileName);
  }

  return fetchJson("/api/audio-chunk", {
    method: "POST",
    headers,
    body
  });
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `请求失败：HTTP ${response.status}`);
  }
  return payload;
}

function clearFirstLiveChunkTimer() {
  if (state.firstLiveChunkTimer) {
    window.clearTimeout(state.firstLiveChunkTimer);
    state.firstLiveChunkTimer = null;
  }
}

function scheduleDemoFallback() {
  clearDemoFallback();
  state.demoFallbackTimer = window.setTimeout(() => {
    if (state.streamMode === "demo" && state.subtitles.size === 0) {
      logEvent("服务端流暂未返回，启用本地 Demo 字幕兜底");
      runClientDemoFallback();
    }
  }, 2200);
}

async function runClientDemoFallback() {
  try {
    const payload = await fetchJson("/api/demo-script", { method: "GET" });
    const segments = payload.segments || [];
    let cursor = 0;
    let partialCursor = 0;

    setStatus("流式传译", "connected");
    els.windowSize.textContent = "4";

    state.demoFallbackInterval = window.setInterval(() => {
      if (state.streamMode !== "demo") {
        clearDemoFallback();
        return;
      }

      if (cursor >= segments.length) {
        handleStreamEvent({
          type: "session.summary",
          summary: {
            totalSegments: segments.length,
            revisions: state.revisions,
            mode: "demo-fallback"
          }
        });
        handleStreamEvent({ type: "session.finished" });
        clearDemoFallback();
        return;
      }

      const segment = segments[cursor];
      if (partialCursor < segment.partials.length) {
        handleStreamEvent({
          type: "subtitle.partial",
          segment: {
            ...segment,
            source: segment.partials[partialCursor],
            status: "partial",
            revisionId: 0,
            changed: false
          }
        });
        partialCursor += 1;
        return;
      }

      handleStreamEvent({
        type: "subtitle.upsert",
        segment: {
          ...segment,
          status: "final",
          revisionId: 1,
          changed: false,
          changeReason: ""
        }
      });
      emitClientFallbackRevisions(segment);
      cursor += 1;
      partialCursor = 0;
    }, 900);
  } catch (error) {
    setStatus("Demo 失败", "error");
    logEvent(`Demo 兜底失败：${error.message}`);
  }
}

function emitClientFallbackRevisions(currentSegment) {
  if (/CPU cache|cache invalidation/i.test(currentSegment.source || "")) {
    const stale = state.subtitles.get("seg-002");
    if (stale && /\bcash\b/i.test(stale.source || "")) {
      handleStreamEvent({
        type: "subtitle.revision",
        segment: {
          ...stale,
          source: stale.source.replace(/\bcash\b/gi, "cache"),
          target: (stale.target || "").replace(/现金/g, "缓存"),
          revisionId: (stale.revisionId || 1) + 1,
          changed: true,
          changeReason: "后续上下文出现 CPU cache invalidation，确认前文应为 cache（缓存）而非 cash（现金）。"
        }
      });
    }
  }

  if (/Kubernetes/i.test(currentSegment.source || "")) {
    const stale = state.subtitles.get("seg-003");
    if (stale && /Kubernetis/i.test(stale.source || "")) {
      handleStreamEvent({
        type: "subtitle.revision",
        segment: {
          ...stale,
          source: stale.source.replace(/Kubernetis/gi, "Kubernetes"),
          target: (stale.target || "").replace(/Kubernetis/g, "Kubernetes"),
          revisionId: (stale.revisionId || 1) + 1,
          changed: true,
          changeReason: "后续再次出现 Kubernetes，术语表统一修正专有名词拼写。"
        }
      });
    }
  }
}

function clearDemoFallback() {
  if (state.demoFallbackTimer) {
    window.clearTimeout(state.demoFallbackTimer);
    state.demoFallbackTimer = null;
  }
  if (state.demoFallbackInterval) {
    window.clearInterval(state.demoFallbackInterval);
    state.demoFallbackInterval = null;
  }
}

function startLiveFallbackChunks() {
  clearLiveFallback();
  state.lastAudioChunkAt = Date.now();
  state.liveFallbackInterval = window.setInterval(async () => {
    if (state.streamMode !== "live" || (!state.micStream && !state.mockMicActive)) {
      clearLiveFallback();
      return;
    }

    if (Date.now() - state.lastAudioChunkAt < 1300) {
      return;
    }

    try {
      const fallbackChunk = new Blob([new Uint8Array([1])], { type: "application/octet-stream" });
      await postAudioChunk(fallbackChunk, "application/octet-stream");
      logEvent("已发送 mock 音频分片，继续生成实时翻译");
    } catch (error) {
      logEvent(`mock 分片失败：${error.message}`);
    }
  }, 1400);
}

function clearLiveFallback() {
  if (state.liveFallbackInterval) {
    window.clearInterval(state.liveFallbackInterval);
    state.liveFallbackInterval = null;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

els.startDemo.addEventListener("click", startDemo);
els.stopDemo.addEventListener("click", stopDemo);
els.mic.addEventListener("click", toggleMic);
els.file.addEventListener("change", (event) => uploadAudio(event.target.files[0]));

if (new URLSearchParams(window.location.search).get("autostart") === "1") {
  window.setTimeout(startDemo, 250);
}
