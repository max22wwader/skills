#!/usr/bin/env python3
"""Recorta COPIAS das folhas de casas por profissao e grava web2d/casas_vilas.js (tres vilas, Vila de Aetherion e escolas de magia).

Uso: python3 -I scripts/fatiar_casas.py "<pasta 'Pngs aetherion mundo aberto/Npcs'>" web2d/casas_vilas.js
So copia pixels: nada e redesenhado, redimensionado ou recolorido (WebP sem perda). Os originais nao sao alterados.
Saida: window.CASAS_VILA = {id: {w, h, b, src[, ax]}}; b = linha da base (ou da soleira) dentro do recorte; ax = coluna da soleira.
"""
import base64, glob, io, json, os, sys
import numpy as np
from PIL import Image

# cada folha tem 6 construcoes em 3 colunas x 2 linhas (0 a 5); aqui, a escolhida para as vilas 1, 2 e 3
CASAS = {'ferreiro': ('Ferreiros', [1, 2, 3]), 'comerciante': ('Comerciantes', [2, 3, 4]), 'fazendeiro': ('Fazendeiros', [0, 1, 2]),
         'alquimista': ('Alquimistas', [0, 1, 2]), 'taverneiro': ('Taverneiros', [1, 2, 4])}

# Vila de Aetherion e escolas: id -> (folha, construcao 0 a 5, soleira da porta (x, y) na celula ou None, tira os objetos soltos abaixo desta linha)
PREDIOS = {'v_casa': ('Viajantes', 0, (255, 330), None), 'v_santuario': ('Magos e aprendizes', 4, (70, 370), None), 'v_taverna': ('Lideres de vilas', 5, (145, 362), None),
           'v_arquivo': ('Magos e aprendizes', 2, (120, 425), None), 'v_forja': ('Ferreiros', 3, (103, 303), 300), 'v_loja': ('Comerciantes', 5, (115, 348), None),
           'escola_elemental': ('Professores de magia', 5, None, None), 'escola_natural': ('Professores de magia', 0, None, None), 'escola_arcana': ('Professores de magia', 1, None, None)}
PULA_X = {'escola_arcana': 320}  # objetos a direita desta coluna sao do predio vizinho


def pecas(m):
    """rotula os objetos soltos da folha (vizinhanca de 8)"""
    h, w = m.shape
    lab = np.zeros((h, w), np.int32)
    cx = [None]
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]:
            continue
        n, p = len(cx), [(int(y0), int(x0))]
        lab[y0, x0] = n
        a, b, c, d = x0, y0, x0, y0
        while p:
            y, x = p.pop()
            a, c, b, d = min(a, x), max(c, x), min(b, y), max(d, y)
            for yy in range(max(0, y - 1), min(h, y + 2)):
                for xx in range(max(0, x - 1), min(w, x + 2)):
                    if m[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        p.append((yy, xx))
        cx.append((int(a), int(b), int(c), int(d)))
    return lab, cx


def predios(pasta):
    folhas = {}
    for k, (dirp, i, porta, corta) in PREDIOS.items():
        if dirp not in folhas:
            a = np.array(Image.open(glob.glob(os.path.join(pasta, dirp, 'Casas', '*.webp'))[0]).convert('RGBA'))
            folhas[dirp] = (a, *pecas(a[..., 3] > 8))
        a, lab, cx = folhas[dirp]
        ch, cw = a.shape[0] // 2, a.shape[1] // 3
        X, Y = i % 3 * cw, i // 3 * ch
        # cada objeto pertence a celula do seu centro; assim a construcao que passa da celula sai inteira e a vizinha nao entra
        fica = [n for n in range(1, len(cx)) if X <= (cx[n][0] + cx[n][2]) / 2 < X + cw and Y <= (cx[n][1] + cx[n][3]) / 2 < Y + ch
                and not (corta and (cx[n][1] + cx[n][3]) / 2 > Y + corta) and (cx[n][0] + cx[n][2]) / 2 < X + PULA_X.get(k, cw)]
        x0, y0 = min(cx[n][0] for n in fica), min(cx[n][1] for n in fica)
        x1, y1 = max(cx[n][2] for n in fica) + 1, max(cx[n][3] for n in fica) + 1
        q = a[y0:y1, x0:x1].copy()
        q[~np.isin(lab[y0:y1, x0:x1], fica)] = 0
        base = np.where((q[..., 3] > 200).sum(1) > 12)[0][-1] + 1
        buf = io.BytesIO()
        Image.fromarray(q).save(buf, 'WEBP', lossless=True, quality=90, method=5)
        o = {'w': int(q.shape[1]), 'h': int(q.shape[0]), 'b': int(porta[1] + Y - y0 if porta else base)}
        if porta:
            o['ax'] = int(porta[0] + X - x0)
        o['src'] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
        yield k, o


def main(pasta, saida):
    out = {}
    for prof, (dirp, quais) in CASAS.items():
        arq = glob.glob(os.path.join(pasta, dirp, 'Casas', '*.webp'))
        assert len(arq) == 1, (dirp, arq)
        a = np.array(Image.open(arq[0]).convert('RGBA'))
        ch, cw = a.shape[0] // 2, a.shape[1] // 3
        for vila, k in enumerate(quais, 1):
            q = a[k // 3 * ch:(k // 3 + 1) * ch, k % 3 * cw:(k % 3 + 1) * cw]
            m = q[..., 3] > 8
            ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
            q = q[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
            base = np.where((q[..., 3] > 200).sum(1) > 12)[0][-1] + 1
            buf = io.BytesIO()
            Image.fromarray(q).save(buf, 'WEBP', lossless=True, quality=90, method=5)
            out[f'vila{vila}_{prof}'] = {'w': int(q.shape[1]), 'h': int(q.shape[0]), 'b': int(base),
                                         'src': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}
    out.update(predios(pasta))
    assert len(out) == 24
    with open(saida, 'w', encoding='utf8') as f:
        f.write('// Gerado por scripts/fatiar_casas.py: recortes da arte do autor. Nao editar a mao.\nwindow.CASAS_VILA=' + json.dumps(out, separators=(',', ':')) + ';\n')
    print({k: (v['w'], v['h'], v['b'], v.get('ax')) for k, v in out.items()}, os.path.getsize(saida), 'bytes')


main(*sys.argv[1:3])
