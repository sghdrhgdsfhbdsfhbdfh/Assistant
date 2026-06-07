from pathlib import Path
import wave

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "demo-video-work"
VIDEO = ROOT / "demo-video-silent.mp4"
AUDIO = ROOT / "demo-video-narration-short.wav"

FONT_REGULAR = "C:/Windows/Fonts/msyh.ttc"
FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    path = FONT_BOLD if bold and Path(FONT_BOLD).exists() else FONT_REGULAR
    return ImageFont.truetype(path, size=size)


def audio_duration(path):
    with wave.open(str(path), "rb") as wav:
        return wav.getnframes() / float(wav.getframerate())


SLIDES = [
    ("AI 同声传译助手", "观看英文演讲时实时生成中文字幕", "准备就绪", [
        "适用场景：国际会议、技术分享、公开课、英文网课。",
        "用户只需要点击开始，就能看到原文和中文翻译同步滚动。",
        "字幕会根据上下文自动修正，减少听漏和误解。",
    ], False),
    ("音频输入", "支持 Demo 流、麦克风输入和音频文件上传", "音频采集中", [
        "点击“开始 Demo 流”可直接体验完整演示。",
        "点击“麦克风输入”可接入现场声音。",
        "点击“上传音频”可模拟会议、课程或演讲录音。",
    ], False),
    ("实时字幕", "英文原文和中文翻译流式更新", "流式传译", [
        "中间识别：The first layer is the cash",
        "最终原文：The first layer is the cash that stores short audio windows.",
        "中文字幕：第一层是存放短音频窗口的现金。",
    ], False),
    ("字幕工作台", "当前句高亮，历史字幕持续保留", "实时滚动", [
        "当前句区域突出显示正在听到的内容。",
        "历史字幕列表保留已经出现过的双语内容。",
        "右侧会话状态显示字幕数量、修正次数和上下文窗口。",
    ], False),
    ("自动修正", "后续上下文出现后，旧字幕会被原地更新", "已修正 1 次", [
        "后续听到：CPU cache invalidation",
        "修正前：cash / 现金",
        "修正后：cache / 缓存",
        "被修正的历史字幕会高亮，并显示修正原因。",
    ], True),
    ("术语统一", "专有名词会根据上下文统一修正", "已修正 2 次", [
        "修正前：If the speaker says Kubernetis...",
        "修正后：If the speaker says Kubernetes...",
        "系统会保持 Kubernetes 等技术术语前后一致。",
    ], True),
    ("完整演示结果", "从输入到字幕，再到修正，形成完整闭环", "演示完成", [
        "用户可以跟上英文演讲节奏。",
        "中文翻译自然展示，历史内容可回看。",
        "错误字幕会自动更新，评委可以直观看到变化过程。",
    ], False),
]


def rounded(draw, xy, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def wrap_text(draw, text, max_width, fnt):
    result = []
    line = ""
    for char in text:
        test = line + char
        if draw.textlength(test, font=fnt) > max_width and line:
            result.append(line)
            line = char
        else:
            line = test
    if line:
        result.append(line)
    return result


def render_slide(data, progress):
    title, subtitle, status, lines, revised = data
    image = Image.new("RGB", (1280, 720), "#f6f4ef")
    draw = ImageDraw.Draw(image)

    draw.text((70, 52), "AI 同声传译助手", fill="#0f766e", font=font(22, True))
    draw.text((70, 92), title, fill="#202124", font=font(45, True))
    draw.text((70, 154), subtitle, fill="#626762", font=font(24))

    rounded(draw, (1010, 56, 1190, 102), 8, "#fae6df" if revised else "#dff3ef")
    draw.text((1030, 67), status, fill="#b4533c" if revised else "#0f766e", font=font(18, True))

    for i, label in enumerate(["开始 Demo", "麦克风", "上传音频"]):
        x = 70 + i * 145
        rounded(draw, (x, 214, x + 128, 256), 8, "#0f766e" if i == 0 else "#ffffff", "#d7d3c8")
        draw.text((x + 24, 224), label, fill="#ffffff" if i == 0 else "#202124", font=font(17, True))

    rounded(draw, (70, 285, 850, 535), 8, "#ffffff", "#d7d3c8")
    draw.text((102, 320), "当前字幕与处理结果", fill="#202124", font=font(27, True))
    y = 374
    visible_lines = max(1, int(np.ceil(len(lines) * progress)))
    for line in lines[:visible_lines]:
        for wrapped in wrap_text(draw, line, 690, font(24, True)):
            draw.text((104, y), wrapped, fill="#202124", font=font(24, True))
            y += 38
        y += 12

    rounded(draw, (890, 285, 1210, 535), 8, "#ffffff", "#d7d3c8")
    draw.text((925, 324), "会话状态", fill="#202124", font=font(25, True))
    stats = ["字幕：8", f"修正：{'2' if revised else '0'}", "窗口：4", "模式：live mock"]
    for i, stat in enumerate(stats):
        draw.text((925, 380 + i * 36), stat, fill="#202124", font=font(25, True))

    history_fill = "#fae6df" if revised else "#fffdf8"
    history_outline = "#b4533c" if revised else "#d7d3c8"
    history_text = "历史字幕已按 segment id 原地更新，revision id +1" if revised else "中间结果和最终结果持续进入历史字幕列表"
    rounded(draw, (70, 575, 1210, 655), 8, history_fill, history_outline, 2)
    draw.text((104, 603), history_text, fill="#b4533c" if revised else "#202124", font=font(25, True))

    draw.rectangle((70, 682, 1210, 690), fill="#d7d3c8")
    draw.rectangle((70, 682, 70 + int(1140 * progress), 690), fill="#0f766e")
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


def main():
    duration = audio_duration(AUDIO)
    fps = 24
    total_frames = int(duration * fps)
    seconds_per_slide = duration / len(SLIDES)
    writer = cv2.VideoWriter(str(VIDEO), cv2.VideoWriter_fourcc(*"mp4v"), fps, (1280, 720))
    if not writer.isOpened():
        raise RuntimeError("OpenCV VideoWriter failed to open.")

    for frame_index in range(total_frames):
        t = frame_index / fps
        slide_index = min(len(SLIDES) - 1, int(t / seconds_per_slide))
        local = (t - slide_index * seconds_per_slide) / seconds_per_slide
        writer.write(render_slide(SLIDES[slide_index], min(1, max(0.08, local))))

    writer.release()
    print(VIDEO)


if __name__ == "__main__":
    main()
