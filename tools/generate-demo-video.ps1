param(
  [string]$OutputVideo = "demo-video.mp4",
  [string]$OutputDeck = "demo-video.pptx"
)

$ErrorActionPreference = "Stop"
$root = (Get-Location).Path
$workDir = Join-Path $root "demo-video-work"
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

$slides = @(
  @{
    Title = "AI 同声传译助手"
    Subtitle = "实时音频输入、双语字幕、自动修正"
    Status = "Demo 作品总览"
    Lines = @(
      "英文原文：Welcome to this session on real-time AI interpretation systems.",
      "中文字幕：欢迎参加这场关于实时 AI 同声传译系统的分享。",
      "适用场景：技术演讲、国际会议、在线课程。"
    )
    Narration = "大家好，这是参赛作品 AI 同声传译助手。它面向英语技术演讲、国际会议和在线课程场景，目标是把单向外语音频实时转换成中文字幕，并且在后续上下文出现后自动修正前面已经展示过的字幕。"
  },
  @{
    Title = "实时输入模块"
    Subtitle = "麦克风与音频上传进入同一条 live 字幕流"
    Status = "音频采集中"
    Lines = @(
      "浏览器端：Web Audio API 和 MediaRecorder",
      "后端接口：POST /api/audio-chunk 分片接收",
      "交互反馈：音频电平、上传进度、错误提示。"
    )
    Narration = "首先看实时输入模块。浏览器端使用 Web Audio API 和 MediaRecorder 采集麦克风，也支持上传音频文件。音频会被切成小片段，通过 audio chunk 接口发送到后端。后端会校验 Content-Type 和请求大小，避免无效文件或过大请求影响服务稳定性。"
  },
  @{
    Title = "流式识别与翻译"
    Subtitle = "SSE 推送中间识别、最终字幕和中文翻译"
    Status = "流式传译"
    Lines = @(
      "中间结果：The first layer is the cash",
      "最终原文：The first layer is the cash that stores short audio windows.",
      "实时翻译：第一层是存放短音频窗口的现金。"
    )
    Narration = "第二部分是流式识别和翻译。后端通过 Server Sent Events 向前端推送字幕事件。中间识别结果会先显示，完整句确认后，会展示英文原文和中文字幕。前端按 segment id 更新当前句和历史字幕，让字幕看起来是连续流动的。"
  },
  @{
    Title = "自动修正机制"
    Subtitle = "后续上下文到达后，历史字幕原地更新"
    Status = "已修正 1 次"
    Lines = @(
      "后续上下文：CPU cache invalidation",
      "修正前：cash / 现金",
      "修正后：cache / 缓存",
      "界面会高亮历史字幕，并显示修正原因。"
    )
    Narration = "第三部分是本项目重点，自动修正。系统保留最近 N 句上下文。当后续句子出现 CPU cache invalidation 时，系统可以判断前文的 cash 其实应该是 cache，于是把英文 cash 修正成 cache，同时把中文现金修正成缓存。界面会高亮被修正的历史字幕，并显示修正原因。"
  },
  @{
    Title = "专有名词统一"
    Subtitle = "Kubernetis 被后续上下文修正为 Kubernetes"
    Status = "已修正 2 次"
    Lines = @(
      "修正前：If the speaker says Kubernetis...",
      "修正后：If the speaker says Kubernetes...",
      "中文：如果讲者说到 Kubernetes，模型可能稍后修正这个术语。"
    )
    Narration = "第四部分是术语统一。技术演讲里经常出现 Kubernetes 这类专有名词。当前面 ASR 把它识别成 Kubernetis，而后续上下文确认了 Kubernetes，修正引擎会统一历史字幕中的术语拼写，避免观众看到前后不一致的翻译。"
  },
  @{
    Title = "工程化与交付"
    Subtitle = "前后端可本地运行，测试覆盖核心链路"
    Status = "可提交最终版"
    Lines = @(
      "前端：原生 HTML/CSS/JS，EventSource 流式消费",
      "后端：Node.js HTTP、SSE、LiveSession、RevisionEngine",
      "验证：npm test 覆盖修正引擎、Demo 流和 live 音频流。"
    )
    Narration = "最后看工程结构。前端使用原生 HTML、CSS 和 JavaScript，实现流式字幕、上传、麦克风和错误反馈。后端使用 Node.js 原生 HTTP 服务，提供 SSE、音频分片接口、LiveSession、RevisionEngine 和可替换的翻译适配器。项目不依赖外网即可运行，npm test 覆盖了修正引擎、Demo 流和 live 音频流。整体作品可以直接本地演示，也可以继续替换真实 ASR 和大模型翻译接口。"
  }
)

