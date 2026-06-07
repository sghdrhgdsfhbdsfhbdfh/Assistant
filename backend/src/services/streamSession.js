"use strict";

const { demoSegments } = require("../models/demoScript");
const { createFinalSegment, createPartialSegment } = require("./mockAsr");
const { RevisionEngine } = require("./revisionEngine");

function createDemoEvents(options = {}) {
  const engine = new RevisionEngine({ windowSize: options.revisionWindow });
  const events = [];

  for (const segment of demoSegments) {
    segment.partials.forEach((partial, partialIndex) => {
      const partialSegment = createPartialSegment(segment, partial, partialIndex);
      events.push({
        type: "subtitle.partial",
        segment: {
          ...partialSegment,
          revisionId: 0,
          changed: false
        }
      });
    });

    const finalSegment = createFinalSegment(segment);
    const { current, revisions } = engine.upsert(finalSegment);
    events.push({ type: "subtitle.upsert", segment: current });
    revisions.forEach((revision) => {
      events.push({ type: "subtitle.revision", segment: revision });
    });
  }

  events.push({
    type: "session.summary",
    summary: {
      totalSegments: demoSegments.length,
      revisions: events.filter((event) => event.type === "subtitle.revision").length,
      mode: "demo"
    }
  });

  return events;
}

function startSseDemo({ response, config }) {
  const events = createDemoEvents({ revisionWindow: config.revisionWindow });
  let cursor = 0;

  const write = (payload) => {
    response.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  response.write(": connected\n\n");

  write({
    type: "session.started",
    sessionId: `demo-${Date.now()}`,
    mode: "demo",
    revisionWindow: config.revisionWindow
  });

  const timer = setInterval(() => {
    if (cursor >= events.length) {
      write({ type: "session.finished" });
      clearInterval(timer);
      response.end();
      return;
    }

    write(events[cursor]);
    cursor += 1;
  }, config.demoTickMs);

  response.on("close", () => {
    clearInterval(timer);
  });
}

module.exports = { createDemoEvents, startSseDemo };
