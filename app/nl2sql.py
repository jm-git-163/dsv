"""NL2SQL tool (L3 guard: SELECT only, allowlisted tables, LIMIT, read-only connection).

Used by (1) the director agent as a tool before each scene and (2) the operator analytics page.
- mode="baseline": exact-keyword templates only (Before)
- mode="linked":   schema linking with synonyms + few-shot LLM fallback (After)
"""
from __future__ import annotations

import re
import sqlite3

from app import db, llm

TABLES = {"sessions", "plays"}
SCHEMA_DOC = ("sessions(session_id, user_alias, scene, started_at, ended_at, result['pass'|'fail'], duration_s, "
              "difficulty, clicked_link, hint_mode); plays(id, session_id, user_alias, scene, tactic, turn, "
              "choice_label['safe'|'risky'|'neutral'], success, created_at)")
FORBIDDEN = re.compile(r"\b(insert|update|delete|drop|alter|create|attach|detach|pragma|replace|vacuum)\b", re.I)


class UnsafeSQL(ValueError):
    pass


def validate(sql: str) -> str:
    s = sql.strip().rstrip(";")
    if ";" in s:
        raise UnsafeSQL("multiple statements")
    if not re.match(r"^\s*(select|with)\b", s, re.I):
        raise UnsafeSQL("only SELECT is allowed")
    if FORBIDDEN.search(s):
        raise UnsafeSQL("forbidden keyword")
    if re.search(r"sqlite_|pragma|attach|load_extension", s, re.I):          # 시스템 표·확장은 어디에 있든 거부
        raise UnsafeSQL("system table not allowed")
    used = set(re.findall(r"\b(?:from|join)\s+([a-z_]+)", s, re.I))
    # 'FROM a, b' 처럼 쉼표로 이은 표도 검사(v28: 'FROM sessions, sqlite_master' 가 통과하던 것)
    for m in re.finditer(r"\bfrom\s+([a-z_]+(?:\s+(?:as\s+)?[a-z_]+)?(?:\s*,\s*[a-z_]+(?:\s+(?:as\s+)?[a-z_]+)?)*)", s, re.I):
        used |= {part.strip().split()[0] for part in m.group(1).split(",") if part.strip()}
    if not used or not used <= TABLES:
        raise UnsafeSQL(f"table not allowed: {used - TABLES or used}")
    # 결과 개수 상한 100: 'LIMIT n', 'LIMIT off, n'(SQLite), 'LIMIT n OFFSET m' 모두 LIMIT 100 이하로
    if re.search(r"\blimit\s+\d+\s*,", s, re.I):
        s = re.sub(r"\blimit\s+\d+\s*,\s*\d+", "LIMIT 100", s, flags=re.I)
    lim = re.findall(r"\blimit\s+(\d+)", s, re.I)
    if not lim:
        s += " LIMIT 100"
    elif any(int(x) > 100 for x in lim):
        s = re.sub(r"\blimit\s+\d+", "LIMIT 100", s, flags=re.I)
    return s


# --- schema linking: words people use -> columns/values ---------------------------------------
SYN = {
    "tactic": ["수법", "유형", "사기 종류", "사칭"],
    "risky": ["속은", "속았", "속아", "넘어간", "당한", "실패한 선택", "위험한 선택"],
    "duration": ["소요 시간", "걸린 시간", "완료 시간", "시간"],
    "success": ["간파율", "성공률", "막은 비율", "정답률"],
    "link": ["링크", "스미싱", "문자 링크"],
    "recent": ["최근", "직전", "마지막"],
    "count": ["몇 번", "횟수", "몇 회", "몇 명"],
    "scene": ["장면별", "장면마다", "과업별"],
}


def _has(q: str, key: str, linked: bool) -> bool:
    words = SYN[key] if linked else SYN[key][:1]
    return any(w in q for w in words)


def _alias(q: str) -> str | None:
    m = re.search(r"([A-Za-z0-9가-힣_]+)\s*(?:님|사용자)", q)
    return m.group(1) if m else None


