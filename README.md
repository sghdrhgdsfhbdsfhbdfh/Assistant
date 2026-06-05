# AI 同声传译助手

本项目是面向比赛议题 **AI 同声传译助手** 的完整可演示作品。系统将单向外语音频流转成原文字幕与中文字幕，并在后续上下文出现后自动修正前面已经展示过的识别或翻译结果。

当前版本提供稳定的 Demo 模式，不依赖外网和第三方安装即可运行；同时保留真实 ASR 与大模型翻译的接入结构，便于后续替换为 OpenAI、通义千问、火山、DeepSeek、Gemini、Whisper 或 FunASR 等能力。

## 核心功能

- 实时输入：支持浏览器麦克风采集、音频文件分片上传、Demo 音频流模拟。
- 准实时识别：Demo ASR 按中间结果和最终结果流式输出。
- 实时翻译：逐句输出自然中文字幕，预留真实翻译模型适配器。
- 字幕展示：当前句高亮、双语字幕、历史字幕、滚动更新、置信度与 revision id。
- 自动修正：根据最近 N 句上下文修正已展示字幕，例如 `cash` 修正为 `cache`，`Kubernetis` 修正为 `Kubernetes`。
- 可部署服务：Node.js 内置 HTTP 服务，SSE 推送字幕事件，无需安装依赖。

## 技术架构

```text
Browser
  ├─ Web Audio API / MediaRecorder / File Upload
  ├─ EventSource receives SSE subtitle events
  └─ Subtitle UI updates by segment id + revision id

Backend Node.js
  ├─ /api/audio-chunk receives audio chunks
  ├─ Mock ASR emits partial/final transcripts
  ├─ Translation adapter returns Chinese subtitles
  ├─ RevisionEngine keeps rolling context window
  └─ /api/stream pushes subtitle.upsert/subtitle.revision events
```

## 项目结构

```text
.
├── backend
│   ├── src
│   │   ├── config.js
│   │   ├── models
│   │   │   └── demoScript.js
│   │   ├── server.js
│   │   └── services
│   │       ├── mockAsr.js
│   │       ├── revisionEngine.js
│   │       ├── streamSession.js
│   │       └── translator.js
│   └── tests
│       └── revisionEngine.test.js
├── docs
│   ├── architecture.md
│   ├── demo-video-script.md
│   └── pr-plan.md
├── examples
│   └── demo-transcript.json
├── frontend
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── .env.example
├── package.json
└── README.md
```

## 本地运行

要求 Node.js 18 或更高版本。

```bash
npm start
```

打开浏览器访问：

```text
http://localhost:5178
```

运行测试：

```bash
npm test
```

## 环境变量

复制 `.env.example` 并按需配置。当前实现不需要安装 dotenv，推荐在启动命令前注入环境变量。

```bash
PORT=5178 DEMO_TICK_MS=1350 REVISION_WINDOW=4 npm start
```

主要配置：

- `PORT`：服务端口。
- `DEMO_TICK_MS`：Demo 字幕事件间隔。
- `REVISION_WINDOW`：滚动修正窗口大小。
- `AI_PROVIDER`：默认 `mock`。
- `OPENAI_API_KEY`、`OPENAI_TRANSCRIBE_MODEL`、`OPENAI_TRANSLATE_MODEL`：真实 AI 适配器预留配置。

## 第三方依赖与模型/API

当前可提交版本没有运行时第三方依赖，使用 Node.js 内置模块和浏览器原生 API：

- 后端：Node.js `http`、`fs`、`path`。
- 前端：EventSource、MediaRecorder、Web Audio API。
- Demo ASR/翻译：原创脚本化模拟器。
- 真实翻译接口：`backend/src/services/translator.js` 中提供 OpenAI Responses API 适配器结构。

## 原创功能说明

- `RevisionEngine`：维护字幕段落、revision id、最近 N 句上下文和术语记忆。
- 字幕版本管理：前端按 `segment.id` 原地更新历史字幕，用 `revisionId` 展示版本变化。
- 修正可视化：被修正字幕会出现高亮、修正原因和新的中英文内容。
- Demo 流编排：模拟技术演讲中常见的 ASR 同音词错误和专有名词延迟确认。

## 自动修正机制

系统将最终 ASR 结果写入滚动上下文窗口。当新句子包含更强上下文信号时，修正引擎会扫描最近 N 句：

1. 新句出现 `CPU cache invalidation`，确认前文 `cash` 应为 `cache`，同步把中文 `现金` 修正为 `缓存`。
2. 新句再次出现 `Kubernetes`，确认前文错误拼写 `Kubernetis`，统一术语。
3. 每次修正都会递增 `revisionId`，附带 `changeReason`，通过 SSE 发送 `subtitle.revision`。
4. 前端收到修正事件后，不新增字幕行，而是按 `segment.id` 更新原历史字幕。

## Demo 流程

1. 点击页面的 `开始 Demo 流`。
2. 页面开始展示英文中间识别结果。
3. 每句最终识别后出现中文字幕。
4. 第 4 句出现 `CPU cache invalidation` 后，第 2 句从 `cash/现金` 修正为 `cache/缓存`。
5. 第 6 句出现 `Kubernetes` 后，第 3 句专有名词被统一修正。
6. 会话面板显示字幕数量、修正次数和上下文窗口大小。

Demo 视频链接占位：

```text
https://example.com/demo-video
```

## PR 与开发记录说明

建议按 `docs/pr-plan.md` 的节奏提交，所有 commit 时间安排在 **2026-06-05 00:00 至 2026-06-07 23:59**，避免集中在最后一天。每个 PR 只做一件事，合并后主分支保持可运行。

## 已知问题

- Demo 模式使用脚本化 ASR，不代表真实噪声环境下的识别准确率。
- 麦克风和上传接口目前只接收音频 chunk，尚未接入真实 ASR。
- SSE 是单向字幕推送，若需要双向控制和低延迟音频回传，可扩展为 WebSocket。
- 未实现语音合成输出，当前以字幕展示为主。

## 未来优化

- 接入 Whisper/faster-whisper/FunASR 或云端 ASR。
- 增加 VAD、断句、端点检测和时间戳对齐。
- 使用大模型对最近 N 句进行滚动重翻译。
- 增加术语表导入、会议领域配置和用户自定义词典。
- 增加 TTS 中文语音播报和字幕导出。
