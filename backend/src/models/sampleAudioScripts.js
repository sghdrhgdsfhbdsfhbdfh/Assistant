"use strict";

const sampleAudioScripts = {
  "ai-conference-demo-en.wav": [
    {
      id: "sample-ai-001",
      index: 1,
      startMs: 0,
      endMs: 7000,
      partials: [
        "Good morning everyone",
        "Good morning everyone. Today I will explain how real time artificial intelligence can help people understand international conferences"
      ],
      source: "Good morning everyone. Today I will explain how real time artificial intelligence can help people understand international conferences.",
      target: "大家早上好。今天我将说明实时人工智能如何帮助人们理解国际会议。",
      confidence: 0.95
    },
    {
      id: "sample-ai-002",
      index: 2,
      startMs: 7000,
      endMs: 17000,
      partials: [
        "The system listens to the speaker",
        "The system listens to the speaker, recognizes the English sentence, translates it into Chinese"
      ],
      source: "The system listens to the speaker, recognizes the English sentence, translates it into Chinese, and updates the subtitle when later context makes the meaning clearer.",
      target: "系统会听取演讲者的声音，识别英文句子，将其翻译成中文，并在后续上下文让含义更清楚时更新字幕。",
      confidence: 0.94
    },
    {
      id: "sample-ai-003",
      index: 3,
      startMs: 17000,
      endMs: 28100,
      partials: [
        "This is especially useful for technical talks",
        "This is especially useful for technical talks, online courses, and cross border meetings"
      ],
      source: "This is especially useful for technical talks, online courses, and cross border meetings.",
      target: "这对于技术演讲、在线课程和跨境会议尤其有用。",
      confidence: 0.96
    }
  ],
  "ccp-constitution-en-30s.wav": [
    {
      id: "sample-ccp-001",
      index: 1,
      startMs: 0,
      endMs: 10000,
      partials: [
        "The Constitution of the Communist Party of China states",
        "The Constitution of the Communist Party of China states that the Party is the vanguard"
      ],
      source: "The Constitution of the Communist Party of China states that the Party is the vanguard of the Chinese working class, the Chinese people, and the Chinese nation.",
      target: "中国共产党章程指出，党是中国工人阶级、中国人民和中华民族的先锋队。",
      confidence: 0.94
    },
    {
      id: "sample-ccp-002",
      index: 2,
      startMs: 10000,
      endMs: 20000,
      partials: [
        "It is the core of leadership",
        "It is the core of leadership for the cause of socialism with Chinese characteristics"
      ],
      source: "It is the core of leadership for the cause of socialism with Chinese characteristics.",
      target: "它是中国特色社会主义事业的领导核心。",
      confidence: 0.93
    },
    {
      id: "sample-ccp-003",
      index: 3,
      startMs: 20000,
      endMs: 29200,
      partials: [
        "It represents the development trend",
        "It represents the development trend of China's advanced productive forces, advanced culture, and fundamental interests"
      ],
      source: "It represents the development trend of China's advanced productive forces, the orientation of China's advanced culture, and the fundamental interests of the overwhelming majority of the Chinese people.",
      target: "它代表中国先进生产力的发展要求、中国先进文化的前进方向和中国最广大人民的根本利益。",
      confidence: 0.92
    }
  ]
};

function getSampleAudioScript(fileName) {
  return sampleAudioScripts[fileName] || null;
}

module.exports = { getSampleAudioScript, sampleAudioScripts };
