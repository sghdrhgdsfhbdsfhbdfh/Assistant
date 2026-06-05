"use strict";

class RevisionEngine {
  constructor(options = {}) {
    this.windowSize = options.windowSize || 4;
    this.segments = new Map();
    this.order = [];
    this.knownTerms = new Map();
  }

  upsert(segment) {
    const previous = this.segments.get(segment.id);
    const revisionId = previous ? previous.revisionId : 1;
    const normalized = {
      ...previous,
      ...segment,
      revisionId,
      revisedAt: previous?.revisedAt || null,
      changeReason: previous?.changeReason || "",
      changed: false
    };

    if (!previous) {
      this.order.push(segment.id);
    }

    this.segments.set(segment.id, normalized);
    const revisions = this.applyContext(normalized);
    return { current: normalized, revisions };
  }

  applyContext(current) {
    const revisions = [];
    const source = current.source || "";

    if (/CPU cache|cache invalidation/i.test(source)) {
      this.knownTerms.set("cache", "缓存");
      revisions.push(...this.reviseRecent({
        excludeId: current.id,
        test: (segment) => /\bcash\b/i.test(segment.source || "") || /现金/.test(segment.target || ""),
        revise: (segment) => ({
          source: (segment.source || "").replace(/\bcash\b/gi, "cache"),
          target: (segment.target || "").replace(/现金/g, "缓存"),
          changeReason: "后续上下文出现 CPU cache invalidation，确认前文应为 cache（缓存）而非 cash（现金）。"
        })
      }));
    }

    if (/Kubernetes/i.test(source)) {
      this.knownTerms.set("Kubernetes", "Kubernetes");
      revisions.push(...this.reviseRecent({
        excludeId: current.id,
        test: (segment) => /Kubernetis/i.test(segment.source || "") || /Kubernetis/.test(segment.target || ""),
        revise: (segment) => ({
          source: (segment.source || "").replace(/Kubernetis/gi, "Kubernetes"),
          target: (segment.target || "").replace(/Kubernetis/g, "Kubernetes"),
          changeReason: "后续再次出现 Kubernetes，术语表统一修正专有名词拼写。"
        })
      }));
    }

    return revisions;
  }

  reviseRecent({ excludeId, test, revise }) {
    const revisions = [];
    const recentIds = this.order.slice(-this.windowSize - 1);

    for (const id of recentIds) {
      const segment = this.segments.get(id);
      if (!segment || segment.id === excludeId || !test(segment)) {
        continue;
      }

      const patch = revise(segment);
      const next = {
        ...segment,
        ...patch,
        revisionId: segment.revisionId + 1,
        status: segment.status === "partial" ? "partial" : "final",
        changed: true,
        revisedAt: new Date().toISOString()
      };
      this.segments.set(id, next);
      revisions.push(next);
    }

    return revisions;
  }

  getSnapshot() {
    return this.order.map((id) => this.segments.get(id)).filter(Boolean);
  }
}

module.exports = { RevisionEngine };
