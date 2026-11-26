"""힉스필드 2x2 캐릭터 시트를 4조각(앉기·먹기·신남·잠)으로 잘라 static/pets/<kind>_<pose>.jpg 로 저장.
가운데 틈(gutter)과 가장자리를 조금 잘라 내고, 정사각형 480px · JPEG 85로 줄인다(그림 1장 약 40~70KB).
사용: python tools/split_pet_sheet.py <시트.png> <kind>"""
import sys, pathlib
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parent.parent / "static" / "pets"
def split(src, kind, size=480):
    im = Image.open(src).convert("RGB"); w, h = im.size; hw, hh = w // 2, h // 2; g = int(w * .012)
    boxes = {"sit": (0, 0, hw, hh), "eat": (hw, 0, w, hh), "happy": (0, hh, hw, h), "sleep": (hw, hh, w, h)}
    OUT.mkdir(parents=True, exist_ok=True)
    for pose, (x0, y0, x1, y1) in boxes.items():
        tile = im.crop((x0 + g, y0 + g, x1 - g, y1 - g)); s = min(tile.size)
        tile = tile.crop(((tile.width - s) // 2, (tile.height - s) // 2, (tile.width + s) // 2, (tile.height + s) // 2)).resize((size, size), Image.LANCZOS)
        tile.save(OUT / f"{kind}_{pose}.jpg", quality=85, optimize=True, progressive=True)
if __name__ == "__main__":
    split(sys.argv[1], sys.argv[2])
