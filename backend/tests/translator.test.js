"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { translateTextWithMock } = require("../src/services/translator");

test("mock text translator returns natural Chinese for party constitution excerpt", () => {
  const result = translateTextWithMock(
    "well as the vanguard of the chinese people and the chinese nation it is the leading core of the socialist cause with chinese characteristics representing the development requirements of china's advanced productive"
  );

  assert.equal(
    result,
    "同时也是中国人民和中华民族的先锋队，是中国特色社会主义事业的领导核心，代表中国先进生产力的发展要求。"
  );
});

test("mock text translator handles partial party vanguard sentence from microphone", () => {
  const result = translateTextWithMock(
    "the communist party of china is the vanguard of the chinese working class as well as the vanguard of the chinese people and the"
  );

  assert.equal(
    result,
    "中国共产党是中国工人阶级的先锋队，同时也是中国人民和中华民族的先锋队。"
  );
});

test("mock text translator handles common microphone translation sentence", () => {
  const result = translateTextWithMock("this system can translate english speech into chinese subtitles");

  assert.equal(result, "这个系统可以把英语语音翻译成中文字幕。");
});
