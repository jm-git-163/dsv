"""통합 카드 인덱스 평가: 어르신 말투 질문 24개 → 정답 카드가 1위/3위 안에 드는 비율.
Before(단어 BM25만) vs 하이브리드(단어+2-gram) vs 하이브리드+벡터(화이트보드 설계: BM25 + VectorDB)."""
import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app.cards import CardIndex

GOLD = [  # (질문, 정답 카드 id 목록 — 어느 하나면 정답)
 ("카톡 글씨가 너무 작아요", ["s_font", "G03", "G01", "G02"]), ("기초연금 얼마 받아요", ["pension", "G40"]),
 ("난방비 지원 받고 싶어", ["energy", "G41"]), ("택시 부르는 거 배우고 싶어", ["l_taxi", "G31"]),
 ("와이파이 연결이 안돼", ["s_wifi"]), ("이상한 문자에 링크가 있어", ["G10", "G06", "p_app"]),
 ("키오스크 주문 어려워", ["l_kiosk"]), ("날씨가 추운데 조심할 것", ["h_cold"]),
 ("더워서 어지러워요 여름", ["h_heat"]), ("미세먼지 많은 날 외출", ["h_dust"]),
 ("일자리 구하고 싶어요 노인", ["jobs", "G42"]), ("치매 걱정돼요 검사", ["dementia", "G44"]),
 ("요양 등급 받으려면", ["ltc", "G43"]), ("휴대폰 요금 깎아 준대", ["phonebill", "G46"]),
 ("사진 보내는 법", ["s_photo", "s_sms", "s_kakao"]), ("앱 까는 방법", ["s_app"]),
 ("화면 잠금 비밀번호", ["s_lock"]), ("챗GPT 같은 AI 써 보고 싶어", ["a_what", "a_ask"]),
 ("아들 목소리로 돈 보내라는 전화", ["p_family", "G16", "a_fake"]), ("검찰이라고 전화 왔어요", ["p_agency", "G17", "G12"]),
 ("투자하면 돈 번다는 단톡방", ["p_invest"]), ("영상통화 하고 싶어", ["s_kakao"]),
 ("디지털 교육 어디서 받아요", ["digital", "G30"]), ("혼자 사는데 쓰러지면 어떡해", ["safetycall", "care", "G45", "G35"]),
]

def run():
    ix = CardIndex()
    ids = {c["id"] for c in ix.cards}
    gold = [(q, [a for a in ans if a in ids]) for q, ans in GOLD]
    gold = [(q, a) for q, a in gold if a]           # 데이터에 없는 id는 평가에서 뺀다(숫자 부풀리기 방지)
    res = {}
    for name, legs in [("before_bm25", ("kw",)), ("hybrid_bm25_bigram", ("kw", "bg")), ("hybrid_plus_vector", ("kw", "bg", "vec"))]:
        h1 = h3 = 0
        rr = 0.0
        for q, ans in gold:
            top = [c["id"] for c in ix.search(q, k=3, legs=legs)]
            h1 += bool(top[:1] and top[0] in ans); h3 += any(t in ans for t in top)
            # MRR@10: 정답 카드 중 가장 높은 순위의 역수(10위 밖이면 0)
            top10 = [c["id"] for c in ix.search(q, k=10, legs=legs)]
            rr += next((1 / (i + 1) for i, t in enumerate(top10) if t in ans), 0.0)
        res[name] = {"hit@1": round(h1 / len(gold), 3), "hit@3": round(h3 / len(gold), 3), "mrr@10": round(rr / len(gold), 3),
                     "hit@1_k": h1, "hit@3_k": h3}
    res["n"] = len(gold); res["vector_mode"] = ix.vector_mode
    return res

if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=1))
