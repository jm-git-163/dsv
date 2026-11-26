@echo off
chcp 65001 > nul
cd /d "%~dp0"
if not exist .venv (
  echo [1/3] 처음 한 번만 준비합니다. 1~3분 걸려요...
  python -m venv .venv || (echo 파이썬이 없어요. python.org 에서 설치할 때 "Add python.exe to PATH" 를 꼭 체크하세요. & pause & exit /b)
  call .venv\Scripts\activate
  pip install -r requirements.txt
) else (
  call .venv\Scripts\activate
)
echo [2/3] 자료 준비
python -m app.pipeline
echo [3/3] 실행! 브라우저가 열려요. 끄려면 이 창을 닫으세요.
start "" http://localhost:8000
uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
