import json, sys, urllib.request
sys.stdout.reconfigure(encoding="utf-8")
BASE = "https://app-dsv20733.azurewebsites.net"
QS = ["이상한 소리가 나요 전화기에서", "카톡 글씨가 이상한데 크게 하는 법",
      "아들이 돈 보내 줬다는 문자 왔는데 통장에 들어왔나 확인하는 법", "손녀가 전화 와서 생일 선물 뭐 갖고 싶은지 물어봤어",
      "금감원 직원이 안전계좌로 돈 옮기라고 하네", "택배 기사라면서 주소 확인하게 앱 설치하래요",
      "검찰 수사관이라는 사람이 전화로 제 명의 통장이 범죄에 쓰였대요", "은행 직원이라는데 카드 비밀번호 확인한다고 불러 달래요"]
for i, q in enumerate(QS):
    body = json.dumps({"sid": f"qcr7p{i}", "q": q}).encode()
    req = urllib.request.Request(BASE + "/api/helper/ask", data=body, headers={"Content-Type": "application/json"})
    raw = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
    print("###", q)
    for line in raw.splitlines():
        if not line.startswith("data:"): continue
        ev = json.loads(line[5:])
        if ev["type"] == "route": print("  route", ev["intents"])
        if ev["type"] == "result" and ev.get("agent") == "scam": print("  scam", ev["level"], [f["label"] for f in ev["flags"]])
        if ev["type"] == "final": print("  final", ev["text"][:140])
