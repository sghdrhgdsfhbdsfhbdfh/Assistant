from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "demo-video-work"
OUT.mkdir(exist_ok=True)

FONT_REGULAR = "C:/Windows/Fonts/msyh.ttc"
FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    path = FONT_BOLD if bold and Path(FONT_BOLD).exists() else FONT_REGULAR
    return ImageFont.truetype(path, size=size)


SLIDES = [
    (
        "AI 同声传译助手",
        "实时音频输入、双语字幕、自动修正",
        "Demo 作品总览",
        [
            "英文原文：Welcome to this session on real-time AI interpretation systems.",
            "中文字幕：欢迎参加这场关于实时 AI 同声传译系统的分享。",
            "适用场景：技术演讲、国际会议、在线课程。",
        ],
        False,
    ),
    (
        "实时输入模块",
        "麦克风与音频上传进入同一条 live 字幕流",
        "音频采集中",
        [
            "浏览器端：Web Audio API 和 MediaRecorder",
            "后端接口：POST /api/audio-chunk 分片接收",
            "交互反馈：音频电平、上传进度、错误提示。",
        ],
        False,
    ),
    (
        "流式识别与翻译",
        "SSE 推送中间识别、最终字幕和中文翻译",
        "流式传译",
        [
            "中间结果：The first layer is the cash",
            "最终原文：The first layer is the cash that stores short audio windows.",
            "实时翻译：第一层是存放短音频窗口的现金。",
        ],
        False,
    ),
    (
        "自动修正机制",
        "后续上下文到达后，历史字幕原地更新",
        "已修正 1 次",
        [
            "后续上下文：CPU cache invalidation",
            "修正前：cash / 现金",
            "修正后：cache / 缓存",
            "界面会高亮历史字幕，并显示修正原因。",
        ],
        True,
    ),
    (
        "专有名词统一",
        "Kubernetis 被后续上下文修正为 Kubernetes",
        "已修正 2 次",
        [
            "修正前：If the speaker says Kubernetis...",
            "修正后：If the speaker says Kubernetes...",
            "中文：如果讲者说到 Kubernetes，模型可能稍后修正这个术语。",
        ],
        True,
    ),
    (
        "工程化与交付",
        "前后端可本地运行，测试覆盖核心链路",
        "可提交最终版",
        [
            "前端：原生 HTML/CSS/JS，EventSource 流式消费",
            "后端：Node.js HTTP、SSE、LiveSession、RevisionEngine",
            "验证：npm test 覆盖修正引擎、Demo 流和 live 音频流。",
        ],
        False,
    ),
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


for index, (title, subtitle, status, lines, revised) in enumerate(SLIDES, 1):
    image = Image.new("RGB", (1280, 720), "#f6f4ef")
    draw = ImageDraw.Draw(image)

    draw.text((70, 52), "AI 同声传译助手", fill="#0f766e", font=font(22, True))
    draw.text((70, 92), title, fill="#202124", font=font(45, True))
    draw.text((70, 154), subtitle, fill="#626762", font=font(24))

    rounded(draw, (1010, 56, 1190, 102), 8, "#fae6df" if revised else "#dff3ef")
    draw.text((1030, 67), status, fill="#b4533c" if revised else "#0f766e", font=font(18, True))

    button_y = 214
    for i, label in enumerate(["开始 Demo", "麦克风", "上传音频"]):
        x = 70 + i * 145
        rounded(draw, (x, button_y, x + 128, button_y + 42), 8, "#0f766e" if i == 0 else "#ffffff", "#d7d3c8")
        draw.text((x + 24, button_y + 10), label, fill="#ffffff" if i == 0 else "#202124", font=font(17, True))

    rounded(draw, (70, 285, 850, 535), 8, "#ffffff", "#d7d3c8")
    draw.text((102, 320), "当前字幕与处理结果", fill="#202124", font=font(27, True))
    y = 374
    for line in lines:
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

    image.save(OUT / f"slide-{index}.png", quality=95)

print(OUT)
