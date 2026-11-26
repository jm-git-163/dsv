/* 꿈결 안심 마을 서비스워커 — 연결이 약하거나 끊겨도 화면·강의·연습이 열리게.
   - 앱 껍데기(HTML·JS·CSS·글꼴·아이콘): 미리 저장, 새 버전은 뒤에서 받아 다음에 반영(stale-while-revalidate)
   - 강의·공공정보 API(GET): 네트워크 우선, 끊기면 마지막 저장본
   - 영상(mp4)·AI 대화·음성(POST, /api/tts, /api/scam, /api/helper): 저장하지 않음(용량·개인정보·최신성) */
const V = "dsv-v30";
const SHELL = ["/", "/static/app.js", "/static/app.css", "/static/icons.js", "/static/art.js", "/static/walkgame.js",
  "/static/manifest.webmanifest", "/static/icons/icon-192.png", "/static/fonts/PretendardVariable.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const NOCACHE = /\/api\/(tts|scam|helper|admin|task|config)|\.mp4$|\.vtt$|\/static\/vendor\/|\/static\/world\//;
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || NOCACHE.test(u.pathname) || r.headers.has("range")) return;
  if (r.mode === "navigate") {   // 화면 열기: 네트워크 우선, 끊기면 저장된 첫 화면(새 화면 /new/… 와 기존 화면 / 를 따로 저장)
    const key = u.pathname === "/new" || u.pathname.startsWith("/new/") ? "/new/" : "/";
    const keep = key === "/new/" || u.pathname === "/";   // /admin 같은 다른 화면을 첫 화면 자리에 저장하지 않게
    e.respondWith(fetch(r).then(res => {
      if (keep && res.ok && res.type === "basic") { const cp = res.clone(); caches.open(V).then(c => c.put(key, cp)); }
      return res;
    }).catch(() => caches.match(key).then(hit => hit || caches.match("/"))));
    return;
  }
  if (u.pathname.startsWith("/api/")) {   // 강의·공공정보: 네트워크 우선
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r)));
    return;
  }
  e.respondWith(caches.match(r).then(hit => {   // 정적 파일: 저장본 먼저, 뒤에서 새로 받아 두기
    const net = fetch(r).then(res => { if (res.ok && res.type === "basic") { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
