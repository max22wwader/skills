#!/usr/bin/env python3
"""Monta docs/registro/magias.png a partir de docs/registro/prints/magias/*.png (recorte central, rotulado)."""
import glob, os, pathlib
from PIL import Image, ImageDraw
root = pathlib.Path(__file__).resolve().parents[2]
fs = sorted(glob.glob(str(root / 'docs/registro/prints/magias/*.png')))
W, H, cols = 240, 160, 4
rows = (len(fs) + cols - 1) // cols
out = Image.new('RGB', (cols * W, rows * (H + 18)), (16, 16, 20))
d = ImageDraw.Draw(out)
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB')
    w, h = im.size; cx, cy = w // 2, h // 2
    crop = im.crop((cx - 120, cy - 80, cx + 120, cy + 80)).resize((W, H), Image.NEAREST)
    x, y = (i % cols) * W, (i // cols) * (H + 18)
    out.paste(crop, (x, y + 18))
    d.text((x + 4, y + 3), os.path.basename(f)[:-4], fill=(230, 230, 230))
out.save(root / 'docs/registro/magias.png')
print('ok', len(fs))
