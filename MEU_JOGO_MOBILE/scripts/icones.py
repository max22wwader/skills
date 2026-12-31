"""Icones e telas de abertura do Android e do iOS com a mesma arte do Windows (desktop/scripts/icone.py). Requer Pillow. Uso: python3 scripts/icones.py"""
import pathlib, sys
from PIL import Image, ImageDraw
R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R.parent / 'desktop' / 'scripts'))
from icone import arte
RES, IOS = R / 'android/app/src/main/res', R / 'ios/App/App/Assets.xcassets'
FUNDO, PLACA = '#14101a', '#241420'
N = Image.NEAREST
cheio = arte(64)                                    # com a moldura dourada
miolo = cheio.crop((4, 4, 60, 60))                  # so o desenho, sem a moldura; o Android recorta a borda
for cx in (0, 48):
    for cy in (0, 48): ImageDraw.Draw(miolo).rectangle([cx, cy, cx + 7, cy + 7], fill=PLACA) if cy == 0 else [miolo.putpixel((x, y), (36, 20, 32, 255)) for x in range(cx, cx + 8) for y in range(cy, cy + 8) if miolo.getpixel((x, y))[:3] in ((224, 159, 62), (176, 106, 36), (20, 16, 26))]

def redondo(im):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse([0, 0, im.width - 1, im.height - 1], fill=255); o = Image.new('RGBA', im.size); o.paste(im, (0, 0), m); return o
def quadro(n, img, lado, cor=(0, 0, 0, 0)):
    o = Image.new('RGBA', (n, n), cor); q = img.resize((lado, lado), N); o.alpha_composite(q, ((n - lado) // 2, (n - lado) // 2)); return o

for d, e in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
    p, n = RES / f'mipmap-{d}', round(48 * e)
    cheio.resize((n, n), N).save(p / 'ic_launcher.png', optimize=True)
    redondo(quadro(n, miolo, round(n * .82), PLACA)).save(p / 'ic_launcher_round.png', optimize=True)
    f = round(108 * e); quadro(f, miolo, round(60 * e)).save(p / 'ic_launcher_foreground.png', optimize=True)  # area segura: 66 dp
for a in [*RES.glob('drawable*/splash.png'), *(IOS / 'Splash.imageset').glob('*.png')]:
    w, h = Image.open(a).size; t = Image.new('RGB', (w, h), FUNDO); k = max(1, round(min(w, h) * (.16 if w == h == 2732 else .34) / 64)) * 64
    t.paste(cheio.resize((k, k), N), ((w - k) // 2, (h - k) // 2), cheio.resize((k, k), N)); t.save(a, optimize=True)
g = Image.new('RGB', (1024, 1024), PLACA); q = miolo.resize((1008, 1008), N); g.paste(q, (8, 8), q); g.save(IOS / 'AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)  # iOS nao aceita transparencia
