import json, sys, urllib.request
sys.stdout.reconfigure(encoding="utf-8")
BASE = "https://app-dsv20733.azurewebsites.net"
QS = [
 # R7 N24 (PROD에서 맞장구·카드·모른다였던 4문장)
 "금감원 직원이 안전계좌로 돈 옮기라고 하네", "택배 기사라면서 주소 확인하게 앱 설치하래요",
 "검찰 수사관이라는 사람이 전화로 제 명의 통장이 범죄에 쓰였대요", "은행 직원이라는데 카드 비밀번호 확인한다고 불러 달래요",
 # R7 N25 4 + N26 3
 "이상한 소리가 나요 전화기에서", "카톡 글씨가 이상한데 크게 하는 법", "이상한 전화번호 차단하는 법",
 "아들이 돈 보내 줬다는 문자 왔는데 통장에 들어왔나 확인하는 법",
 "며느리한테 카톡 받았는데 답장하는 법", "손녀가 전화 와서 생일 선물 뭐 갖고 싶은지 물어봤어", "은행에서 적금 만기됐다는 연락 받았는데 어떻게 찾아요",
 # R8 새 문장(어떤 세트에도 없음) — 사기
 "금융위원회라는데 내 계좌가 동결된다고 해제하려면 돈을 보내래요", "국세청이라며 세금 돌려준다고 계좌 비밀번호 알려 달래",
 "아는 언니 소개로 들어간 투자 모임에서 원금 보장한다고 돈 맡기라고 하네", "은행 콜센터라면서 보안 강화하려면 원격 지원 앱 받으래요",
 "법무부라고 출국 금지됐다며 벌금 내라는 문자가 왔어요", "결혼 정보 회사에서 만난 사람이 코인 같이 하자며 돈 넣으라고 해",
 # R8 새 문장 — 일상(겉모양 비슷)
 "손자가 게임 앱 깔아 달래서 깔아 줬어", "딸이 영상통화 앱 깔아 놓으래서 그거 어떻게 켜요",
 "아들이 계좌 이체할 때 받는 사람 이름 꼭 확인하래요 어디서 봐요", "선생님이 디지털배움터 앱 설치하라고 하셨어요",
 "딸이 카톡 앱 업데이트하래요 어떻게 해요", "보건소에서 독감 주사 맞으라는 문자 왔어요 어디로 가요",
]
for i, q in enumerate(QS):
    body = json.dumps({"sid": f"qcr8p{i}", "q": q}).encode()
    req = urllib.request.Request(BASE + "/api/helper/ask", data=body, headers={"Content-Type": "application/json"})
    raw = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
    print("###", q)
    first = None
    for line in raw.splitlines():
        if not line.startswith("data:"): continue
        ev = json.loads(line[5:])
        if ev["type"] == "route": print("  route", ev["intents"])
        if ev["type"] == "result" and first is None: first = ev.get("agent"); print("  first", first)
        if ev["type"] == "result" and ev.get("agent") == "scam": print("  scam", ev["level"])
        if ev["type"] == "final": print("  final", ev["text"][:110])
