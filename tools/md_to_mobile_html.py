"""발표 공부 자료(md 4개)를 휴대폰에서 보기 좋은 HTML 한 장으로 묶는다.
- 외부 라이브러리·인터넷 없이 열림(파일 하나). 큰 글씨, 글씨 크기 버튼, 문서 탭, 목차, 검색, 어두운 화면 자동.
- 표는 휴대폰에서 카드로: '말할 문장'은 크게, '쉬운 말'은 연한 상자, '강의 근거'는 작은 꼬리표.
사용: python tools/md_to_mobile_html.py  → portfolio/발표_공부자료_모바일.html
"""
from __future__ import annotations

import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = [
    ("쉬운판 대본", "portfolio/발표대본_20분_쉬운판.md"),
    ("전문가판 대본", "portfolio/발표대본_20분_전문가판.md"),
    ("이해 키트", "portfolio/발표자_이해키트.md"),
    ("Q&A 카드", "portfolio/발표_QA카드.md"),
]
OUT = ROOT / "portfolio" / "발표_공부자료_모바일.html"


def inline(s: str) -> str:
    s = html.escape(s, quote=False)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", s)
    s = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r"(?<![\"'>=])(https?://[^\s<)]+)", r'<a href="\1" target="_blank" rel="noopener">\1</a>', s)
    return s


def split_row(line: str) -> list[str]:
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    cells, cur, in_code = [], "", False
    for ch in line:
        if ch == "`":
            in_code = not in_code
        if ch == "|" and not in_code:
            cells.append(cur.strip()); cur = ""
        else:
            cur += ch
    cells.append(cur.strip())
    return cells


ROLE = {"말할 문장": "say", "말할 문장 (클릭)": "say", "쉬운 말": "easy", "강의 근거": "src"}


def table_html(rows: list[list[str]]) -> str:
    head, body = rows[0], rows[1:]
    roles = [ROLE.get(re.sub(r"\s+", " ", h).strip(), "") for h in head]
    script = "say" in roles
    out = [f'<div class="tbl{" script" if script else ""}"><table><thead><tr>'
           + "".join(f"<th>{inline(h)}</th>" for h in head) + "</tr></thead><tbody>"]
    for r in body:
        r = (r + [""] * len(head))[:len(head)]
        tds = []
        for h, c, role in zip(head, r, roles):
            if not c or c in ("—", "-"):
                cls = f' class="{role} empty"' if role else ' class="empty"'
            else:
                cls = f' class="{role}"' if role else ""
            tds.append(f'<td data-label="{html.escape(h)}"{cls}>{inline(c)}</td>')
        out.append("<tr>" + "".join(tds) + "</tr>")
    out.append("</tbody></table></div>")
    return "".join(out)


def md_to_html(md: str, prefix: str) -> tuple[str, list[tuple[int, str, str]]]:
    lines = md.splitlines()
    out, toc, i, n = [], [], 0, 0
    para: list[str] = []

    def flush():
        if para:
            out.append("<p>" + "<br>".join(inline(x) for x in para) + "</p>")
            para.clear()

    while i < len(lines):
        ln = lines[i]
        s = ln.strip()
        if s.startswith("```"):
            flush(); i += 1; buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i]); i += 1
            out.append("<pre><code>" + html.escape("\n".join(buf)) + "</code></pre>"); i += 1; continue
        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            flush(); lvl = len(m.group(1)); n += 1
            hid = f"{prefix}-h{n}"
            out.append(f'<h{lvl + 1} id="{hid}">{inline(m.group(2))}</h{lvl + 1}>')
            if lvl <= 3:
                toc.append((lvl, hid, re.sub(r"<[^>]+>", "", inline(m.group(2)))))
            i += 1; continue
        if s.startswith("|") and i + 1 < len(lines) and re.match(r"^\|?\s*:?-{2,}", lines[i + 1].strip()):
            flush(); rows = [split_row(s)]; i += 2
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i])); i += 1
            out.append(table_html(rows)); continue
        if re.match(r"^(-{3,}|\*{3,})$", s):
            flush(); out.append("<hr>"); i += 1; continue
        if s.startswith(">"):
            flush(); buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip()[1:].strip()); i += 1
            out.append("<blockquote>" + "<br>".join(inline(x) for x in buf) + "</blockquote>"); continue
        if re.match(r"^\s*([-*]|\d+\.)\s+", ln):
            flush(); ordered = bool(re.match(r"^\s*\d+\.", ln)); tag = "ol" if ordered else "ul"
            items = []
            while i < len(lines) and (re.match(r"^\s*([-*]|\d+\.)\s+", lines[i]) or (lines[i].startswith("   ") and lines[i].strip() and items)):
                if re.match(r"^\s*([-*]|\d+\.)\s+", lines[i]):
                    depth = (len(lines[i]) - len(lines[i].lstrip())) // 2
                    items.append([depth, re.sub(r"^\s*([-*]|\d+\.)\s+", "", lines[i])])
                else:
                    items[-1][1] += " " + lines[i].strip()
                i += 1
            out.append(f"<{tag}>" + "".join(f'<li class="d{min(d, 3)}">{inline(t)}</li>' for d, t in items) + f"</{tag}>"); continue
        if not s:
            flush(); i += 1; continue
        para.append(s); i += 1
    flush()
    return "\n".join(out), toc


