#!/usr/bin/env python3
"""Monta docs/registro/monstros.png e biomas_piso.png a partir dos brutos gerados por fichas.js e biomas.js.
Uso: node scripts/registro/fichas.js TMP; node scripts/registro/biomas.js TMP; python3 scripts/registro/rotular.py TMP"""
import json, sys, pathlib
from PIL import Image, ImageDraw
tmp = pathlib.Path(sys.argv[1]); out_dir = pathlib.Path(__file__).resolve().parents[2] / 'docs' / 'registro'
out_dir.mkdir(parents=True, exist_ok=True)
info = json.loads((tmp / 'fichas_info.json').read_text(encoding='utf-8')); types = info['types']; d = info['info']
sheet = Image.open(tmp / 'fichas_sheet.png').convert('RGB')
CW, CH, cols = 256, 224, 8
rows = (len(types) + cols - 1) // cols
out = Image.new('RGB', (CW * cols, (CH + 22) * rows), (42, 32, 48)); dr = ImageDraw.Draw(out)
for i, t in enumerate(types):
    x, y = (i % cols) * CW, (i // cols) * (CH + 22)
    out.paste(sheet.crop(((i % cols) * CW, (i // cols) * CH, (i % cols + 1) * CW, (i // cols + 1) * CH)), (x, y + 22))
    dr.text((x + 4, y + 4), f"{t}  HP {d[t]['hp']}  dano {d[t]['dmg']}", fill=(240, 230, 200))
out.save(out_dir / 'monstros.png', optimize=True)
bio = json.loads((tmp / 'biomas_names.json').read_text(encoding='utf-8'))
bs = Image.open(tmp / 'biomas_sheet.png').convert('RGB'); W = H = 192
bo = Image.new('RGB', (W * len(bio), H + 24), (20, 20, 20)); dr = ImageDraw.Draw(bo)
for i, n in enumerate(bio):
    bo.paste(bs.crop((i * W, 0, (i + 1) * W, H)), (i * W, 24)); dr.text((i * W + 4, 6), n, fill=(240, 230, 200))
bo.save(out_dir / 'biomas_piso.png', optimize=True)
print('ok', len(types), len(bio))
