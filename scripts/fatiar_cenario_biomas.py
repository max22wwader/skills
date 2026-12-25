#!/usr/bin/env python3
"""Recorta pisos, bordas, vegetacao, pedras, aderecos e animais das folhas "Pisos e detalhes" (uma por bioma).

Uso: python3 -I scripts/fatiar_cenario_biomas.py "<pasta Pngs aetherion mundo aberto>" web2d/cenario_biomas.js
So copia pixels: nada e redesenhado, redimensionado ou recolorido. Os originais nao sao alterados.
Saida: window.CEN_BIOMA = {bioma: {src: atlas WebP sem perda, r: {nome: [x, y, l, a]}}}
"""
import base64, glob, io, json, os, sys, unicodedata
import numpy as np
from PIL import Image

# grade das folhas (1344x756): blocos de piso e pecas de borda tem 68 px; o recorte fica 2 px (blocos) e 1 px (bordas) para dentro,
# para nao pegar a moldura suavizada, que apareceria como grade no chao
COL = {'a': 274, 'b': 368, 'd': 643, 'e': 737, 'f': 830, 'g': 920}
LIN = [26, 104, 183]
BCOL, BLIN = [1016, 1095, 1174, 1252], [27, 105, 184]
BORDA = {'NO': (0, 0), 'N': (1, 0), 'N2': (2, 0), 'NE': (3, 0), 'O': (0, 1), 'C': (1, 1), 'E': (3, 1), 'SO': (0, 2), 'S': (1, 2), 'S2': (2, 2), 'SE': (3, 2)}
# faixas da folha: (x0, y0, x1, y1) -> grupo
FAIXAS = [('arv', 0, 262, 505, 505), ('mato', 505, 262, 757, 505), ('tronco', 757, 262, 1000, 505), ('mato', 1000, 262, 1344, 505),
          ('pedra', 0, 505, 484, 756), ('minerio', 505, 505, 975, 624), ('item', 975, 505, 1344, 615), ('coisa', 484, 624, 975, 756), ('bicho', 970, 615, 1344, 756)]
# animais (nao monstros), por ordem na fileira de criaturas; so entram os que nao tem a mesma especie entre os monstros do bioma
ANIMAIS = {'deserto': {3: 'coiote', 4: 'abutre'}, 'encantada': {1: 'cervo_encantado'}, 'lago': {0: 'sapo', 2: 'libelula', 3: 'tartaruga_lago', 4: 'salamandra'},
           'montanha': {0: 'cabra_montes', 2: 'aguia_montes'}, 'planicie': {0: 'coelho', 2: 'carneiro', 4: 'corvo'}, 'praia': {2: 'gaivota', 3: 'ermitao', 4: 'lagarto'},
           'pantano': {2: 'mosquito', 3: 'sapo_pantano'}, 'selva': {0: 'onca'}, 'tundra': {3: 'coruja', 4: 'carneiro_neve'}}
# pecas que dependem de outra (cipos sem arvore, corda solta) ou trazem fundo opaco: ficam de fora
PULA = {('pantano', 'tronco'): (0,), ('selva', 'mato'): (), ('vulcanica', 'coisa'): (2, 3), ('montanha', 'coisa'): (5,)}