CSS = """
:root{--bg:#fbf7f1;--card:#ffffff;--ink:#1b1d3a;--sub:#55597a;--line:#e7dfd4;--accent:#c62828;--easy:#eef6f3;--easy-ink:#174f42;--src:#f1eefc;--src-ink:#4b3aa8;--code:#f3efe8;--say:#1b1d3a;--fs:18px}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#15161f;--card:#1f2130;--ink:#eceaf4;--sub:#a9abc4;--line:#33364a;--accent:#ff8a80;--easy:#1c3a33;--easy-ink:#bfe8dc;--src:#2a2547;--src-ink:#cfc6ff;--code:#2a2c3c;--say:#ffffff}}
:root[data-theme="dark"]{--bg:#15161f;--card:#1f2130;--ink:#eceaf4;--sub:#a9abc4;--line:#33364a;--accent:#ff8a80;--easy:#1c3a33;--easy-ink:#bfe8dc;--src:#2a2547;--src-ink:#cfc6ff;--code:#2a2c3c;--say:#ffffff}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:400 var(--fs)/1.7 "Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
header{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 16px 8px}
.top{display:flex;gap:8px;align-items:center}
.top h1{font-size:1rem;margin:0;flex:1;font-weight:800}
.btn{min-width:44px;min-height:44px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;font:700 .95rem system-ui;padding:0 10px}
.tabs{display:flex;gap:6px;overflow-x:auto;margin-top:8px;scrollbar-width:none}
.tabs button{flex:none;min-height:40px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 14px;font:700 .9rem system-ui}
.tabs button[aria-selected="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.search{margin-top:8px;width:100%;min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 12px;font-size:1rem}
main{max-width:860px;margin:0 auto;padding:8px 16px 80px}
section.doc{display:none}section.doc.on{display:block}
details.toc{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:12px 0}
details.toc summary{font-weight:800;cursor:pointer;min-height:32px}
details.toc a{display:block;padding:6px 0;color:var(--ink);text-decoration:none;border-bottom:1px dashed var(--line);font-size:.92em}
details.toc a.l3{padding-left:14px;color:var(--sub)}
h2{font-size:1.35em;margin:1.2em 0 .5em}h3{font-size:1.15em;margin:1.4em 0 .5em;padding-top:.4em;border-top:2px solid var(--line)}h4,h5{font-size:1.02em;margin:1em 0 .4em}
p{margin:.6em 0}code{background:var(--code);padding:.05em .35em;border-radius:6px;font-size:.85em}
pre{background:var(--code);padding:12px;border-radius:12px;overflow-x:auto;font-size:.85em}
blockquote{margin:.8em 0;padding:8px 12px;border-left:4px solid var(--accent);background:var(--card);border-radius:0 10px 10px 0;color:var(--sub)}
hr{border:0;border-top:1px solid var(--line);margin:1.4em 0}
ul,ol{padding-left:1.3em}li{margin:.25em 0}li.d1{margin-left:1em}li.d2{margin-left:2em}
a{color:var(--src-ink)}
.tbl{margin:12px 0;overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:.92em}
th,td{border:1px solid var(--line);padding:8px;vertical-align:top;text-align:left}
th{background:var(--card)}
mark{background:#ffe066;color:#1b1d3a;border-radius:3px}
@media (max-width:720px){
 .tbl{overflow:visible}
 .tbl table,.tbl tbody,.tbl tr,.tbl td{display:block;width:100%}
 .tbl thead{display:none}
 .tbl tr{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:0 0 12px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
 .tbl td{border:0;padding:4px 0}
 .tbl td::before{content:attr(data-label);display:block;font-size:.72em;font-weight:800;color:var(--sub);letter-spacing:.02em}
 .tbl td.empty{display:none}
 .tbl.script td.say{font-size:1.08em;font-weight:700;color:var(--say);line-height:1.65}
 .tbl.script td.say::before{color:var(--accent)}
 .tbl.script td.easy{background:var(--easy);color:var(--easy-ink);border-radius:12px;padding:8px 10px;margin-top:8px;font-size:.92em}
 .tbl.script td.src{display:inline-block;width:auto;background:var(--src);color:var(--src-ink);border-radius:999px;padding:3px 12px;margin-top:8px;font-size:.78em}
 .tbl.script td.src::before{display:none}
}
.hidden{display:none!important}
#count{font-size:.85em;color:var(--sub);margin-top:4px;min-height:1.2em}
"""

