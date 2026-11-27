"""pptx 후처리: 한글이 단어 중간에서 줄바뀌지 않게 — 글자 언어를 ko-KR, 동아시아 글꼴 charset 을 한국어(-127)로, 문단에 eaLnBrk="0".
사용: python tools/deck20/nobreak.py portfolio/DSV_발표20분.pptx"""
import re, shutil, sys, zipfile, pathlib, tempfile
src = pathlib.Path(sys.argv[1]); tmp = pathlib.Path(tempfile.mkdtemp()) / src.name
n = 0
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
    for it in zi.infolist():
        data = zi.read(it.filename)
        if re.match(r"ppt/(slides|notesSlides)/.*\.xml$", it.filename):
            x = data.decode("utf-8")
            # 한국어로 표시해야 PowerPoint 가 띄어쓰기 단위로 줄을 바꾼다(en-US·중국어 charset 이면 글자 단위로 끊음)
            x = x.replace('lang="en-US"', 'lang="ko-KR" altLang="en-US"')
            x = re.sub(r'(<a:ea typeface="[^"]*" pitchFamily="\d+" charset=)"-122"', r'\1"-127"', x)
            x, a = re.subn(r"<a:pPr(?![^>]*eaLnBrk)", '<a:pPr eaLnBrk="0"', x)
            x, b = re.subn(r"<a:p>(?!<a:pPr)", '<a:p><a:pPr eaLnBrk="0"/>', x)
            n += a + b; data = x.encode("utf-8")
        zo.writestr(it, data)
shutil.move(str(tmp), src); print("eaLnBrk=0 문단", n)
