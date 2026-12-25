import { HANJA, DAYS, UNITS } from "./data.js";
import { LEVELS, name, shuffle, wordsOf, hanjaOf, pick, half, makeQuiz, questionFor, tilesOf, makeTiles, judge, strokesOf } from "./logic.js";
import { VOICES, SAY, ASK, quizSay } from "./voice.js";
import { play, stop, keep } from "./sound.js";
const app = document.getElementById("app"), KEY = "hanja.v1";
const fresh = () => ({ cur: null, kids: [{ name: "첫째", level: "hard", days: {}, miss: {} }, { name: "둘째", level: "easy", days: {}, miss: {} }] });
const valid = s => s && Array.isArray(s.kids) && s.kids.length && s.kids.every(k => typeof k.name === "string" && LEVELS[k.level] && k.days && typeof k.days === "object" && k.miss && typeof k.miss === "object");
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch { /* 깨진 기록은 새로 시작 */ } if (!valid(S)) S = fresh();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { alert("이 기기에 기록을 저장하지 못했어요."); } };
const kid = () => S.kids[S.cur], L = () => LEVELS[kid().level];
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const $ = q => app.querySelector(q), $$ = q => [...app.querySelectorAll(q)];
let run = 0; // 화면이 바뀌면 이전 화면의 타이머를 무시한다
const later = (ms, f) => { const r = run; setTimeout(() => r === run && f(), ms); };
const d = pts => "M" + pts.map(q => q.join(" ")).join("L");
const glyph = (h, cls = "") => strokesOf(h) ? `<svg class="glyph ${cls}" viewBox="0 0 100 100" role="img" aria-label="${h}">${strokesOf(h).map(s => `<path d="${d(s)}"/>`).join("")}</svg>` : `<svg class="glyph" viewBox="0 0 100 100"><text x="50" y="82" font-size="90" text-anchor="middle">${h}</text></svg>`;
const wordHtml = (w, blank) => `<span class="word">${[...w.w].map((c, i) => i === w.i ? `<em>${blank ? "☐" : w.h}</em>` : c).join("")}</span>`;
const panda = (mood = "") => `<svg class="${mood === "yay" ? "boing" : ""}" viewBox="6 12 108 100" aria-hidden="true"><circle cx="32" cy="34" r="15" fill="#3d3550"/><circle cx="88" cy="34" r="15" fill="#3d3550"/><ellipse cx="60" cy="62" rx="44" ry="38" fill="#fff" stroke="#3d3550" stroke-width="3"/><ellipse cx="42" cy="60" rx="11" ry="13" fill="#3d3550" transform="rotate(20 42 60)"/><ellipse cx="78" cy="60" rx="11" ry="13" fill="#3d3550" transform="rotate(-20 78 60)"/>${mood === "yay" ? '<path d="M38 60q5-6 10 0M72 60q5-6 10 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' : '<circle cx="44" cy="58" r="4" fill="#fff"/><circle cx="76" cy="58" r="4" fill="#fff"/>'}<ellipse cx="60" cy="72" rx="5" ry="3.5" fill="#3d3550"/><path d="${mood === "oh" ? "M56 84a4 4 0 1 0 8 0a4 4 0 1 0-8 0" : "M51 80q9 9 18 0"}" fill="none" stroke="#3d3550" stroke-width="3" stroke-linecap="round"/><circle cx="28" cy="76" r="6" fill="#ffb3b3"/><circle cx="92" cy="76" r="6" fill="#ffb3b3"/></svg>`;
const voiceOf = k => VOICES[k?.voice] ? k.voice : "f", say = (...t) => play(t, voiceOf(kid()));
let ac; function ding(ok) { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); (ok ? [660, 880] : [300]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .1; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .25); }); } catch { /* 무시 */ } }
function mark(key, ok) { const m = kid().miss; if (!ok) m[key] = 2; else if (m[key]) { m[key]--; if (!m[key]) delete m[key]; } save(); }
const go = h => { location.hash = h; };
const top = (title, back) => `<div class="top"><button class="round back" data-go="${back}" aria-label="뒤로">←</button><h1>${title}</h1></div>`;
const ACTS = [["card", "🃏", "카드 보기", "한자와 단어를 만나요"], ["write", "✏️", "따라 쓰기", "순서대로 써 봐요"], ["quiz", "🎯", "퀴즈", "숨은 한자를 찾아요"], ["match", "🧩", "짝 맞추기", "단어와 뜻을 이어요"], ["make", "🧱", "단어 만들기", "글자 블록을 쌓아요"]];
const doneCount = n => ACTS.filter(a => kid().days[n]?.[a[0]]).length;

