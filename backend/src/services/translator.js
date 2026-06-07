"use strict";

async function translateWithMock(segment) {
  return segment.target;
}

function translateTextWithMock(text) {
  const normalized = normalizeSpeechText(text);
  if (!normalized) {
    return "";
  }

  const partyTranslation = translatePartyConstitutionExcerpt(normalized);
  if (partyTranslation) {
    return partyTranslation;
  }

  const exact = new Map([
    ["hello", "你好。"],
    ["hello everyone", "大家好。"],
    ["good morning everyone", "大家早上好。"],
    ["thank you", "谢谢。"],
    ["thank you very much", "非常感谢。"],
    ["today i will explain how artificial intelligence works", "今天我将解释人工智能是如何工作的。"],
    ["this system can translate english speech into chinese subtitles", "这个系统可以把英语语音翻译成中文字幕。"],
    ["real time translation helps people understand international meetings", "实时翻译帮助人们理解国际会议。"],
    ["this is a test of the microphone translation", "这是一次麦克风翻译测试。"]
  ]);

  const lower = normalized.toLowerCase();
  if (exact.has(lower)) {
    return exact.get(lower);
  }

  const phraseRules = [
    [/^good morning[, ]*(.*)$/i, (_match, rest) => `早上好。${translateSimplePhrase(rest)}`],
    [/^today (i|we) will (explain|talk about|discuss) (.*)$/i, (_match, subject, verb, topic) => {
      const actor = subject.toLowerCase() === "we" ? "我们" : "我";
      const action = verb.toLowerCase() === "discuss" ? "讨论" : "说明";
      return `今天${actor}将${action}${translateNounPhrase(topic)}。`;
    }],
    [/^this system (can|will) (.*)$/i, (_match, _modal, rest) => `这个系统可以${translateVerbPhrase(rest)}。`],
    [/^the system (can|will) (.*)$/i, (_match, _modal, rest) => `系统可以${translateVerbPhrase(rest)}。`],
    [/^this is (.*)$/i, (_match, rest) => `这是${translateNounPhrase(rest)}。`],
    [/^we need to (.*)$/i, (_match, rest) => `我们需要${translateVerbPhrase(rest)}。`],
    [/^it can (.*)$/i, (_match, rest) => `它可以${translateVerbPhrase(rest)}。`]
  ];

  for (const [pattern, render] of phraseRules) {
    const match = normalized.match(pattern);
    if (match) {
      return cleanupChinese(render(...match));
    }
  }

  return `已识别英文：${normalized}。请配置真实翻译模型以获得完整自然翻译。`;
}

function translatePartyConstitutionExcerpt(text) {
  const lower = text.toLowerCase();
  const clauses = [];

  if (/constitution of the communist party of china/.test(lower)) {
    clauses.push("中国共产党章程指出");
  }

  if (
    /(?:the )?(?:communist party of china|party) is the vanguard of the chinese working class/.test(lower)
    || /vanguard of the chinese working class/.test(lower)
  ) {
    clauses.push("中国共产党是中国工人阶级的先锋队");
  }

  if (
    /vanguard of the chinese people and (?:the )?chinese nation/.test(lower)
    || /as well as the vanguard of the chinese people(?: and the)?$/.test(lower)
    || /as well as the vanguard of the chinese people/.test(lower)
  ) {
    clauses.push("同时也是中国人民和中华民族的先锋队");
  }

  if (/leading core of the socialist cause with chinese characteristics/.test(lower)) {
    clauses.push("是中国特色社会主义事业的领导核心");
  }

  if (/development requirements of china'?s advanced productive/.test(lower)) {
    clauses.push("代表中国先进生产力的发展要求");
  }

  if (/orientation of china'?s advanced culture/.test(lower) || /advanced culture/.test(lower)) {
    clauses.push("代表中国先进文化的前进方向");
  }

  if (/fundamental interests/.test(lower) && /chinese people/.test(lower)) {
    clauses.push("代表中国最广大人民的根本利益");
  }

  if (clauses.length === 0) {
    return "";
  }

  return `${joinChineseClauses(clauses)}。`;
}

function translateSimplePhrase(text) {
  const translated = translateNounPhrase(text);
  return translated ? `${translated}。` : "";
}

function translateVerbPhrase(text) {
  return translateNounPhrase(text)
    .replace(/^翻译英语语音成中文字幕$/, "把英语语音翻译成中文字幕")
    .replace(/^帮助人们理解国际会议$/, "帮助人们理解国际会议");
}

function translateNounPhrase(text) {
  const dictionary = [
    ["real time", "实时"],
    ["artificial intelligence", "人工智能"],
    ["ai", "AI"],
    ["english speech", "英语语音"],
    ["english", "英语"],
    ["chinese subtitles", "中文字幕"],
    ["chinese subtitle", "中文字幕"],
    ["chinese", "中文"],
    ["subtitles", "字幕"],
    ["subtitle", "字幕"],
    ["translation", "翻译"],
    ["translate", "翻译"],
    ["microphone", "麦克风"],
    ["international meetings", "国际会议"],
    ["international conferences", "国际会议"],
    ["technical talks", "技术演讲"],
    ["online courses", "在线课程"],
    ["help people understand", "帮助人们理解"],
    ["understand", "理解"],
    ["test", "测试"],
    ["works", "工作原理"],
    ["work", "工作"],
    ["into", "成"],
    ["to", ""],
    ["the", ""],
    ["a", "一个"],
    ["an", "一个"]
  ];

  let translated = normalizeSpeechText(text);
  for (const [source, target] of dictionary) {
    translated = translated.replace(new RegExp(`\\b${escapeRegExp(source)}\\b`, "gi"), target);
  }
  return cleanupChinese(translated);
}

function normalizeSpeechText(text) {
  return String(text || "")
    .replace(/[.?!。？！]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function joinChineseClauses(clauses) {
  return clauses
    .filter(Boolean)
    .filter((clause, index, array) => array.indexOf(clause) === index)
    .join("，");
}

function cleanupChinese(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .replace(/，，+/g, "，")
    .replace(/。。+/g, "。")
    .replace(/^，|，$/g, "");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function translateWithOpenAI({ text, context, config }) {
  if (!config.openai.apiKey) {
    throw new Error("OPENAI_API_KEY is required for the OpenAI translation adapter.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openai.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.openai.translateModel,
      input: [
        {
          role: "system",
          content: "Translate English speech subtitles into natural Simplified Chinese. Preserve technical terms such as Kubernetes, CPU cache, ASR, WebSocket, and SSE."
        },
        {
          role: "user",
          content: JSON.stringify({ context, text })
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI translation failed with HTTP ${response.status}`);
  }

  const payload = await response.json();
  return payload.output_text || "";
}

module.exports = { translateWithMock, translateTextWithMock, translateWithOpenAI };
