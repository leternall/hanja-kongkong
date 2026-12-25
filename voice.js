// 화면 글자를 말하듯이 읽을 문장으로 바꾼다. 앱과 녹음 도구(tools/make_voice.py)가 함께 쓴다.
import { HANJA } from "./data.js";
import { ALL, batchim as last } from "./logic.js";
export const VOICES = { f: "여자 목소리", m: "남자 목소리" };
const VERB = { 감: "가는", 오름: "오르는", 옴: "오는", 넣음: "넣는", 늘림: "늘리는", 내림: "내리는", 붙임: "붙이는", 넘침: "넘치는" };
export function sentence(d) {
  const t = d.replace("0도", "영도").replace("10월 3일", "시월 삼일").replace(/아래임$/, "아래");
  const v = Object.keys(VERB).find(k => t.endsWith(k));
  return v ? `${t.slice(0, -v.length)}${VERB[v]} 거예요.` : `${t}${last(t) ? "이에요" : "예요"}.`;
}
const topic = w => w + (last(w) ? "은" : "는");
export const SAY = {
  name: h => `${HANJA[h].hun}, ${HANJA[h].eum}.`,
  word: w => `${topic(w.w)}, ${sentence(w.d)}`,
  mean: w => `${topic(w.w)} 무슨 뜻일까요?`,
  def: w => sentence(w.d),
  find: h => `${SAY.name(h)} 이 한자를 찾아볼까요?`,
  hide: h => `${SAY.name(h)} 이 한자가 숨어 있는 단어는 무엇일까요?`,
  odd: h => `${SAY.name(h)} 이 한자가 들어 있지 않은 단어는 무엇일까요?`,
};
export const ASK = { read: "이 한자의 뜻과 소리는 무엇일까요?", blank: "빈칸에 들어갈 한자는 무엇일까요?", word: "뜻에 맞는 단어를 골라 보세요.", hello: "안녕! 나랑 같이 한자 공부하자!" };
export function quizSay(q) {
  if (!q.word) return [q.glyph ? SAY.find(q.h) : ASK.read];
  if (q.show) return [SAY.mean(q.word)];
  if (q.blank) return [SAY.def(q.word), ASK.blank];
  return q.words ? [SAY.def(q.word), ASK.word] : [q.odd ? SAY.odd(q.h) : SAY.hide(q.h)];
}
// 녹음 묶음: 공통 문장 하나 + 한자마다 하나
export const packs = () => ({ ask: Object.values(ASK), ...Object.fromEntries(Object.keys(HANJA).map(h => {
  const ws = ALL.filter(w => w.h === h);
  return [h, [...new Set([SAY.name(h), SAY.find(h), SAY.hide(h), SAY.odd(h), ...ws.flatMap(w => [SAY.word(w), SAY.mean(w), SAY.def(w)])])]];
})) });
