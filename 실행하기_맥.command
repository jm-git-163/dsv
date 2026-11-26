#!/bin/bash
cd "$(dirname "$0")"
[ -d .venv ] || { python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt; }
. .venv/bin/activate
python -m app.pipeline
(sleep 2; open http://localhost:8000 2>/dev/null || xdg-open http://localhost:8000) &
uvicorn app.main:app --host 0.0.0.0 --port 8000
