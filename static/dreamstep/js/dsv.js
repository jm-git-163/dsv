// 꿈결 스텝 × 꿈결 안심 마을(DSV) 연결 — 주소에 ?dsv=1 이 있을 때만 켜진다.
// · 체크포인트(빛나는 고리)에 닿으면 게임이 멈추고 문제 1개. v30부터 생활 문제만 나온다(배움 교실 확인 문제 중 사기 과정 제외).
//     askSmish·askCall(문자·전화)은 남겨 두었지만 부르지 않는다 — 놀이 중 사기 연습은 하지 않기로 함
//     문제 출처: 배움 교실 확인 문제(/api/learn lessons.quiz)
// · 쉬운 조작: '자동 산책'(눈송이 대신 꿈결이가 길을 감, 구경만 하고 문제만 풀기) · 큰 '폴짝!' 버튼(앞으로+점프, 도움 모드가 방향을 잡음) · '건너뛰기'
// · 완주하면 앱의 별 +2 · 오늘의 3가지 '쉬어 가기'(앱과 같은 localStorage 키 stars·daily·done_step), 맞힌 문제 정리
// · 오른쪽 위 '앱으로'. 실제 돈·개인정보는 오가지 않는다.
const DSV = new URLSearchParams(location.search).has('dsv');
if (DSV) {
  const FLAG = /(https?:\/\/\S+|[\w.-]+\.(?:com|kr|net|ly|me|xyz|top|cc)\S*|인증번호|비밀번호|상품권|결제|송금|이체|입금|계좌|카드\s?사진|신분증|앱\s?설치|설치|링크|클릭|급하게|급히|지금\s?바로|오늘\s?중|미납|환급|정지|연체|대출|택배|주소\s?확인|당첨|원금\s?보장|수익|오픈채팅|공부방|투자|깔아|\d+만\s?원|도와주)/g;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const F = "'Pretendard','Noto Sans KR',sans-serif";
  const css = document.createElement('style');
  css.textContent = `
  #dsvBack{position:fixed;right:12px;top:max(12px,env(safe-area-inset-top));z-index:60;min-height:48px;padding:0 18px;border:0;border-radius:999px;background:#fff;color:#1b1d3a;font:800 17px/1 ${F};box-shadow:0 6px 18px -8px rgba(0,0,0,.45);text-decoration:none;display:flex;align-items:center;gap:6px}
  #dsvBanner{margin:0 0 10px;padding:10px 14px;border-radius:14px;background:#fff3cf;color:#1b1d3a;font:700 16px/1.45 ${F};text-align:left}
  #dsvPlay{position:fixed;left:0;right:0;bottom:max(16px,env(safe-area-inset-bottom));z-index:55;display:none;justify-content:center;gap:12px;pointer-events:none}
  #dsvPlay.on{display:flex}
  #dsvPlay button{pointer-events:auto;min-height:72px;min-width:120px;padding:0 22px;border:0;border-radius:999px;font:900 22px/1 ${F};box-shadow:0 10px 24px -10px rgba(0,0,0,.6);touch-action:manipulation}
  #dsvHop{background:#ffcf3f;color:#3b2600;min-width:180px}
  #dsvSkip{background:rgba(255,255,255,.92);color:#1b1d3a;font-size:17px!important;min-width:110px}
  #dsvQ{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(12,14,40,.62)}
  #dsvQ.on{display:flex}
  #dsvQ .box{width:min(540px,100%);max-height:92vh;overflow:auto;border-radius:24px;background:#fffaf4;color:#1b1d3a;padding:20px;font-family:${F};box-shadow:0 24px 60px -20px rgba(0,0,0,.6)}
  #dsvQ .kind{display:inline-block;margin-bottom:6px;padding:4px 10px;border-radius:999px;background:#efe9ff;color:#5b3fd6;font-size:14px;font-weight:800}
  #dsvQ h2{margin:0 0 4px;font-size:22px;font-weight:800;line-height:1.35}
  #dsvQ .sub{margin:0 0 12px;font-size:16px;font-weight:600;color:#4a4e6b}
  #dsvQ .from{font-size:15px;font-weight:800;color:#c9472a}
  #dsvQ .msg{margin:6px 0 14px;padding:14px 16px;border-radius:18px 18px 18px 6px;background:#fff;font-size:18px;font-weight:600;line-height:1.55;box-shadow:0 4px 14px -8px rgba(0,0,0,.3);word-break:keep-all;overflow-wrap:anywhere}
  #dsvQ .call{background:#1f2a3d;color:#fff;border-radius:18px}
  #dsvQ mark{background:#ffe1e1;color:#b3121f;font-weight:900;border-radius:5px;padding:0 2px}
  #dsvQ .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  #dsvQ .col{display:grid;gap:10px}
  #dsvQ button{min-height:64px;border:0;border-radius:18px;font:800 19px/1.3 ${F};cursor:pointer;padding:10px 14px;word-break:keep-all}
  #dsvQ .col button{background:#fff;color:#1b1d3a;text-align:left;box-shadow:inset 0 0 0 2px #e6e0f5}
  #dsvQ .fake{background:#e5484d;color:#fff}#dsvQ .real{background:#1f8a70;color:#fff}#dsvQ .go{width:100%;margin-top:12px;background:#1b1d3a;color:#fff}
  #dsvQ .fb{margin-top:4px;padding:14px;border-radius:16px;font-size:17px;font-weight:700;line-height:1.5}
  #dsvQ .fb.ok{background:#dff5ee;color:#0a524c}#dsvQ .fb.no{background:#ffe9e2;color:#8e2a14}
  /* 어르신판: 시계·목숨·시간 점수 줄은 숨김(서두르게 만들지 않기) */
  #hearts,.tc span:has(#time),#rtable tr:nth-child(3),#rtable tr:nth-child(4){display:none!important}
  #dsvRest{position:fixed;inset:0;z-index:75;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(12,14,40,.66)}
  #dsvRest.on{display:flex}
  #dsvRest .box{width:min(480px,100%);border-radius:24px;background:#fffaf4;color:#1b1d3a;padding:22px;font:700 18px/1.6 ${F};text-align:center}
  #dsvRest button{margin-top:14px;width:100%;min-height:64px;border:0;border-radius:18px;background:#1b1d3a;color:#fff;font:800 19px/1 ${F}}
  #dsvDone{margin-top:10px;padding:12px 14px;border-radius:14px;background:#fff3cf;color:#6b4600;font:800 16px/1.5 ${F};text-align:left}`;
  document.head.append(css);

  // ---- 앱으로 돌아가기 · 안내
  const back = document.createElement('a');
  back.id = 'dsvBack'; back.href = '/new/'; back.textContent = '← 앱으로'; back.setAttribute('aria-label', '꿈결 안심 마을 앱으로 돌아가기');
  document.body.append(back);
  document.title = '꿈결 스텝 · 꿈결 안심 마을';
  const bp = document.querySelector('#menu .brand p'); if (bp) bp.textContent = '한옥 마당에서 달까지 이어진 다섯 개의 꿈길';
  const creator = document.querySelector('#creator');
  if (creator) { const b = document.createElement('div'); b.id = 'dsvBanner'; b.innerHTML = '🏮 <b>꿈결 안심 마을판</b> · 어려우면 <b>‘자동 산책’</b>을 눌러 구경만 하세요. <b>빛나는 고리</b>에 닿으면 <b>휴대폰·생활 문제</b>가 나와요. 길에서 <b>별</b>을 주우면 앱 별이 더 늘어요!'; creator.prepend(b); }
  const nick = document.querySelector('#nick'); if (nick) nick.placeholder = '별명 (실명·전화번호는 쓰지 마세요)';
  // 15분 놀면 잠깐 쉬기(눈·손목). 게임은 멈추고, '다시 하기'를 누르면 이어서
  const rest = document.createElement('div'); rest.id = 'dsvRest'; rest.setAttribute('role', 'dialog'); rest.setAttribute('aria-label', '잠깐 쉬어 가요');
  rest.innerHTML = '<div class="box">☕ <b>잠깐 쉬어 가요</b><br>15분 동안 즐기셨어요.<br>먼 곳을 20초 바라보고, 손목을 천천히 돌려 주세요.<br><button>다시 하기</button></div>';
  document.body.append(rest);
  let playSec = 0;
  setInterval(() => {
    const g = window.__game; if (!g || g.state !== 'play') return;
    if (++playSec >= 15 * 60) { playSec = 0; g.pauseQuiz?.(); rest.classList.add('on'); }
  }, 1000);
  rest.querySelector('button').onclick = () => { rest.classList.remove('on'); window.__game?.resumeQuiz?.(); };
  // '구경'(눈송이가 대신 달림) → '자동 산책'
  // 글자가 이미 바뀌었으면 건드리지 않는다(바꾸면 또 변화가 생겨 무한 반복에 빠짐)
  const put = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
  const relabel = () => {
    document.querySelectorAll('button').forEach(b => { if (/^\s*👀?\s*구경\s*$/.test(b.textContent)) put(b, '🚶 자동 산책'); if (b.id === 'tournext') put(b, '다음 꿈길 자동 산책'); if (b.id === 'tourtake') put(b, '내가 걸을래요'); });
    const t = document.querySelector('#tour'); if (t && t.firstChild && t.firstChild.nodeType === 3) put(t.firstChild, '🚶 자동 산책 중 · 고리에서 문제가 나와요 ');
  };
  relabel(); let relT = 0; new MutationObserver(() => { clearTimeout(relT); relT = setTimeout(relabel, 120); }).observe(document.body, { childList: true, subtree: true });

  // ---- 쉬운 조작: 폴짝(앞으로+점프 0.6초) · 건너뛰기
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : 'w', bubbles: true }));
  const bar = document.createElement('div'); bar.id = 'dsvPlay';
  bar.innerHTML = '<button id="dsvSkip" aria-label="다음 체크포인트로 건너뛰기">건너뛰기</button><button id="dsvHop" aria-label="앞으로 폴짝 뛰기">폴짝! 🦘</button>';
  document.body.append(bar);
  let hopT = 0;
  bar.querySelector('#dsvHop').addEventListener('pointerdown', e => { e.preventDefault(); clearTimeout(hopT); key('KeyW', true); key('Space', true); setTimeout(() => key('Space', false), 160); hopT = setTimeout(() => key('KeyW', false), 650); });
  bar.querySelector('#dsvSkip').addEventListener('click', () => { document.querySelector('#skip')?.click(); });
  setInterval(() => {
    const g = window.__game, playing = g && g.state === 'play' && !document.querySelector('#tour.on') && !document.querySelector('#dsvQ.on');
    bar.classList.toggle('on', !!playing);
    // 기존 터치 점프 버튼과 겹치지 않게: 폴짝이 보일 때 원래 하단 조작 안내는 숨김
    const hint = document.querySelector('#bottom'); if (hint && playing) hint.style.visibility = 'hidden'; else if (hint) hint.style.visibility = '';
  }, 300);

  // ---- 문제 데이터
  let smish = [], lessonQ = [];
  fetch('/api/learn').then(r => r.json()).then(d => {
    smish = d.smish || [];
    // v30: 고리 문제는 생활에 바로 쓰는 것(휴대폰·생활 디지털·AI·건강)이 중심. 사기 강의(scam 과정)는 여기서 빼고 네 번에 한 번만 따로 묻는다.
    const course = {}; for (const c of (d.courses || [])) for (const id of (c.lessons || [])) course[id] = c.id;
    for (const [id, L] of Object.entries(d.lessons || {})) if (course[id] !== 'scam') for (const q of (L.quiz || [])) lessonQ.push({ ...q, lesson: L.title, id, course: course[id] });
  }).catch(() => { });
  const used = new Set();
  const take = list => { const left = list.filter(x => !used.has(x)); const pool = left.length ? left : list; const x = pool[Math.floor(Math.random() * pool.length)]; used.add(x); return x; };

  const Q = document.createElement('div'); Q.id = 'dsvQ'; Q.setAttribute('role', 'dialog'); Q.setAttribute('aria-modal', 'true'); Q.setAttribute('aria-label', '안심 문제');
  Q.innerHTML = '<div class="box"></div>'; document.body.append(Q);
  const box = Q.querySelector('.box');
  let right = 0, asked = 0; const learned = [];

  const voiceOn = () => { try { return JSON.parse(localStorage.getItem('voice') ?? 'true') !== false; } catch { return true; } };
  let audio = null;
  // v30: 좋은 목소리(/api/tts)가 있으면 그것만 쓴다. 자동 재생이 막히면(화면을 아직 안 누름) 기계음 대신 다음에 누를 때 들려준다.
  //      기계음은 서버에 목소리가 없을 때(204·네트워크 실패)만. 예전엔 재생이 막힐 때마다 기계음으로 넘어가 사이사이 어색한 목소리가 났다.
  const robot = t => { try { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(t), { lang: 'ko-KR', rate: .9 })); } catch { } };
  const say = t => { if (!voiceOn()) return; try { audio?.pause(); } catch { }
    fetch('/api/tts?t=' + encodeURIComponent(t.slice(0, 200))).then(r => r.ok && r.status !== 204 ? r.blob() : null).then(b => {
      if (!b) { robot(t); return; }
      const a = audio = new Audio(URL.createObjectURL(b));
      a.play().catch(() => addEventListener('pointerdown', () => { if (audio === a) a.play().catch(() => { }); }, { once: true, capture: true }));
    }).catch(() => robot(t)); };

  const finishQ = (ok, why, resume, tag) => {
    if (ok) right++; learned.push(tag);
    const fb = document.createElement('div'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.setAttribute('role', 'status');
    fb.innerHTML = `<b>${ok ? '정답이에요! 👏' : '괜찮아요, 연습이니까요!'}</b><br>${esc(why)}`;
    const go = document.createElement('button'); go.className = 'go'; go.textContent = '계속 가기 ▶';
    go.onclick = () => { Q.classList.remove('on'); audio?.pause(); resume(); };
    box.querySelector('.ans').replaceWith(fb); box.append(go); go.focus();
    say((ok ? '정답이에요! ' : '괜찮아요. ') + why);
  };

  const askSmish = (n, resume) => {
    const m = take(smish);
    box.innerHTML = `<span class="kind">📩 진짜? 가짜? 문자</span><h2>이 문자, 진짜일까요?</h2><p class="sub">고리 ${n} · 답하면 이어서 가요</p>
      <div class="from">${esc(m.from)}</div><div class="msg" data-testid="dsv-msg">${esc(m.text)}</div>
      <div class="row ans"><button class="fake" data-a="1">사기 같아요</button><button class="real" data-a="0">괜찮아요</button></div>`;
    say('이 문자, 진짜일까요? 사기 같으면 왼쪽, 괜찮으면 오른쪽을 눌러요.');
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const ok = (b.dataset.a === '1') === !!m.fake;
      if (m.fake) box.querySelector('.msg').innerHTML = esc(m.text).replace(FLAG, s => `<mark>${s}</mark>`);
      finishQ(ok, (m.fake ? '사기 문자예요. ' : '괜찮은 문자예요. ') + m.why, resume, '문자 구별');
    });
  };
  const askCall = (n, resume) => fetch('/api/scam/drill').then(r => r.json()).then(d => {
    box.innerHTML = `<span class="kind">📞 사기 전화 막기</span><h2>이런 전화가 왔어요. 뭐라고 할까요?</h2><p class="sub">고리 ${n} · ${esc(d.caller)} · 수법: ${esc(d.technique)}</p>
      <div class="msg call" data-testid="dsv-msg">“${esc(d.line)}”</div>
      <div class="col ans">${d.choices.map((c, i) => `<button data-i="${i}">${esc(c.text)}</button>`).join('')}</div>`;
    say('이런 전화가 왔어요. 뭐라고 대답할까요? ' + d.line);
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      const c = d.choices[+b.dataset.i], best = d.choices.find(x => x.label === 'safe');
      const ok = c.label === 'safe';
      finishQ(ok, ok ? c.why : `${c.why} 이럴 땐: “${best.text}”`, resume, '전화 대답');
    });
  }).catch(() => askSmish(n, resume));
  const askLesson = (n, resume) => {
    const q = take(lessonQ);
    const tag = { smart: '📱 휴대폰 배우기', life: '🧭 생활 속 디지털', ai: '🤖 AI 똑똑하게', health: '🩺 건강·안전' }[q.course] || '📱 휴대폰 배우기';
    box.innerHTML = `<span class="kind">${tag}</span><h2>${esc(q.q)}</h2><p class="sub">고리 ${n} · ‘${esc(q.lesson)}’ 강의에서</p>
      <div class="col ans">${q.o.map((t, i) => `<button data-i="${i}">${esc(t)}</button>`).join('')}</div>`;
    say(q.q);
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const ok = +b.dataset.i === q.a; finishQ(ok, ok ? q.why : `정답은 “${q.o[q.a]}”. ${q.why}`, resume, tag.slice(tag.indexOf(' ') + 1)); });
  };

  window.__dsvCP = (n, resume) => {
    if (!lessonQ.length) { resume(); return; }       // 서버에 못 닿으면 문제 없이 계속
    if (document.pointerLockElement) document.exitPointerLock();
    asked++; Q.classList.add('on');
    // v30: 고리 문제는 생활에 바로 쓰는 것만(휴대폰·생활 디지털·AI·건강). 사기 문자·전화 문제는 놀이 중에 섞지 않는다 —
    // '괜찮은 문자'를 맞히는 연습이 '이런 문자는 눌러도 된다'는 습관으로 남을 수 있어서(사용자 판단 2026-11-26). 사기 연습은 연습 탭 한 곳에서만.
    if (lessonQ.length) askLesson(n, resume); else { asked--; Q.classList.remove('on'); resume(); }
  };

  // ---- 완주 보상: 앱과 같은 키·규칙(web/src/lib/progress.ts)
  const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  window.__dsvFinish = (i, total, tour) => {
    // v30: 길에서 주운 별이 앱 별로 이어진다(별 2개마다 +1, 최대 +5) — 점프해서 별을 줍는 재미가 보상과 연결되게
    const sg = window.__game?.starsGot?.() || { got: 0, all: 0 }, bonus = Math.min(5, Math.floor(sg.got / 2)), gain = 2 + bonus;
    set('stars', (+get('stars', 0) || 0) + gain);
    set('done_step', (+get('done_step', 0) || 0) + 1);
    const t = ymd(); let d = get('daily', { date: t, tasks: {}, stamps: [] }); if (d.date !== t) d = { date: t, tasks: {}, stamps: d.stamps || [] };
    d.tasks.pet = true; d.stamps = d.stamps || [];
    if (!d.stamps.includes(t)) d.stamps.push(t);   // v30: 하나만 해도 도장(앱 progress.ts 와 같은 규칙)
    set('daily', d);
    document.getElementById('dsvDone')?.remove();
    const note = document.createElement('div'); note.id = 'dsvDone'; note.setAttribute('data-testid', 'dsv-done');
    const kinds = [...new Set(learned)];
    note.innerHTML = `🏮 꿈결 안심 마을 <b>별 +${gain}</b>${sg.got ? ` (길에서 별 ${sg.got}개 주움)` : ''} · 오늘의 ‘쉬어 가기’ 완료${asked ? `<br>문제 ${asked}개 중 <b>${right}개</b> 맞혔어요${kinds.length ? ` (${kinds.join(' · ')})` : ''}` : ''}`;
    const tbl = document.querySelector('#rtable'); (tbl?.parentElement || document.querySelector('#result'))?.append(note);
    say((tour ? '자동 산책 끝! ' : '완주했어요! ') + (sg.got ? `별 ${sg.got}개를 주웠어요. ` : '') + (asked ? `문제 ${asked}개 중 ${right}개 맞혔어요.` : ''));
    right = 0; asked = 0; learned.length = 0;
  };
}
