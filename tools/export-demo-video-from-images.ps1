param(
  [string]$OutputVideo = "demo-video.mp4",
  [string]$OutputDeck = "demo-video.pptx"
)

$ErrorActionPreference = "Stop"
$root = (Get-Location).Path
$workDir = Join-Path $root "demo-video-work"
$videoPath = Join-Path $root $OutputVideo
$deckPath = Join-Path $root $OutputDeck
$durations = @(8, 10, 10, 12, 10, 15)

if (Test-Path $videoPath) { Remove-Item $videoPath -Force }
if (Test-Path $deckPath) { Remove-Item $deckPath -Force }

$ppt = New-Object -ComObject PowerPoint.Application
$presentation = $ppt.Presentations.Add()
$presentation.PageSetup.SlideWidth = 1280
$presentation.PageSetup.SlideHeight = 720
Start-Sleep -Seconds 2

$ppLayoutBlank = 12
$msoTrue = -1
$msoFalse = 0
$ppMediaTaskStatusDone = 3

for ($i = 1; $i -le 6; $i++) {
  $slide = $null
  for ($attempt = 1; $attempt -le 8; $attempt++) {
    try {
      Start-Sleep -Milliseconds 600
      $slide = $presentation.Slides.Add($i, $ppLayoutBlank)
      if ($slide -ne $null) {
        break
      }
    } catch {
      if ($attempt -eq 8) {
        throw
      }
    }
  }
  if ($slide -eq $null) {
    throw "PowerPoint did not create slide $i."
  }
  $image = Join-Path $workDir ("slide-{0}.png" -f $i)
  $audio = Join-Path $workDir ("narration-{0}.wav" -f $i)
  [void]$slide.Shapes.AddPicture($image, $msoFalse, $msoTrue, 0, 0, 1280, 720)
  $audioShape = $slide.Shapes.AddMediaObject2($audio, $msoFalse, $msoTrue, 10, 10, 20, 20)
  $audioShape.AnimationSettings.PlaySettings.PlayOnEntry = $msoTrue
  $audioShape.AnimationSettings.PlaySettings.HideWhileNotPlaying = $msoTrue
  $slide.SlideShowTransition.AdvanceOnTime = $msoTrue
  $slide.SlideShowTransition.AdvanceTime = $durations[$i - 1]
}

$presentation.SaveAs($deckPath)

$created = $false
for ($attempt = 1; $attempt -le 10; $attempt++) {
  try {
    Start-Sleep -Seconds 2
    $presentation.CreateVideo($videoPath, $msoTrue, 5, 720, 30, 85)
    $created = $true
    break
  } catch {
    if ($attempt -eq 10) {
      throw
    }
    Start-Sleep -Seconds 3
  }
}

if (-not $created) {
  throw "PowerPoint did not start video export."
}

while ($presentation.CreateVideoStatus -ne $ppMediaTaskStatusDone) {
  Start-Sleep -Seconds 2
}

$presentation.Close()
$ppt.Quit()
Get-Item $videoPath | Select-Object FullName, Length



