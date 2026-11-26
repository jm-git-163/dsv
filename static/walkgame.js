/* 꿈결 산책 — 시니어 버전 '꿈결 스텝'.
   - 자동으로 걷고, 화면 아무 곳이나 한 번 누르면 폴짝(웅덩이·돌 넘기). 부딪혀도 '실패'는 없다 — 잠깐 느려질 뿐.
   - 쉼터 3곳: 생활 O/X 퀴즈 · 제자리 걷기 10번 · 겨울 건강 한마디. 끝까지 가면 별과 '몸 풀기' 도장.
   - 큰 글씨·큰 버튼·느린 속도(설정 '천천히'), 움직임 줄이기 설정이면 화면 흔들림 없음. */
// v30: 놀이 중에는 사기 문제를 내지 않는다(사용자 판단 2026-11-26). 문장은 배움 교실(data/lessons.json) 확인 문제와 같은 내용.
const QUIZ = [
  ["휴대폰 전체 글자 크기는 '설정' 앱에서 키운다", true, "맞아요! 카카오톡 글자는 카카오톡 안 설정에서 따로 바꿔요."],
  ["택시가 오면 번호판이 앱 화면과 같은지 먼저 본다", true, "맞아요! 다른 차를 타는 일을 막아 줘요."],
  ["카페·식당의 공용 와이파이로 은행 이체를 해도 괜찮다", false, "공용 와이파이는 남이 엿볼 수 있어요. 돈 일은 집 와이파이나 데이터로 해요."],
  ["휴대폰 잠금 비밀번호는 기억하기 쉬운 1234가 좋다", false, "1234·생일처럼 쉬운 숫자는 남이 쉽게 맞혀요."],
  ["키오스크는 대부분 '장소 → 메뉴 → 옵션 → 담기 → 결제' 순서다", true, "맞아요! 순서만 알면 쉬워요."],
  ["신분증·카드 앞뒷면 사진은 휴대폰에 찍어 두면 편하다", false, "새어 나가면 범죄에 쓰일 수 있어요. 찍어 두지 않아요."],
];
const TIPS = [
  ["🧣", "얇은 옷 여러 겹", "두꺼운 옷 한 벌보다 얇은 옷 여러 겹이 더 따뜻해요. 모자·장갑도 챙겨요."],
  ["🧊", "빙판길은 작은 보폭", "주머니에서 손을 빼고, 보폭을 좁게 천천히 걸어요."],
  ["💉", "독감 무료 접종", "65세 이상은 2027년 4월 30일까지 무료예요. 신분증을 챙겨 가요."],
  ["💧", "물 한 잔", "겨울에도 몸은 물이 필요해요. 따뜻한 물 한 잔 어때요?"],
];
const pick = a => a[Math.floor(Math.random() * a.length)];

