"""Gera build/icon.png (1024) build/icon.ico (16 a 256) e a lateral do instalador. Requer Pillow. Uso: python3 scripts/icone.py
Conceito: o Tecedor encapuzado diante da brasa. Cada tamanho e desenhado na propria grade de pixels."""
import io, struct, pathlib
from PIL import Image, ImageDraw
OUT = pathlib.Path(__file__).resolve().parent.parent / 'build'

def arte(n):
    im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); peq = n <= 24
    P = lambda pts: [(x * (n - 1), y * (n - 1)) for x, y in pts]
    def placa(m, r, cor): d.rounded_rectangle([m, m, n - 1 - m, n - 1 - m], r, fill=cor)
    b = max(1, round(n / 32))
    placa(0, n * .2, '#14101a'); placa(b, n * .18, '#e09f3e')
    if not peq: d.rounded_rectangle([b, n // 2, n - 1 - b, n - 1 - b], n * .18, fill='#b06a24')
    placa(b * 2, n * .15, '#241420')
    esp = lambda pts: P(pts + [(1 - x, y) for x, y in reversed(pts)])
    # chama em tres camadas, assimetrica
    d.polygon(P([(.14,.80),(.12,.56),(.20,.38),(.25,.48),(.34,.26),(.40,.33),(.52,.09),(.62,.27),(.68,.22),(.76,.44),(.82,.37),(.88,.58),(.86,.80)]), fill='#ff6a1f')
    d.polygon(P([(.20,.80),(.20,.60),(.27,.52),(.36,.36),(.42,.42),(.52,.20),(.62,.38),(.68,.35),(.75,.54),(.80,.62),(.80,.80)]), fill='#ffb43a')
    if not peq: d.polygon(P([(.27,.80),(.28,.62),(.38,.46),(.44,.50),(.52,.31),(.61,.48),(.66,.46),(.73,.64),(.73,.80)]), fill='#ffe9a0')
    # ombros, capuz e rosto
    base = 1 - (2 * b + .5) / n
    d.polygon(esp([(.12, base), (.15,.86), (.24,.78), (.38,.74)]), fill='#3a2f4c')
    d.polygon(esp([(.35,.84), (.27,.72), (.25,.58), (.31,.45), (.41,.37), (.50,.31)]), fill='#2b2238')
    if n >= 32:
        d.polygon(P([(.35,.84),(.27,.72),(.25,.58),(.31,.45),(.41,.37),(.50,.31),(.50,.38),(.39,.45),(.33,.56),(.33,.68),(.40,.82)]), fill='#5a4872')
    d.polygon(esp([(.44,.80), (.36,.71), (.34,.60), (.38,.51), (.45,.46)]), fill='#0d0a12')
    if n >= 32:  # broche runico no fecho do manto
        c, q = n // 2, max(1, round(n * .03)); yb = round(n * .85)
        d.rectangle([c - q, yb - q, c + q - 1, yb + q - 1], fill='#38bdf8')
    # olhos em brasa, simetricos e alinhados a grade
    ew, eh = max(1, round(n * .07)), max(1, round(n * .055)); y = round(n * .60); vao = max(1, round(n * .045))
    if n == 16: d.rectangle([5, 9, 10, 11], fill='#0d0a12'); ew = 2
    for x in (n // 2 - vao - ew, n // 2 + vao):
        if n >= 64: d.rectangle([x - 1, y - 1, x + ew, y + eh], fill='#ff6a1f')
        d.rectangle([x, y, x + ew - 1, y + eh - 1], fill='#ffe9a0' if n >= 64 else '#ffd76a')
    return im

FONTE = {16: 16, 24: 24, 32: 32, 48: 48, 64: 64, 128: 64, 256: 64}
def tam(t): return arte(FONTE[t]).resize((t, t), Image.NEAREST)
def main():
    OUT.mkdir(exist_ok=True)
    arte(64).resize((1024, 1024), Image.NEAREST).save(OUT / 'icon.png', optimize=True)
    blobs = []
    for t in FONTE:
        b = io.BytesIO(); tam(t).save(b, 'PNG'); blobs.append((t, b.getvalue()))
    # menores que 256 em BMP/DIB (compatibilidade com o shell e o NSIS); 256 em PNG
    dados = []
    for t, png in blobs:
        if t == 256: dados.append((t, png)); continue
        im = tam(t); px = im.load(); linhas = b''.join(bytes((px[x, y][2], px[x, y][1], px[x, y][0], px[x, y][3])) for y in reversed(range(t)) for x in range(t))
        passo = (t + 31) // 32 * 4; masc = b''
        for y in reversed(range(t)):
            v = 0
            for x in range(t): v |= (px[x, y][3] == 0) << (passo * 8 - 1 - x)
            masc += v.to_bytes(passo, 'big')
        dados.append((t, struct.pack('<IiiHHIIiiII', 40, t, t * 2, 1, 32, 0, len(linhas) + len(masc), 0, 0, 0, 0) + linhas + masc))
    pos = 6 + 16 * len(dados); cab = struct.pack('<HHH', 0, 1, len(dados))
    for t, d in dados: cab += struct.pack('<BBBBHHII', t % 256, t % 256, 0, 0, 1, 32, len(d), pos); pos += len(d)
    (OUT / 'icon.ico').write_bytes(cab + b''.join(d for _, d in dados))
def lateral():
    im = Image.new('RGB', (164, 314), '#1a1018'); d = ImageDraw.Draw(im)
    for y in range(0, 314, 2):
        k = y / 314; d.rectangle([0, y, 164, y + 1], fill=(int(20 + 70 * k * k), int(14 + 24 * k * k), int(24 - 6 * k)))
    a = tam(128); im.paste(a, (18, 70), a)
    for i in range(46): x, y = (i * 73) % 160, 210 + (i * 37) % 100; d.rectangle([x, y, x + 1 + i % 2, y + 1 + i % 2], fill=['#ff6a1f', '#ffb43a', '#ffe9a0'][i % 3])
    d.rectangle([160, 0, 163, 313], fill='#e09f3e'); im.save(OUT / 'installerSidebar.bmp')
def loja():
    # blocos e icones do pacote da Microsoft Store; 'altform-unplated' = barra de tarefas sem fundo
    d = OUT / 'appx'; d.mkdir(exist_ok=True)
    def bloco(nome, w, h, lado, fundo=(0, 0, 0, 0)):
        im = Image.new('RGBA', (w, h), fundo); n = max(p for p in (16, 32, 48, 64) if p <= max(16, lado)); k = max(1, lado // n)
        a = arte(n).resize((n * k, n * k), Image.NEAREST) if n * k > lado * .7 else arte(n).resize((lado, lado), Image.NEAREST)
        im.paste(a, ((w - a.width) // 2, (h - a.height) // 2), a); im.save(d / nome)
    for e in (100, 200):
        z = e // 100
        for nome, w, h, lado in (('StoreLogo', 50, 50, 48), ('Square150x150Logo', 150, 150, 96), ('Square44x44Logo', 44, 44, 44), ('Wide310x150Logo', 310, 150, 96), ('LargeTile', 310, 310, 192), ('SmallTile', 71, 71, 64), ('SplashScreen', 620, 300, 192)):
            bloco(f'{nome}.scale-{e}.png', w * z, h * z, lado * z)
    for t in (16, 24, 32, 48, 256):
        for f in ('', '_altform-unplated', '_altform-lightunplated'): tam(t).save(d / f'Square44x44Logo.targetsize-{t}{f}.png')
if __name__ == '__main__': main(); lateral(); loja()
