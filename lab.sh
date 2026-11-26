#!/usr/bin/env bash
# lab.sh — 심사용 점검 명령(adv-lab ref-project 와 같은 계약). 클라우드 리소스는 만들지 않는다.
#   ./lab.sh verify      contract.json 의 build → proof  (결과: tmp/proof-results.json)
#   ./lab.sh e2e         화면 점검(Playwright+Chrome 필요)  (결과: tmp/e2e-results.json, 캡처 tmp/e2e/)
#   ./lab.sh ux          접근성 검수(글자·대비·터치·넘침)   (결과: tmp/ux/report.json)
#   ./lab.sh eval        Before/After 평가표                (결과: evals/results.md, evals/cards_results.json)
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$ROOT"
PY=python3; command -v $PY >/dev/null 2>&1 || PY=python
cmd() { $PY -c 'import json,sys;print(json.load(open(".agentic-dev/contract.json",encoding="utf-8"))["commands"][sys.argv[1]])' "$1"; }
case "${1:-}" in
  verify) b="$(cmd build)"; p="$(cmd proof)"
          echo "== build: $b"; eval "${b/#python /$PY }" || { echo "build failed"; exit 1; }
          echo "== proof: $p"; eval "${p/#python /$PY }";;
  e2e)    $PY proof/e2e/run_e2e.py "${@:2}";;
  ux)     $PY tools/ux_audit.py;;
  eval)   $PY -m evals.run_eval && PYTHONPATH=. $PY evals/cards_eval.py > evals/cards_results.json && cat evals/cards_results.json;;
  *)      sed -n '2,6p' "$0"; exit 1;;
esac
