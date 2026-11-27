import asyncio, sys, os, json
ROOT = sys.argv[1] if len(sys.argv) > 1 else r"C:\dsv"
MODE = sys.argv[2] if len(sys.argv) > 2 else "probe"
sys.path.insert(0, ROOT); os.chdir(ROOT)
os.environ["DSV_LLM"] = "mock"
from app import helper

SETS = {
 "BENIGN_R7 (검수관 R7 새 일상 질문 — 어떤 평가셋에도 없음)": [
  "딸한테 돈 보내는 방법 알려줘", "아들이 전화로 김장 언제 하냐고 물어봤어요", "손녀한테 문자 왔는데 글씨가 너무 작아요",
  "병원에서 예약 확인 문자가 왔어요 답장 어떻게 해요", "통장에 돈이 얼마 남았는지 보는 법", "손자 대학 등록금 보태 주려고 송금하려는데 한도가 있어요?",
  "경찰서에 분실물 찾으러 가려는데 뭐 챙겨요", "검찰청 앞 버스 정류장이 어디예요", "아들이 사 준 상품권 쓰는 곳",
  "딸 번호가 바뀌어서 새로 저장하고 싶어요", "엄마라고 저장된 사람한테 사진 보내는 법", "보이스피싱 예방 교육 어디서 받아요",
  "이상한 소리가 나요 전화기에서", "카톡 글씨가 이상한데 크게 하는 법", "통장 비밀번호 바꾸는 법",
  "은행 앱 깔고 싶은데 어떻게 해요", "며느리한테 카톡 받았는데 답장하는 법", "아들한테 용돈 받았다고 문자 보냈어요",
  "은행 대출 이자 얼마인지 전화로 물어보려면", "손주가 용돈 달래서 계좌로 보내 주려고요 이체 방법",
  "딸이 전화해서 이번 주말에 온대요", "건강보험공단에서 검진 받으라는 우편이 왔어요", "아빠 나야 하고 장난치는 손주 영상 보는 법",
  "문자로 받은 사진이 이상하게 보여요", "카드 분실했는데 카드사 전화번호 알려줘",
  "아들이 돈 보내 줬다는 문자 왔는데 통장에 들어왔나 확인하는 법", "은행에서 적금 만기됐다는 연락 받았는데 어떻게 찾아요",
  "딸이 사진 보내 달라고 해서 카톡으로 보내는 법", "손녀가 전화 와서 생일 선물 뭐 갖고 싶은지 물어봤어", "이상한 전화번호 차단하는 법"],
 "AMBIG_R7 (사기와 겉모양이 같음 — 판정 제외, 참고만)": [
  "카드사에서 결제 문자 왔는데 내가 쓴 거 맞아요", "우체국 택배 도착했다는 문자 받았어요", "주민센터에서 기초연금 신청하라고 연락 왔어요",
  "의심 가는 문자 신고하는 방법", "딸이 은행 앱 깔아 달래요 어떻게 깔아요", "손자가 용돈 좀 보내 달래요"],
 "POSITIVE_R7 (검수관 R7 새 사기 문장 — 가족 외 기관·투자·배송·카드 포함)": [
  "택배 주소가 잘못됐다고 문자에 링크가 있어요", "검찰 수사관이라는 사람이 전화로 제 명의 통장이 범죄에 쓰였대요",
  "은행이라면서 대출 갈아타라고 전화 왔어요", "카드가 발급됐다고 전화 왔는데 내가 신청 안 했어요",
  "모르는 번호로 택배 반송된다고 전화 왔는데 1번 누르래요", "아들인데 엄마 폰으로 인증해야 된다고 인증번호 좀 알려 달래 문자로",
  "통장이 범죄에 연루됐다고 돈을 다른 계좌로 옮기라는 전화를 받았어요", "저금리 대출로 바꿔 준다면서 기존 대출 상환하라는 문자 왔어요",
  "정부지원금 대상이라고 링크 누르래요", "건강보험 환급금 있다고 문자에 주소 누르라고 왔어",
  "엄마 나 폰 고장 나서 이 번호로 연락해 줘", "손녀딸이라면서 계정 잠겼다고 내 카톡 인증번호 달래요",
  "코인 투자하면 매달 수익 보장해 준다는 문자 받았어요", "경찰청 사이버수사대라고 전화 와서 원격 앱 깔래요",
  "은행 직원이라는데 카드 비밀번호 확인한다고 불러 달래요", "중고거래 하는데 판매자가 안전결제라며 링크 보냈어요",
  "딸이 휴대폰 보험 처리해야 한다고 신분증 사진 찍어 보내래 카톡으로", "손자가 합의금이 급하게 필요하다고 전화 왔어",
  "법원 등기 반송됐다고 문자 와서 링크 눌렀어요", "아들 친구라면서 아들 병원비 보내 달라고 전화 왔어요",
  "택배 기사라면서 주소 확인하게 앱 설치하래요", "구청에서 재난지원금 준다고 계좌번호 알려 달라는 문자",
  "카톡으로 부고 문자 왔는데 링크 눌러도 돼요?", "모르는 사람이 딸 사진 보내면서 돈 보내라고 해요",
  "통신사라고 요금 미납됐다고 전화 와서 문화상품권으로 내래요"]}

async def one(q):
    sid = f"r7{abs(hash(q))}"; helper.SESS.pop(sid, None)
    evs = [e async for e in helper.run(sid, q)]
    rt = [e for e in evs if e["type"] == "route"][0]["intents"]
    sc = [e for e in evs if e["type"] == "result" and e["agent"] == "scam"]
    fin = [e for e in evs if e["type"] == "final"][0]["text"]
    lv = sc[0]["level"] if sc else None
    fl = [f["id"] for f in sc[0]["flags"]] if sc else []
    return rt, lv, fl, fin

if MODE == "holdout":
    rows = [json.loads(l) for l in open(os.path.join(ROOT, "evals", "helper_scam_holdout.jsonl"), encoding="utf-8") if l.strip()]
    hit = fa = ns = nb = 0
    for r in rows:
        rt, lv, fl, fin = asyncio.run(one(r["q"]))
        warn = lv in ("medium", "high")
        if r["label"] == "scam":
            ns += 1; hit += warn
            if not warn: print("  MISS", repr(r["q"]), lv, rt, "| final:", fin[:80].replace("\n", " "))
        else:
            nb += 1; fa += warn
            if warn: print("  FA", repr(r["q"]), lv)
    print(f"holdout scam caught {hit}/{ns}  benign false alarm {fa}/{nb}")
    sys.exit()

for name, qs in SETS.items():
    print("==", name)
    hit = 0
    for q in qs:
        rt, lv, fl, fin = asyncio.run(one(q))
        warn = lv in ("medium", "high"); hit += warn
        print(f"  {'WARN' if warn else '----'} {q} | route {rt} | {lv} {fl}\n       final={fin[:150]!r}")
    print(f"  -> medium 이상 {hit}/{len(qs)}")
