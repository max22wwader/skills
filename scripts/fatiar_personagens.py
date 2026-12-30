#!/usr/bin/env python3
"""Recorta COPIAS das folhas de personagens (jogaveis, Vila de Aetherion, Safe Zone, moradores das tres vilas e professores) e grava web2d/personagens.js.

Uso: python3 -I scripts/fatiar_personagens.py "<pasta 'Pngs aetherion mundo aberto/Npcs'>" web2d/personagens.js
Os originais sao abertos so para leitura. Os pixels nao sao redesenhados nem redimensionados (WebP sem perda).
"""
import base64, io, json, os, re, sys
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

# profissoes: folha -> (altura de referencia do corpo em px, {id do NPC: (topo da linha, base, x do corpo dentro da celula em cada quadro)}).
# Cada folha tem 10 celulas iguais; as linhas de caminhada, retratos e itens soltos ficaram de fora.
P = lambda ini, meio: [ini] + [meio] * 8 + [ini]
PROF = {
 'Ferreiros/Npc/Gemini_Generated_Image_2a3d8f357f1fc9da.png': (134, {'vila1_ferreiro': (282, 422, P(135, 135)), 'vila3_ferreiro': (652, 783, P(92, 92)), 'vila2_ferreiro': (830, 969, P(110, 110))}),
 'Comerciantes/Npc/Gemini_Generated_Image_677dfe43a35342cd.png': (235, {'vila3_comerciante': (39, 269, P(115, 115)), 'vila1_comerciante': (611, 847, P(115, 115)), 'vila2_comerciante': (1182, 1428, P(115, 115))}),
 'Fazendeiros/Npc/Gemini_Generated_Image_066bec44f5dd5c13.png': (124, {'vila1_fazendeiro': (295, 424, P(135, 110)), 'vila3_fazendeiro': (652, 785, P(135, 113)), 'vila2_fazendeiro': (832, 962, P(135, 113))}),
 'Alquimistas/Npc/ce27b844-8485-4cf0-b91b-c02a5aee5e27.webp': (150, {'vila3_alquimista': (39, 193, P(57, 57)), 'vila1_alquimista': (478, 623, P(57, 57)), 'vila2_alquimista': (687, 838, P(57, 57))}),
 'Taverneiros/Npc/a34b3542-582e-44f8-b589-75a330897ae4.webp': (142, {'vila1_taverneiro': (24, 164, P(57, 57)), 'vila2_taverneiro': (194, 340, P(57, 57)), 'vila3_taverneiro': (708, 856, P(57, 57))}),
 'Professores de magia/Npc/48f7e6b3-1692-48ec-977c-434f7689ffc1.webp': (122, {'escola_elemental': (214, 335, P(57, 57)), 'escola_natural': (543, 684, P(57, 57)), 'escola_arcana': (729, 854, P(57, 57))}),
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


def fatia_prof(arq, ref, linhas):
    a = np.array(Image.open(arq).convert('RGBA')); H, W = a.shape[:2]; cel = W / 10
    for k, (y0, y1, corpo) in linhas.items():
        t, u = max(0, y0 - 6), min(H, y1 + 6); faixa = a[t:u]; col = faixa[..., 3].astype(int).sum(0); corte = [0]
        for i in range(1, 10):
            m = round(cel * i); corte.append(min(range(m - 8, m + 9), key=lambda x: (col[x], abs(x - m))))
        corte.append(W); cx = [round(cel * i + corpo[i]) for i in range(10)]; meia = 0
        for i in range(10):
            xs = np.where((faixa[:, corte[i]:corte[i + 1], 3] > 8).any(0))[0] + corte[i]
            meia = max(meia, cx[i] - xs[0], xs[-1] + 1 - cx[i])
        meia = int(meia); fw = 2 * meia; fh = u - t; tira = np.zeros((fh, fw * 10, 4), np.uint8)
        for i in range(10):
            for x in range(corte[i], corte[i + 1]):
                q = x - cx[i] + meia
                if 0 <= q < fw: tira[:, i * fw + q] = faixa[:, x]
        ys = np.where((tira[:, :fw, 3] > 60).sum(1) > 2)[0]; c = max(6, ref // 8)
        topo = np.where((tira[:, meia - c:meia + c, 3] > 60).sum(1) > 2)[0][0]
        buf = io.BytesIO(); Image.fromarray(tira).save(buf, 'WEBP', lossless=True, quality=90, method=5)
        yield 'p_' + k, {'h0': int(ys[-1] + 1 - topo), 'pe': int(fh - ys[-1] - 1), 'ref': ref,
                         'src': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}


# os seis jogaveis SEM arma (a arma equipada e desenhada pelo jogo). A folha tem fundo preto: sai so o preto ligado a borda.
SEM = ('Personagens jogaveis', 'a7fcb33d-a9db-4988-a0ae-76316948288f.webp')
CX_SEM = [127, 257, 380, 494, 608, 730, 846, 970, 1095, 1206]


def fatia_sem(arq):
    from PIL import ImageFilter
    a = np.array(Image.open(arq).convert('RGB')); H, W = a.shape[:2]; lum = a.max(2).astype(int)
    escuro = lum <= 15; fora = np.zeros((H, W), bool); fora[0] = fora[-1] = True; fora[:, 0] = fora[:, -1] = True; fora &= escuro
    while True:
        n = fora.copy(); n[1:] |= fora[:-1]; n[:-1] |= fora[1:]; n[:, 1:] |= fora[:, :-1]; n[:, :-1] |= fora[:, 1:]; n &= escuro
        if n.sum() == fora.sum(): break
        fora = n
    linhas = [(48, 148), (166, 272), (292, 388), (408, 504), (518, 616), (634, 730)]
    for r, (t, u) in enumerate(linhas):
        fw = 132; tira = np.zeros((u - t, fw * 10, 4), np.uint8)
        for i, c in enumerate(CX_SEM):
            x0, x1 = max(0, c - 66), min(W, c + 66)
            if i: x0 = max(x0, (CX_SEM[i - 1] + c) // 2)
            if i < 9: x1 = min(x1, (CX_SEM[i + 1] + c) // 2)
            m = ~fora[t:u, x0:x1]; cel = np.dstack([a[t:u, x0:x1], np.where(m, 255, 0).astype(np.uint8)])
            tira[:, i * fw + x0 - c + 66: i * fw + x1 - c + 66] = cel
        # tira pontos soltos de compressao (menos de 3 vizinhos opacos)
        al = tira[..., 3] > 0
        for _ in range(3):
            v = sum(np.roll(np.roll(al, dy, 0), dx, 1).astype(int) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) - 1; al &= v >= 3
        tira[~al] = 0
        ys = np.where(al[:, 66 - 14:66 + 14].sum(1) > 2)[0]; buf = io.BytesIO(); Image.fromarray(tira).save(buf, 'WEBP', lossless=True, quality=90, method=5)
        yield 'd%d' % r, {'h0': int(ys[-1] + 1 - ys[0]), 'pe': int(u - t - ys[-1] - 1), 'src': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}


def main(pasta, saida):
    out = {}
    for (d, f), (pre, cx, nomes) in FOLHAS.items():
        for k, v in fatia(os.path.join(pasta, d, f), cx, nomes):
            out[pre + k] = v
    for f, (ref, linhas) in PROF.items():
        out.update(fatia_prof(os.path.join(pasta, f), ref, linhas))
    out.update(fatia_sem(os.path.join(pasta, *SEM)))
    assert len(out) == 57, len(out)
    # d4 (Cavaleiro) e d5 (Vazio) tem recorte corrigido a mao (brilho sem fundo preto, arco inteiro, celulas de 152 px):
    # vale o que ja esta no arquivo; use --refazer para recortar de novo da folha original
    if os.path.exists(saida) and '--refazer' not in sys.argv:
        atual = open(saida, encoding='utf-8').read()
        for k in ('d4', 'd5'):
            m = re.search(r'"%s":(\{[^{}]*\})' % k, atual)
            if m:
                out[k] = json.loads(m[1])
    with open(saida, 'w') as g:
        g.write('// GERADO por scripts/fatiar_personagens.py. Copias recortadas (sem redesenho) das folhas do autor.\n')
        g.write('// j0..j5 = jogaveis; d0..d5 = os mesmos sem arma; v_ = Vila de Aetherion; s_ = Safe Zone; p_ = moradores e professores. h0 = altura do corpo; pe = linhas abaixo do pe; 10 quadros iguais.\n')
        g.write('window.PERSONAGENS={\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in out.items()) + '\n};\n')
    print({k: (v['h0'], v['pe']) for k, v in out.items()}, os.path.getsize(saida), 'bytes')


main(sys.argv[1], sys.argv[2])
