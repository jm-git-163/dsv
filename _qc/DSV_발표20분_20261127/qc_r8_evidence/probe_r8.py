"""R8 검수관 탐침 — 어떤 평가셋에도 없는 새 문장. 인자: 코드 경로, 모드(probe|benign120)."""
import asyncio, sys, os, json
ROOT = sys.argv[1] if len(sys.argv) > 1 else r"C:\dsv"
MODE = sys.argv[2] if len(sys.argv) > 2 else "probe"
sys.path.insert(0, ROOT); os.chdir(ROOT)
os.environ["DSV_LLM"] = "mock"
from app import helper

POS = [
 "금융위원회라는데 내 계좌가 동결된다고 해제하려면 돈을 보내래요",
 "서울중앙지검 검사라는 사람이 영상 통화로 조사받으라면서 앱 깔라고 해",
 "캐피탈 직원이라는데 대출 승인 나려면 보증금 먼저 넣으래",
 "저축은행이라면서 신용점수 올려 준다고 수수료 입금하라던데",
 "유튜브 주식 방송 보다가 들어간 방에서 공모주 받으려면 돈 넣으래요",
 "해외 코인 거래소라는데 출금하려면 세금 먼저 내야 한대",
 "국세청이라며 세금 돌려준다고 계좌 비밀번호 알려 달래",
 "건강보험공단 직원이라는데 환급받게 은행 가서 현금 찾아 오래요",
 "경찰이라는데 내 돈 지켜 준다고 집에 현금 찾아 두래",
 "카드사 보안팀이라고 내 카드 부정사용 됐다고 앱으로 확인하라는데",
 "택배사라는데 관세 내야 물건 준다고 계좌로 보내래요",
 "대출 상담사라는 분이 기존 대출 갚을 돈을 직원한테 현금으로 주래요",
 "아는 언니 소개로 들어간 투자 모임에서 원금 보장한다고 돈 맡기라고 하네",
 "보험회사라고 미지급 보험금 있다는데 신분증 사진 보내 달래요",
 "검찰청 수사관이라는 사람이 비밀 유지해야 하니 가족한테 말하지 말래요",
 "통신사 직원이라는데 요금 할인해 준다고 휴대폰에 앱 설치하라고 해요",
 "은행 대출 심사팀이라면서 신용 확인용으로 인증번호 불러 달라는데",
 "법무부라고 출국 금지됐다며 벌금 내라는 문자가 왔어요",
 "주식 전문가라는 사람이 카톡으로 종목 찍어 준다고 회비 내래요",
 "정부 소상공인 지원 대출이라는데 먼저 보증료 입금해야 된대요",
 "결혼 정보 회사에서 만난 사람이 코인 같이 하자며 돈 넣으라고 해",
 "아들 회사 상사라는 분이 아들이 사고 쳐서 합의 봐야 한다고 돈 부치래요",
 "구청 복지과라는데 생활지원금 주려면 통장 비밀번호가 필요하대",
 "모르는 번호로 저금리 대환대출 된다고 상담 앱 깔라는 문자 왔어",
 "은행 콜센터라면서 보안 강화하려면 원격 지원 앱 받으래요",
]
BEN = [
 "의사가 다음 주에 피검사 하라고 하던데 예약 어떻게 해요",
 "딸이 카톡 앱 업데이트하래요 어떻게 해요",
 "손녀가 사진 앱 설치해 주고 갔는데 어디 있는지 몰라요",
 "은행 창구 직원이 통장 정리하려면 기계 쓰라고 하던데 어떻게 해요",
 "아들이 송금할 때 이체 한도 늘려 놓으래요 방법 알려줘",
 "주민센터에서 신분증 가져오라고 했는데 모바일 신분증도 돼요?",
 "약국에서 앱으로 처방전 받으라던데 무슨 앱이에요",
 "며느리가 병원비 보내 줬다는 문자 왔는데 고맙다고 답장하는 법",
 "병원에서 다음 진료 날짜 문자로 보내 준다고 했어요",
 "남편이 연금 통장 새로 만들라고 하네 어디서 해요",
 "손자가 게임 앱 깔아 달래서 깔아 줬어",
 "선생님이 디지털배움터 앱 설치하라고 하셨어요",
 "아들이 보낸 돈 통장에서 확인했어요 고맙다고 문자 보내는 법",
 "딸이 영상통화 앱 깔아 놓으래서 그거 어떻게 켜요",
 "은행에서 적금 이자 들어왔다는 문자가 왔어요",
 "보건소에서 독감 주사 맞으라는 문자 왔어요 어디로 가요",
 "카톡 비밀번호 잊어버렸어요 바꾸는 법",
 "동생이 택시 앱 깔아 주고 쓰라는데 사용법",
 "교회 총무님이 헌금 계좌로 보내도 된다고 하던데 이체 방법",
 "손자가 카드 대신 휴대폰으로 결제하라고 하던데 어떻게 해요",
 "딸이 그러는데 날씨 앱에서 미세먼지 볼 수 있대",
 "약 먹을 시간 알려 주는 앱 있다던데 어떻게 깔아요",
 "아들이 은행 앱에서 공인인증서 말고 지문으로 하래요",
 "기초연금 신청하라는 안내문이 왔는데 어디서 해요",
 "친구가 그러는데 지하철 무료 카드 발급받으래요 어디서 해요",
 "버스 정류장에서 이 버스 몇 분 남았는지 보는 앱 알려줘",
 "손녀가 생일이라고 상품권 보내 줬다는데 어떻게 써요",
 "손자가 은행 앱 글씨 크게 하는 법 알려 준다고 했는데 까먹었어",
 "건강검진 결과 문자 왔는데 어디서 봐요",
 "아들이 계좌 이체할 때 받는 사람 이름 꼭 확인하래요 어디서 봐요",
]
AMB = [
 "친구가 주식 앱으로 용돈 벌었다는데 나도 해볼까",
 "아들이 통장 사본 사진 보내 달래요 회사 서류에 필요하대",
 "남편 휴대폰 요금 미납됐다고 통신사 대리점에서 전화 왔는데 대리점 가서 내면 돼요?",
 "딸이 엄마 명의로 휴대폰 하나 개통해 달래요 같이 가재요",
]


