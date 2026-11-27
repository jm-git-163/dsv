import asyncio, sys, os
sys.path.insert(0, r"C:\dsv"); os.chdir(r"C:\dsv")
from app import helper
QS = [("휴대폰 액정이 깨졌어요 어떻게 해요","galaxy"),("폰이 고장났어요","galaxy"),("폰 고장나면 어디로 가야 해요",None),
 ("딸 번호가 바뀌었는데 저장하는 법","galaxy"),("새 번호 저장하는 방법","galaxy"),("아들한테 돈 보내는 방법",None),
 ("손주한테 용돈 보내는 법",None),("은행 앱으로 돈 보내는 법","galaxy"),("돈 보내는 법 알려줘",None),
 ("계좌 이동 서비스 어떻게 해",None),("연금 받는 계좌 바꾸는 방법",None),("내 번호가 바뀌었는데 카톡 어떻게 해","galaxy"),
 ("액정 보호 필름 붙이는 법",None),("휴대폰 액정 밝기 조절하는 법","galaxy"),("딸이라고 저장된 번호 이름 바꾸는 법","galaxy"),
 ("손주가 용돈이 필요하다고 해서 보내려고",None),("아들 계좌로 돈 부치는 방법",None),("폰이 깨졌는데 사진 살릴 수 있어요",None)]
async def one(q, dev):
    sid=f"f{abs(hash((q,dev)))}"; helper.SESS.pop(sid,None)
    if dev: helper.facts(sid)["device"]=dev
    evs=[e async for e in helper.run(sid,q)]
    rt=[e for e in evs if e["type"]=="route"][0]["intents"]
    sc=[e for e in evs if e["type"]=="result" and e["agent"]=="scam"]
    fin=[e for e in evs if e["type"]=="final"][0]
    print(f"[{dev}] {q} | route {rt} | scam {(sc[0]['level'],[f['id'] for f in sc[0]['flags']]) if sc else None}\n   final={fin['text'][:110]}")
for q,d in QS: asyncio.run(one(q,d))
