// 항상 새 파일을 먼저 받고, 인터넷이 안 될 때만 저장해 둔 것을 쓴다. 그래서 고치면 바로 반영된다.
const C = "hanja", FILES = ["./", "style.css", "app.js", "logic.js", "data.js", "voice.js", "sound.js", "voice/index.json", "icon.svg", "manifest.webmanifest"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // 녹음 파일은 내용이 바뀌면 이름도 바뀌므로 저장해 둔 것을 바로 쓴다
  if (e.request.url.endsWith(".mp3")) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