export function mountWalk(app, D) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slow = D.store.get("walk_slow", true);
  app.innerHTML = `<div class="wg">
    <div class="wg-hud"><span class="wg-star">⭐ <b id="wgS">0</b></span><span class="wg-prog"><i id="wgP"></i><em>🏁</em></span><span class="wg-stop">쉼터 <b id="wgR">0</b>/3</span></div>
    <canvas id="wgC" aria-label="꿈결 산책 게임 화면. 화면을 누르면 점프해요"></canvas>
    <div class="wg-card" id="wgCard" hidden></div>
    <button class="btn btn-gold wg-jump" id="wgJ">🐾 폴짝! (화면 아무 곳이나 눌러도 돼요)</button>
    <div class="wg-row"><button class="btn btn-sec" id="wgSlow">${slow ? "🐢 지금 천천히" : "🚶 지금 보통 속도"}</button><button class="btn btn-sec" id="wgOut">그만하기</button></div></div>`;
  const cv = app.querySelector("#wgC"), cx = cv.getContext("2d");
  const dpr = Math.min(2, devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = cv.clientWidth; H = Math.round(Math.min(420, Math.max(260, W * .72))); cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); addEventListener("resize", size);
  const pet = new Image(); pet.src = D.petSrc;
  const S = { x: 0, speed: slow ? 1.6 : 2.4, vy: 0, y: 0, jumps: 0, bump: 0, stars: 0, stop: 0, paused: false, done: false, t: 0, items: [], next: 260, stopAt: [900, 1900, 2900], end: 3500 };
  const groundY = () => H * .78;
  // 장애물·별 만들기(간격 넉넉히)
  const spawn = () => { const kind = Math.random() < .55 ? "puddle" : Math.random() < .5 ? "stone" : "star";
    S.items.push({ kind, x: S.x + W + 40, hit: false }); S.next = S.x + (slow ? 360 : 300) + Math.random() * 220; };
  const jump = () => { if (S.paused || S.done) return; if (S.y < 2) { S.vy = 12.5; S.jumps++; D.Sfx.play("progress-step", .5, 1.1) || D.Sfx.tap(); } };
  cv.addEventListener("pointerdown", jump); app.querySelector("#wgJ").onclick = jump;
  const key = e => { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); jump(); } }; addEventListener("keydown", key);
  app.querySelector("#wgSlow").onclick = () => { const v = !D.store.get("walk_slow", true); D.store.set("walk_slow", v); S.speed = v ? 1.6 : 2.4; app.querySelector("#wgSlow").textContent = v ? "🐢 지금 천천히" : "🚶 지금 보통 속도"; D.Sfx.tap(); };
  app.querySelector("#wgOut").onclick = () => { stop(); D.back(); };
  let raf = 0; const stop = () => { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("keydown", key); };
  D.onClean(stop);

  // ---- 그리기: 파스텔 하늘 → 먼 산 → 마을 → 길(시차 스크롤)
  const hill = (off, base, amp, col, k) => { cx.fillStyle = col; cx.beginPath(); cx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) cx.lineTo(x, base - amp * (.5 + .5 * Math.sin((x + off) * k)) - amp * .3 * Math.sin((x + off) * k * 2.3)); cx.lineTo(W, H); cx.fill(); };
  const house = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y - h, w, h); cx.fillStyle = "#E8906F"; cx.beginPath(); cx.moveTo(x - 6, y - h); cx.lineTo(x + w / 2, y - h - w * .45); cx.lineTo(x + w + 6, y - h); cx.fill();
    cx.fillStyle = "#FFE9A8"; cx.fillRect(x + w * .3, y - h * .62, w * .4, h * .3); };
  const draw = () => {
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#BFE3F5"); g.addColorStop(.7, "#FFF1E2"); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 4; i++) { const x = ((i * 260 - S.x * .08) % (W + 300) + W + 300) % (W + 300) - 150; cx.beginPath(); cx.ellipse(x, 40 + i % 2 * 26, 46, 16, 0, 0, 7); cx.ellipse(x + 34, 34 + i % 2 * 26, 34, 20, 0, 0, 7); cx.fill(); }
    hill(S.x * .15, H * .62, 46, "#CFE6C4", .006); hill(S.x * .3, H * .7, 34, "#B5DBA6", .009);
    for (let i = 0; i < 6; i++) { const span = 190, x = ((i * span - S.x * .5) % (span * 6) + span * 6) % (span * 6) - 60; house(x, groundY() - 6, 54, 44 + (i % 3) * 10, ["#FFD9C7", "#FCEBC4", "#D9ECF7"][i % 3]); }
    cx.fillStyle = "#EED9BE"; cx.fillRect(0, groundY(), W, H - groundY()); cx.fillStyle = "#E2C8A6";
    for (let x = -(S.x % 60); x < W; x += 60) cx.fillRect(x, groundY() + 18, 30, 5);
    // 쉼터 벤치
    S.stopAt.forEach((sx, i) => { const x = sx - S.x + W * .28; if (x > -80 && x < W + 80) { cx.fillStyle = "#B07A50"; cx.fillRect(x, groundY() - 26, 64, 9); cx.fillRect(x + 6, groundY() - 17, 6, 17); cx.fillRect(x + 52, groundY() - 17, 6, 17);
      cx.fillStyle = "#7BC6A4"; cx.beginPath(); cx.arc(x + 32, groundY() - 70, 26, 0, 7); cx.fill(); cx.fillStyle = "#8A6A4A"; cx.fillRect(x + 29, groundY() - 50, 6, 24); } });
    // 결승 깃발
    { const x = S.end - S.x + W * .28; if (x < W + 60) { cx.fillStyle = "#8A6A4A"; cx.fillRect(x, groundY() - 90, 6, 90); cx.fillStyle = "#F07864"; cx.beginPath(); cx.moveTo(x + 6, groundY() - 90); cx.lineTo(x + 46, groundY() - 78); cx.lineTo(x + 6, groundY() - 66); cx.fill(); } }
    S.items.forEach(o => { const x = o.x - S.x; if (o.kind === "puddle") { cx.fillStyle = "rgba(120,170,220,.75)"; cx.beginPath(); cx.ellipse(x, groundY() + 6, 34, 9, 0, 0, 7); cx.fill(); }
      else if (o.kind === "stone") { cx.fillStyle = "#A9A39A"; cx.beginPath(); cx.ellipse(x, groundY() - 10, 20, 15, 0, 0, 7); cx.fill(); }
      else if (!o.hit) { const yy = groundY() - 110 + Math.sin(S.t / 9 + x) * 5; cx.font = "34px sans-serif"; cx.textAlign = "center"; cx.fillText("⭐", x, yy); } });
    // 반려동물(컷아웃) — 걷는 동안 통통 튀는 걸음, 점프하면 늘어남
    const px = W * .28, pw = Math.min(110, W * .26), ph = pw, bob = S.y < 1 && !S.paused ? Math.abs(Math.sin(S.t / 6)) * 5 : 0;
    cx.fillStyle = "rgba(60,40,20,.18)"; cx.beginPath(); cx.ellipse(px, groundY() + 4, pw * .32 * (1 - S.y / 260), 7, 0, 0, 7); cx.fill();
    cx.save(); cx.translate(px, groundY() - S.y - bob); if (!reduce && S.bump > 0) cx.rotate(Math.sin(S.t) * .12);
    const sq = S.y > 1 ? [.94, 1.07] : [1, 1]; cx.scale(sq[0], sq[1]);
    if (pet.complete && pet.naturalWidth) cx.drawImage(pet, -pw / 2, -ph, pw, ph); else { cx.font = `${pw * .7}px sans-serif`; cx.textAlign = "center"; cx.fillText("🐶", 0, -10); }
    cx.restore();
  };
  const hud = () => { if (S.done) return; const s = app.querySelector("#wgS"), r = app.querySelector("#wgR"), p = app.querySelector("#wgP");   // 끝난 뒤(결과 화면)에는 건드리지 않기
    if (s) s.textContent = S.stars; if (r) r.textContent = S.stop; if (p) p.style.width = Math.min(100, S.x / S.end * 100) + "%"; };

  // ---- 쉼터 카드
  const card = app.querySelector("#wgCard");
  const rest = idx => {
    S.paused = true; D.Sfx.notify?.();
    const done = msg => { S.stop++; S.stars += 1; hud(); card.innerHTML = `<p class="wg-ok">${msg}</p><button class="btn btn-gold" id="wgGo">다시 걸어요 🐾</button>`; D.say(msg); card.querySelector("#wgGo").onclick = () => { card.hidden = true; S.paused = false; D.Sfx.tap(); }; };
    card.hidden = false;
    if (idx === 0) { const [q, ans, why] = pick(QUIZ);
      card.innerHTML = `<h3>🪑 쉼터 1 · 생활 O/X 퀴즈</h3><p class="wg-q">${D.esc(q)}</p><div class="wg-ox"><button class="ox o" data-a="1">⭕ 맞아요</button><button class="ox x" data-a="0">❌ 아니에요</button></div>`;
      D.say("쉼터예요. 오엑스 퀴즈! " + q);
      card.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { const right = (b.dataset.a === "1") === ans; right ? D.Sfx.ok() : D.Sfx.no(); done((right ? "정답! " : "아쉬워요. ") + why); });
    } else if (idx === 1) { let n = 0;
      card.innerHTML = `<h3>🪑 쉼터 2 · 제자리 걷기</h3><p class="wg-q">일어나서(또는 앉아서) 제자리 걷기 10번! 한 번 걸을 때마다 큰 버튼을 눌러요.</p><button class="wg-step" id="wgStep"><b id="wgN">0</b> / 10</button><button class="btn btn-sec" id="wgSkip">오늘은 앉아서 쉴게요</button>`;
      D.say("쉼터예요. 제자리 걷기 열 번! 걸을 때마다 버튼을 눌러 주세요.");
      card.querySelector("#wgStep").onclick = () => { n++; card.querySelector("#wgN").textContent = n; D.Sfx.play("progress-step", .5, 1 + n * .04) || D.Sfx.tap(); if (n >= 10) done("제자리 걷기 10번 완료! 다리가 튼튼해져요."); };
      card.querySelector("#wgSkip").onclick = () => done("괜찮아요. 쉬는 것도 운동이에요.");
    } else { const [e, t, d] = pick(TIPS);
      card.innerHTML = `<h3>🪑 쉼터 3 · 겨울 건강 한마디</h3><div class="wg-tip"><span>${e}</span><b>${D.esc(t)}</b><p>${D.esc(d)}</p></div><button class="btn btn-gold" id="wgRead">알겠어요 👍</button>`;
      D.say(`${t}. ${d}`); card.querySelector("#wgRead").onclick = () => { D.Sfx.ok(); done("좋아요! 오늘도 건강 챙기기 성공."); };
    }
  };
  const finish = () => { S.done = true; stop(); D.Sfx.win(); D.finish({ stars: S.stars, jumps: S.jumps }); };

  // ---- 진행
  const tick = () => {
    S.t++;
    if (!S.paused && !S.done) {
      const sp = S.bump > 0 ? S.speed * .45 : S.speed; S.x += sp; if (S.bump > 0) S.bump--;
      if (S.y > 0 || S.vy > 0) { S.y += S.vy; S.vy -= .55; if (S.y <= 0) { S.y = 0; S.vy = 0; } }
      if (S.x > S.next && S.x < S.end - 300 && !S.stopAt.some(s => Math.abs(s - (S.x + W)) < 220)) spawn();
      const px = S.x + W * .28;
      S.items.forEach(o => { if (o.hit || Math.abs(o.x - px) > 26) return;
        if (o.kind === "star") { if (S.y < 140) { o.hit = true; S.stars++; D.Sfx.pop(); hud(); } }
        else if (S.y < 18) { o.hit = true; S.bump = 50; D.Sfx.play("drop", .35) || D.Sfx.no(); D.toast?.("앗, 미끄러졌어요! 괜찮아요, 천천히 가요."); } });
      S.items = S.items.filter(o => o.x - S.x > -80);
      const si = S.stopAt.findIndex((s, i) => i === S.stop && S.x >= s); if (si >= 0) rest(si);
      if (S.t % 10 === 0) hud();
      if (S.x >= S.end) finish();
    }
    draw(); if (!S.done) raf = requestAnimationFrame(tick);
  };
  D.say("꿈결 산책을 시작해요. 웅덩이나 돌이 보이면 화면을 한 번 눌러 폴짝 뛰어요. 부딪혀도 괜찮아요.");
  raf = requestAnimationFrame(tick);
  return S;
}