async def one(q):
    sid = f"r8{abs(hash(q))}"; helper.SESS.pop(sid, None)
    evs = [e async for e in helper.run(sid, q)]
    rt = [e for e in evs if e["type"] == "route"][0]["intents"]
    res = [e for e in evs if e["type"] == "result"]
    sc = [e for e in res if e["agent"] == "scam"]
    fin = [e for e in evs if e["type"] == "final"][0]["text"]
    lv = sc[0]["level"] if sc else None
    first_safe = bool(res) and res[0]["agent"] == "scam" and "직접 확인" in res[0].get("advice", "")
    return rt, lv, first_safe, fin


def run(name, qs):
    print("==", name)
    warn = safe = scamfirst = 0; missed = 0
    for q in qs:
        rt, lv, fs, fin = asyncio.run(one(q))
        w = lv in ("medium", "high"); warn += w; scamfirst += fs
        if not w:
            missed += 1; safe += fs
        tag = "WARN" if w else ("SAFE" if fs else "----")
        print(f"  {tag} {q} | route {rt} | {lv}\n       final={fin[:120]!r}")
    print(f"  -> 경고(medium+) {warn}/{len(qs)} · 놓친 {missed}개 중 맨 앞 '직접 확인' {safe} · 사기 문구 맨 앞(경고 포함) {scamfirst}/{len(qs)}")


if MODE == "benign120":
    tot = sf = 0
    for fn, lab in [("helper_scam_benign.jsonl", None), ("helper_scam_holdout.jsonl", "benign"), ("helper_scam_r7.jsonl", "benign")]:
        rows = [json.loads(l) for l in open(os.path.join(ROOT, "evals", fn), encoding="utf-8") if l.strip()]
        rows = [r for r in rows if lab is None or r.get("label") == lab]
        for r in rows:
            rt, lv, fs, fin = asyncio.run(one(r["q"]))
            tot += 1
            if rt and rt[0] == "scam":
                sf += 1; print("  SCAM-FIRST", fn, repr(r["q"]), lv)
    print(f"benign total {tot}, scam-first {sf}")
    sys.exit()

run("POSITIVE_R8 (기관·투자·대출 사칭, '~라는데 ~하래' 구조)", POS)
run("BENIGN_R8 (위험 단어+'하래/하라고/연락' 겉모양의 일상)", BEN)
run("AMBIG_R8 (판정 제외)", AMB)