function home() {
  if (S.cur === null || !kid()) return who();
  const next = DAYS.findIndex((_, i) => !kid().days[i + 1]?.stamp) + 1, miss = Object.keys(kid().miss).filter(k => questionFor(k, kid().level)).length;
  app.innerHTML = `<div class="top"><button class="round" data-go="#/who" aria-label="사람 바꾸기">👧</button><h1>${esc(kid().name)}의 한자 콩콩</h1><button class="round" data-go="#/parent" aria-label="부모님 메뉴">⚙️</button></div>
  <div class="card hello">${panda()}<div class="grow"><b>${next ? `오늘은 ${next}일차!` : "모두 끝냈어요!"}</b><span class="soft">도장 ${Object.values(kid().days).filter(x => x.stamp).length}개 모았어요</span></div>${next ? `<button class="btn" data-go="#/day/${next}">시작</button>` : ""}</div>
  <div class="row"><button class="btn plain grow" data-go="#/sum">🌈 누적 복습</button><button class="btn back grow" data-go="#/miss" ${miss ? "" : "disabled"}>🩹 틀린 문제 ${miss}</button></div>
  ${UNITS.map((u, k) => `<h2 class="unit">${k + 1}단원 ${u.name}</h2><div class="days">${DAYS.map((hs, i) => [hs, i + 1]).filter(([, n]) => n >= u.from && n < (UNITS[k + 1]?.from ?? 1e9)).map(([hs, n]) => `<button class="day ${kid().days[n]?.stamp ? "done" : ""} ${n === next ? "next" : ""}" data-go="#/day/${n}"><div class="g ${hs.length > 1 ? "many" : ""}">${hs.map(h => glyph(h)).join("")}</div>${n}일차${kid().days[n]?.stamp ? '<span class="stamp">💮</span>' : ""}</button>`).join("")}</div>`).join("")}`;
}
function who() {
  app.innerHTML = `<div class="center" style="margin-top:6vh"><div style="width:150px;margin:auto">${panda()}</div><h1>누가 공부할까요?</h1></div><div class="who">${S.kids.map((k, i) => `<button class="card" data-kid="${i}"><span style="font-size:54px">${["🐯", "🐰", "🐻", "🦊"][i % 4]}</span><b>${esc(k.name)}</b><span class="soft">${LEVELS[k.level].name} 단계</span></button>`).join("")}</div>`;
  $$("[data-kid]").forEach(b => b.onclick = () => { S.cur = +b.dataset.kid; save(); location.hash === "#/" ? render() : go("#/"); });
}
function day(n) {
  const rec = kid().days[n] || {}, nx = ACTS.find(a => !rec[a[0]]);
  app.innerHTML = top(`${n}일차 복습`, "#/") + `<div class="card center"><div class="row" style="gap:18px">${DAYS[n - 1].map(h => `<div><div style="width:${DAYS[n - 1].length > 1 ? 62 : 96}px">${glyph(h)}</div>${name(h)}</div>`).join("")}</div></div>
  <div class="acts">${ACTS.map(([id, ic, t, s]) => `<button class="card act ${rec[id] ? "done" : ""}" data-go="#/day/${n}/${id}"><i>${ic}</i><span class="grow"><b>${t}</b><span class="soft">${s}</span></span>${rec[id] ? "⭐" : ""}</button>`).join("")}</div>
  ${nx ? `<button class="btn" data-go="#/day/${n}/${nx[0]}">${nx[1]} ${doneCount(n) ? "이어서 하기" : "시작하기"}</button>` : `<div class="center" style="font-size:22px">💮 참 잘했어요!</div>`}`;
}
function sum() {
  const last = Math.max(1, ...Object.keys(kid().days).filter(n => doneCount(n)).map(Number)), saved = Math.min(DAYS.length, kid().upto || last);
  app.innerHTML = top("누적 복습", "#/") + `<div class="card center"><div style="width:90px;margin:auto">${panda()}</div><h2 id="lab"></h2><input type="range" id="r" min="1" max="${DAYS.length}" value="${saved}" aria-label="몇 일차까지"><div class="soft" id="hz"></div></div><div class="acts">${ACTS.slice(1).map(([id, ic, t, s]) => `<button class="card act" data-act="${id}"><i>${ic}</i><span class="grow"><b>${t}</b><span class="soft">${s}</span></span></button>`).join("")}</div>`;
  const r = $("#r"), show = () => { $("#lab").textContent = +r.value === 1 ? "1일차만" : `1일차 ~ ${r.value}일차`; $("#hz").textContent = hanjaOf(range(+r.value)).join(" "); };
  r.oninput = show; r.onchange = () => { kid().upto = +r.value; save(); }; show();
  $$("[data-act]").forEach(b => b.onclick = () => go(`#/sum/${r.value}/${b.dataset.act}`));
}
const range = n => Array.from({ length: n }, (_, i) => i + 1);

