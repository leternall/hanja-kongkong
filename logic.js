// 화면과 무관한 문제 만들기·쓰기 판정. test.mjs로 검사한다.
import { HANJA, DAYS, STROKES } from "./data.js";
// easy·hard는 이미 저장된 기록에 쓰인 이름이라 바꾸지 않는다
export const LEVELS = {
  easy: { name: "초급", age: "7~8세", kinds: ["hide", "blank", "word"], quiz: 8, choices: 3, match: 4, make: 4, extraTiles: 1, tol: 20, write: 3, flip: false },
  hard: { name: "중급", age: "9~12세", kinds: ["hide", "blank", "mean", "word"], quiz: 12, choices: 4, match: 6, make: 6, extraTiles: 3, tol: 15, write: 6, flip: true },
  top: { name: "고급", age: "13~14세", kinds: ["odd", "blank", "mean", "word"], quiz: 16, choices: 5, match: 8, make: 8, extraTiles: 5, tol: 13, write: 8, flip: true, alone: true },
};
export const name = h => `${HANJA[h].hun} ${HANJA[h].eum}`;
export const batchim = t => (t.charCodeAt(t.length - 1) - 0xac00) % 28; // 0이면 받침 없음
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const wordsOf = h => ["book", "extra"].flatMap(src => HANJA[h][src].map(([w, i, d]) => ({ key: `w:${h}${w}`, h, w, i, d, src })));
export const ALL = Object.keys(HANJA).flatMap(wordsOf);
export const hanjaOf = days => days.flatMap(d => DAYS[d - 1]);
// 틀린 것을 먼저, 나머지는 무작위로 n개. 모자라면 다시 섞어 채운다.
export function pick(items, n, miss = {}) {
  const out = [];
  while (items.length && out.length < n) out.push(...shuffle(items).sort((a, b) => (miss[b.key] ? 1 : 0) - (miss[a.key] ? 1 : 0)).slice(0, n - out.length));
  return out;
}
export function half(days, n, miss) {
  const words = hanjaOf(days).flatMap(wordsOf), by = s => words.filter(w => w.src === s);
  return shuffle([...pick(by("book"), n / 2, miss), ...pick(by("extra"), n / 2, miss)]);
}
const uniq = (list, f) => list.filter((x, i) => list.findIndex(y => f(y) === f(x)) === i);
function options(answer, pool, n, f = x => x) { return shuffle([answer, ...shuffle(uniq(pool.filter(x => f(x) !== f(answer)), f)).slice(0, n - 1)]); }
export function charQuestion(h, n) {
  const all = Object.keys(HANJA), base = { key: `c:${h}`, h, src: "book" };
  return Math.random() < .5
    ? { ...base, ask: "이 한자의 뜻과 소리는?", big: h, opts: options(name(h), all.map(name), n), ans: name(h) }
    : { ...base, ask: `‘${name(h)}’ 한자를 찾아요`, say: name(h), pic: HANJA[h].pic, opts: options(h, all, n), ans: h, glyph: true };
}
export function wordQuestion(w, kind, n) {
  const base = { key: w.key, h: w.h, src: w.src, word: w };
  // 소리는 같지만 그 한자가 아닌 단어 하나를 찾는다. 단어가 모자란 한자는 숨은 단어 찾기로 바꾼다
  const mine = wordsOf(w.h).map(o => o.w);
  if (kind === "odd" && mine.length >= n - 1) {
    const ans = shuffle(HANJA[w.h].fake)[0];
    return { ...base, odd: true, ask: `‘${name(w.h)}’ 한자가 들어 있지 않은 단어는?`, big: w.h, opts: shuffle([ans, w.w, ...shuffle(mine.filter(x => x !== w.w)).slice(0, n - 2)]), ans, note: `‘${ans}’의 ‘${HANJA[w.h].eum}’${batchim(HANJA[w.h].eum) ? "은" : "는"} ‘${name(w.h)}’${batchim(HANJA[w.h].eum) ? "이" : "가"} 아니에요` };
  }
  if (kind === "hide" || kind === "odd") {
    const others = ALL.filter(o => !o.w.includes(HANJA[w.h].eum)).map(o => o.w);
    const wrong = [...shuffle(HANJA[w.h].fake), ...shuffle(others)].slice(0, n - 1);
    return { ...base, ask: `‘${name(w.h)}’ 한자가 숨어 있는 단어는?`, big: w.h, opts: shuffle([w.w, ...wrong]), ans: w.w };
  }
  if (kind === "blank") return { ...base, ask: "빈칸에 들어갈 한자는?", blank: w, hint: w.d, opts: options(w.h, Object.keys(HANJA), n), ans: w.h, glyph: true };
  if (kind === "mean") return { ...base, ask: "이 단어의 뜻은?", show: w, opts: options(w.d, ALL.filter(o => o.w !== w.w).map(o => o.d), n), ans: w.d, long: true };
  return { ...base, ask: "뜻에 맞는 단어는?", hint: w.d, opts: options(w, ALL.filter(o => o.w !== w.w), n, o => o.w), ans: w, words: true };
}
// 문제의 절반은 교재(한자 이름 + 교재 단어), 절반은 교재에 없는 단어
export function makeQuiz(days, levelId, miss = {}) {
  const L = LEVELS[levelId], n = L.quiz / 2, words = hanjaOf(days).flatMap(wordsOf), by = s => words.filter(w => w.src === s);
  const chars = pick(hanjaOf(days).map(h => ({ key: `c:${h}`, h })), Math.min(hanjaOf(days).length, n / 2), miss);
  const kinds = shuffle(L.kinds);
  let k = 0;
  const ask = w => wordQuestion(w, kinds[k++ % kinds.length], L.choices);
  return shuffle([...chars.map(c => charQuestion(c.h, L.choices)), ...pick(by("book"), n - chars.length, miss).map(ask), ...pick(by("extra"), n, miss).map(ask)]);
}
export function questionFor(key, levelId) {
  const n = LEVELS[levelId].choices;
  if (key.startsWith("c:")) return HANJA[key.slice(2)] ? charQuestion(key.slice(2), n) : null;
  const w = ALL.find(x => x.key === key);
  return w ? wordQuestion(w, shuffle(LEVELS[levelId].kinds)[0], n) : null;
}
export const tilesOf = w => [...w.w].map((c, i) => i === w.i ? w.h : c);
export function makeTiles(w, extra) {
  const own = tilesOf(w), pool = shuffle(uniq([...Object.keys(HANJA).filter(h => h !== w.h), ...ALL.flatMap(o => [...o.w])].filter(c => !own.includes(c) && c !== HANJA[w.h].eum), x => x));
  const hz = pool.filter(c => HANJA[c]), ko = pool.filter(c => !HANJA[c]);
  return shuffle([...own, hz[0], ...ko.slice(0, extra - 1)]);
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function resample(pts, n = 24) {
  const len = pts.slice(1).reduce((s, q, i) => s + dist(pts[i], q), 0);
  if (!len) return Array(n).fill(pts[0]);
  const out = [pts[0]]; let i = 0, done = 0;
  for (let k = 1; k < n; k++) {
    const want = len * k / (n - 1);
    while (i < pts.length - 2 && done + dist(pts[i], pts[i + 1]) < want) done += dist(pts[i], pts[++i]);
    const d = dist(pts[i], pts[i + 1]) || 1, t = Math.min(1, (want - done) / d);
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
  }
  return out;
}
// "ok" | "reverse"(방향이 반대) | "no"
export function judge(drawn, stroke, tol) {
  if (drawn.length < 2) return "no";
  const a = resample(drawn), b = resample(stroke), len = q => q.slice(1).reduce((s, x, i) => s + dist(q[i], x), 0);
  const near = q => q.reduce((s, x, i) => s + dist(x, b[i]), 0) / b.length;
  const la = len(a), lb = len(b);
  if (la < lb * .45 || la > lb * 2 + 35) return "no";
  if (near(a) <= tol && near(a) <= near([...a].reverse())) return "ok";
  return near([...a].reverse()) <= tol ? "reverse" : "no";
}
export const strokesOf = h => STROKES[h] || null;
