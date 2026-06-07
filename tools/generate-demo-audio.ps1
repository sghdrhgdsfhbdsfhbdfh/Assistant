$ErrorActionPreference = "Stop"
$root = (Get-Location).Path
$workDir = Join-Path $root "demo-video-work"
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

$narrations = @(
  "大家好，这是参赛作品 AI 同声传译助手。它面向英语技术演讲、国际会议和在线课程场景，目标是把单向外语音频实时转换成中文字幕，并且在后续上下文出现后自动修正前面已经展示过的字幕。",
  "首先看实时输入模块。浏览器端使用 Web Audio API 和 MediaRecorder 采集麦克风，也支持上传音频文件。音频会被切成小片段，通过 audio chunk 接口发送到后端。后端会校验 Content-Type 和请求大小，避免无效文件或过大请求影响服务稳定性。",
  "第二部分是流式识别和翻译。后端通过 Server Sent Events 向前端推送字幕事件。中间识别结果会先显示，完整句确认后，会展示英文原文和中文字幕。前端按 segment id 更新当前句和历史字幕，让字幕看起来是连续流动的。",
  "第三部分是本项目重点，自动修正。系统保留最近 N 句上下文。当后续句子出现 CPU cache invalidation 时，系统可以判断前文的 cash 其实应该是 cache，于是把英文 cash 修正成 cache，同时把中文现金修正成缓存。界面会高亮被修正的历史字幕，并显示修正原因。",
  "第四部分是术语统一。技术演讲里经常出现 Kubernetes 这类专有名词。当前面 ASR 把它识别成 Kubernetis，而后续上下文确认了 Kubernetes，修正引擎会统一历史字幕中的术语拼写，避免观众看到前后不一致的翻译。",
  "最后看工程结构。前端使用原生 HTML、CSS 和 JavaScript，实现流式字幕、上传、麦克风和错误反馈。后端使用 Node.js 原生 HTTP 服务，提供 SSE、音频分片接口、LiveSession、RevisionEngine 和可替换的翻译适配器。项目不依赖外网即可运行，npm test 覆盖了修正引擎、Demo 流和 live 音频流。整体作品可以直接本地演示，也可以继续替换真实 ASR 和大模型翻译接口。"
)

for ($i = 0; $i -lt $narrations.Count; $i++) {
  $path = Join-Path $workDir ("narration-{0}.wav" -f ($i + 1))
  if (Test-Path $path) {
    Remove-Item $path -Force
  }

  $voice = New-Object -ComObject SAPI.SpVoice
  $tokens = $voice.GetVoices()
  for ($j = 0; $j -lt $tokens.Count; $j++) {
    $token = $tokens.Item($j)
    if ($token.GetDescription().Contains("Chinese")) {
      $voice.Voice = $token
      break
    }
  }

  $stream = New-Object -ComObject SAPI.SpFileStream
  $format = New-Object -ComObject SAPI.SpAudioFormat
  $format.Type = 6
  $stream.Format = $format
  $stream.Open($path, 3, $false)
  $voice.AudioOutputStream = $stream
  [void]$voice.Speak($narrations[$i], 0)
  $stream.Close()
}

Get-ChildItem $workDir -Filter "narration-*.wav" | Select-Object Name, Length

