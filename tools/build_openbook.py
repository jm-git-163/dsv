"""오픈북 시험 준비: 강사님 자료 전체를 쪽 번호와 함께 글자로 뽑아 검색 자료(corpus.json)를 만든다.
실행: python tools/build_openbook.py  ->  portfolio/study/raw/*.txt , portfolio/study/corpus.json
자료 위치: 1·2주차·설계문서·zip = Downloads/padlet_xai_20261125 (패들렛 원본), 3·4주차 = Desktop/매치업 강의 (11/20 최신판), 별첨 = Desktop/매치업 강의
zip 은 새 빈 폴더(tmp/openbook_unz)에 풀어 글자 파일만 읽는다(실행하지 않음)."""
import json, pathlib, re, zipfile
import fitz                      # PyMuPDF
from pptx import Presentation
import openpyxl

ROOT = pathlib.Path(__file__).resolve().parents[1]
H = pathlib.Path.home()
PAD = H / "Downloads" / "padlet_xai_20261125"
DESK = H / "Desktop" / "매치업 강의"
OUT = ROOT / "portfolio" / "study"; RAW = OUT / "raw"; RAW.mkdir(parents=True, exist_ok=True)
UNZ = ROOT / "tmp" / "openbook_unz"

SOURCES = [  # (분류, 제목, 파일)
    ("1주차", "1주차 1차시 통합 아키텍처 설계", PAD / "1주차_1차시_통합아키텍처설계.pdf"),
    ("1주차", "1주차 2차시 컨테이너 AI 챗봇", PAD / "1주차_2차시_컨테이너AI챗봇.pdf"),
    ("1주차", "1주차 3차시 요구사항 분석·주제 선정", PAD / "1주차_3차시_요구사항분석_주제선정.pdf"),
    ("2주차", "2주차 1차시 DataOps·MLOps", PAD / "2주차_1차시_DataOps_MLOps.pdf"),
    ("2주차", "2주차 2차시 학습 데이터 파이프라인", PAD / "2주차_2차시_학습데이터파이프라인.pdf"),
    ("2주차", "2주차 3차시 하이브리드 검색·고급 RAG", PAD / "2주차_3차시_HybridSearch_고급RAG.pdf"),
    ("3주차", "3주차 1차시 데이터 엔지니어링 AI", DESK / "3주차_1차시_데이터엔지니어링_AI.pdf"),
    ("3주차", "3주차 2차시 NL2SQL", DESK / "3주차_2차시_NL2SQL.pdf"),
    ("3주차", "3주차 3차시 DB 자동 최적화", DESK / "3주차_3차시_DB자동최적화.pdf"),
    ("4주차", "4주차 1차시 모델 서빙 컨테이너", DESK / "4주차_1차시_모델서빙컨테이너.pdf"),
    ("4주차", "4주차 2차시 추론 배포·스케일링", DESK / "4주차_2차시_Inference배포_스케일링.pdf"),
    ("4주차", "4주차 3차시 멀티에이전트·스트리밍 UI", DESK / "4주차_3차시_멀티에이전트_스트리밍UI.pdf"),
    ("별첨", "별첨 LLM·RAG·파인튜닝·AI 에이전트 아키텍처 종합 해설", DESK / "별첨_LLM·RAG·파인튜닝·AI에이전트_아키텍처_종합해설.pdf"),
    ("별첨", "별첨 AI 에이전트 답변 품질 평가지표·방법론 TOP10", DESK / "별첨_AI에이전트_답변품질_평가지표·방법론_TOP10.pdf"),
    ("설계문서", "교수님 설계문서: RFC API 인터페이스 명세서", PAD / "CCD_RFC_API_인터페이스_명세서.pptx"),
    ("설계문서", "교수님 설계문서: RFC 디자인·AI 패턴 해설", PAD / "CCD_RFC_디자인_AI_패턴_해설.pptx"),
    ("설계문서", "교수님 설계문서: RFC 챗봇 설계 아키텍처", PAD / "CCD_RFC_챗봇_설계_아키텍처.pptx"),
    ("설계문서", "교수님 설계문서: SDD AI Native 설계", PAD / "Claude_Code_Desktop_SDD_AI_Native_설계.pptx"),
    ("설계문서", "교수님 설계문서: 요구사항 명세서(엑셀)", PAD / "Claude_Code_Desktop_요구사항명세서.xlsx"),
    ("자습", "과제 가이드(zip)", PAD / "과제가이드.zip"),
    ("자습", "프롬프트 자료(zip)", PAD / "prompt.zip"),
    ("자습", "adv-lab 실습(zip)", PAD / "adv-lab.zip"),
    ("2주차", "2주차 실습자료(zip)", PAD / "2주차_실습자료.zip"),
    # 2026-11-27 추가 자료(Desktop/매치업 강의): 5·6주차 강의안, RAG·LangGraph, 최종.zip(설계문서 11/20 최신판 + 새 문서 3개)
    ("5주차", "5주차 2차시 파인튜닝·RAG 고도화", DESK / "5주차_2차시_FineTuning_RAG고도화.pdf"),
    ("5주차", "5주차 3차시 ML 파이프라인 구성", DESK / "5주차_3차시_ML파이프라인_구성.pdf"),
    ("5주차", "5주차 4차시 ML 파이프라인 운영·거버넌스", DESK / "5주차_4차시_ML파이프라인_운영거버넌스.pdf"),
    ("6주차", "6주차 1차시 멀티에이전트 최종 아키텍처", DESK / "6주차_1차시_멀티에이전트_최종아키텍처.pdf"),
    ("6주차", "6주차 2차시 프로젝트 설계 진행", DESK / "6주차_2차시_프로젝트설계진행.pdf"),
    ("별첨", "RAG·LangGraph·Claude Code 완전정복", DESK / "RAG_LangGraph_ClaudeCode_완전정복.pdf"),
    ("설계문서", "교수님 설계문서(최종): RFC 강의 반영 생애주기 보강", UNZ / "final" / "CCD_RFC_강의반영_생애주기_보강.pptx"),
    ("설계문서", "교수님 설계문서(최종): Claude 보안 하네스 아키텍처", UNZ / "final" / "Claude_보안_하네스_아키텍처.pptx"),
    ("설계문서", "교수님 설계문서(최종): Claude 플랫폼 에이전트 아키텍처", UNZ / "final" / "Claude_플랫폼_에이전트_아키텍처.pptx"),
    ("내 자료", "내 계획서: 시니어 디지털 안심연습장 프로젝트 계획서", DESK / "시니어_디지털_안심연습장_프로젝트계획서.pptx"),
    ("내 자료", "내 발표: DSV 시니어 금융사기 대응 훈련 시뮬레이터", DESK / "DSV_시니어_금융사기대응_훈련시뮬레이터.pptx"),
]
# 최종.zip 의 11/20 최신판이 있으면 패들릿 판 대신 쓴다(같은 이름 5개)
_FINAL = UNZ / "final"
SOURCES = [(c, t, (_FINAL / f.name) if (c == "설계문서" and (_FINAL / f.name).exists()) else f) for c, t, f in SOURCES]
TEXT_EXT = {".md", ".txt", ".py", ".json", ".yaml", ".yml", ".sql", ".csv", ".ts", ".tsx", ".js", ".html", ".toml", ".ini", ".cfg", ".sh", ".dockerfile"}


