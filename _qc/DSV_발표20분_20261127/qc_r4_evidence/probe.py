import asyncio, sys, os
sys.path.insert(0, os.environ.get("DSVROOT", r"C:\dsv"))
os.chdir(os.environ.get("DSVROOT", r"C:\dsv"))
from app import helper
QS = [
 ("택배 문자 링크가 왔는데 어떻게 해", None),
 ("택배 문자 링크가 왔는데 어떻게 해요", "galaxy"),
 ("모르는 번호로 문자가 왔는데 어떻게 해야 돼", None),
 ("검찰이라고 전화 왔는데 어떻게 해", None),
 ("딸이라고 카톡 왔는데 돈 보내 달래 어떻게 해", None),
 ("보이스피싱 신고하는 방법", None),
 ("난방비 지원 받는 방법", None),
 ("에너지바우처 신청하는 방법", None),
 ("노인일자리 신청하는 방법", None),
 ("장기요양 등급 받는 방법", None),
 ("기초연금 신청 방법", None),
 ("카톡 글씨 크게 하는 법", "galaxy"),
 ("아이폰 글자 크게 하는 방법", "iphone"),
 ("갤럭시 모르는 전화 스팸 표시 켜는 법", "galaxy"),
 ("모르는 전화에 스팸 표시 켜는 법 알려 줘", "galaxy"),
 ("모르는 전화에 스팸 표시 켜는 법 알려 줘", "iphone"),
 ("모르는 전화에 스팸 표시 켜는 법 알려 줘", None),
 ("택배 문자 링크가 왔는데 카톡 글씨도 너무 작아요", "galaxy"),
 ("택배 문자 링크가 왔는데 카톡 글씨도 너무 작아요", None),
 ("휴대폰 와이파이 연결하는 법", "galaxy"),
 ("카톡으로 사진 보내는 방법", "galaxy"),
 ("유튜브 소리 키우는 법", "galaxy"),
 ("밴드 탈퇴하는 방법", "iphone"),
 ("휴대폰 요금 줄이는 방법", None),
 ("오늘 기분 좋게 지내는 방법", None),
 ("심심한데 이야기하자", None),
 ("손주한테 영상통화 거는 법", "galaxy"),
 ("알림 소리 설정", "galaxy"),
]
async def one(q, dev):
    sid = f"p{abs(hash((q,dev)))}"
    helper.SESS.pop(sid, None)
    if dev: helper.facts(sid)["device"] = dev
    evs = [e async for e in helper.run(sid, q)]
    route = [e for e in evs if e["type"]=="route"][0]["intents"]
    res = [(e["agent"], (e.get("card") or {}).get("id") if (e.get("card") or {}).get("found") else ("NOTFOUND" if "card" in e else e.get("text","")[:20])) for e in evs if e["type"]=="result"]
    fin = [e for e in evs if e["type"]=="final"][0]
    print(f"[{dev}] {q}\n  route={route} res={res}\n  final({fin['kind']})={fin['text'][:160]}")
for q,d in QS:
    asyncio.run(one(q,d))
