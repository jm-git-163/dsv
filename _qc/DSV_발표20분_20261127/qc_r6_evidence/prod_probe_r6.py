import json, sys, urllib.request
BASE = "https://app-dsv20733.azurewebsites.net"
QS = ["딸이라고 저장된 번호로 전화 거는 법", "딸 폰이 고장났다고 해서 서비스센터 알려 주려고",
      "수술할 돈이 필요하다고 하던데 의료비 지원 받는 법", "생활비 돈이 필요하다고 주민센터에 말하면 돼요?",
      "택배 보내는 방법", "손자가 급하게 돈이 필요하다는 문자가 왔어요", "아들인데 급하게 돈 좀 부쳐 줄 수 있냐고 문자 왔어"]
for i, q in enumerate(QS):
    body = json.dumps({"sid": f"qcr6p{i}", "q": q}).encode()
    req = urllib.request.Request(BASE + "/api/helper/ask", data=body, headers={"Content-Type": "application/json"})
    raw = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
    print("###", q)
    for line in raw.splitlines():
        if not line.startswith("data:"): continue
        ev = json.loads(line[5:])
        if ev["type"] == "route": print("  route", ev["intents"])
        if ev["type"] == "result" and ev.get("agent") == "scam": print("  scam", ev["level"], [f["label"] for f in ev["flags"]])
        if ev["type"] == "final": print("  final", ev["text"][:100])