def clean(t):
    return re.sub(r"[ \t]+", " ", re.sub(r"\n{3,}", "\n\n", t)).strip()


def pages_of(path):
    s = path.suffix.lower()
    if s == ".pdf":
        d = fitz.open(path)
        return [(f"{i + 1}쪽", clean(p.get_text())) for i, p in enumerate(d)]
    if s == ".pptx":
        out = []
        for i, sl in enumerate(Presentation(path).slides, 1):
            parts = []
            for sh in sl.shapes:
                if sh.has_text_frame:
                    parts.append(sh.text_frame.text)
                if getattr(sh, "has_table", False) and sh.has_table:
                    for row in sh.table.rows:
                        parts.append(" | ".join(c.text for c in row.cells))
            if sl.has_notes_slide:
                parts.append("[노트] " + sl.notes_slide.notes_text_frame.text)
            out.append((f"{i}번 슬라이드", clean("\n".join(parts))))
        return out
    if s == ".xlsx":
        out = []
        for ws in openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets:
            rows = [" | ".join("" if v is None else str(v) for v in r) for r in ws.iter_rows(values_only=True)]
            rows = [r for r in rows if r.strip(" |")]
            for k in range(0, len(rows), 25):
                out.append((f"시트 '{ws.title}' {k + 1}~{k + len(rows[k:k + 25])}행", clean("\n".join(rows[k:k + 25]))))
        return out
    if s == ".zip":
        dst = UNZ / path.stem; dst.mkdir(parents=True, exist_ok=True)
        out = []
        with zipfile.ZipFile(path) as z:
            for info in z.infolist():
                name = info.filename
                try:
                    name = name.encode("cp437").decode("cp949")   # 윈도우에서 만든 한글 파일 이름
                except Exception:
                    pass
                if info.is_dir() or ".." in name:
                    continue
                p = pathlib.PurePosixPath(name)
                if p.suffix.lower() in TEXT_EXT or p.name.lower() == "dockerfile":
                    raw = z.read(info)
                    for enc in ("utf-8-sig", "cp949"):
                        try:
                            txt = raw.decode(enc); break
                        except UnicodeDecodeError:
                            txt = None
                    if txt:
                        out.append((f"파일 {name}", clean(txt)[:300000]))
                elif p.suffix.lower() in {".pdf", ".pptx", ".docx", ".xlsx"}:
                    f = dst / p.name; f.write_bytes(z.read(info))
                    if p.suffix.lower() in {".pdf", ".pptx", ".xlsx"}:
                        out += [(f"{name} · {loc}", t) for loc, t in pages_of(f)]
                    else:
                        out.append((f"파일 {name}", "(docx — 글자 뽑기 안 함)"))
        return out
    return []


corpus = []
for cat, title, path in SOURCES:
    if not path.exists():
        print("없음:", path); continue
    pgs = pages_of(path)
    (RAW / f"{title.replace(':', '').replace('/', '·')}.txt").write_text(
        "\n\n".join(f"=== {title} · {loc} ===\n{t}" for loc, t in pgs), encoding="utf-8")
    for loc, t in pgs:
        if t:
            corpus.append({"cat": cat, "doc": title, "loc": loc, "text": t})
    print(f"{title}: {len(pgs)}개 단위, {sum(len(t) for _, t in pgs):,}자")
(OUT / "corpus.json").write_text(json.dumps(corpus, ensure_ascii=False), encoding="utf-8")
print("합계", len(corpus), "단위")
