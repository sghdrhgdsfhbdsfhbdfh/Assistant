# PR 与 Commit 规划

时间范围：2026-06-05 00:00 至 2026-06-07 23:59。

## PR 1：初始化项目结构与基础文档

建议时间：2026-06-05 上午

功能描述：

- 创建 `frontend`、`backend`、`docs`、`examples`。
- 增加 README 初稿和 `.env.example`。
- 增加 `package.json` 与基础启动脚本。

实现思路：

- 先保证主分支能启动静态页面。

测试方式：

- `npm start`
- 浏览器打开 `http://localhost:5178`

## PR 2：实现基础字幕界面

建议时间：2026-06-05 下午

功能描述：

- 实现当前句、历史字幕、会话状态面板。
- 增加响应式样式和修正高亮状态。

实现思路：

- 前端先使用本地假数据渲染字幕结构。

测试方式：

- 手动检查桌面和移动端布局。

## PR 3：实现后端 SSE 流式通信

建议时间：2026-06-06 上午

功能描述：

- 增加 `/api/stream`。
- 推送 `session.started`、`subtitle.partial`、`subtitle.upsert`、`session.finished`。

实现思路：

- 使用 Node.js 内置 HTTP 和 SSE，避免额外依赖。

测试方式：

- `npm start`
- 页面点击 `开始 Demo 流`

## PR 4：接入 Demo ASR 与翻译脚本

建议时间：2026-06-06 中午

功能描述：

- 增加 `demoScript.js` 和 `mockAsr.js`。
- 模拟技术演讲识别中间结果和最终翻译。

实现思路：

- 用脚本化演讲内容稳定展示延迟、断句和专业术语。

测试方式：

- 观察字幕逐句输出。

## PR 5：实现上下文修正机制

建议时间：2026-06-06 下午

功能描述：

- 增加 `RevisionEngine`。
- 实现 `cash -> cache`、`Kubernetis -> Kubernetes` 两类修正。
- 前端按 revision id 更新旧字幕。

实现思路：

- 保留最近 N 句上下文，根据后续强信号扫描并修正历史句。

测试方式：

- `npm test`
- Demo 中确认历史字幕原地变化。

## PR 6：实现音频输入入口

建议时间：2026-06-07 上午

功能描述：

- 增加麦克风采集、音频电平、文件分片上传。
- 后端增加 `/api/audio-chunk`。

实现思路：

- 前端用 MediaRecorder，每 1200ms 发送音频 chunk。

测试方式：

- 点击麦克风，检查电平变化。
- 上传音频，检查会话日志。

## PR 7：完善文档、Demo 脚本和错误处理

建议时间：2026-06-07 下午

功能描述：

- 补齐 README、架构说明、Demo 视频脚本、PR 规划。
- 增加已知问题和未来优化方向。

实现思路：

- 明确原创实现、依赖说明和真实 API 接入点。

测试方式：

- `npm test`
- `npm start`
- 按 Demo 脚本完整走一遍。

## Commit 节奏建议

- 每个 PR 2 到 4 个 commit。
- commit message 使用 `type: summary`，例如 `feat: add sse subtitle stream`。
- 2026-06-05 提交初始化和前端基础。
- 2026-06-06 提交流式通信、Demo ASR、修正引擎。
- 2026-06-07 提交音频输入、文档和收尾验证。
- 不建议在 2026-06-07 22:00 后集中提交大功能。
