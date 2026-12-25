// 녹음한 목소리를 튼다. 녹음이 없는 문장만 기기 음성으로 읽는다.
const el = new Audio(), SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let token = 0, index, url; const files = new Map();
// 아이폰·아이패드는 손가락으로 누른 순간 한 번 틀어 둔 재생기만 나중에 소리를 낼 수 있다
document.addEventListener("click", () => { if (!el.src) { el.src = SILENCE; el.play().catch(() => {}); } }, { capture: true, once: true });
const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(15000) }); if (!r.ok) throw Error(`${u} ${r.status}`); return r; };
const list = () => index ??= get("voice/index.json").then(r => r.json()).catch(e => { index = null; throw e; });
const file = f => { if (!files.has(f)) files.set(f, get(`voice/${f}`).then(r => r.arrayBuffer()).catch(e => { files.delete(f); throw e; })); return files.get(f); };
async function clip(v, text) {
  try { const x = (await list())[v], c = x.clips[text]; if (!c) return null; return new Blob([(await file(x.packs[c[0]])).slice(c[1], c[1] + c[2])], { type: "audio/mpeg" }); } catch { return null; }
}
const robot = t => new Promise(ok => { try { const u = new SpeechSynthesisUtterance(t); u.lang = "ko-KR"; u.rate = .85; u.onend = u.onerror = ok; speechSynthesis.speak(u); } catch { ok(); } });
export function stop() { token++; el.pause(); try { speechSynthesis.cancel(); } catch { /* 무시 */ } }
export async function play(texts, v) {
  stop(); const mine = token, clips = texts.map(t => clip(v, t));
  for (let i = 0; i < texts.length; i++) {
    const b = await clips[i]; if (mine !== token) return;
    if (!b) { await robot(texts[i]); if (mine !== token) return; continue; }
    if (url) URL.revokeObjectURL(url); el.src = url = URL.createObjectURL(b);
    const end = new Promise(ok => { el.onended = el.onerror = ok; });
    try { await el.play(); } catch { return; } // 아직 화면을 누르기 전이면 조용히 넘어간다
    await end; if (mine !== token) return;
  }
}
// 고른 목소리를 기기에 저장해 인터넷 없이도 나오게 하고, 바뀐 옛 녹음은 지운다
export async function keep(v) {
  try {
    const all = await list(), c = await caches.open("hanja"), at = f => new URL(`voice/${f}`, location.href).href;
    const live = new Set(Object.values(all).flatMap(x => x.packs.map(at)));
    for (const k of await c.keys()) if (k.url.endsWith(".mp3") && !live.has(k.url)) await c.delete(k);
    for (const f of all[v].packs) if (!await c.match(at(f))) await c.put(at(f), await get(at(f)));
  } catch { /* 다음에 열 때 다시 한다 */ }
}
