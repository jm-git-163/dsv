import { useEffect } from "react";
import { SectionTitle } from "@/components/ui/card";
import { MediaCard, RowGroup } from "@/components/Rows";
import { ITEMS, GROUPS } from "@/data/menu";
import { say } from "@/lib/speech";

// 연습·배우기 탭: 묶음마다 대표 카드(사진) 1장 + 나머지는 목록
export default function Hub({ kind }: { kind: "practice" | "learn" }) {
  useEffect(() => { say(kind === "practice" ? "연습하기예요. 틀려도 괜찮아요. 해 보고 싶은 것을 눌러 주세요." : "배우기예요. 천천히 따라 해요."); }, [kind]);
  return (
    <div>
      {GROUPS[kind].map((g, gi) => {
        const items = g.ids.map(id => ITEMS[id]);
        const hero = items.find(it => it.img), rest = items.filter(it => it !== hero);
        return (
          <section key={g.title} className={gi ? "" : "-mt-4"}>
            <SectionTitle title={g.title} hint={g.hint} />
            <div className="space-y-3">{hero && <MediaCard it={hero} />}{rest.length > 0 && <RowGroup items={rest} />}</div>
          </section>);
      })}
    </div>
  );
}
