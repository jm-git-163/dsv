"""Play-log store (SQLite). Writes go through this module only; NL2SQL reads via a read-only connection."""
from __future__ import annotations

import os
import pathlib
import sqlite3
import time

DB_PATH = pathlib.Path(os.getenv("DSV_DB_PATH", pathlib.Path(__file__).resolve().parent.parent / "data" / "play.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY, user_alias TEXT, scene TEXT, started_at TEXT, ended_at TEXT,
  result TEXT, duration_s REAL, difficulty INTEGER, clicked_link INTEGER, hint_mode INTEGER);
CREATE TABLE IF NOT EXISTS plays (
  id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, user_alias TEXT, scene TEXT, tactic TEXT,
  turn INTEGER, choice_label TEXT, success INTEGER, created_at TEXT);
"""


def rw() -> sqlite3.Connection:
    global DB_PATH
    try:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        c = sqlite3.connect(DB_PATH, check_same_thread=False)
        c.execute("CREATE TABLE IF NOT EXISTS _probe(x)")
    except (PermissionError, sqlite3.OperationalError):   # read-only mount -> keep serving from /tmp (logged in runbook)
        DB_PATH = pathlib.Path("/tmp/dsv-play.db")
        c = sqlite3.connect(DB_PATH, check_same_thread=False)
    c.executescript(SCHEMA)
    return c


def ro() -> sqlite3.Connection:
    rw().close()  # ensure schema exists
    return sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True, check_same_thread=False)


def now() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S")


def start_session(sid: str, alias: str, scene: str, difficulty: int, hint: bool) -> None:
    with rw() as c:
        c.execute("INSERT INTO sessions VALUES (?,?,?,?,NULL,NULL,NULL,?,0,?)", (sid, alias, scene, now(), difficulty, int(hint)))


def log_turn(sid: str, alias: str, scene: str, tactic: str, turn: int, label: str) -> None:
    with rw() as c:
        c.execute("INSERT INTO plays (session_id,user_alias,scene,tactic,turn,choice_label,success,created_at) VALUES (?,?,?,?,?,?,?,?)",
                  (sid, alias, scene, tactic, turn, label, int(label == "safe"), now()))


def mark_link(sid: str) -> None:
    with rw() as c:
        c.execute("UPDATE sessions SET clicked_link=1 WHERE session_id=?", (sid,))


def end_session(sid: str, result: str, duration_s: float) -> None:
    with rw() as c:
        c.execute("UPDATE sessions SET ended_at=?, result=?, duration_s=? WHERE session_id=?", (now(), result, duration_s, sid))
