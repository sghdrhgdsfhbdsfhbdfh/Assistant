"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { LiveSession } = require("../src/services/liveSession");

class FakeHub {
  constructor() {
    this.events = [];
  }

  add() {}

  send(_response, payload) {
    this.events.push(payload);
  }

  broadcast(payload) {
    this.events.push(payload);
  }
}

test("live session turns audio chunks into subtitle events and revisions", () => {
  const hub = new FakeHub();
  const session = new LiveSession({
    hub,
    config: {
      revisionWindow: 4
    }
  });

  session.attach({});
  for (let index = 0; index < 24; index += 1) {
    session.acceptAudioChunk({
      bytes: 1600,
      mimeType: "audio/webm"
    });
  }

  const revisions = hub.events.filter((event) => event.type === "subtitle.revision");
  const finals = hub.events.filter((event) => event.type === "subtitle.upsert");
  const finished = hub.events.filter((event) => event.type === "session.finished");

  assert.equal(finals.length, 8);
  assert.equal(revisions.length, 2);
  assert.equal(finished.length, 1);
  assert.equal(session.totalBytes, 38400);
});

test("live session finalizes a pending partial when upload finishes", () => {
  const hub = new FakeHub();
  const session = new LiveSession({
    hub,
    config: {
      revisionWindow: 4
    }
  });

  session.acceptAudioChunk({
    bytes: 1600,
    mimeType: "audio/webm"
  });
  session.finishPending();

  const partials = hub.events.filter((event) => event.type === "subtitle.partial");
  const finals = hub.events.filter((event) => event.type === "subtitle.upsert");
  const finished = hub.events.filter((event) => event.type === "session.finished");

  assert.equal(partials.length, 1);
  assert.equal(partials[0].segment.target, "欢迎参加这场关于实时 AI 同声传译系统的分享。");
  assert.equal(finals.length, 1);
  assert.equal(finished.length, 1);
});

test("live session uses matching uploaded sample script when file name is known", () => {
  const hub = new FakeHub();
  const session = new LiveSession({
    hub,
    config: {
      revisionWindow: 4
    }
  });

  session.acceptAudioChunk({
    bytes: 1600,
    mimeType: "audio/wav",
    fileName: "ai-conference-demo-en.wav"
  });
  session.finishPending();

  const finals = hub.events.filter((event) => event.type === "subtitle.upsert");
  assert.equal(finals.length, 1);
  assert.equal(
    finals[0].segment.target,
    "大家早上好。今天我将说明实时人工智能如何帮助人们理解国际会议。"
  );
});
