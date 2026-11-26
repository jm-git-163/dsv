# v28(AC-MS) 2부: 송금 3가지 · 택시 4가지 미션 — 내용은 s57_missions.py 와 같고 PART=b 로 돈다
import os, pathlib, runpy, sys
os.environ["S57_PART"] = "b"
sys.argv = [__file__]
runpy.run_path(str(pathlib.Path(__file__).with_name("s57_missions.py")), run_name="__main__")
