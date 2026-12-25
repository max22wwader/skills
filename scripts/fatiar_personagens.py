#!/usr/bin/env python3
"""Recorta COPIAS das folhas de personagens (jogaveis, Vila de Aetherion e Safe Zone) e grava web2d/personagens.js.

Uso: python3 -I scripts/fatiar_personagens.py "<pasta 'Pngs aetherion mundo aberto/Npcs'>" web2d/personagens.js
Os originais sao abertos so para leitura. Os pixels nao sao redesenhados nem redimensionados (WebP sem perda).
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image

V, Z = 'Npcs da villa Aetherion', 'Npcs da safe zone'
CX_NPC = [135 + 119 * i for i in range(10)]
CX_JOG = [128, 257, 381, 494, 608, 729, 844, 970, 1095, 1206]
# arquivo -> (prefixo, centros das colunas, linhas de cima para baixo)
FOLHAS = {
 ('Personagens jogaveis', 'Jogaveis'): ('j', CX_JOG, ['0', '1', '2', '3', '4', '5']),
 (V, '0c3ff799-ec0d-413e-8c99-dc503ceb618c.webp'): ('v_', CX_NPC, ['sedna', 'almas', 'escriba', 'bau', 'ysolde']),
 (V, '3e208c1a-0deb-41ee-bdbe-e4c783b4cff9.webp'): ('v_', CX_NPC, ['vesper', 'toren', 'elara', 'aprendiz', 'mensageiro']),
 (V, '4b04e2d8-9f34-41e4-ba10-c899bfa02d91.webp'): ('v_', CX_NPC, ['lire', 'tomas', 'lyra', 'alquimista', 'borin']),
 (V, 'a280d77f-f309-46f4-b956-efb1b612bf38.webp'): ('v_', CX_NPC, ['dorn', 'mira', 'irra', 'dren', 'mineiro']),
 (Z, '285577c3-2c8e-4337-89cc-78f1e8031fba.webp'): ('s_', CX_NPC, ['bau', 'vesper']),
 (Z, '2bba62f4-a6d6-4970-9b7f-cbf1ee4a784d.webp'): ('s_', CX_NPC, ['dorn', 'mira', 'almas', 'sedna', 'escriba']),
}


def fatia(arq, cx, nomes):
    a = np.array(Image.open(arq).convert('RGBA')); H, W = a.shape[:2]; forte = a[..., 3] > 60
    d = np.diff(np.r_[0, (forte.sum(1) > 6).astype(int), 0])
    linhas = [(x, y) for x, y in zip(np.where(d == 1)[0], np.where(d == -1)[0]) if y - x >= 20]
    assert len(linhas) == len(nomes), (arq, linhas)
    for r, (y0, y1) in enumerate(linhas):
        t = max(0, y0 - 12, 0 if r == 0 else (linhas[r - 1][1] + y0) // 2)
        u = min(H, y1 + 8, H if r == len(linhas) - 1 else (y1 + linhas[r + 1][0]) // 2)
        faixa = a[t:u]; col = faixa[..., 3].astype(int).sum(0); corte = [cx[0] - 66]
        for i in range(9):  # corta na coluna mais vazia entre dois quadros
            m = (cx[i] + cx[i + 1]) // 2
            corte.append(min(range(m - 22, m + 23), key=lambda x: (col[x], abs(x - m))))
        corte.append(min(W, cx[9] + 76))
        meia = 0
        for i in range(10):
            xs = np.where((faixa[:, corte[i]:corte[i + 1], 3] > 8).any(0))[0] + corte[i]
            meia = max(meia, cx[i] - xs[0], xs[-1] + 1 - cx[i])
        meia = int(meia); fw = 2 * meia; fh = u - t; tira = np.zeros((fh, fw * 10, 4), np.uint8)
        for i in range(10):
            for x in range(max(corte[i], cx[i] - meia), min(corte[i + 1], cx[i] + meia)):
                tira[:, i * fw + x - cx[i] + meia] = faixa[:, x]
        # corpo em repouso (quadro 0), medido so na coluna central para ignorar cajados e laminas
        ys = np.where((tira[:, meia - 14:meia + 14, 3] > 60).sum(1) > 2)[0]
        buf = io.BytesIO(); Image.fromarray(tira).save(buf, 'WEBP', lossless=True, quality=90, method=5)
        yield nomes[r], {'h0': int(ys[-1] + 1 - ys[0]), 'pe': int(fh - ys[-1] - 1),
                         'src': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}


def main(pasta, saida):
    out = {}
    for (d, f), (pre, cx, nomes) in FOLHAS.items():
        for k, v in fatia(os.path.join(pasta, d, f), cx, nomes):
            out[pre + k] = v
    assert len(out) == 33, len(out)
    with open(saida, 'w') as g:
        g.write('// GERADO por scripts/fatiar_personagens.py. Copias recortadas (sem redesenho) das folhas do autor.\n')
        g.write('// j0..j5 = jogaveis; v_ = Vila de Aetherion; s_ = Safe Zone. h0 = altura do corpo; pe = linhas abaixo do pe; 10 quadros iguais.\n')
        g.write('window.PERSONAGENS={\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in out.items()) + '\n};\n')
    print({k: (v['h0'], v['pe']) for k, v in out.items()}, os.path.getsize(saida), 'bytes')


main(sys.argv[1], sys.argv[2])