function New-NarrationFile {
  param(
    [string]$Text,
    [string]$Path
  )

  $voice = New-Object -ComObject SAPI.SpVoice
  $tokens = $voice.GetVoices()
  $selected = $null
  for ($i = 0; $i -lt $tokens.Count; $i++) {
    $token = $tokens.Item($i)
    if ($token.GetDescription().Contains("Chinese")) {
      $selected = $token
      break
    }
  }
  if ($selected -ne $null) {
    $voice.Voice = $selected
  }
  $stream = New-Object -ComObject SAPI.SpFileStream
  if (Test-Path $Path) {
    Remove-Item $Path -Force
  }
  $stream.Open($Path, 3, $false)
  $voice.AudioOutputStream = $stream
  [void]$voice.Speak($Text, 0)
  $stream.Close()
}

function Get-WavDuration {
  param([string]$Path)
  $bytes = [System.IO.File]::ReadAllBytes($Path)
  $riff = [System.Text.Encoding]::ASCII.GetString($bytes, 0, 4)
  if ($riff -ne "RIFF") {
    return 8
  }
  $byteRate = [BitConverter]::ToInt32($bytes, 28)
  $dataOffset = 12
  while ($dataOffset -lt $bytes.Length - 8) {
    $chunkId = [System.Text.Encoding]::ASCII.GetString($bytes, $dataOffset, 4)
    $chunkSize = [BitConverter]::ToInt32($bytes, $dataOffset + 4)
    if ($chunkId -eq "data") {
      return [Math]::Max(5, [Math]::Ceiling($chunkSize / $byteRate) + 1)
    }
    $dataOffset += 8 + $chunkSize
  }
  return 8
}

$clipPaths = @()
$durations = @()
for ($i = 0; $i -lt $slides.Count; $i++) {
  $clipPath = Join-Path $workDir ("narration-{0}.wav" -f ($i + 1))
  New-NarrationFile -Text $slides[$i].Narration -Path $clipPath
  $clipPaths += $clipPath
  $durations += (Get-WavDuration -Path $clipPath)
}

$ppt = New-Object -ComObject PowerPoint.Application
$presentation = $ppt.Presentations.Add()
$presentation.PageSetup.SlideWidth = 1280
$presentation.PageSetup.SlideHeight = 720

$ppLayoutBlank = 12
$msoTrue = -1
$msoFalse = 0
$ppAdvanceOnTime = 2
$ppMediaTaskStatusDone = 3