def template_sql(q: str, linked: bool) -> str | None:
    n = re.search(r"(\d+)\s*(?:회|번|개)", q)
    n = int(n.group(1)) if n else 3
    alias = _alias(q)
    if alias and _has(q, "scene", linked) and _has(q, "count", linked):
        return (f"SELECT tactic, COUNT(DISTINCT session_id) AS n FROM plays WHERE user_alias='{alias}' "
                f"AND scene='scam' GROUP BY tactic LIMIT 10")
    if _has(q, "recent", linked) and alias:
        return (f"SELECT result, difficulty, clicked_link, duration_s FROM sessions WHERE user_alias='{alias}' "
                f"AND result IS NOT NULL ORDER BY started_at DESC LIMIT {n}")
    if _has(q, "tactic", linked) and _has(q, "risky", linked):
        return ("SELECT tactic, COUNT(*) AS risky_count FROM plays WHERE choice_label='risky' "
                "GROUP BY tactic ORDER BY risky_count DESC LIMIT 5")
    if _has(q, "success", linked) and _has(q, "tactic", linked):
        return ("SELECT tactic, ROUND(AVG(success)*100,1) AS success_pct FROM plays "
                "GROUP BY tactic ORDER BY success_pct ASC LIMIT 10")
    if _has(q, "duration", linked):
        return ("SELECT scene, ROUND(AVG(duration_s),1) AS avg_s, COUNT(*) AS n FROM sessions "
                "WHERE duration_s IS NOT NULL GROUP BY scene LIMIT 10")
    if _has(q, "link", linked):
        return "SELECT COUNT(*) AS link_clicks FROM sessions WHERE clicked_link=1 LIMIT 1"
    if _has(q, "success", linked):
        return "SELECT ROUND(AVG(result='pass')*100,1) AS pass_pct, COUNT(*) AS n FROM sessions WHERE result IS NOT NULL LIMIT 1"
    if _has(q, "count", linked):
        return "SELECT COUNT(DISTINCT user_alias) AS users, COUNT(*) AS sessions FROM sessions LIMIT 1"
    return None


FEWSHOT = """질문: 최근 3회 결과 → SELECT result, difficulty FROM sessions WHERE user_alias='엄마' AND result IS NOT NULL ORDER BY started_at DESC LIMIT 3
질문: 가장 많이 속은 수법 → SELECT tactic, COUNT(*) AS risky_count FROM plays WHERE choice_label='risky' GROUP BY tactic ORDER BY risky_count DESC LIMIT 5"""


# --- 질의 카탈로그 RAG(교수님 화이트보드 설계, 2026-11-27) ------------------------------------
# RAG 문서 하나 = 제목·의도·설명·쿼리·키워드·파라미터(data/sql_catalog.json). 질문과 가까운 문서를
# 단어 BM25 + 글자 2-gram BM25 → RRF(k=60)로 찾고, 위 3개를 LLM few-shot 예시로 넣는다(고정 예시 FEWSHOT 대신).
# LLM 이 없을 때(모의 모드)는 1등 문서의 쿼리에 파라미터만 채워 쓴다. 정해 둔 규칙(template_sql)이 항상 먼저.
import json as _json
import pathlib as _pl

from app.rag import BM25, _bigrams
from app.rag import _words as _raw_words

_JOSA = re.compile(r"(은|는|이|가|을|를|에|에서|의|도|요|야|이야|예요|해요|했어|했나|나요|어요)$")


def _words(t: str) -> list[str]:
    """단어 + 조사·어미를 뗀 줄기를 함께 넣는다('연습왕은' → 연습왕은·연습왕). 질의 재작성의 가장 싼 형태."""
    out = []
    for w in _raw_words(t):
        out.append(w)
        stem = _JOSA.sub("", w)
        if stem and stem != w and len(stem) >= 2:
            out.append(stem)
    return out

CATALOG_PATH = _pl.Path(__file__).resolve().parent.parent / "data" / "sql_catalog.json"
_CAT: dict = {}


