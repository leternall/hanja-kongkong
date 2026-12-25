import test from "node:test";
import assert from "node:assert/strict";
import { HANJA, DAYS, STROKES } from "./data.js";
import * as L from "./logic.js";
import { readFileSync, statSync } from "node:fs";
import { packs, quizSay, sentence, SAY } from "./voice.js";
const days = DAYS.map((_, i) => i + 1);
test("단어 속 글자 위치·교재 반반·획순", () => {
  for (const [h, x] of Object.entries(HANJA)) {
    assert.equal(x.book.length, x.extra.length, h);
    for (const [w, i, d] of [...x.book, ...x.extra]) { assert.equal(w[i], x.eum, `${h} ${w}`); assert.ok(d); }
    for (const f of x.fake) assert.ok(f.includes(x.eum), f);
    const words = [...x.book, ...x.extra].map(w => w[0]); assert.equal(new Set(words).size, words.length); assert.ok(STROKES[h], h);
  }
  assert.deepEqual(DAYS.flat().sort(), Object.keys(HANJA).sort());
  const n = { 日: 4, 入: 2, 大: 3, 一: 1, 二: 2, 三: 3, 四: 5, 口: 3, 上: 3, 下: 3, 門: 8, 山: 3, 江: 6, 木: 4, 火: 4, 土: 3, 天: 4, 白: 5, 水: 4 };
  for (const h in n) assert.equal(STROKES[h].length, n[h], h);
});
test("퀴즈: 매번 교재 50% / 교재 밖 50%, 정답은 보기 안에 하나", () => {
  for (const lv of Object.keys(L.LEVELS)) for (const ds of [...days.map(d => [d]), days, [1, 2, 3]]) for (let r = 0; r < 60; r++) {
    const q = L.makeQuiz(ds, lv); assert.equal(q.length, L.LEVELS[lv].quiz);
    assert.equal(q.filter(x => x.src === "extra").length, q.length / 2);
    for (const x of q) { const t = x.opts.map(o => o.w || o); assert.equal(t.length, L.LEVELS[lv].choices); assert.equal(new Set(t).size, t.length); assert.equal(x.opts.filter(o => o === x.ans).length, 1); assert.ok(L.hanjaOf(ds).includes(x.h)); }
  }
});
test("짝 맞추기·단어 만들기도 반반", () => {
  for (const ds of [...days.map(d => [d]), days]) for (const n of [4, 6, 8]) { const w = L.half(ds, n, {}); assert.equal(w.length, n); assert.equal(w.filter(x => x.src === "extra").length, n / 2); assert.equal(new Set(w.map(x => x.key)).size, n); }
  for (const w of L.ALL) for (const e of [1, 3, 5]) { const t = L.makeTiles(w, e); assert.equal(t.length, w.w.length + e); for (const c of L.tilesOf(w)) assert.ok(t.includes(c)); }
});
test("틀린 것이 먼저 나온다", () => { const m = { "w:水홍수": 2 }; for (let i = 0; i < 30; i++) assert.ok(L.half(days, 4, m).some(w => w.w === "홍수")); });
test("획 판정: 맞음·흔들림·반대 방향·엉뚱한 획", () => {
  for (const [h, ss] of Object.entries(STROKES)) for (const s of ss) {
    const r = L.resample(s);
    assert.equal(L.judge(r, s, 15), "ok", h);
    assert.equal(L.judge(r.map(([x, y], i) => [x + 6 + (i % 2) * 2, y - 5]), s, 15), "ok", h);
    assert.equal(L.judge([[5, 5], [6, 6]], s, 15), "no", h);
  }
  assert.equal(L.judge([[88, 50], [12, 50]], STROKES.一[0], 15), "reverse");
  assert.equal(L.judge([[12, 84], [88, 84]], STROKES.上[1], 15), "no");
});
test("읽을 문장이 모두 두 목소리로 녹음되어 있다", () => {
  const idx = JSON.parse(readFileSync("voice/index.json", "utf8")), all = new Set(Object.values(packs()).flat());
  assert.deepEqual(Object.keys(idx), ["f", "m"]);
  for (const v of Object.values(idx)) for (const t of all) { const c = v.clips[t]; assert.ok(c, t); assert.ok(c[2] > 1500, t); assert.ok(c[1] + c[2] <= statSync("voice/" + v.packs[c[0]]).size, t); }
  for (const lv of Object.keys(L.LEVELS)) for (let r = 0; r < 200; r++) for (const q of L.makeQuiz(days, lv)) for (const t of quizSay(q)) assert.ok(all.has(t), t);
});
test("말하듯이 바꾸기", () => {
  assert.equal(sentence("병원에 들어감"), "병원에 들어가는 거예요."); assert.equal(sentence("큰 문"), "큰 문이에요."); assert.equal(sentence("하얀 새"), "하얀 새예요.");
  for (const w of L.ALL) if ((w.d.charCodeAt(w.d.length - 1) - 0xac00) % 28 === 16 && !/(사람|임금|힘|곰)$/.test(w.d)) assert.ok(!SAY.def(w).endsWith("이에요."), w.d);
});
test("고급: 다른 한자 찾기의 정답만 그 한자가 아니다", () => {
  let n = 0; for (let r = 0; r < 200; r++) for (const q of L.makeQuiz(days, "top")) if (q.odd) { n++; const mine = L.wordsOf(q.h).map(w => w.w); assert.deepEqual(q.opts.filter(o => !mine.includes(o)), [q.ans]); assert.ok(HANJA[q.h].fake.includes(q.ans)); }
  assert.ok(n > 100); for (const k of Object.keys(L.LEVELS)) assert.ok(L.questionFor("w:水홍수", k));
});
