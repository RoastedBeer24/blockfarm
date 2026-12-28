# 찍은 그림 여러 장을 한 장에 이어 붙인다: python3 tools/sheet.py 결과.png 열수 그림...
import sys
from PIL import Image
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
im = [Image.open(f).convert("RGB") for f in files]
w, h = max(i.width for i in im), max(i.height for i in im)
s = Image.new("RGB", (w * min(cols, len(im)), h * -(-len(im) // cols)), "white")
for k, i in enumerate(im):
    s.paste(i, (k % cols * w, k // cols * h))
s.save(out)