def catalog() -> dict:
    if not _CAT:
        items = _json.loads(CATALOG_PATH.read_text(encoding="utf-8"))["items"]
        texts = [" ".join([i["title"], i["intent"], i["desc"], " ".join(i["keywords"])]) for i in items]
        _CAT.update(items=items, w=BM25([_words(t) for t in texts]), c=BM25([_bigrams(t) for t in texts]))
    return _CAT


def retrieve(question: str, k: int = 3) -> list[tuple[dict, float]]:
    """하이브리드 검색: 단어·글자 조각 두 BM25 순위를 RRF 로 합친다. 겹치는 말이 없으면 빈 목록(엉뚱한 예시를 주지 않음)."""
    c = catalog()
    w, g = c["w"].scores(_words(question)), c["c"].scores(_bigrams(question))
    if max(w, default=0) <= 0 and max(g, default=0) <= 0.5:
        return []
    def rank(xs):
        return {i: r for r, i in enumerate(sorted(range(len(xs)), key=lambda i: -xs[i]), 1)}
    rw, rg = rank(w), rank(g)
    fused = sorted(((1 / (60 + rw[i]) + 1 / (60 + rg[i]), i) for i in range(len(w))), reverse=True)
    return [(c["items"][i], round(sc, 5)) for sc, i in fused[:k]]


def _fill(item: dict, question: str) -> str | None:
    """카탈로그 쿼리의 :alias·:n 을 질문에서 채운다. 필요한 이름이 없으면 None(추측하지 않음)."""
    sql = item["sql"]
    if "alias" in item["params"]:
        a = _alias(question)
        if not a:
            return None
        sql = sql.replace(":alias", "'" + a.replace("'", "") + "'")   # _alias 는 글자·숫자·밑줄만 잡는다
    m = re.search(r"(\d+)\s*(?:회|번|개)", question)
    return sql.replace(":n", str(min(int(m.group(1)), 100) if m else 3))


def fewshot_text(question: str) -> tuple[str, list[str]]:
    hits = retrieve(question, 3)
    ex = lambda i: i["sql"].replace(":alias", "'엄마'").replace(":n", "3")
    return "\n".join(f"질문 유형: {i['title']} ({i['intent']}) → {ex(i)}" for i, _ in hits), [i["id"] for i, _ in hits]


# ------------------------------------------------------------------ 자기교정 루프(2주 2차시 p.11 D4.4 · 3주 2차시 p.11·12)
# 생성 스키마 {sql, tables, assumptions, clarification_needed} → 검증(validate + EXPLAIN) → 실패면
# '원래 질문 + 실패한 SQL + 구체적 오류'를 붙여 다시(최대 3회). 정보가 질문에 없으면(clarification) 재시도하지 않는다(무효 재시도).
# 같은 오류가 두 번 나오면 바로 멈춘다. 그래도 안 되면 카탈로그 1위 쿼리로 대체(사람 검토 대신 결정적 대체).
MAX_TRIES = 3
RETRY_LOG: list[dict] = []            # 최근 시도 기록(메모리, 200개) — evals/run_eval.py 가 효과표로 집계
GEN_SCHEMA = ('JSON 한 개만 출력: {"sql": "SELECT 한 문장 또는 null", "tables": ["쓴 표"], "assumptions": ["가정"], '
              '"clarification_needed": "질문에 꼭 필요한 정보가 없으면 되물을 문장, 아니면 null"}')


class NeedClarification(Exception):
    pass


def _parse_gen(text: str) -> dict:
    import json as _j
    m = re.search(r"\{.*\}", text or "", re.S)
    if m:
        try:
            d = _j.loads(m.group(0))
            if isinstance(d, dict):
                return {"sql": d.get("sql"), "tables": d.get("tables") or [], "assumptions": d.get("assumptions") or [],
                        "clarification_needed": d.get("clarification_needed")}
        except ValueError:
            pass
    t = (text or "").strip().strip("`").removeprefix("sql").strip()
    if re.match(r"(?is)^\s*select\b", t):            # 형식을 안 지키고 SQL 만 준 경우도 받아서 검증
        return {"sql": t, "tables": [], "assumptions": ["형식 미준수(SQL만 출력)"], "clarification_needed": None}
    return {"sql": None, "tables": [], "assumptions": [], "clarification_needed": None, "format_error": True}