def componentes(m):
    h, w = m.shape
    lab = np.zeros((h, w), np.int32)
    cx = [None]
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]:
            continue
        n = len(cx)
        pilha = [(int(y0), int(x0))]
        lab[y0, x0] = n
        a, b, c, d, t = x0, y0, x0, y0, 0
        while pilha:
            y, x = pilha.pop()
            t += 1
            a, c, b, d = min(a, x), max(c, x), min(b, y), max(d, y)
            for yy in range(max(0, y - 1), min(h, y + 2)):
                for xx in range(max(0, x - 1), min(w, x + 2)):
                    if m[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        pilha.append((yy, xx))
        cx.append([int(a), int(b), int(c) + 1, int(d) + 1, t])
    return lab, cx


def dist(p, q):
    return max(max(p[0] - q[2], q[0] - p[2], 0), max(p[1] - q[3], q[1] - p[3], 0))


def objetos(im):
    a = np.array(im)
    m = a[:, :, 3] > 40
    m[:262] = False
    lab, cx = componentes(m)
    grandes = [i for i in range(1, len(cx)) if cx[i][4] >= 250]
    dono = {i: [i] for i in grandes}
    rect = {i: cx[i][:4] for i in grandes}
    junta = lambda r, s: [min(r[0], s[0]), min(r[1], s[1]), max(r[2], s[2]), max(r[3], s[3])]
    for i in range(1, len(cx)):
        if cx[i][4] >= 250 or cx[i][4] < 4:
            continue
        d, g = min((dist(cx[i], cx[j]), j) for j in grandes)
        if d <= 14:
            dono[g].append(i)
            rect[g] = junta(rect[g], cx[i])
    # partes da mesma peca que nao se tocam: flor ao lado da flor, cristal sobre o altar
    for i in sorted(grandes, key=lambda q: cx[q][4]):
        if i not in rect or cx[i][4] > 1100:
            continue
        r = rect[i]
        for j in list(rect):
            if j == i or cx[j][4] < cx[i][4] or r[1] > 650 and r[0] > 960:
                continue
            q = rect[j]
            ov = max(0, min(r[2], q[2]) - max(r[0], q[0])) * max(0, min(r[3], q[3]) - max(r[1], q[1]))
            if ov > .3 * (r[2] - r[0]) * (r[3] - r[1]):
                dono[j] += dono.pop(i)
                rect[j] = junta(q, rect.pop(i))
                break
    saida = []
    for i, r in rect.items():
        x0, y0, x1, y1 = max(0, r[0] - 2), max(262, r[1] - 2), min(1344, r[2] + 2), min(756, r[3] + 2)
        sub = lab[y0:y1, x0:x1]
        meu = np.isin(sub, dono[i])
        halo = meu.copy()
        for _ in range(2):
            h2 = halo.copy()
            h2[1:] |= halo[:-1]; h2[:-1] |= halo[1:]; h2[:, 1:] |= halo[:, :-1]; h2[:, :-1] |= halo[:, 1:]
            halo = h2 & ((sub == 0) | meu)
        px = a[y0:y1, x0:x1].copy()
        px[~halo] = 0
        saida.append((r, Image.fromarray(px, 'RGBA')))
    return saida


def folha(caminho, bioma):
    im = Image.open(caminho).convert('RGBA')
    pecas = {}
    for c, x in COL.items():
        for i, y in enumerate(LIN):
            pecas[f'{c}{i + 1}'] = im.crop((x + 2, y + 2, x + 66, y + 66))
    for n, (c, l) in BORDA.items():
        pecas['b' + n] = im.crop((BCOL[c], BLIN[l], BCOL[c] + 66, BLIN[l] + 66))
    if bioma == 'praia':  # mar aberto: trecho sem espuma do canto da folha
        pecas['mar'] = im.crop((212, 216, 247, 251))
    grupos = {}
    for r, px in objetos(im):
        cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        for g, x0, y0, x1, y1 in FAIXAS:
            if x0 <= cx < x1 and y0 <= cy < y1:
                grupos.setdefault(g, []).append((r, px))
                break
    for g, l in grupos.items():
        l.sort(key=lambda q: (q[0][3] // 95, q[0][0]) if g != 'bicho' else q[0][0])
        if g in ('item', 'minerio'):
            continue
        for i, (r, px) in enumerate(l):
            if g == 'bicho':
                if i in ANIMAIS.get(bioma, {}):
                    pecas['an_' + ANIMAIS[bioma][i]] = px
            elif i not in PULA.get((bioma, g), ()):
                pecas[f'{g}{i}'] = px
    return pecas


def atlas(pecas, larg=1024):
    x = y = alt = 0
    pos = {}
    for n, p in sorted(pecas.items(), key=lambda q: -q[1].height):
        if x + p.width + 1 > larg:
            x, y, alt = 0, y + alt + 1, 0
        pos[n] = (x, y, p.width, p.height)
        x += p.width + 1
        alt = max(alt, p.height)
    o = Image.new('RGBA', (larg, y + alt), (0, 0, 0, 0))
    for n, p in pecas.items():
        o.paste(p, pos[n][:2])
    return o, pos


def main():
    raiz, destino = sys.argv[1:3]
    fim = {}
    for f in sorted(glob.glob(os.path.join(raiz, 'Biomas', '*', 'Pisos*', '*.webp'))):
        k = unicodedata.normalize('NFD', f.split(os.sep)[-3]).encode('ascii', 'ignore').decode().lower()
        k = {'planice': 'planicie'}.get(k, k)
        o, pos = atlas(folha(f, k))
        b = io.BytesIO()
        o.save(b, 'WEBP', lossless=True, method=4, exact=True)
        v = np.array(Image.open(io.BytesIO(b.getvalue())).convert('RGBA'))
        assert (v == np.array(o)).all(), k
        fim[k] = {'r': pos, 'src': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()}
        n = {}
        for q in pos:
            g = q.rstrip('0123456789') if not q.startswith('an_') else 'animal'
            n[g] = n.get(g, 0) + 1
        print(k, o.size, len(b.getvalue()) // 1024, 'KB', {g: c for g, c in n.items() if len(g) > 2}, [q for q in pos if q.startswith('an_')])
    with open(destino, 'w', encoding='utf-8') as s:
        s.write('// Gerado por scripts/fatiar_cenario_biomas.py: recortes sem perda das folhas do autor. Nao editar.\nwindow.CEN_BIOMA=' + json.dumps(fim, separators=(',', ':')) + ';\n')


main()