for ($i = 0; $i -lt $slides.Count; $i++) {
  $data = $slides[$i]
  $slide = $presentation.Slides.Add($i + 1, $ppLayoutBlank)
  $slide.FollowMasterBackground = $msoFalse
  $slide.Background.Fill.ForeColor.RGB = 15791350

  $title = $slide.Shapes.AddTextbox(1, 70, 48, 850, 68)
  $title.TextFrame.TextRange.Text = $data.Title
  $title.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $title.TextFrame.TextRange.Font.Size = 38
  $title.TextFrame.TextRange.Font.Bold = $msoTrue
  $title.TextFrame.TextRange.Font.Color.RGB = 2105636

  $subtitle = $slide.Shapes.AddTextbox(1, 70, 120, 900, 38)
  $subtitle.TextFrame.TextRange.Text = $data.Subtitle
  $subtitle.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $subtitle.TextFrame.TextRange.Font.Size = 22
  $subtitle.TextFrame.TextRange.Font.Color.RGB = 6440802

  $status = $slide.Shapes.AddShape(5, 1010, 54, 170, 44)
  $status.Fill.ForeColor.RGB = 14611423
  $status.Line.Visible = $msoFalse
  $status.TextFrame.TextRange.Text = $data.Status
  $status.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $status.TextFrame.TextRange.Font.Size = 17
  $status.TextFrame.TextRange.Font.Bold = $msoTrue
  $status.TextFrame.TextRange.Font.Color.RGB = 7493135

  $panel = $slide.Shapes.AddShape(5, 70, 210, 790, 330)
  $panel.Fill.ForeColor.RGB = 16777215
  $panel.Line.ForeColor.RGB = 13158600

  $panelTitle = $slide.Shapes.AddTextbox(1, 102, 242, 300, 40)
  $panelTitle.TextFrame.TextRange.Text = "当前字幕与处理结果"
  $panelTitle.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $panelTitle.TextFrame.TextRange.Font.Size = 24
  $panelTitle.TextFrame.TextRange.Font.Bold = $msoTrue

  $lineY = 308
  foreach ($line in $data.Lines) {
    $shape = $slide.Shapes.AddTextbox(1, 104, $lineY, 705, 44)
    $shape.TextFrame.TextRange.Text = $line
    $shape.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
    $shape.TextFrame.TextRange.Font.Size = 21
    $shape.TextFrame.TextRange.Font.Color.RGB = 2105636
    $lineY += 58
  }

  $side = $slide.Shapes.AddShape(5, 900, 210, 310, 330)
  $side.Fill.ForeColor.RGB = 16777215
  $side.Line.ForeColor.RGB = 13158600

  $sessionTitle = $slide.Shapes.AddTextbox(1, 930, 248, 190, 34)
  $sessionTitle.TextFrame.TextRange.Text = "会话状态"
  $sessionTitle.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $sessionTitle.TextFrame.TextRange.Font.Size = 23
  $sessionTitle.TextFrame.TextRange.Font.Bold = $msoTrue

  $statsText = "字幕：8`n修正：2`n窗口：4`n模式：live mock"
  if ($i -lt 2) {
    $statsText = "字幕：实时`n修正：0`n窗口：4`n模式：live mock"
  }
  $stats = $slide.Shapes.AddTextbox(1, 930, 314, 220, 150)
  $stats.TextFrame.TextRange.Text = $statsText

  $history = $slide.Shapes.AddShape(5, 70, 575, 1140, 78)
  $history.Fill.ForeColor.RGB = if ($i -ge 3) { 14608122 } else { 16316920 }
  $history.Line.ForeColor.RGB = if ($i -ge 3) { 3953590 } else { 13158600 }
  $history.TextFrame.TextRange.Text = if ($i -ge 3) { "历史字幕已按 segment id 原地更新，revision id +1" } else { "中间结果和最终结果持续进入历史字幕列表" }
  $history.TextFrame.TextRange.Font.Name = "Microsoft YaHei"
  $history.TextFrame.TextRange.Font.Size = 22
  $history.TextFrame.TextRange.Font.Bold = $msoTrue
  $history.TextFrame.TextRange.Font.Color.RGB = if ($i -ge 3) { 3953590 } else { 2105636 }

  $audio = $slide.Shapes.AddMediaObject2($clipPaths[$i], $msoFalse, $msoTrue, 30, 660, 32, 32)
  $audio.AnimationSettings.PlaySettings.PlayOnEntry = $msoTrue
  $audio.AnimationSettings.PlaySettings.HideWhileNotPlaying = $msoTrue

  $slide.SlideShowTransition.AdvanceOnTime = $msoTrue
  $slide.SlideShowTransition.AdvanceTime = $durations[$i]
}

$deckPath = Join-Path $root $OutputDeck
$videoPath = Join-Path $root $OutputVideo
if (Test-Path $deckPath) { Remove-Item $deckPath -Force }
if (Test-Path $videoPath) { Remove-Item $videoPath -Force }

$presentation.SaveAs($deckPath)
$presentation.CreateVideo($videoPath, $msoTrue, 5, 720, 30, 85)

while ($presentation.CreateVideoStatus -ne $ppMediaTaskStatusDone) {
  Start-Sleep -Seconds 2
}

$presentation.Close()
$ppt.Quit()

Get-Item $videoPath | Select-Object FullName, Length