def check_sql(sql: str | None) -> dict | None:
    """검증 실패면 구조화 오류(error_code·errorCategory·isRetryable·message·context), 통과면 None.
    실행 전에 EXPLAIN QUERY PLAN 으로 없는 표·열을 잡는다(읽기전용 연결)."""
    if not sql:
        return {"error_code": "FORMAT", "errorCategory": "validation", "isRetryable": True,
                "message": "JSON 형식이 아니거나 sql 이 비었음", "context": {}}
    try:
        safe = validate(sql)
    except UnsafeSQL as e:
        m = str(e)
        code = "TABLE_NOT_ALLOWED" if m.startswith("table not allowed") else "UNSAFE_SQL"
        hint = f" 쓸 수 있는 표: {', '.join(sorted(TABLES))}" if code == "TABLE_NOT_ALLOWED" else " SELECT 한 문장만, 수정·삭제 금지"
        return {"error_code": code, "errorCategory": "validation", "isRetryable": True, "message": m + " —" + hint, "context": {}}
    try:
        con = db.ro()
    except sqlite3.Error as e:
        return {"error_code": "ACCESS", "errorCategory": "access_failure", "isRetryable": False, "message": type(e).__name__, "context": {}}
    try:
        con.execute("EXPLAIN QUERY PLAN " + safe)
    except sqlite3.Error as e:
        msg = str(e)
        code = "COLUMN_NOT_FOUND" if "no such column" in msg else "TABLE_NOT_FOUND" if "no such table" in msg else "SQL_ERROR"
        ctx = {"column": msg.split(":")[-1].strip()} if code == "COLUMN_NOT_FOUND" else {}
        return {"error_code": code, "errorCategory": "validation", "isRetryable": True, "message": msg, "context": ctx}
    finally:
        con.close()
    return None


def generate(question: str, chat=None, shots: str | None = None) -> dict:
    """LLM 생성 + 자기교정. 반환: {status: ok|clarification_needed|failed, sql, tables, assumptions, attempts, log}."""
    chat = chat or llm.chat
    shots = fewshot_text(question)[0] if shots is None else shots
    system = f"SQLite 스키마: {SCHEMA_DOC}\n비슷한 질문 예시:\n{shots}\n{GEN_SCHEMA}"
    prev, log = None, []
    for attempt in range(1, MAX_TRIES + 1):
        user = question if prev is None else (
            f"원래 질문: {question}\n실패한 SQL: {prev['sql']}\n오류: {prev['error']['error_code']} — {prev['error']['message']}\n"
            "이 오류를 고쳐 같은 JSON 형식으로 다시 출력.")
        text, src = chat(system, user, "")
        if not text:                                   # LLM 을 못 씀(키 없음·장애) → 루프 밖에서 카탈로그로
            log.append({"attempt": attempt, "outcome": "llm_unavailable"})
            break
        out = _parse_gen(text)
        if out.get("clarification_needed") and not out.get("sql"):
            log.append({"attempt": attempt, "outcome": "clarification", "valid_retry": False,
                        "detected_pattern": "정보가 질문에 없음 → 재시도 무효"})
            res = dict(out, status="clarification_needed", attempts=attempt, log=log)
            _remember(question, res); return res
        err = check_sql(out.get("sql"))
        if err is None:
            log.append({"attempt": attempt, "outcome": "ok"})
            res = dict(out, status="ok", attempts=attempt, log=log)
            _remember(question, res); return res
        same = prev is not None and prev["error"]["error_code"] == err["error_code"] and prev["error"]["message"] == err["message"]
        log.append({"attempt": attempt, "outcome": "error", "error_code": err["error_code"], "valid_retry": err["isRetryable"] and not same,
                    "detected_pattern": err["error_code"] + (" 반복 → 중단" if same else "")})
        if same or not err["isRetryable"]:
            break
        prev = {"sql": out.get("sql"), "error": err}
    res = {"status": "failed", "sql": None, "tables": [], "assumptions": [], "clarification_needed": None, "attempts": len(log), "log": log}
    _remember(question, res)
    return res


