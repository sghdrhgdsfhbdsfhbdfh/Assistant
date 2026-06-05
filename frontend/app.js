"use strict";

const state = {
  source: null,
  subtitles: new Map(),
  revisions: 0,
  mediaRecorder: null,
  micStream: null,
  analyserFrame: null
};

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
  stopDemo();
  state.subtitles.clear();
  state.revisions = 0;
  render();

  state.source = new EventSource("/api/stream?mode=demo");
  setStatus("连接中", "");
  els.startDemo.disabled = true;
  els.stopDemo.disabled = false;

  state.source.onmessage = (event) => {
    const payload = JSON.parse(event.data);
    handleStreamEvent(payload);
  };

  state.source.onerror = () => {
    setStatus("已断开", "error");
    els.startDemo.disabled = false;
    els.stopDemo.disabled = true;
    state.source?.close();
    state.source = null;
  };
}

function stopDemo() {
  if (state.source) {
    state.source.close();
    state.source = null;
  }
  els.startDemo.disabled = false;
  els.stopDemo.disabled = true;
  setStatus("未连接", "");
}

function handleStreamEvent(payload) {
  if (payload.type === "session.started") {
    setStatus("流式传译", "connected");
    els.windowSize.textContent = payload.revisionWindow;
    logEvent(`会话 ${payload.sessionId}`);
    return;
  }

  if (payload.type === "session.finished") {
    setStatus("已完成", "connected");
    els.startDemo.disabled = false;
    els.stopDemo.disabled = true;
    logEvent("Demo 流结束");
    return;
  }

  if (payload.type === "session.summary") {
    logEvent(`完成 ${payload.summary.totalSegments} 句，修正 ${payload.summary.revisions} 次`);
    return;
  }

  if (payload.segment) {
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

  if (latest) {
    els.current.className = `current-subtitle ${latest.status === "partial" ? "partial" : ""} ${latest.justChanged ? "revised" : ""}`;
    els.current.innerHTML = `
      <p class="source">${escapeHtml(latest.source || "识别中")}</p>
      <p class="target">${escapeHtml(latest.target || "正在等待完整句子")}</p>
    `;
    els.latencyBadge.textContent = latest.status === "partial" ? "中间结果" : `rev ${latest.revisionId}`;
  }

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
  if (state.micStream) {
    stopMic();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.micStream = stream;
    els.mic.textContent = "停止麦克风";
    logEvent("麦克风音频已接入");
    startMeter(stream);
    startRecorder(stream);
  } catch (error) {
    setStatus("麦克风失败", "error");
    logEvent(error.message);
  }
}

function startRecorder(stream) {
  if (!window.MediaRecorder) {
    logEvent("当前浏览器不支持 MediaRecorder");
    return;
  }

  const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
  recorder.ondataavailable = async (event) => {
    if (event.data.size > 0) {
      await fetch("/api/audio-chunk", {
        method: "POST",
        headers: { "Content-Type": event.data.type || "application/octet-stream" },
        body: event.data
      });
    }
  };
  recorder.start(1200);
  state.mediaRecorder = recorder;
}

function startMeter(stream) {
  const audioContext = new AudioContext();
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
  state.mediaRecorder?.stop();
  state.mediaRecorder = null;
  state.micStream?.getTracks().forEach((track) => track.stop());
  state.micStream = null;
  if (state.analyserFrame) {
    cancelAnimationFrame(state.analyserFrame);
    state.analyserFrame = null;
  }
  els.meter.style.width = "0%";
  els.mic.textContent = "麦克风输入";
  logEvent("麦克风已停止");
}

async function uploadAudio(file) {
  if (!file) {
    return;
  }

  const chunkSize = 96 * 1024;
  let offset = 0;
  let chunks = 0;

  while (offset < file.size) {
    const chunk = file.slice(offset, offset + chunkSize);
    await fetch("/api/audio-chunk", {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: chunk
    });
    offset += chunkSize;
    chunks += 1;
  }

  logEvent(`上传 ${file.name}，${chunks} 个音频片段`);
}

els.startDemo.addEventListener("click", startDemo);
els.stopDemo.addEventListener("click", stopDemo);
els.mic.addEventListener("click", toggleMic);
els.file.addEventListener("change", (event) => uploadAudio(event.target.files[0]));
