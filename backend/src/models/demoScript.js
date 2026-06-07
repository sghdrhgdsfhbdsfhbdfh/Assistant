"use strict";

const demoSegments = [
  {
    id: "seg-001",
    index: 1,
    startMs: 0,
    endMs: 5200,
    partials: [
      "Welcome to this session on real time AI",
      "Welcome to this session on real-time AI interpretation systems"
    ],
    source: "Welcome to this session on real-time AI interpretation systems.",
    target: "欢迎参加这场关于实时 AI 同声传译系统的分享。",
    confidence: 0.93
  },
  {
    id: "seg-002",
    index: 2,
    startMs: 5200,
    endMs: 10400,
    partials: [
      "The first layer is the cash",
      "The first layer is the cash that stores short audio windows"
    ],
    source: "The first layer is the cash that stores short audio windows.",
    target: "第一层是存放短音频窗口的现金。",
    confidence: 0.72
  },
  {
    id: "seg-003",
    index: 3,
    startMs: 10400,
    endMs: 16100,
    partials: [
      "If the speaker says Kubernetis",
      "If the speaker says Kubernetis, the model may fix the term later"
    ],
    source: "If the speaker says Kubernetis, the model may fix the term later.",
    target: "如果讲者说到 Kubernetis，模型可能稍后修正这个术语。",
    confidence: 0.77
  },
  {
    id: "seg-004",
    index: 4,
    startMs: 16100,
    endMs: 21500,
    partials: [
      "This is similar to CPU cache",
      "This is similar to CPU cache invalidation, not cash in a wallet"
    ],
    source: "This is similar to CPU cache invalidation, not cash in a wallet.",
    target: "这类似于 CPU 缓存失效，而不是钱包里的现金。",
    confidence: 0.96
  },
  {
    id: "seg-005",
    index: 5,
    startMs: 21500,
    endMs: 26900,
    partials: [
      "Then we translate with a rolling context",
      "Then we translate with a rolling context window of three sentences"
    ],
    source: "Then we translate with a rolling context window of three sentences.",
    target: "随后我们使用三句话的滚动上下文窗口进行翻译。",
    confidence: 0.91
  },
  {
    id: "seg-006",
    index: 6,
    startMs: 26900,
    endMs: 32200,
    partials: [
      "When Kubernetes appears again",
      "When Kubernetes appears again, the glossary keeps the term consistent"
    ],
    source: "When Kubernetes appears again, the glossary keeps the term consistent.",
    target: "当 Kubernetes 再次出现时，术语表会保持译名一致。",
    confidence: 0.95
  },
  {
    id: "seg-007",
    index: 7,
    startMs: 32200,
    endMs: 37600,
    partials: [
      "The subtitle client receives revision ids",
      "The subtitle client receives revision ids and updates old lines in place"
    ],
    source: "The subtitle client receives revision ids and updates old lines in place.",
    target: "字幕客户端接收修订版本号，并在原位置更新旧字幕。",
    confidence: 0.92
  },
  {
    id: "seg-008",
    index: 8,
    startMs: 37600,
    endMs: 43000,
    partials: [
      "Finally the audience can read",
      "Finally the audience can read fluent Chinese while the talk continues"
    ],
    source: "Finally, the audience can read fluent Chinese while the talk continues.",
    target: "最后，观众可以在演讲继续时阅读流畅的中文字幕。",
    confidence: 0.94
  }
];

module.exports = { demoSegments };
