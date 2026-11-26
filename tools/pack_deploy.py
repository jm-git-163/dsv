"""Azure Cloud Shell 에 올릴 배포 묶음(zip)을 만든다. 시크릿(.env*)·큰 개발 폴더는 넣지 않는다.
실행: python tools/pack_deploy.py  ->  tmp/dsv_deploy.zip
Cloud Shell: 업로드 → unzip dsv_deploy.zip -d dsv && cd dsv && bash deploy/azure_deploy.sh
"""
import pathlib, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "tmp" / "dsv_deploy.zip"
INCLUDE = ["app", "data", "static", "deploy", "Dockerfile", ".dockerignore", "requirements.txt"]
SKIP_NAMES = {"__pycache__", "play.db", "gold"}


def wanted(p: pathlib.Path) -> bool:
    if any(part in SKIP_NAMES for part in p.relative_to(ROOT).parts):
        return False
    return not p.name.startswith(".env") and p.suffix not in {".pyc", ".pem", ".key"}


OUT.parent.mkdir(exist_ok=True)
n = 0
with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    for name in INCLUDE:
        base = ROOT / name
        files = [base] if base.is_file() else [p for p in base.rglob("*") if p.is_file()]
        for p in files:
            if wanted(p):
                z.write(p, p.relative_to(ROOT).as_posix()); n += 1
print(f"{OUT}  files={n}  size={OUT.stat().st_size / 1e6:.1f} MB")
