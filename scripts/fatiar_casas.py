#!/usr/bin/env python3
"""Recorta COPIAS das folhas de casas por profissao e grava web2d/casas_vilas.js (uma casa por morador das tres vilas).

Uso: python3 -I scripts/fatiar_casas.py "<pasta 'Pngs aetherion mundo aberto/Npcs'>" web2d/casas_vilas.js
So copia pixels: nada e redesenhado, redimensionado ou recolorido (WebP sem perda). Os originais nao sao alterados.
Saida: window.CASAS_VILA = {id do morador: {w, h, b, src}}; b = linha da base da construcao dentro do recorte.
"""
import base64, glob, io, json, os, sys
import numpy as np
from PIL import Image

# cada folha tem 6 construcoes em 3 colunas x 2 linhas (0 a 5); aqui, a escolhida para as vilas 1, 2 e 3
CASAS = {'ferreiro': ('Ferreiros', [1, 2, 3]), 'comerciante': ('Comerciantes', [2, 3, 4]), 'fazendeiro': ('Fazendeiros', [0, 1, 2]),
         'alquimista': ('Alquimistas', [0, 1, 2]), 'taverneiro': ('Taverneiros', [1, 2, 4])}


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
    assert len(out) == 15
    with open(saida, 'w', encoding='utf8') as f:
        f.write('// Gerado por scripts/fatiar_casas.py: recortes da arte do autor. Nao editar a mao.\nwindow.CASAS_VILA=' + json.dumps(out, separators=(',', ':')) + ';\n')
    print({k: (v['w'], v['h'], v['b']) for k, v in out.items()}, os.path.getsize(saida), 'bytes')


main(*sys.argv[1:3])