function finish(ctx, msg) {
  run++; let stamp = false;
  if (ctx.day) { const r = kid().days[ctx.day] ??= {}; r[ctx.act] = true; if (!r.stamp && ACTS.every(a => r[a[0]])) { r.stamp = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }); stamp = true; } save(); }
  const nx = ctx.day && ACTS.find(a => !kid().days[ctx.day][a[0]]);
  app.innerHTML = `<div class="center" style="margin:auto;display:grid;gap:18px;justify-items:center"><div style="width:190px">${panda("yay")}</div><h1>${stamp ? `💮 ${ctx.day}일차 도장 꽝!` : "참 잘했어요!"}</h1><p>${msg}</p><div class="row">${nx ? `<button class="btn" data-go="#/day/${ctx.day}/${nx[0]}">다음: ${nx[2]}</button>` : ""}<button class="btn plain" id="again">한 번 더</button><button class="btn back" data-go="${ctx.back}">돌아가기</button></div></div>`;
  $("#again").onclick = render; ding(true);
}
function card(ctx) {
  let i = 0; const hs = hanjaOf(ctx.days);
  const show = () => {
    const h = hs[i], x = HANJA[h];
    app.innerHTML = top("카드 보기", ctx.back) + `<div class="card center"><button class="big" id="say" aria-label="소리 듣기" style="display:block">${glyph(h, "draw")}</button><h1>${name(h)} 🔊</h1><div class="def">${x.pic} ${x.mean}</div><div class="soft">${x.story}</div></div>
    <div class="wl">${wordsOf(h).map((w, k) => `<button class="card" data-w="${k}">${wordHtml(w)}<span>${w.d}</span></button>`).join("")}</div><button class="btn" id="n">${i < hs.length - 1 ? "다음 한자" : "다 봤어요!"}</button>`;
    $("#say").onclick = () => say(SAY.name(h)); $$("[data-w]").forEach(b => b.onclick = () => { say(SAY.word(wordsOf(h)[b.dataset.w])); });
    $("#n").onclick = () => { if (++i < hs.length) { show(); scrollTo(0, 0); } else finish(ctx, `한자 ${hs.length}개를 만났어요`); };
    if (i) say(SAY.name(h));
  }; show();
}
function write(ctx) {
  const list = pick(hanjaOf(ctx.days).filter(strokesOf).map(h => ({ key: `c:${h}`, h })), Math.min(ctx.day ? 99 : L().write, hanjaOf(ctx.days).filter(strokesOf).length), kid().miss).map(x => x.h);
  if (!list.length) return finish(ctx, "아직 쓰기 순서가 없는 한자예요");
  let c = 0, step = 0;
  const show = () => {
    const h = list[c], ss = strokesOf(h); let at = 0, bad = 0, wrong = 0, line = null; const my = ++run;
    app.innerHTML = top(`${name(h)} 쓰기`, ctx.back) + `<div class="steps">${["보기", "따라 쓰기", "혼자 쓰기"].map((t, i) => L().alone && i === 1 ? "" : `<span class="${i === step ? "on" : ""}">${t}</span>`).join("")}</div><div class="pad"><svg viewBox="0 0 100 100"><path d="M50 2V98M2 50H98" style="stroke:#f3e3c4;stroke-width:.6;stroke-dasharray:3 3"/><g id="ghost"></g><g id="done"></g><g id="hint"></g><polyline id="me" style="stroke:#ff8a80;stroke-width:8"/></svg></div><div class="tell" id="tell"></div><div class="row"><button class="btn plain" id="show">👀 순서 보기</button><button class="btn" id="n" hidden>다음</button></div>`;
    const ghost = $("#ghost"), done = $("#done"), hint = $("#hint"), tell = t => { $("#tell").textContent = t; };
    const path = (s, col, extra = "") => `<path d="${d(s)}" style="stroke:${col};${extra}" pathLength="1"/>`;
    const nextHint = () => { const s = ss[at]; hint.innerHTML = s ? `<circle cx="${s[0][0]}" cy="${s[0][1]}" r="6" fill="#ffc94d"/><text x="${s[0][0]}" y="${s[0][1] + 3}" font-size="8" text-anchor="middle" fill="#3d3550">${at + 1}</text>` : ""; };
    const animate = then => { const mine = my; hint.innerHTML = ""; done.innerHTML = ""; let i = 0; const one = () => { if (run !== mine) return; if (i >= ss.length) return then(); hint.insertAdjacentHTML("beforeend", `<g class="draw" style="--t:.55s">${path(ss[i], "#ff8a80")}</g>`); i++; setTimeout(one, 750); }; one(); };
    const nextStep = () => { step += L().alone && step === 0 ? 2 : 1; if (step > 2) { step = 0; c++; } c < list.length ? show() : finish(ctx, `한자 ${list.length}개를 썼어요`); };
    if (step === 0) { ghost.innerHTML = ss.map(s => path(s, "#f3e8d3")).join(""); tell("획 순서를 잘 봐요"); say(SAY.name(h)); $("#show").onclick = () => { $("#show").disabled = true; animate(() => { $("#show").disabled = false; $("#n").hidden = false; }); }; $("#show").click(); $("#n").textContent = "써 볼래요"; $("#n").onclick = nextStep; return; }
    if (step === 1) { ghost.innerHTML = ss.map(s => path(s, "#eddfc4")).join(""); nextHint(); tell("노란 점에서 시작해요"); } else tell(`혼자 써 봐요 (${ss.length}획)`);
    const redraw = () => { done.innerHTML = ss.slice(0, at).map(s => path(s, "#3d3550")).join(""); };
    let busy = false; $("#show").onclick = () => { if (busy) return; busy = true; animate(() => { busy = false; hint.innerHTML = ""; redraw(); if (step === 1) nextHint(); }); if (step === 2) wrong += 2; };
    const pad = $(".pad"), me = $("#me"), pos = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };
    let pen = null;
    pad.onpointerdown = e => { if (busy || at >= ss.length || pen !== null) return; e.preventDefault(); pen = e.pointerId; try { pad.setPointerCapture(pen); } catch { /* 일부 기기 */ } line = [pos(e)]; };
    pad.onpointermove = e => { if (e.pointerId !== pen || !line) return; for (const q of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) line.push(pos(q)); me.setAttribute("points", line.join(" ")); };
    pad.onpointercancel = e => { if (e.pointerId === pen) { pen = null; line = null; me.setAttribute("points", ""); } };
    pad.onpointerup = e => {
      if (e.pointerId !== pen) return; pen = null; const r = judge(line, ss[at], L().tol + (step === 1 ? 2 : 0)); line = null; me.setAttribute("points", "");
      if (r === "ok") { at++; bad = 0; ding(true); redraw(); step === 1 ? nextHint() : hint.innerHTML = ""; tell(["좋아요!", "멋져요!", "그렇지!"][at % 3]); if (at === ss.length) { hint.innerHTML = ""; pad.classList.add("boing"); tell(`완성! ${name(h)}`); say(SAY.name(h)); if (step === 2) mark(`c:${h}`, wrong < 3); $("#show").hidden = true; $("#n").hidden = false; $("#n").textContent = step === 1 ? "혼자 써 보기" : "다음"; $("#n").onclick = nextStep; } }
      else { bad++; wrong++; ding(false); tell(r === "reverse" ? "방향을 반대로 그어 봐요" : "조금 달라요. 다시 해 봐요"); if (bad >= 2) { nextHint(); hint.insertAdjacentHTML("afterbegin", path(ss[at], "#ffe3a0")); } }
    };
  }; show();
}
function quiz(ctx, qs = makeQuiz(ctx.days, kid().level, kid().miss)) {
  let i = 0, right = 0; const total = qs.length;
  const show = () => {
    const q = qs[i], w = q.word;
    app.innerHTML = top("퀴즈", ctx.back) + `<div class="bar"><i style="width:${i / total * 100}%"></i></div><div class="card center"><p>${q.ask}</p>${q.big ? `<div class="big" style="width:min(30vw,18dvh,150px)">${glyph(q.big)}</div>` : ""}${q.pic ? `<div style="font-size:60px">${q.pic}</div>` : ""}${q.blank ? wordHtml(q.blank, true) : ""}${q.show ? wordHtml(q.show) : ""}${q.hint ? `<div class="def">${q.hint}</div>` : ""}<button class="round" id="read" aria-label="문제 듣기" style="margin-top:6px">🔊</button></div><div class="opts ${q.glyph ? "gl" : ""}">${q.opts.map((o, k) => `<button class="opt ${q.long ? "long" : ""}" data-k="${k}">${q.glyph ? glyph(o) : esc(o.w || o)}</button>`).join("")}</div><div class="tell"></div>`;
    $("#read").onclick = () => say(...quizSay(q));
    const r = run; let first = true;
    $$(".opt").forEach(b => b.onclick = () => {
      if (r !== run) return; const ok = q.opts[b.dataset.k] === q.ans; ding(ok);
      if (first) { mark(q.key, ok); if (ok) right++; first = false; }
      if (!ok) { b.classList.add("no"); b.disabled = true; $(".tell").textContent = "괜찮아요, 다시 골라 봐요"; return; }
      b.classList.add("yes", "boing"); $$(".opt").forEach(x => x.disabled = true);
      $(".tell").innerHTML = q.note ? `<span>${q.note}</span><button class="btn" id="n">다음</button>` : w ? `<span>${wordHtml(w)}<br>${w.d}</span><button class="btn" id="n">다음</button>` : `<span>딩동댕! ${name(q.h)}</span><button class="btn" id="n">다음</button>`;
      $("#n").onclick = () => ++i < total ? show() : finish(ctx, `${total}문제 중 ${right}문제를 한 번에 맞혔어요`); $("#n").scrollIntoView({ block: "nearest" });
    });
  }; show();
}
function match(ctx) {
  const ws = half(ctx.days, L().match, kid().miss), flip = L().flip, cards = shuffle(ws.flatMap((w, k) => [{ k, t: "w", html: wordHtml(w) }, { k, t: "d", html: w.d }]));
  let open = [], left = ws.length, miss = 0, lock = false;
  app.innerHTML = top("짝 맞추기", ctx.back) + `<div class="center">${flip ? "카드를 뒤집어 짝을 찾아요" : "단어와 뜻을 짝지어요"}</div><div class="flip">${cards.map((c, i) => `<button class="mc ${flip ? "back" : ""}" data-i="${i}">${flip ? "🐾" : c.html}</button>`).join("")}</div>`;
  const bs = $$(".mc"), close = i => { bs[i].classList.remove("sel", "bad"); if (flip) { bs[i].classList.add("back"); bs[i].innerHTML = "🐾"; } };
  bs.forEach((b, i) => b.onclick = () => {
    if (lock || b.classList.contains("ok")) return; if (open.includes(i)) { if (!flip) { close(i); open = []; } return; }
    if (!flip && open.length && cards[open[0]].t === cards[i].t) { close(open[0]); open = []; }
    b.classList.remove("back"); b.classList.add("sel"); b.innerHTML = cards[i].html; open.push(i); if (open.length < 2) return;
    const [x, y] = open, ok = cards[x].k === cards[y].k; ding(ok); open = [];
    if (ok) { [x, y].forEach(z => { bs[z].classList.remove("sel"); bs[z].classList.add("ok", "boing"); }); if (!--left) later(700, () => finish(ctx, miss ? `짝 ${ws.length}개를 모두 찾았어요` : "한 번도 안 틀리고 다 찾았어요!")); }
    else { miss++; if (!flip) mark(ws[cards[x].k].key, false); lock = true; [x, y].forEach(z => bs[z].classList.add("bad")); later(flip ? 1300 : 600, () => { close(x); close(y); lock = false; }); }
  });
}
function make(ctx) {
  const ws = half(ctx.days, L().make, kid().miss); let i = 0;
  const show = () => {
    const w = ws[i], goal = tilesOf(w), tiles = makeTiles(w, L().extraTiles); let put = [], first = true;
    app.innerHTML = top("단어 만들기", ctx.back) + `<div class="bar"><i style="width:${i / ws.length * 100}%"></i></div><div class="card center"><div class="def">${w.d}</div><button class="round" id="read" aria-label="뜻 듣기" style="margin-top:6px">🔊</button></div><div class="slots">${goal.map((_, k) => `<button class="slot" data-s="${k}" aria-label="빈칸"></button>`).join("")}</div><div class="row">${tiles.map((t, k) => `<button class="tile ${HANJA[t] ? "hz" : ""}" data-t="${k}">${t}</button>`).join("")}</div><div class="tell">한자 블록이 꼭 하나 들어가요</div>`;
    $("#read").onclick = () => say(SAY.def(w));
    const draw = () => { $$(".slot").forEach((s, k) => s.textContent = put[k] === undefined ? "" : tiles[put[k]]); $$(".tile").forEach((t, k) => t.disabled = put.includes(k)); };
    $$(".slot").forEach((s, k) => s.onclick = () => { if (put.length < goal.length) { put.splice(k, 1); draw(); } });
    $$(".tile").forEach((t, k) => t.onclick = () => {
      if (put.length >= goal.length) return; put.push(k); draw(); if (put.length < goal.length) return;
      const ok = put.every((x, j) => tiles[x] === goal[j]); ding(ok); if (first) { mark(w.key, ok); first = false; }
      if (ok) { $(".slots").classList.add("boing"); say(SAY.word(w)); $(".tell").innerHTML = `<span>${w.w} 완성!</span><button class="btn" id="n">다음</button>`; $("#n").onclick = () => { run++; ++i < ws.length ? show() : finish(ctx, `단어 ${ws.length}개를 만들었어요`); }; }
      else { $(".tell").innerHTML = `<span>힌트: <b>${w.w}</b> 소리가 나요</span>`; later(700, () => { put = []; draw(); }); }
    });
  }; show();
}
function missed() {
  const qs = shuffle(Object.keys(kid().miss)).slice(0, 10).map(k => questionFor(k, kid().level)).filter(Boolean);
  if (!qs.length) { app.innerHTML = top("틀린 문제", "#/") + `<div class="center" style="margin:auto"><div style="width:160px;margin:auto">${panda("yay")}</div>틀린 문제가 없어요!</div>`; return; }
  quiz({ back: "#/", act: "miss" }, qs);
}
function parent() {
  app.innerHTML = top("부모님 메뉴", "#/") + S.kids.map((k, i) => `<div class="card"><label>이름<input type="text" maxlength="8" data-n="${i}" value="${esc(k.name)}"></label><label>단계<select data-l="${i}">${Object.entries(LEVELS).map(([id, l]) => `<option value="${id}" ${id === k.level ? "selected" : ""}>${l.name} (${l.age} · 퀴즈 ${l.quiz}문제)</option>`).join("")}</select></label><div class="voice" role="group" aria-label="목소리">${Object.entries(VOICES).map(([v, t]) => `<button class="btn ${v === voiceOf(k) ? "" : "plain"}" data-v="${v}" data-k="${i}" aria-pressed="${v === voiceOf(k)}">${v === "f" ? "👩" : "👨"} ${t}</button>`).join("")}</div><p class="soft">도장 ${Object.values(k.days).filter(x => x.stamp).length}/${DAYS.length} · 다시 볼 문제 ${Object.keys(k.miss).length}개${Object.keys(k.miss).length ? `<br>자주 볼 한자: ${[...new Set(Object.keys(k.miss).map(x => x[2]))].join(" ")}` : ""}</p></div>`).join("") + `<div class="card"><p class="soft">기록은 이 기기에만 저장돼요. 다른 기기로 옮기려면 저장한 파일을 불러오세요.<br>읽어 주는 목소리는 AI(Supertonic 3)로 만든 음성이에요.</p><div class="row" style="margin-top:10px"><button class="btn plain" id="out">기록 저장</button><button class="btn plain" id="in">기록 불러오기</button><input type="file" id="f" accept=".json,application/json" hidden></div></div>`;
  $$("[data-n]").forEach(e => e.onchange = () => { S.kids[e.dataset.n].name = e.value.trim() || S.kids[e.dataset.n].name; e.value = S.kids[e.dataset.n].name; save(); });
  $$("[data-l]").forEach(e => e.onchange = () => { S.kids[e.dataset.l].level = e.value; save(); });
  $$("[data-v]").forEach(b => b.onclick = () => { const v = b.dataset.v; S.kids[b.dataset.k].voice = v; save(); $$(`[data-k="${b.dataset.k}"]`).forEach(x => { const on = x === b; x.classList.toggle("plain", !on); x.setAttribute("aria-pressed", on); }); play([ASK.hello], v); keep(v); });
  const down = (data, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $("#out").onclick = () => down(JSON.stringify(S), "한자콩콩-기록.json"); $("#in").onclick = () => $("#f").click();
  $("#f").onchange = async e => {
    let n; try { n = JSON.parse(await e.target.files[0].text()); } catch { /* 아래에서 안내 */ } e.target.value = "";
    if (!valid(n)) return alert("한자 콩콩 기록 파일이 아니에요.");
    const line = s => s.kids.map(k => `${k.name}: 도장 ${Object.values(k.days).filter(x => x.stamp).length}개`).join("\n");
    if (!confirm(`지금 기록을 파일의 기록으로 바꿀까요?\n\n[지금]\n${line(S)}\n\n[파일]\n${line(n)}\n\n지금 기록은 먼저 파일로 저장해 둡니다.`)) return;
    down(JSON.stringify(S), "한자콩콩-바꾸기전.json"); S = n; if (!S.kids[S.cur]) S.cur = null; save(); render();
  };
}
const PLAY = { card, write, quiz, match, make };
function render() {
  run++; stop(); scrollTo(0, 0);
  const [, a, n, act] = location.hash.split("/"), num = Number(n), okDay = Number.isInteger(num) && num >= 1 && num <= DAYS.length;
  if (S.cur === null || !kid() || a === "who") return who();
  if (a === "day" && okDay) return PLAY[act] ? PLAY[act]({ days: [num], day: num, act, back: `#/day/${num}` }) : day(num);
  if (a === "sum") return okDay && PLAY[act] ? PLAY[act]({ days: range(num), act, back: "#/sum" }) : sum();
  if (a === "miss") return missed(); if (a === "parent") return parent(); home();
}
app.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) go(b.dataset.go); });
addEventListener("hashchange", render); render();
setTimeout(async () => { for (const v of new Set(S.kids.map(voiceOf))) await keep(v); }, 4000);
if ("serviceWorker" in navigator && !new URLSearchParams(location.search).has("nosw")) navigator.serviceWorker.register("sw.js").catch(() => {});
