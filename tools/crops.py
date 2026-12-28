# 캐릭터 얼굴을 크게 잘라 나란히 붙인다
from PIL import Image
S = "records/shots/"
fs = ["hero-1", "hero-2", "hero-3", "hero-4", "hero-smile"]
im = Image.new("RGB", (2000, 400))
for k, f in enumerate(fs):
    im.paste(Image.open(S + f + ".png").convert("RGB").crop((180, 190, 400, 410)).resize((400, 400), 0), (k * 400, 0))
im.save(S + "_f.png")
