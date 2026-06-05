# 架构说明

## 模块边界

后端分为四层：

- 输入层：`server.js` 暴露 `/api/audio-chunk` 和 `/api/stream`。
- ASR 层：`mockAsr.js` 生成中间识别和最终识别，后续可替换真实 ASR。
- 翻译层：`translator.js` 保留 mock 和 OpenAI 适配器。
- 修正层：`revisionEngine.js` 管理上下文、术语记忆和字幕版本。

前端分为三块：

- 输入控制：Demo 流、麦克风、音频上传。
- 流式消费：EventSource 接收后端 SSE。
- 字幕渲染：当前句、历史列表、修正提示、revision id。

## SSE 事件协议

```json
{
  "type": "subtitle.upsert",
  "segment": {
    "id": "seg-002",
    "index": 2,
    "source": "The first layer is the cash that stores short audio windows.",
    "target": "第一层是存放短音频窗口的现金。",
    "status": "final",
    "revisionId": 1,
    "confidence": 0.72
  }
}
```

修正事件：

```json
{
  "type": "subtitle.revision",
  "segment": {
    "id": "seg-002",
    "index": 2,
    "source": "The first layer is the cache that stores short audio windows.",
    "target": "第一层是存放短音频窗口的缓存。",
    "status": "final",
    "revisionId": 2,
    "changed": true,
    "changeReason": "后续上下文出现 CPU cache invalidation，确认前文应为 cache（缓存）而非 cash（现金）。"
  }
}
```

## 真实 ASR 接入建议

推荐替换点：

- 浏览器继续将音频 chunk POST 到 `/api/audio-chunk`。
- 后端为每个会话维护音频缓冲区。
- ASR adapter 将音频片段送入 Whisper、FunASR 或云 ASR。
- ASR 结果进入 `RevisionEngine.upsert()`。
- 翻译 adapter 根据上下文窗口生成或修正中文。

## 修正策略

MVP 使用规则和术语记忆展示机制，比赛增强版可以把 `RevisionEngine.applyContext()` 替换为大模型重写：

```text
输入：最近 N 句原文、译文、术语表、新句子
输出：需要修正的 segment id、source、target、reason
```

这样可以保留同一套前端事件协议和版本管理。
