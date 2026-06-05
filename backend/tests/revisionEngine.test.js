"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { RevisionEngine } = require("../src/services/revisionEngine");

test("revises cash to cache when later CPU cache context arrives", () => {
  const engine = new RevisionEngine({ windowSize: 4 });

  engine.upsert({
    id: "a",
    index: 1,
    source: "The first layer is the cash.",
    target: "第一层是现金。",
    status: "final"
  });

  const result = engine.upsert({
    id: "b",
    index: 2,
    source: "This is similar to CPU cache invalidation.",
    target: "这类似于 CPU 缓存失效。",
    status: "final"
  });

  assert.equal(result.revisions.length, 1);
  assert.equal(result.revisions[0].source, "The first layer is the cache.");
  assert.equal(result.revisions[0].target, "第一层是缓存。");
  assert.equal(result.revisions[0].revisionId, 2);
});

test("does not revise the current disambiguating sentence", () => {
  const engine = new RevisionEngine({ windowSize: 4 });

  engine.upsert({
    id: "a",
    index: 1,
    source: "The first layer is the cash.",
    target: "第一层是现金。",
    status: "final"
  });

  const result = engine.upsert({
    id: "b",
    index: 2,
    source: "This is similar to CPU cache invalidation, not cash in a wallet.",
    target: "这类似于 CPU 缓存失效，而不是钱包里的现金。",
    status: "final"
  });

  const snapshot = engine.getSnapshot();
  assert.equal(result.revisions.length, 1);
  assert.equal(snapshot[1].source, "This is similar to CPU cache invalidation, not cash in a wallet.");
  assert.equal(snapshot[1].target, "这类似于 CPU 缓存失效，而不是钱包里的现金。");
});

test("revises Kubernetes spelling using rolling term context", () => {
  const engine = new RevisionEngine({ windowSize: 4 });

  engine.upsert({
    id: "a",
    index: 1,
    source: "The speaker says Kubernetis.",
    target: "讲者说到 Kubernetis。",
    status: "final"
  });

  const result = engine.upsert({
    id: "b",
    index: 2,
    source: "Kubernetes appears again in the next sentence.",
    target: "Kubernetes 在下一句再次出现。",
    status: "final"
  });

  assert.equal(result.revisions.length, 1);
  assert.match(result.revisions[0].source, /Kubernetes/);
  assert.match(result.revisions[0].target, /Kubernetes/);
});
