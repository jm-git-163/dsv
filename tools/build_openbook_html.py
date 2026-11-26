"""오픈북 검색 페이지: portfolio/study/오픈북_검색.html (인터넷 없이 열리는 파일 하나).
- 검색: 쉬운 말 노트(portfolio/study/[0-9][0-9]_*.md — 00~11) 결과를 먼저, 그 아래 강사님 자료 원문(corpus.json) — 몇 주차 몇 쪽인지 표시
- 노트 탭: 쉬운 말 노트 전체(목차 포함)
실행: python tools/build_openbook.py 다음에  python tools/build_openbook_html.py"""
import json, pathlib, re, html
import markdown

ROOT = pathlib.Path(__file__).resolve().parents[1]
ST = ROOT / "portfolio" / "study"
corpus = json.loads((ST / "corpus.json").read_text(encoding="utf-8"))
# 노트마다 흩어진 '예상 문제'·'퀴즈' 절을 한 파일로 모은다(시험 직전 훑어보기용)
qa = ["# 00 오픈북 예상 문제 모음\n\n각 노트의 '예상 문제'·'퀴즈' 절을 모은 것이에요. 답 옆의 쪽 번호로 원문을 확인하세요.\n"]
for p in [q for q in sorted(ST.glob("[0-9][0-9]_*.md")) if not q.name.startswith("00_")]:  # 01~ 노트(10·11 포함)
    md = p.read_text(encoding="utf-8")
    for m in re.finditer(r"(?ms)^(#{2,4}) ([^\n]*(?:예상 문제|퀴즈)[^\n]*)\n(.*?)(?=^#{2,4} |\Z)", md):
        lec = ""
        for h in re.finditer(r"(?m)^## (.+)$", md[:m.start()]):
            lec = h.group(1).strip()
        qa.append(f"## {p.stem} · {lec} › {m.group(2).strip()}\n\n{m.group(3).strip()}\n")
(ST / "00_예상문제_모음.md").write_text("\n".join(qa), encoding="utf-8")
notes = []
for p in sorted(ST.glob("[0-9][0-9]_*.md")):
    md = p.read_text(encoding="utf-8")
    # '## ' 단위로 잘라 검색 단위로 쓴다
    parts = re.split(r"(?m)^(?=#{2,4} )", md)
    lecture = ""
    for k, part in enumerate(parts):
        if not part.strip():
            continue
        first = part.splitlines()[0]
        if first.startswith("## "):
            lecture = first.lstrip("# ").strip()
        sub = first.lstrip("# ").strip()
        head = sub if first.startswith("## ") or not lecture else f"{lecture} › {sub}"
        notes.append({"cat": "쉬운 말 노트", "doc": p.stem, "loc": head, "text": part.strip(), "id": f"n-{p.stem}-{k}"})
notes_html = ""
toc = []
for p in sorted(ST.glob("[0-9][0-9]_*.md")):
    body = markdown.markdown(p.read_text(encoding="utf-8"), extensions=["tables", "fenced_code", "toc"])
    toc.append(f'<a href="#doc-{html.escape(p.stem)}">{html.escape(p.stem)}</a>')
    notes_html += f'<section class="note" id="doc-{html.escape(p.stem)}">{body}</section>'

