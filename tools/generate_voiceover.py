import asyncio
from pathlib import Path

import edge_tts


SCRIPT = """大家好，现在展示的是 AI 同声传译助手的完整演示。
这个系统面向英语演讲、国际会议、网课和技术分享场景，可以把外语音频实时转成中文字幕。
首先，页面顶部提供三种入口：播放内置演示、实时翻译麦克风，以及翻译音频文件。
这里上传的是一段英文音频，系统会按音频片段模拟准实时处理。
中间的大字幕区域展示当前识别到的英文原文，下方同步显示中文翻译结果。
右侧会话面板展示字幕数量、修正次数和上下文窗口大小，并记录每一步状态。
下方字幕历史会保存每一句双语字幕，方便回看，也方便展示后续修正。
接下来切换到真实麦克风输入。系统会识别用户正在说的英文，并把识别结果发送到后端翻译接口。
可以看到，英文内容会逐步出现在当前句区域，中文翻译也会跟随刷新。
当语音识别给出中间结果时，页面会先展示临时字幕；当句子更完整时，再原地更新历史字幕。
项目还实现了 revision id 机制，用于管理字幕版本。后续上下文明确后，系统可以修正已经展示过的字幕。
这个演示重点体现了实时输入、语音识别、中文翻译、字幕历史、状态反馈和修正机制。
最终，用户无需理解完整英文，也可以跟上演讲或课程节奏，快速获取关键信息。"""


async def main():
    Path("voiceover-script.txt").write_text(SCRIPT, encoding="utf-8")
    communicate = edge_tts.Communicate(
        SCRIPT,
        voice="zh-CN-XiaoxiaoNeural",
        rate="+30%",
        volume="+0%",
    )
    await communicate.save("voiceover.mp3")


if __name__ == "__main__":
    asyncio.run(main())
