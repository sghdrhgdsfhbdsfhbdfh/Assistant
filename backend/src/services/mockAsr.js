"use strict";

function createPartialSegment(base, partialText, partialIndex) {
  return {
    id: base.id,
    index: base.index,
    startMs: base.startMs,
    endMs: base.endMs,
    source: partialText,
    target: base.target,
    status: "partial",
    confidence: Math.max(0.45, base.confidence - 0.18 + partialIndex * 0.05)
  };
}

function createFinalSegment(base) {
  return {
    id: base.id,
    index: base.index,
    startMs: base.startMs,
    endMs: base.endMs,
    source: base.source,
    target: base.target,
    status: "final",
    confidence: base.confidence
  };
}

module.exports = { createPartialSegment, createFinalSegment };