DATA = json.dumps({"notes": notes, "raw": corpus}, ensure_ascii=False).replace("</", "<\\/")
PAGE = r"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>오픈북 검색</title>
<style>
:root{--bg:#faf8f4;--card:#fff;--ink:#1d1f33;--sub:#5b6074;--line:#e5e1d8;--accent:#c2410c;--mark:#fde68a;--chip:#f1ede4}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#15161f;--card:#1f2130;--ink:#ecebf2;--sub:#a5a8bb;--line:#33364a;--accent:#fb923c;--mark:#854d0e;--chip:#2a2d40}}
:root[data-theme="dark"]{--bg:#15161f;--card:#1f2130;--ink:#ecebf2;--sub:#a5a8bb;--line:#33364a;--accent:#fb923c;--mark:#854d0e;--chip:#2a2d40}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 "Pretendard","Malgun Gothic",system-ui,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;z-index:5}
.wrap{max-width:980px;margin:0 auto}h1{font-size:20px;margin:0 0 8px}
#q{width:100%;font-size:20px;padding:12px 14px;border:2px solid var(--accent);border-radius:12px;background:var(--card);color:var(--ink)}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center}
.chip{border:1px solid var(--line);background:var(--chip);color:var(--ink);border-radius:999px;padding:4px 12px;font-size:14px;cursor:pointer}
.chip[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
.tabs{display:flex;gap:6px;margin-left:auto}.small{font-size:13px;color:var(--sub)}
main{padding:12px 16px 80px}.res{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:10px 0}
.res h3{margin:0 0 4px;font-size:16px}.res .where{font-size:13px;color:var(--accent);font-weight:700}
.res .snip{white-space:pre-wrap;word-break:break-word;font-size:15px}.res.note{border-left:5px solid var(--accent)}
mark{background:var(--mark);color:inherit;padding:0 2px;border-radius:3px}button.more{margin-top:6px}
.note table{border-collapse:collapse;width:100%;font-size:15px;display:block;overflow-x:auto}.note td,.note th{border:1px solid var(--line);padding:4px 8px;vertical-align:top}
.note{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 18px;margin:14px 0}.note h1{font-size:22px}.note h2{font-size:19px;border-top:1px solid var(--line);padding-top:12px}
#toc a{margin-right:10px;color:var(--accent)}code,pre{white-space:pre-wrap;word-break:break-word;font-size:14px}
</style></head><body>
<header><div class="wrap"><h1>오픈북 검색 — AI Native 클라우드 앱개발 과정</h1>
<input id="q" type="search" placeholder="낱말을 입력하세요 (예: RRF, 회로 차단기, NL2SQL 보안, HPA)" autofocus>
<div class="row" id="cats"></div>
<div class="row"><span class="small" id="count"></span><div class="tabs"><button class="chip" id="tSearch" aria-pressed="true">검색</button><button class="chip" id="tNotes" aria-pressed="false">쉬운 말 노트 전체</button></div></div></div></header>
<main><div class="wrap"><div id="results"></div><div id="notes" hidden><div id="toc">__TOC__</div>__NOTES__</div></div></main>
<script id="data" type="application/json">__DATA__</script>
<script>
const D=JSON.parse(document.getElementById('data').textContent);const ALL=[...D.notes.map(x=>({...x,kind:'note'})),...D.raw.map(x=>({...x,kind:'raw'}))];
const CATS=['전체','쉬운 말 노트',...[...new Set(D.raw.map(x=>x.cat))]];let cat='전체';
const cats=document.getElementById('cats');CATS.forEach(c=>{const b=document.createElement('button');b.className='chip';b.textContent=c;b.setAttribute('aria-pressed',c===cat);b.onclick=()=>{cat=c;[...cats.children].forEach(x=>x.setAttribute('aria-pressed',x.textContent===c));run()};cats.appendChild(b)});
const norm=s=>s.toLowerCase();const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function hl(t,terms){let h=esc(t);terms.forEach(w=>{if(!w)return;const re=new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');h=h.replace(re,m=>'<mark>'+m+'</mark>')});return h}
function snip(t,terms,n){const l=norm(t);let i=Math.max(0,...terms.map(w=>l.indexOf(w)).filter(x=>x>=0).slice(0,1));const s=Math.max(0,i-n),e=Math.min(t.length,i+n*2);return (s?'… ':'')+t.slice(s,e)+(e<t.length?' …':'')}
function run(){const q=document.getElementById('q').value.trim();const terms=norm(q).split(/\s+/).filter(Boolean);const out=document.getElementById('results');
 if(!terms.length){out.innerHTML='<p class="small">검색어를 넣으면 쉬운 말 노트가 먼저, 그 아래 강사님 자료 원문(몇 주차 몇 쪽)이 나와요. 띄어 쓴 낱말은 모두 들어 있는 곳만 찾아요.</p>';document.getElementById('count').textContent='';return}
 const res=terms.map(w=>/^[a-z0-9 ._-]+$/.test(w)?new RegExp('(^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z])','g'):null);
 const W={'쉬운 말 노트':5,'1주차':3,'2주차':3,'3주차':3,'4주차':3,'별첨':2.5,'설계문서':2,'자습':1};
 let hits=ALL.filter(x=>(cat==='전체'||x.cat===cat)).map(x=>{const l=norm(x.text+' '+x.loc+' '+x.doc);let n=0;for(let i=0;i<terms.length;i++){const c=res[i]?(l.match(res[i])||[]).length:l.split(terms[i]).length-1;if(!c)return null;n+=c}
   const sc=(W[x.cat]||1)*(1+Math.log(1+n))/Math.max(1,Math.log10(x.text.length+10))+(x.kind==='note'?100:0)+(norm(x.loc).includes(terms[0])?1:0);return{x,sc}}).filter(Boolean).sort((a,b)=>b.sc-a.sc).slice(0,80);
 document.getElementById('count').textContent=hits.length+'곳 찾음'+(hits.length===80?' (위 80곳만)':'');
 out.innerHTML=hits.map(({x},k)=>`<div class="res ${x.kind}"><div class="where">${esc(x.kind==='note'?'쉬운 말 노트 · '+x.doc:x.cat+' · '+x.doc)} · ${esc(x.loc)}</div><div class="snip" id="s${k}">${hl(snip(x.text,terms,x.kind==='note'?260:160),terms)}</div><button class="chip more" data-k="${k}">전체 보기</button></div>`).join('')||'<p>찾는 낱말이 없어요. 더 짧게(예: "차단기"), 영어/한글을 바꿔(예: "circuit") 넣어 보세요.</p>';
 out.querySelectorAll('button.more').forEach(b=>b.onclick=()=>{const {x}=hits[b.dataset.k];document.getElementById('s'+b.dataset.k).innerHTML=hl(x.text,terms);b.remove()})}
let tm;document.getElementById('q').addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(run,150)});
const tS=document.getElementById('tSearch'),tN=document.getElementById('tNotes');tS.onclick=()=>{tS.setAttribute('aria-pressed',true);tN.setAttribute('aria-pressed',false);results.hidden=false;notes.hidden=true};tN.onclick=()=>{tN.setAttribute('aria-pressed',true);tS.setAttribute('aria-pressed',false);results.hidden=true;notes.hidden=false};
run();
</script></body></html>"""
page = PAGE.replace("__DATA__", DATA).replace("__NOTES__", notes_html).replace("__TOC__", " ".join(toc) or "(노트 준비 중)")
(ST / "오픈북_검색.html").write_text(page, encoding="utf-8")
print("ok", ST / "오픈북_검색.html", f"{len(page) / 1e6:.1f} MB", "노트 단위", len(notes), "원문 단위", len(corpus))
