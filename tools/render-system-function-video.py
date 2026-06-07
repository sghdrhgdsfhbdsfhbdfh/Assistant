from pathlib import Path
import wave

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / "demo-video-narration-short.wav"
VIDEO = ROOT / "demo-video-silent.mp4"

FONT_REGULAR = "C:/Windows/Fonts/msyh.ttc"
FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    path = FONT_BOLD if bold and Path(FONT_BOLD).exists() else FONT_REGULAR
    return ImageFont.truetype(path, size=size)


def duration(path):
    with wave.open(str(path), "rb") as wav:
        return wav.getnframes() / float(wav.getframerate())


def rounded(draw, xy, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def wrap(draw, text, max_width, fnt):
    lines = []
    line = ""
    for ch in text:
        candidate = line + ch
        if draw.textlength(candidate, font=fnt) > max_width and line:
            lines.append(line)
            line = ch
        else:
            line = candidate
    if line:
        lines.append(line)
    return lines


SEGMENTS = [
    {
        "source": "Welcome to this session on real-time AI interpretation systems.",
        "target": "欢迎参加这场关于实时 AI 同声传译系统的分享。",
        "status": "final",
        "rev": 1,
        "conf": "93%",
    },
    {
        "source": "The first layer is the cash that stores short audio windows.",
        "target": "第一层是存放短音频窗口的现金。",
        "status": "final",
        "rev": 1,
        "conf": "72%",
    },
    {
        "source": "If the speaker says Kubernetis, the model may fix the term later.",
        "target": "如果讲者说到 Kubernetis，模型可能稍后修正这个术语。",
        "status": "final",
        "rev": 1,
        "conf": "77%",
    },
    {
        "source": "This is similar to CPU cache invalidation, not cash in a wallet.",
        "target": "这类似于 CPU 缓存失效，而不是钱包里的现金。",
        "status": "final",
        "rev": 1,
        "conf": "96%",
    },
    {
        "source": "When Kubernetes appears again, the glossary keeps the term consistent.",
        "target": "当 Kubernetes 再次出现时，术语表会保持译名一致。",
        "status": "final",
        "rev": 1,
        "conf": "95%",
    },
]

SAMPLE_SEGMENTS = [
    {
        "source": "Good morning everyone. Today I will explain how real time artificial intelligence can help people understand international conferences.",
        "target": "大家早上好。今天我将说明实时人工智能如何帮助人们理解国际会议。",
        "status": "final",
        "rev": 1,
        "conf": "95%",
    },
    {
        "source": "The system listens to the speaker, recognizes the English sentence, translates it into Chinese, and updates the subtitle when later context makes the meaning clearer.",
        "target": "系统会聆听演讲者的声音，识别英文句子，将其翻译成中文，并在后续上下文让含义更清楚时更新字幕。",
        "status": "final",
        "rev": 1,
        "conf": "94%",
    },
]


def state_at(t):
    if t < 6:
        return {
            "status": "未连接",
            "badge": "准实时",
            "source": "等待输入音频",
            "target": "中文字幕将在这里流式更新",
            "history": [],
            "log": ["用户可以选择 Demo、麦克风或上传音频"],
            "segments": 0,
            "revisions": 0,
            "window": "-",
            "mode": "idle",
        }
    if t < 14:
        return {
            "status": "流式传译",
            "badge": "中间结果",
            "source": "Welcome to this session on real-time AI interpretation systems",
            "target": "欢迎参加这场关于实时 AI 同声传译系统的分享。",
            "history": [],
            "log": ["点击开始 Demo 流", "英文中间识别正在流式更新"],
            "segments": 0,
            "revisions": 0,
            "window": "4",
            "mode": "demo",
        }
    if t < 26:
        history = SEGMENTS[:2]
        return {
            "status": "流式传译",
            "badge": "rev 1",
            "source": history[-1]["source"],
            "target": history[-1]["target"],
            "history": history,
            "log": ["第 1 句已翻译", "第 2 句临时翻译为“现金”"],
            "segments": 2,
            "revisions": 0,
            "window": "4",
            "mode": "demo",
        }
    if t < 39:
        revised = [dict(s) for s in SEGMENTS[:4]]
        revised[1]["source"] = "The first layer is the cache that stores short audio windows."
        revised[1]["target"] = "第一层是存放短音频窗口的缓存。"
        revised[1]["rev"] = 2
        revised[1]["note"] = "后续出现 CPU cache invalidation，确认应为 cache（缓存）。"
        return {
            "status": "流式传译",
            "badge": "rev 2",
            "source": revised[1]["source"],
            "target": revised[1]["target"],
            "history": revised,
            "log": ["自动修正 #2：cash / 现金 -> cache / 缓存", "历史字幕原地更新并高亮"],
            "segments": 4,
            "revisions": 1,
            "window": "4",
            "mode": "revision",
            "highlight": 1,
        }
    if t < 53:
        revised = [dict(s) for s in SEGMENTS]
        revised[1]["source"] = "The first layer is the cache that stores short audio windows."
        revised[1]["target"] = "第一层是存放短音频窗口的缓存。"
        revised[1]["rev"] = 2
        revised[1]["note"] = "后续出现 CPU cache invalidation，确认应为 cache（缓存）。"
        revised[2]["source"] = "If the speaker says Kubernetes, the model may fix the term later."
        revised[2]["target"] = "如果讲者说到 Kubernetes，模型可能稍后修正这个术语。"
        revised[2]["rev"] = 2
        revised[2]["note"] = "后续再次出现 Kubernetes，统一专有名词拼写。"
        return {
            "status": "流式传译",
            "badge": "rev 2",
            "source": revised[2]["source"],
            "target": revised[2]["target"],
            "history": revised,
            "log": ["自动修正 #3：Kubernetis -> Kubernetes", "专有名词保持一致"],
            "segments": 5,
            "revisions": 2,
            "window": "4",
            "mode": "revision",
            "highlight": 2,
        }
    if t < 70:
        return {
            "status": "流式传译",
            "badge": "上传音频",
            "source": SAMPLE_SEGMENTS[0]["source"],
            "target": SAMPLE_SEGMENTS[0]["target"],
            "history": SAMPLE_SEGMENTS[:1],
            "log": ["上传 ai-conference-demo-en.wav", "字幕历史显示该音频对应翻译"],
            "segments": 1,
            "revisions": 0,
            "window": "4",
            "mode": "upload",
            "uploading": True,
        }
    if t < 86:
        return {
            "status": "已完成",
            "badge": "rev 1",
            "source": SAMPLE_SEGMENTS[1]["source"],
            "target": SAMPLE_SEGMENTS[1]["target"],
            "history": SAMPLE_SEGMENTS,
            "log": ["上传完成：2 段英文音频已翻译", "可在历史字幕中回看双语结果"],
            "segments": 2,
            "revisions": 0,
            "window": "4",
            "mode": "upload",
            "uploading": False,
        }
    return {
        "status": "已完成",
        "badge": "完整闭环",
        "source": "用户可以跟上英文演讲节奏，并看到错误字幕被自动修正。",
        "target": "实时输入、流式字幕、历史回看、自动修正和术语统一已经完整展示。",
        "history": SAMPLE_SEGMENTS,
        "log": ["演示完成", "系统功能闭环清晰可见"],
        "segments": 2,
        "revisions": 2,
        "window": "4",
        "mode": "done",
    }


def draw_button(draw, x, y, label, primary=False, active=False):
    fill = "#0f766e" if primary or active else "#ffffff"
    text = "#ffffff" if primary or active else "#202124"
    rounded(draw, (x, y, x + 130, y + 42), 8, fill, "#0f766e" if active else "#d7d3c8")
    draw.text((x + 20, y + 10), label, fill=text, font=font(17, True))


def draw_history_item(draw, x, y, width, index, seg, current=False, revised=False):
    fill = "#fae6df" if revised else "#fffdf8"
    outline = "#b4533c" if revised else ("#0f766e" if current else "#d7d3c8")
    rounded(draw, (x, y, x + width, y + 104), 8, fill, outline, 2 if revised or current else 1)
    draw.text((x + 14, y + 15), f"#{index}", fill="#626762", font=font(16, True))
    source_font = font(14)
    target_font = font(18, True)
    text_x = x + 66
    draw.text((text_x, y + 12), seg["source"][:94], fill="#626762", font=source_font)
    draw.text((text_x, y + 42), seg["target"][:58], fill="#202124", font=target_font)
    if "note" in seg:
        draw.text((text_x, y + 72), seg["note"][:66], fill="#b4533c", font=font(13))
    draw.text((x + width - 86, y + 18), seg["status"], fill="#626762", font=font(12, True))
    draw.text((x + width - 86, y + 42), f"rev {seg['rev']}", fill="#626762", font=font(12, True))
    draw.text((x + width - 86, y + 66), seg["conf"], fill="#626762", font=font(12, True))


def render_frame(t, total):
    s = state_at(t)
    image = Image.new("RGB", (1280, 720), "#f6f4ef")
    draw = ImageDraw.Draw(image)

    draw.text((56, 28), "AI 同声传译助手", fill="#0f766e", font=font(16, True))
    draw.text((56, 56), "实时双语字幕工作台", fill="#202124", font=font(38, True))
    status_fill = "#dff3ef" if s["status"] != "未连接" else "#f0ede6"
    status_color = "#0f766e" if s["status"] != "未连接" else "#626762"
    rounded(draw, (1100, 48, 1210, 86), 8, status_fill)
    draw.text((1120, 58), s["status"], fill=status_color, font=font(15, True))
    draw.line((56, 112, 1224, 112), fill="#d7d3c8", width=1)

    draw_button(draw, 56, 132, "开始 Demo", primary=True, active=s["mode"] == "demo")
    draw_button(draw, 198, 132, "停止")
    draw_button(draw, 340, 132, "麦克风输入", active=s["mode"] == "mic")
    draw_button(draw, 482, 132, "上传音频", active=s["mode"] == "upload")
    rounded(draw, (636, 148, 1200, 160), 999, "#ffffff", "#d7d3c8")
    meter = 90 if s.get("uploading") else (360 if s["status"] != "未连接" else 0)
    rounded(draw, (636, 148, 636 + meter, 160), 999, "#0f766e")

    rounded(draw, (56, 198, 866, 432), 8, "#ffffff", "#d7d3c8")
    draw.text((82, 222), "当前句", fill="#202124", font=font(18, True))
    rounded(draw, (756, 216, 838, 244), 8, "#f0ede6")
    draw.text((770, 222), s["badge"], fill="#626762", font=font(12, True))

    y = 268
    for line in wrap(draw, s["source"], 700, font(23)):
        draw.text((90, y), line, fill="#626762", font=font(23))
        y += 34
    y += 8
    for line in wrap(draw, s["target"], 700, font(34, True)):
        draw.text((90, y), line, fill="#202124", font=font(34, True))
        y += 46

    rounded(draw, (894, 198, 1224, 432), 8, "#ffffff", "#d7d3c8")
    draw.text((918, 226), "会话", fill="#202124", font=font(18, True))
    stats = [("字幕", str(s["segments"])), ("修正", str(s["revisions"])), ("窗口", s["window"])]
    for i, (label, value) in enumerate(stats):
        x = 918 + i * 96
        draw.text((x, 282), label, fill="#626762", font=font(13))
        draw.text((x, 304), value, fill="#202124", font=font(30, True))
    log_y = 365
    for item in s["log"]:
        draw.text((918, log_y), item[:26], fill="#626762", font=font(13))
        log_y += 24

    rounded(draw, (56, 456, 1224, 694), 8, "#ffffff", "#d7d3c8")
    draw.text((82, 480), "字幕历史", fill="#202124", font=font(18, True))
    rounded(draw, (1060, 474, 1200, 500), 8, "#f0ede6")
    draw.text((1076, 480), "revision id 原地更新", fill="#626762", font=font(12, True))

    history = s["history"][-2:] if len(s["history"]) > 2 else s["history"]
    start_y = 520
    base_index = max(1, len(s["history"]) - len(history) + 1)
    for i, seg in enumerate(history):
        source_index = base_index + i
        revised = source_index - 1 == s.get("highlight")
        current = i == len(history) - 1
        draw_history_item(draw, 82, start_y + i * 86, 1112, source_index, seg, current=current, revised=revised)

    progress = min(1, t / total)
    draw.rectangle((56, 704, 1224, 710), fill="#d7d3c8")
    draw.rectangle((56, 704, 56 + int(1168 * progress), 710), fill="#0f766e")

    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


def main():
    total = duration(AUDIO)
    fps = 24
    frame_count = int(total * fps)
    writer = cv2.VideoWriter(str(VIDEO), cv2.VideoWriter_fourcc(*"mp4v"), fps, (1280, 720))
    if not writer.isOpened():
        raise RuntimeError("VideoWriter failed")
    for idx in range(frame_count):
        writer.write(render_frame(idx / fps, total))
    writer.release()
    print(VIDEO)


if __name__ == "__main__":
    main()
