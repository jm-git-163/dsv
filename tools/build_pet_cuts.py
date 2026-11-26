"""힉스필드 2x2 반려동물 시트 → 앱 그림 8장(v30).
  static/pets/<name>_<pose>.jpg      : 480px 정사각형(배경 있음, 그림을 못 불러올 때 쓰는 두 번째 그림)
  static/pets/cut/<name>_<pose>.webp : 배경을 지운 그림(rembg), 테두리 여백만 남기고 잘라 긴 변 420px
<name> 은 종 이름(cheese) 또는 옷 입은 그림(cheese-hanbok, cheese-winter).
시트 배치: 왼쪽 위 sit · 오른쪽 위 eat · 왼쪽 아래 happy · 오른쪽 아래 sleep (tools/split_pet_sheet.py 와 같음)
사용: python tools/build_pet_cuts.py <시트.png> <name>"""
import sys, pathlib
from PIL import Image
from rembg import remove, new_session

ROOT = pathlib.Path(__file__).resolve().parent.parent / "static" / "pets"
POSES = {"sit": (0, 0), "eat": (1, 0), "happy": (0, 1), "sleep": (1, 1)}
_S = None


def tiles(src: pathlib.Path):
    im = Image.open(src).convert("RGB"); w, h = im.size; hw, hh = w // 2, h // 2; g = int(w * .012)
    for pose, (cx, cy) in POSES.items():
        t = im.crop((cx * hw + g, cy * hh + g, (cx + 1) * hw - g, (cy + 1) * hh - g)); s = min(t.size)
        yield pose, t.crop(((t.width - s) // 2, (t.height - s) // 2, (t.width + s) // 2, (t.height + s) // 2))


def build(src, name, long_side=420):
    global _S
    _S = _S or new_session("isnet-general-use")
    (ROOT / "cut").mkdir(parents=True, exist_ok=True)
    for pose, t in tiles(pathlib.Path(src)):
        t.resize((480, 480), Image.LANCZOS).save(ROOT / f"{name}_{pose}.jpg", quality=85, optimize=True, progressive=True)
        cut = remove(t, session=_S)                       # RGBA
        box = cut.split()[-1].point(lambda a: 255 if a > 16 else 0).getbbox()
        if box:
            m = int(max(box[2] - box[0], box[3] - box[1]) * .04)
            cut = cut.crop((max(0, box[0] - m), max(0, box[1] - m), min(cut.width, box[2] + m), min(cut.height, box[3] + m)))
        k = long_side / max(cut.size)
        cut.resize((round(cut.width * k), round(cut.height * k)), Image.LANCZOS).save(ROOT / "cut" / f"{name}_{pose}.webp", quality=88, method=6)
    print("ok", name)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
