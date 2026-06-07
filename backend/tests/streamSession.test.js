"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createDemoEvents } = require("../src/services/streamSession");

test("demo stream contains final subtitles and expected historical revisions", () => {
  const events = createDemoEvents({ revisionWindow: 4 });
  const revisions = events.filter((event) => event.type === "subtitle.revision");
  const finals = events.filter((event) => event.type === "subtitle.upsert");

  assert.equal(finals.length, 8);
  assert.equal(revisions.length, 2);
  assert.deepEqual(revisions.map((event) => event.segment.id), ["seg-002", "seg-003"]);
  assert.equal(events.at(-1).type, "session.summary");
});
