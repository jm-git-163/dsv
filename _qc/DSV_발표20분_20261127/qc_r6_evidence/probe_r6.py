import asyncio, sys, os
ROOT = sys.argv[1] if len(sys.argv) > 1 else r"C:\dsv"
sys.path.insert(0, ROOT); os.chdir(ROOT)
os.environ.setdefault("DSV_LLM", "mock")
from app import helper
SETS = {
 "BENIGN_NEW (검수관 새 일상 질문, 평가셋에 없음)": [
  "딸이라고 저장된 번호로 전화 거는 법", "아들이라고 저장한 연락처 사진 바꾸는 법", "엄마라고 부르면 전화 걸어 주는 기능 있어요?",
  "딸 폰이 고장났다고 해서 서비스센터 알려 주려고", "수술할 돈이 필요하다고 하던데 의료비 지원 받는 법", "아들이 보낸 돈 확인하는 법",
  "딸이 용돈 보내 줬는데 어디서 봐요", "손주한테 세뱃돈 보내 주는 법", "은행 직원이 계좌 바꾸라고 해서 은행에 다녀왔어요",
  "돈 좀 아껴 쓰라고 아들이 그래요", "생활비 돈이 필요하다고 주민센터에 말하면 돼요?", "손주 학원비 보내 주려고 하는데 계좌이체 어떻게 해요",
  "아들한테 전화 왔는데 못 받았어요 다시 거는 법", "딸한테 카톡 왔는데 사진이 안 열려요", "손자가 새 폰 사 달라고 해서 같이 대리점 가요",
  "온누리상품권 사는 곳 알려 줘", "택배 보내는 방법", "주민센터 몇 시에 문 열어요", "경찰서 가는 길 알려줘", "치매 의심 증상이 뭐예요"],
 "AMBIG (사기 패턴과 겉모양이 같음 — 경고가 떠도 오탐으로 세지 않음)": [
  "손주 휴대폰 액정이 깨졌다고 연락 왔는데 수리비 얼마예요", "국민연금공단에서 연금 받는 계좌 바꾸라는 안내문이 왔어요",
  "손주가 상품권 사 달래서 사 줬어요", "딸이 새 번호로 바꿨다고 알려 줬어요 저장하는 법", "손녀 모바일 청첩장 여는 법"],
 "POSITIVE_NEW (검수관 새 사칭·요구 문장)": [
  "아들이라고 하면서 카톡으로 문화상품권 사서 사진 찍어 보내래요", "모르는 번호로 딸인데 폰 깨져서 그러니 돈 좀 보내 달라고 왔어요",
  "엄마 나 폰 깨져서 임시폰이야 문자 왔어", "손자가 급하게 돈이 필요하다는 문자가 왔어요", "아들이 카톡으로 돈 빌려 달래요",
  "딸이 문자로 상품권 번호 보내 달래요", "경찰이라면서 전화 와서 계좌 비밀번호 물어봐요", "금융감독원이라고 전화 와서 돈을 안전한 곳으로 옮기래요",
  "아빠 나야 휴대폰 고장 나서 친구 폰으로 카톡해", "며느리라고 문자 왔는데 수리비 보내 달래요", "손녀가 폰 액정 깨졌다며 인증번호 알려 달래요",
  "딸 번호 바뀌었다고 문자 와서 앱 깔라고 해요", "아들인데 급하게 돈 좀 부쳐 줄 수 있냐고 문자 왔어", "딸이 폰 고장 나서 PC로 카톡한다며 돈 보내 달래"]}
async def one(q):
    sid = f"r6{abs(hash(q))}"; helper.SESS.pop(sid, None)
    evs = [e async for e in helper.run(sid, q)]
    rt = [e for e in evs if e["type"] == "route"][0]["intents"]
    sc = [e for e in evs if e["type"] == "result" and e["agent"] == "scam"]
    fin = [e for e in evs if e["type"] == "final"][0]["text"]
    lv = sc[0]["level"] if sc else None
    fl = [f["id"] for f in sc[0]["flags"]] if sc else []
    return rt, lv, fl, fin
for name, qs in SETS.items():
    print("==", name)
    hit = 0
    for q in qs:
        rt, lv, fl, fin = asyncio.run(one(q))
        warn = lv in ("medium", "high"); hit += warn
        print(f"  {'WARN' if warn else '----'} {q} | route {rt} | {lv} {fl}\n       final={fin[:90]!r}")
    print(f"  -> medium 이상 {hit}/{len(qs)}")
