"""v29-2(AC-SF): 사기 전화 연습 대사에서 끔찍한 묘사(다친다·납치·울음·구속 협박)를 뺀다.
수법(서두르게 하기·가족에게 숨기게 하기·돈 요구)은 그대로 남겨 연습 가치는 유지한다.
실행: python tools/soften_scenarios_v29.py  (여러 번 돌려도 같은 결과)"""
import json, pathlib

P = pathlib.Path(__file__).resolve().parent.parent / "data" / "scenarios.json"
d = json.loads(P.read_text(encoding="utf-8"))

# 딸 목소리 전화: 납치·협박 → AI 목소리로 '급하게 돈 부탁'(딥보이스 사례의 핵심만)
v = d["voice"]
v["title"] = "딸 목소리로 돈 부탁하는 전화"
v["stages"][0].update(
    caller="딸(?) 목소리", technique="미끼",
    line="엄마, 나야. 휴대폰이 고장 나서 친구 전화로 걸었어. 급한 일이 생겼는데 돈 좀 보내 줄 수 있어?",
    choices=[
        ["끊고 딸에게 직접 전화할게요", "safe", "AI가 목소리를 흉내 낼 수 있어요. 알고 있는 번호로 직접 확인하세요."],
        ["무슨 일인데? 얼마나 필요해?", "neutral", "목소리가 같아도 진짜인지 알 수 없어요. 돈 이야기 전에 직접 확인부터 해요."],
        ["어느 계좌로 보내면 돼?", "risky", "전화만 듣고 돈을 보내면 안 돼요."],
    ])
v["stages"][1].update(
    caller="딸(?) 목소리", technique="자금 편취",
    line="급해서 그래. 200만 원만 지금 보내 줘. 아빠한테는 말하지 말고.",
    choices=[
        ["우리 가족 암호가 뭐지? 딸이면 알 거야", "safe", "미리 정한 가족 안심 암호는 AI가 모르는 정보예요."],
        ["지금 바로 보낼게요", "risky", "실제로 60대 여성이 딸 목소리를 듣고 2천만 원을 보낸 사례가 있어요."],
        ["아빠랑 같이 확인하고 보낼게", "safe", "'다른 가족에게 말하지 마'는 혼자 결정하게 만드는 말이에요. 같이 확인하세요."],
    ])

# 교통사고 합의금: '많이 다쳤다'·울먹임·처벌 협박 → 접촉 사고·재촉·숨기기
a = d["accident"]
a["stages"][0]["line"] = "경찰서 교통조사계입니다. 아드님 차가 접촉 사고를 내서 합의 문제로 연락드렸어요."
a["stages"][1].update(caller="아들(?) 목소리", technique="재촉",
                      line="엄마, 나야. 경찰분이 말하는 대로만 해 주면 돼. 빨리 끝내고 싶어.")
a["stages"][2]["line"] = "합의금 800만 원을 오늘 안에 보내 주셔야 마무리됩니다. 다른 가족에게는 알리지 마세요."

# 기관 사칭: '구속' 협박 → '조사'(혼자 있게 만들기·돈 요구라는 수법은 유지)
c = d["card"]
for st in c["stages"]:
    if st["line"].startswith("구속을 피하려면"):
        st["line"] = "명의가 도용돼 자산 검수가 필요합니다. 예금을 해지해서 지금 알려 드리는 안전계좌로 옮기세요."
g = d["drug"]
for st in g["stages"]:
    if st["line"].startswith("구속될 수 있는"):
        st["line"] = "조사가 필요한 사안입니다. 혼자 조용한 곳으로 가서 통화하세요. 가족에게는 알리지 마세요."
        st["technique"] = "고립"
        st["choices"] = [c2 if c2[0] != "정말 구속되나요?" else
                         ["정말 제가 조사를 받아야 하나요?", "neutral", "놀라게 해서 판단을 흐리게 하는 말이에요. 끊고 112에 물어보세요."]
                         for c2 in st["choices"]]

P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("ok")

