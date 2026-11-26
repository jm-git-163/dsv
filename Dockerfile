# --- build stage: install deps and build the gold corpus (w4-1: multistage, non-root, probe) ---
FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt
COPY app ./app
COPY data/raw ./data/raw
# 앱이 읽는 데이터 전부(scenarios·lessons·health·public_info). play.db 는 .db 라 안 들어감
COPY data/*.json ./data/
RUN PYTHONPATH=/install/lib/python3.12/site-packages python -m app.pipeline

# --- runtime stage ---
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DSV_DB_PATH=/home/data/play.db PORT=8000
WORKDIR /app
COPY --from=build /install /usr/local
COPY --from=build /app /app
COPY static ./static
RUN useradd -r -u 10001 dsv && mkdir -p /home/data && chown -R dsv /home/data /app/data
USER dsv
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/healthz')"
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]   # exec: 끄기 신호(SIGTERM)가 uvicorn에 바로 가게(w4-1 p.12)
