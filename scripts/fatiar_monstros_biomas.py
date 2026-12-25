#!/usr/bin/env python3
"""Recorta COPIAS das 11 folhas de monstros (Biomas/<bioma>/Monstros/*.webp) e grava web2d/monstros_biomas.js.

Uso: python3 -I scripts/fatiar_monstros_biomas.py "<pasta 'Pngs aetherion mundo aberto'>" web2d/monstros_biomas.js
Os originais sao abertos so para leitura. Os pixels nao sao redesenhados nem redimensionados (WebP sem perda).
"""
import base64, glob, io, json, os, sys, unicodedata
import numpy as np
from PIL import Image

NOMES = {
 'deserto': ['escorpiao', 'verme_areia', 'besouro_dourado', 'cascavel', 'elemental_areia'],
 'encantada': ['fada_sombria', 'fada_flor', 'golem_runico', 'raposa_mistica', 'cristal_arcano', 'treant_encantado'],
 'floresta': ['lobo_cinzento', 'javali_bravo', 'treant_floresta', 'aranha_musgo', 'druida_sombrio'],
 'lago': ['lucio', 'sapo_chifrudo', 'serpente_lago', 'ninfa_agua', 'elemental_agua', 'guardiao_lago'],
 'montanha': ['golem_pedra', 'troll', 'lobo_branco', 'morcego_gigante', 'golem_cristal'],
 'planice': ['hiena', 'bufalo', 'serpente_dourada', 'aguia', 'golem_terra'],
 'praia': ['caranguejo', 'tartaruga', 'polvo', 'serpente_mar', 'esqueleto_pirata'],
 'pantano': ['sapo_venenoso', 'crocodilo', 'aranha_pantano', 'treant_pantano', 'lesma_acida', 'druida_pantano'],
 'selva': ['pantera', 'gorila', 'louva_deus', 'naja', 'aranha_selva', 'treant_selva'],
 'tundra': ['urso_polar', 'lobo_artico', 'elemental_cristal', 'gigante_gelo', 'aranha_gelo'],
 'vulcanica': ['elemental_fogo', 'golem_magma', 'lagarto_fogo', 'escorpiao_brasa', 'demonio_alado', 'dragao'],
}
# quadro de repouso que define a altura do corpo (padrao 0): o verme comeca enterrado, a naja vem com galho
REPOUSO = {'verme_areia': 1, 'naja': 1, 'crocodilo': 8, 'lesma_acida': 9}
CX = [165 + 113.1 * i for i in range(10)]


def main(pasta, saida):
    out = {}
    for f in sorted(glob.glob(os.path.join(pasta, 'Biomas', '*', 'Mon*', '*.webp'))):
        bioma = unicodedata.normalize('NFD', f.split(os.sep)[-3]).encode('ascii', 'ignore').decode().lower()
        a = np.array(Image.open(f).convert('RGBA')); H, W = a.shape[:2]; forte = a[..., 3] > 60
        d = np.diff(np.r_[0, (forte.sum(1) > 2).astype(int), 0])
        linhas = [(x, y) for x, y in zip(np.where(d == 1)[0], np.where(d == -1)[0]) if y - x >= 10]
        assert len(linhas) == len(NOMES[bioma]), (bioma, linhas)
        for r, (y0, y1) in enumerate(linhas):
            t = 0 if r == 0 else (linhas[r - 1][1] + y0) // 2
            u = H if r == len(linhas) - 1 else (y1 + linhas[r + 1][0]) // 2
            faixa = a[t:u]; col = faixa[..., 3].astype(int).sum(0)
            corte = [int(CX[0] - 75)]
            for i in range(9):  # corta na coluna mais vazia entre dois quadros
                m = int((CX[i] + CX[i + 1]) / 2)
                corte.append(min(range(m - 14, m + 15), key=lambda x: (col[x], abs(x - m))))
            corte.append(min(W, int(CX[9] + 75)))
            meia, topo, base = 0, 10 ** 9, 0
            for i in range(10):
                c = faixa[:, corte[i]:corte[i + 1], 3] > 0
                xs, ys = np.where(c.any(0))[0], np.where(c.any(1))[0]
                meia = max(meia, CX[i] - (corte[i] + xs[0]), corte[i] + xs[-1] + 1 - CX[i])
                topo = min(topo, ys[0]); base = max(base, ys[-1] + 1)
            meia = int(np.ceil(meia)); fw = 2 * meia; fh = int(base - topo)
            tira = np.zeros((fh, fw * 10, 4), np.uint8)
            for i in range(10):
                x0 = round(CX[i]) - meia
                for x in range(max(corte[i], x0), min(corte[i + 1], x0 + fw)):
                    tira[:, i * fw + x - x0] = faixa[topo:base, x]
            k = NOMES[bioma][r]; q = REPOUSO.get(k, 0)
            ys = np.where((tira[:, q * fw:(q + 1) * fw, 3] > 60).sum(1) > 1)[0]
            buf = io.BytesIO(); Image.fromarray(tira).save(buf, 'WEBP', lossless=True, quality=90, method=4)
            out[k] = {'h0': int(ys[-1] + 1 - ys[0]), 'pe': int(fh - ys[-1] - 1),
                      'src': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}
    assert len(out) == 60, len(out)
    with open(saida, 'w') as g:
        g.write('// GERADO por scripts/fatiar_monstros_biomas.py. Copias recortadas (sem redesenho) das folhas do autor.\n')
        g.write('// h0 = altura do corpo em repouso; pe = linhas abaixo do pe; cada tira tem 10 quadros iguais.\n')
        g.write('window.MON_BIOMA={\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in out.items()) + '\n};\n')
    print(len(out), 'criaturas,', os.path.getsize(saida), 'bytes')


main(sys.argv[1], sys.argv[2])