def _remember(question: str, res: dict) -> None:
    RETRY_LOG.append({"question": question[:80], "status": res["status"], "attempts": res["attempts"], "log": res["log"]})
    del RETRY_LOG[:-200]


def to_sql(question: str, mode: str = "linked") -> tuple[str, str]:
    linked = mode == "linked"
    sql = template_sql(question, linked)
    if sql:
        return sql, "template"
    if not linked:
        raise UnsafeSQL("질문을 SQL로 바꿀 수 없음")
    if llm.mode() != "mock":
        g = generate(question)                          # 카탈로그 few-shot 3개 + 자기교정(최대 3회)
        if g["status"] == "ok":
            return g["sql"], "llm" if g["attempts"] == 1 else f"llm+retry{g['attempts'] - 1}"
        if g["status"] == "clarification_needed":
            raise NeedClarification(g["clarification_needed"])
    for item, _sc in retrieve(question, 1):           # LLM 이 없거나 다 실패하면 1등 카탈로그 쿼리에 파라미터만 채운다
        sql = _fill(item, question)
        if sql:
            return sql, f"catalog:{item['id']}"
    raise UnsafeSQL("질문을 SQL로 바꿀 수 없음")


def ask(question: str, mode: str = "linked") -> dict:
    if _has(question, "recent", True) and not _alias(question):   # AC-4 (w3-2): ambiguous -> ask, don't guess
        return {"question": question, "status": "clarification_needed", "sql": None, "via": "rule", "rows": [],
                "clarification": "누구의 기록인지 'OO님'처럼 이름(별명)을 넣어 주세요."}
    try:
        sql, how = to_sql(question, mode)
    except NeedClarification as c:                     # 정보가 질문에 없음 → 재시도 대신 되묻기
        return {"question": question, "status": "clarification_needed", "sql": None, "via": "llm", "rows": [],
                "clarification": str(c)}
    safe = validate(sql)
    try:
        con = db.ro()                       # 읽기전용 연결
    except sqlite3.Error as e:              # DB 파일이 없거나 열 수 없음 = 권한·접근 실패(w3-2 오류 분류) — 잘못된 SQL 과 구분
        return {"question": question, "status": "access_failure", "sql": safe, "via": how, "rows": [], "retryable": True,
                "error": type(e).__name__, "examples": []}
    try:
        rows = execute(con, safe)
    finally:
        con.close()
    # 상한(LIMIT 100)에 닿으면 '일부만 보여 줌'을 알린다(w3-2 p.15 partial_result)
    return {"question": question, "status": "ok" if rows else "empty", "sql": safe, "via": how, "rows": rows,
            "partial": len(rows) >= 100, "examples": [i["id"] for i, _ in retrieve(question, 3)]}


SQL_TIMEOUT_S = float(__import__("os").getenv("NL2SQL_TIMEOUT_S", "2"))


def execute(con: sqlite3.Connection, sql: str, timeout_s: float | None = None) -> list[dict]:
    """실행 시간 상한(w3-2 p.7·14 statement_timeout). SQLite 에는 statement_timeout 이 없어서
    진행 콜백으로 시간을 재다가 넘으면 멈춘다 → 사람에게는 '시간 초과' 오류(재시도 가능)."""
    import time as _t
    limit = SQL_TIMEOUT_S if timeout_s is None else timeout_s
    t0 = _t.monotonic()
    con.set_progress_handler(lambda: 1 if _t.monotonic() - t0 > limit else 0, 10_000)
    try:
        cur = con.execute(sql)
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    except sqlite3.OperationalError as e:
        if "interrupt" in str(e).lower():
            raise UnsafeSQL(f"execution timeout > {limit}s") from e
        raise UnsafeSQL(f"execution failed: {e}") from e
    except sqlite3.Error as e:
        raise UnsafeSQL(f"execution failed: {e}") from e
    finally:
        con.set_progress_handler(None, 0)
