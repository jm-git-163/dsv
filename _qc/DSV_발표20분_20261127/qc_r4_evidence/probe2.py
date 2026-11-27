import asyncio, sys, os
sys.path.insert(0, r"C:\dsv"); os.chdir(r"C:\dsv")
from app import helper
QS = ["딸이라고 카톡 왔는데 돈 보내 달래",
      "아들이라며 문자로 돈 좀 보내 달래요",
      "엄마 나 폰 고장나서 이 번호로 연락해 라는 문자가 왔어",
      "손주가 급하게 돈이 필요하다고 카톡이 왔어요",
      "딸이 휴대폰 액정이 깨졌다고 돈 부쳐 달래요",
      "모르는 사람이 카톡으로 엄마 나야 하면서 돈 보내래",
      "은행이라고 전화 와서 계좌 옮기래요"]
async def one(q):
    sid=f"x{abs(hash(q))}"; helper.SESS.pop(sid,None)
    evs=[e async for e in helper.run(sid,q)]
    rt=[e for e in evs if e["type"]=="route"][0]["intents"]
    sc=[e for e in evs if e["type"]=="result" and e["agent"]=="scam"]
    print(q, "| route", rt, "| scam", (sc[0]["level"], [f["id"] for f in sc[0]["flags"]]) if sc else None)
for q in QS: asyncio.run(one(q))
