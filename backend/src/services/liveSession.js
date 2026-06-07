"use strict";

const { demoSegments } = require("../models/demoScript");
const { getSampleAudioScript } = require("../models/sampleAudioScripts");
const { createFinalSegment, createPartialSegment } = require("./mockAsr");
const { RevisionEngine } = require("./revisionEngine");

class LiveSession {
  constructor({ hub, config }) {
    this.hub = hub;
    this.config = config;
    this.engine = new RevisionEngine({ windowSize: config.revisionWindow });
    this.started = false;
    this.finished = false;
    this.script = demoSegments;
    this.segmentCursor = 0;
    this.partialCursor = 0;
    this.chunkCount = 0;
    this.totalBytes = 0;
    this.revisionCount = 0;
    this.sessionId = `live-${Date.now()}`;
  }

  attach(response) {
    this.hub.add(response);
    this.hub.send(response, {
      type: "session.started",
      sessionId: this.sessionId,
      mode: "live-mock",
      revisionWindow: this.config.revisionWindow
    });
  }

  acceptAudioChunk({ bytes, mimeType, fileName }) {
    if (this.finished) {
      this.reset();
    }

    if (!this.started && fileName) {
      this.script = getSampleAudioScript(fileName) || demoSegments;
    }

    this.started = true;
    this.chunkCount += 1;
    this.totalBytes += bytes;

    const emitted = this.emitNext();
    return {
      accepted: true,
      mode: "live-mock",
      bytes,
      mimeType,
      chunkCount: this.chunkCount,
      totalBytes: this.totalBytes,
      emitted
    };
  }

  reset() {
    this.engine = new RevisionEngine({ windowSize: this.config.revisionWindow });
    this.started = false;
    this.finished = false;
    this.script = demoSegments;
    this.segmentCursor = 0;
    this.partialCursor = 0;
    this.chunkCount = 0;
    this.totalBytes = 0;
    this.revisionCount = 0;
    this.sessionId = `live-${Date.now()}`;
    this.hub.broadcast({
      type: "session.started",
      sessionId: this.sessionId,
      mode: "live-mock",
      revisionWindow: this.config.revisionWindow
    });
  }

  emitNext() {
    if (this.segmentCursor >= this.script.length) {
      this.finish();
      return false;
    }

    const segment = this.script[this.segmentCursor];
    if (this.partialCursor < segment.partials.length) {
      const partialSegment = createPartialSegment(segment, segment.partials[this.partialCursor], this.partialCursor);
      this.partialCursor += 1;
      this.hub.broadcast({
        type: "subtitle.partial",
        segment: {
          ...partialSegment,
          revisionId: 0,
          changed: false
        }
      });
      return true;
    }

    const { current, revisions } = this.engine.upsert(createFinalSegment(segment));
    this.hub.broadcast({ type: "subtitle.upsert", segment: current });
    for (const revision of revisions) {
      this.revisionCount += 1;
      this.hub.broadcast({ type: "subtitle.revision", segment: revision });
    }

    this.segmentCursor += 1;
    this.partialCursor = 0;

    if (this.segmentCursor >= this.script.length) {
      this.finish();
    }

    return true;
  }

  finish() {
    if (this.finished) {
      return;
    }

    this.finished = true;
    this.hub.broadcast({
      type: "session.summary",
      summary: {
        totalSegments: this.script.length,
        revisions: this.revisionCount,
        mode: "live-mock",
        chunks: this.chunkCount,
        bytes: this.totalBytes
      }
    });
    this.hub.broadcast({ type: "session.finished" });
  }

  finishPending() {
    if (this.finished) {
      return {
        finished: true,
        emitted: false
      };
    }

    if (this.segmentCursor < this.script.length && this.partialCursor > 0) {
      const segment = this.script[this.segmentCursor];
      const { current, revisions } = this.engine.upsert(createFinalSegment(segment));
      this.hub.broadcast({ type: "subtitle.upsert", segment: current });
      for (const revision of revisions) {
        this.revisionCount += 1;
        this.hub.broadcast({ type: "subtitle.revision", segment: revision });
      }
      this.segmentCursor += 1;
      this.partialCursor = 0;
    }

    this.finish();
    return {
      finished: true,
      emitted: true
    };
  }
}

module.exports = { LiveSession };
