// 화면 안 보임 점검(2026-11-29, 엄마 폰 시연 뒤): 지금 화면의 버튼을 하나씩 눌러 보고
//  ① 버튼이 머리글·아래 메뉴·붙박이 칸에 가려지지 않았는지
//  ② 누른 결과(바뀐 곳)가 '보이는 칸'(머리글 아래 ~ 아래 메뉴 위) 안에 보이는지
// 를 잰다. 브라우저 개발자 도구나 자동 브라우저에서 이 파일 내용을 붙여 넣고 `await uxAudit()` 를 부른다.
// 결과: [{btn, issue, detail}] — issue: 'covered'(버튼이 가려짐) | 'offscreen'(결과가 화면 밖) | 'partial'(결과 일부만 보임)
// 주의: 실제로 누르므로 연습용(localhost) 기록에서만 돌릴 것. 지우기·초기화·삭제·전화 버튼은 누르지 않는다.
window.uxAudit = async function uxAudit({ max = 25, wait = 750, skip = /지우기|초기화|삭제|처음부터 다시|그만|끊기|신고|119|112|전화|친구 바꾸기|로그아웃/ } = {}) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const band = () => {
    const h = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const sticky = [...document.querySelectorAll("main *")].filter(e => { const s = getComputedStyle(e).position; return (s === "sticky" || s === "fixed") && e.getBoundingClientRect().height > 0; });
    let top = h;
    for (const s of sticky) { const r = s.getBoundingClientRect(); if (r.top <= h + 2 && r.bottom > top && r.height < innerHeight * 0.6) top = r.bottom; }
    const nav = document.querySelector("nav[aria-label='주 메뉴']")?.getBoundingClientRect().top ?? innerHeight;
    let bottom = nav;
    for (const s of sticky) { const r = s.getBoundingClientRect(); if (r.bottom >= nav - 2 && r.top < bottom && r.height < innerHeight * 0.5) bottom = r.top; }
    return { top, bottom };
  };
  const label = e => (e.getAttribute("aria-label") || e.innerText || e.getAttribute("data-testid") || e.tagName).replace(/\s+/g, " ").trim().slice(0, 24);
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== "hidden"; };
  const keyOf = e => label(e) + "|" + (e.getAttribute("data-id") || e.getAttribute("data-testid") || "");
  const start = location.pathname + location.search, out = [], done = new Set();
  for (let n = 0; n < max; n++) {
    if (location.pathname + location.search !== start) break;
    const btns = [...document.querySelectorAll("main button:not([disabled]), main a[href], main [role=button], main [role=tab]")]
      .filter(e => visible(e) && !skip.test(label(e)) && !done.has(keyOf(e))
        && (!e.getAttribute("href") || /^\/new(\/|$)/.test(e.getAttribute("href"))));   // 앱 밖(전화·문자·외부·/static 게임)으로 나가는 링크는 누르지 않음
    const b = btns[0]; if (!b) break;
    done.add(keyOf(b));
    // 사용자가 누르려면 버튼이 보이는 칸 한가운데에 있어야 한다 → 거기로 옮겨 놓고 잰다
    let { top, bottom } = band(), r = b.getBoundingClientRect();
    scrollBy({ top: (r.top + r.bottom) / 2 - (top + bottom) / 2, behavior: "auto" }); await sleep(120);
    ({ top, bottom } = band()); r = b.getBoundingClientRect();
    const cx = Math.min(Math.max((r.left + r.right) / 2, 1), innerWidth - 1), cy = (r.top + r.bottom) / 2;
    const hit = document.elementFromPoint(cx, cy);
    if (cy < top || cy > bottom || (hit && !b.contains(hit) && !hit.contains(b))) {
      out.push({ btn: label(b), issue: "covered", detail: `버튼 가운데 y=${cy | 0}, 보이는 칸 ${top | 0}~${bottom | 0}, 덮은 것=${hit ? label(hit) : "없음"}` });
      continue;
    }
    // 누르기 전 0.4초 동안 저절로 바뀌는 곳(깜빡임 등)은 빼고 본다
    const noise = new Set(); const mo0 = new MutationObserver(ms => ms.forEach(m => noise.add(m.target))); mo0.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); await sleep(400); mo0.disconnect();
    const changed = []; const mo = new MutationObserver(ms => ms.forEach(m => {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!t || noise.has(m.target)) return;
      if (m.type === "childList") m.addedNodes.forEach(a => changed.push(a.nodeType === 1 ? a : a.parentElement)); else changed.push(t);
    }));
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "src", "hidden", "aria-hidden", "open"], characterData: true });
    const before = location.pathname + location.search;
    b.click(); await sleep(wait); mo.disconnect();
    if (location.pathname + location.search !== before) {          // 다른 화면으로 갔으면 결과 = 새 화면(점검은 그 화면에서 따로)
      history.back(); await sleep(wait + 700); continue;
    }
    ({ top, bottom } = band());
    const rects = changed.filter(e => e && e.isConnected && !e.closest("header,nav[aria-label='주 메뉴']") && !b.contains(e) && visible(e)).map(e => [e, e.getBoundingClientRect()]);
    // 토스트(잠깐 뜨는 알림)·전체 화면 덮개는 화면에 고정이므로 보인다고 본다
    if (!rects.length) continue;
    const seen = rects.filter(([, q]) => q.bottom > top + 8 && q.top < bottom - 8);
    const bigOff = rects.filter(([, q]) => (q.bottom <= top + 8 || q.top >= bottom - 8) && q.width * q.height > 9000);
    if (!seen.length) { const ys = rects.map(([, q]) => q.top | 0); out.push({ btn: label(b), issue: "offscreen", detail: `바뀐 곳 모두 화면 밖 y=${Math.min(...ys)}~${Math.max(...ys)} 칸 ${top | 0}~${bottom | 0} 예:${label(rects[0][0])}` }); }
    else if (bigOff.length) { const f = bigOff.sort((a, c) => c[1].width * c[1].height - a[1].width * a[1].height)[0]; out.push({ btn: label(b), issue: "partial", detail: `큰 변화가 화면 밖 y=${f[1].top | 0} ${f[1].width | 0}x${f[1].height | 0} 칸 ${top | 0}~${bottom | 0} 예:${label(f[0])}` }); }
  }
  return out;
};
// 여러 화면 차례로: 앱 안 이동(React Router)으로 옮겨 다니고, 결과는 sessionStorage 'ux' 에 쌓는다(중간에 끊겨도 남게)
window.uxGo = async p => { history.pushState({}, "", "/new" + p); dispatchEvent(new PopStateEvent("popstate")); await new Promise(r => setTimeout(r, 1800)); };
window.uxRun = async paths => {
  const all = JSON.parse(sessionStorage.getItem("ux") || "{}");
  for (const p of paths) { await uxGo(p); scrollTo(0, 0); try { all[p] = await uxAudit(); } catch (e) { all[p] = [{ issue: "error", detail: String(e) }]; } sessionStorage.setItem("ux", JSON.stringify(all)); }
  return all;
};