JS = """
(function(){
  var root=document.documentElement;
  var q=document.getElementById('q'), count=document.getElementById('count');
  function get(k,d){try{var v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}}
  function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  var fs=parseInt(get('fs','18'),10)||18; root.style.setProperty('--fs',fs+'px');
  document.getElementById('minus').onclick=function(){fs=Math.max(14,fs-2);root.style.setProperty('--fs',fs+'px');set('fs',fs)};
  document.getElementById('plus').onclick=function(){fs=Math.min(28,fs+2);root.style.setProperty('--fs',fs+'px');set('fs',fs)};
  var th=get('theme',''); if(th) root.setAttribute('data-theme',th);
  document.getElementById('theme').onclick=function(){var cur=root.getAttribute('data-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');var nx=cur==='dark'?'light':'dark';root.setAttribute('data-theme',nx);set('theme',nx)};
  var tabs=[].slice.call(document.querySelectorAll('.tabs button')), docs=[].slice.call(document.querySelectorAll('section.doc'));
  function show(i){tabs.forEach(function(b,j){b.setAttribute('aria-selected',j===i?'true':'false')});docs.forEach(function(d,j){d.classList.toggle('on',j===i)});set('tab',i);window.scrollTo(0,0);run()}
  tabs.forEach(function(b,i){b.onclick=function(){show(i)}});
  show(Math.min(docs.length-1,parseInt(get('tab','0'),10)||0));
  function clearMarks(el){[].slice.call(el.querySelectorAll('mark')).forEach(function(m){m.replaceWith(document.createTextNode(m.textContent))});el.normalize()}
  function run(){
    var doc=document.querySelector('section.doc.on'); if(!doc) return; var t=(q.value||'').trim();
    clearMarks(doc);
    var blocks=[].slice.call(doc.querySelectorAll('.body > p, .body > ul, .body > ol, .body > blockquote, .body > pre, .body tr'));
    blocks.forEach(function(b){b.classList.remove('hidden')});
    if(!t){count.textContent='';return}
    var n=0;
    blocks.forEach(function(b){ if(b.closest('thead')) return; var hit=b.textContent.indexOf(t)>=0; b.classList.toggle('hidden',!hit); if(hit){n++;mark(b,t)} });
    count.textContent=n?('찾은 곳 '+n+'개'):'찾은 곳이 없어요';
  }
  function mark(el,t){var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null),nodes=[],x;while(x=w.nextNode())nodes.push(x);
    nodes.forEach(function(nd){var i=nd.nodeValue.indexOf(t);if(i<0)return;var r=document.createRange();r.setStart(nd,i);r.setEnd(nd,i+t.length);var m=document.createElement('mark');r.surroundContents(m)})}
  var timer; q.oninput=function(){clearTimeout(timer);timer=setTimeout(run,200)};
})();
"""


def build() -> pathlib.Path:
    tabs, secs = [], []
    for k, (name, rel) in enumerate(DOCS):
        body, toc = md_to_html((ROOT / rel).read_text(encoding="utf-8"), f"d{k}")
        toc_html = "".join(f'<a class="l{lvl}" href="#{hid}">{html.escape(text)}</a>' for lvl, hid, text in toc if lvl >= 2)
        tabs.append(f'<button type="button" aria-selected="false">{html.escape(name)}</button>')
        secs.append(f'<section class="doc" aria-label="{html.escape(name)}"><details class="toc"><summary>목차 · {html.escape(name)}</summary>{toc_html}</details>'
                    f'<div class="body">{body}</div></section>')
    page = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>발표 공부 자료</title><style>{CSS}</style></head><body>
<header><div class="top"><h1>꿈결 안심 마을 · 발표 공부 자료</h1>
<button class="btn" id="minus" type="button" aria-label="글씨 작게">가-</button><button class="btn" id="plus" type="button" aria-label="글씨 크게">가+</button>
<button class="btn" id="theme" type="button" aria-label="밝게/어둡게">◐</button></div>
<nav class="tabs" role="tablist">{''.join(tabs)}</nav>
<input id="q" class="search" type="search" placeholder="찾기 (예: RRF, 비례성, 4.6배)" aria-label="찾기"><div id="count"></div></header>
<main>{''.join(secs)}</main><script>{JS}</script></body></html>"""
    OUT.write_text(page, encoding="utf-8")
    return OUT


if __name__ == "__main__":
    p = build()
    print(p, round(p.stat().st_size / 1024), "KB")
