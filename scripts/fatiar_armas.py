#!/usr/bin/env python3
"""As 92 armas do jogo, feitas so com copias dos desenhos do autor (nada e redesenhado).

Uso: python3 -I scripts/fatiar_armas.py "<pasta 'Pngs aetherion'>" assets/weapons web2d/armas_arte.js
Fontes: 14 folhas Armas/<Familia>/ (6 armas x 8 quadros), a folha das seis armas grandes e as folhas das armas dos personagens.
Saida: <familia>/<id>.png (arma), icons/<id>.png (63x63), projectiles/<id>.png, catalogo_armas.png e
window.ARMAS_ARTE = {id: {src, w, h, gx, gy, ang, len, ico, iw, ih, tiro?: {src, w, h}}}.
gx, gy = ponto do cabo onde a mao segura; ang = angulo do cabo para a ponta (y para baixo); len = distancia cabo-ponta.
"""
import base64, glob, hashlib, io, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

PW, PH = 168, 126  # passo dos quadros nas folhas
LADO, FOLGA, ICO = 120, 134, 63  # acima de FOLGA reduz para LADO; ate FOLGA fica no tamanho original, que e mais nitido
# familia: pasta, linhas, coluna do repouso, limiar de alfa, modo do eixo, fracao da mao, [fracoes do trecho reto do cabo]
FAM = {
    'adaga': ('Adagas', 'aco osso veneno gelo sombra luz', 0, 200, 'ponta', .17),
    'arco': ('Arcos', 'madeira natureza gelo sombra raio luz', 2, 150, 'arco', 0),
    'besta': ('Bestas', 'madeira bronze gelo fogo sombra luz', 0, 200, 'besta', 0),
    'cajado': ('Cajados', 'madeira natureza fogo gelo vazio luz', 0, 200, 'haste', .36),
    'cetro': ('Cetros', 'madeira natureza fogo gelo vazio luz', 0, 200, 'haste', .27),
    'escudo': ('Escudos', 'madeira bronze fogo gelo vazio luz', 0, 200, 'centro', 0),
    'espada': ('Espadas', 'aco bronze fogo gelo vazio luz', 0, 200, 'ponta', .16),
    'espadao': ('Espad*es', 'aco serrilhado fogo gelo vazio luz', 0, 200, 'ponta', .15),
    'foice': ('Foices', 'ferro osso sombra gelo fogo luz', 0, 200, 'haste', .33),
    'grimorio': ('Grim*rios', 'comum natureza fogo gelo vazio luz', 7, 200, 'centro', 0),
    'lanca': ('Lan*as', 'ferro bronze agua gelo fogo luz', 0, 200, 'ponta', .36),
    'machado': ('Machados', 'aco tribal sombra fogo gelo luz', 0, 200, 'haste', .25),
    'duplo': ('Machados duplos', 'aco tribal sombra fogo gelo luz', 7, 200, 'haste', .25),
    'martelo': ('Martelos', 'aco bronze pedra fogo gelo luz', 0, 200, 'haste', .25),
}
INICIAIS = {'arma_cajado_natureza': 'cajado_elemental', 'arma_cajado_fogo': 'fogo', 'arma_cajado_gelo': 'gelo'}
# ajustes por arma: col (quadro mais limpo), t (limiar), mais (n de pecas soltas que fazem parte do desenho), f (fracao da mao), g/p (cabo e ponta marcados a mao, px na folha)
AJ = {
    'arma_arco_gelo': dict(t=190), 'arma_arco_luz': dict(t=190, g=(435, 693), p=(462, 693)),
    'arma_besta_fogo': dict(t=235), 'arma_cajado_madeira': dict(mais=1), 'arma_cajado_natureza': dict(mais=1), 'arma_cajado_fogo': dict(t=235), 'arma_cajado_vazio': dict(mais=1),
    'arma_cetro_vazio': dict(mais=1), 'arma_escudo_luz': dict(mais=1), 'arma_espadao_fogo': dict(t=235), 'arma_lanca_agua': dict(col=7),
    'arma_foice_luz': dict(g=(62, 719), p=(118, 661)),
    # cabos curvos: v = vetor da mao ate o topo do cabo
    'arma_duplo_aco': dict(v=(60, -61)), 'arma_duplo_tribal': dict(v=(49, -67)), 'arma_duplo_fogo': dict(v=(56, -57)), 'arma_machado_fogo': dict(v=(57, -62)), 'arma_machado_tribal': dict(v=(59, -64)),
    'arma_machado_luz': dict(mais=1), 'arma_martelo_luz': dict(mais=1),
}
for _i, _n in enumerate('madeira bronze gelo fogo sombra luz'.split()):
    AJ.setdefault('arma_besta_' + _n, {}).update(g=(62, 84 + PH * _i), p=(122, 40 + PH * _i))
# seis armas grandes: faixa x0, x1 na folha, modo, fracao da mao, limiar, pecas soltas
GRANDES = {'espada_obscura': (680, 880, 'ponta', .14, 252, 0), 'cetro_aurora': (866, 1130, 'haste', .3, 200, 1), 'adaga_vazio': (1146, 1290, 'ponta', .2, 200, 0)}
# reliquias: pasta, faixa x0, x1, modo, fracao da mao, limiar, pecas soltas
RELIQ = {'reliquia_tecedor': ('Tecedor de elementos arma', 0, 172, 'centro', 0, 200, 0), 'reliquia_brasa': ('Portador da brasa arma', 0, 172, 'ponta', .16, 245, 0),
         'reliquia_geada': ('Vigia da geada arma', 0, 172, 'ponta', .3, 200, 0), 'reliquia_kael': ('Kael Varnen arma', 1016, 1172, 'ponta', .17, 200, 0),
         'reliquia_vazio': ('Caminhante do vazio arma', 1170, 1330, 'ponta', .15, 200, 0)}
# projeteis: coluna, x0, x1 na folha; corte = (x fim do cabo, y do eixo, meia altura) apaga o resto do cabo; so = recorte (y0, y1)
TIRO = {
    'arma_arco_madeira': (6, {}), 'arma_arco_natureza': (6, {}), 'arma_arco_gelo': (6, {}), 'arma_arco_sombra': (6, {}), 'arma_arco_raio': (6, {}), 'arma_arco_luz': (6, {}),
    'arma_besta_bronze': (7, {}), 'arma_besta_gelo': (7, {}), 'arma_besta_fogo': (7, {}), 'arma_besta_sombra': (7, {}), 'arma_besta_luz': (7, {}),
    'arma_cajado_madeira': (5, {}), 'arma_cajado_natureza': (5, dict(x0=912, some=8)), 'arma_cajado_fogo': (5, dict(x0=896, some=26)), 'arma_cajado_gelo': (5, dict(x0=902, some=22)),
    'arma_cajado_vazio': (5, dict(x0=932, some=16)), 'arma_cajado_luz': (6, dict(espelho=1094)),
    'arma_cetro_madeira': (5, {}), 'arma_cetro_natureza': (5, dict(x0=950, y0=181, y1=203, firme=200)), 'arma_cetro_fogo': (5, dict(corte=(900, 321, 12))), 'arma_cetro_gelo': (5, dict(corte=(886, 446, 9))),
    'arma_cetro_vazio': (5, {}), 'arma_cetro_luz': (5, dict(espelho=938)),
    'arma_grimorio_comum': (5, {}), 'arma_grimorio_natureza': (5, {}), 'arma_grimorio_fogo': (5, {}), 'arma_grimorio_gelo': (5, {}), 'arma_grimorio_vazio': (5, {}), 'arma_grimorio_luz': (5, {}),
}


def abre(raiz, padrao):
    f = sorted(glob.glob(os.path.join(raiz, padrao)))
    assert len(f) == 1, (padrao, f)
    return np.array(Image.open(f[0]).convert('RGBA'))


def pecas(m):
    """objetos soltos (vizinhanca de 8), do maior para o menor"""
    h, w = m.shape
    falta, cx = m.copy(), []
    for y0, x0 in zip(*np.nonzero(m)):
        if not falta[y0, x0]:
            continue
        falta[y0, x0] = False
        p, c = [(int(y0), int(x0))], []
        while p:
            y, x = p.pop()
            c.append((y, x))
            for yy in range(max(0, y - 1), min(h, y + 2)):
                for xx in range(max(0, x - 1), min(w, x + 2)):
                    if falta[yy, xx]:
                        falta[yy, xx] = False
                        p.append((yy, xx))
        cx.append(np.array(c))
    return sorted(cx, key=len, reverse=True)


def viz(m):
    """mascara crescida em 1 px"""
    p = np.pad(m, 1)
    return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | m


def isola(q, dentro, t, mais=0, nome=''):
    """so a arma: a maior peca opaca do quadro (e as soltas pedidas) com 1 px de contorno; brilho e fumaca ficam de fora"""
    cx = [c for c in pecas(q[..., 3] >= t) if dentro[0] <= c[:, 1].mean() < dentro[1] and dentro[2] <= c[:, 0].mean() < dentro[3]]
    if os.environ.get('VER') and len(cx) > 1 and len(cx[1]) > 25:
        print(nome, [(len(c), *c.min(0).tolist(), *c.max(0).tolist()) for c in cx[:6] if len(c) > 25])
    m = np.zeros(q.shape[:2], bool)
    for c in cx[:1 + mais]:
        m[c[:, 0], c[:, 1]] = True
    o = q.copy()
    o[~(m | (viz(m) & (q[..., 3] >= 90)))] = 0
    o[o[..., 3] >= 232, 3] = 255
    return o, m


def junta(o, m, borda=1):
    y, x = np.nonzero(o[..., 3])
    y0, x0 = y.min(), x.min()
    b = np.pad(o[y0:y.max() + 1, x0:x.max() + 1], ((borda, borda), (borda, borda), (0, 0)))
    return b, x0 - borda, y0 - borda


def reduz(a, s):
    """reducao por area com borda firme e contraste devolvido, para continuar pixel art nitida"""
    if s >= 1:
        return a
    p = a.astype(np.float32)
    p[..., :3] *= p[..., 3:] / 255
    w, h = max(1, round(a.shape[1] * s)), max(1, round(a.shape[0] * s))
    q = np.dstack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.BOX)) for i in range(4)])
    al = q[..., 3:]
    c = np.where(al > 0, q[..., :3] * 255 / np.maximum(al, 1), 0)
    d = np.pad(np.dstack([q[..., :3], al]), ((1, 1), (1, 1), (0, 0)))
    v = sum(d[1 + i:h + 1 + i, 1 + j:w + 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1))
    media = v[..., :3] * 255 / np.maximum(v[..., 3:], 1)
    c = c + (c - media) * .45
    al = np.clip((al - 70) * 1.75, 0, 255)
    return np.clip(np.dstack([np.where(al > 0, c, 0), al]) + .5, 0, 255).astype(np.uint8)


def eixo(a, modo, f, dx=1, dy=-1):
    """ponto da mao, angulo e alcance medidos no proprio desenho"""
    h, w = a.shape[:2]
    if modo == 'centro':
        y, x = np.nonzero(a[..., 3] > 128)
        return (x.min() + x.max()) / 2, (y.min() + y.max()) / 2, 0., (x.max() - x.min()) / 2
    y, x = np.nonzero(a[..., 3] > 128)
    if modo == 'arco':  # meio da madeira; a flecha sai para a direita
        k = (abs(y - (y.min() + y.max()) / 2) < 5) & (x > x.min() + 8)
        gx, gy = x[k].mean(), (y.min() + y.max()) / 2
        return gx, gy, 0., x.max() - gx
    n = math.hypot(dx, dy)
    ux, uy = dx / n, dy / n
    for _ in range(3):
        t = x * ux + y * uy
        t0, t1 = t.min(), t.max()
        corte = lambda k, e=2.5: (x[abs(t - t0 - k * (t1 - t0)) < e].mean(), y[abs(t - t0 - k * (t1 - t0)) < e].mean())
        g = corte(f)
        if modo == 'haste':  # direcao do trecho reto do cabo
            a0, a1 = corte(max(.08, f - .17)), corte(f + .17)
            vx, vy = a1[0] - a0[0], a1[1] - a0[1]
        else:
            k = t >= t1 - 1.2
            vx, vy = x[k].mean() - g[0], y[k].mean() - g[1]
        n = math.hypot(vx, vy)
        ux, uy = vx / n, vy / n
    t = x * ux + y * uy
    return g[0], g[1], math.atan2(uy, ux), t.max() - (g[0] * ux + g[1] * uy)


def icone(a):
    y, x = np.nonzero(a[..., 3] > 0)
    a = a[y.min():y.max() + 1, x.min():x.max() + 1]
    a = reduz(a, min(1, (ICO - 2) / max(a.shape[:2])))
    o = np.zeros((ICO, ICO, 4), np.uint8)
    y, x = (ICO - a.shape[0]) // 2, (ICO - a.shape[1]) // 2
    o[y:y + a.shape[0], x:x + a.shape[1]] = a
    return o


def png(a):
    """PNG com paleta de ate 256 cores (transparencia real); RGBA cheio se a paleta estragar o desenho"""
    im, b = Image.fromarray(a), io.BytesIO()
    p = im.quantize(256, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q = np.array(p.convert('RGBA')).astype(int)
    v = a[..., 3] > 0
    erro = np.abs(q - a)[v].mean() if v.any() else 0
    ruim = erro > 2.5 or (q[~v][:, 3] > 0).any()
    (im if ruim else p).save(b, 'PNG', optimize=True)
    return b.getvalue()


def grava(b, *arq):
    arq = os.path.join(*arq)
    os.makedirs(os.path.dirname(arq), exist_ok=True)
    with open(arq, 'wb') as f:
        f.write(b)
    return 'data:image/png;base64,' + base64.b64encode(b).decode()


def tiro(a, col, lin, x0=None, x1=None, y0=None, y1=None, corte=None, espelho=None, some=0, firme=0, maxw=96):
    """so o projetil, com o brilho; o que encosta no quadro vizinho e o resto do cabo saem"""
    X0 = col * PW + 6 if x0 is None else x0
    X1 = min(1344, col * PW + PW + 2) if x1 is None else x1
    Y0 = lin * PH + 2 if y0 is None else y0
    Y1 = min(756, lin * PH + PH + 2) if y1 is None else y1
    q = a[Y0:Y1, X0:X1].copy()
    if corte:  # cabo: apaga ate x, terminando em bico
        cx, cy, meia = corte
        Y, X = np.mgrid[Y0:Y1, X0:X1]
        q[(X < cx + np.abs(Y - cy) * .9) & (np.abs(Y - cy) <= meia)] = 0
    if espelho:  # estrela simetrica com o cabo por cima de um lado: o lado livre, copiado, cobre o outro
        c = espelho - X0
        n = min(c, q.shape[1] - c - 1)
        q[:, c - n:c] = q[:, c + 1:c + n + 1][:, ::-1]
        q[:, :c - n] = 0
    if some:  # a cauda cortada termina sumindo, sem quina
        q[:, :some, 3] = (q[:, :some, 3] * (np.arange(some) + .5) / some).astype(np.uint8)
    if firme:  # sem brilho em volta
        q, _ = isola(q, (0, q.shape[1], 0, q.shape[0]), firme)
    q[q[..., 3] < 26] = 0
    m = np.zeros(q.shape[:2], bool)
    cx = pecas(q[..., 3] > 0)
    for c in cx:
        if len(c) >= 6 or c is cx[0]:
            m[c[:, 0], c[:, 1]] = True
    q[~m] = 0
    q, _, _ = junta(q, m)
    return reduz_brilho(q, min(1, maxw / q.shape[1]))


def reduz_brilho(a, s):
    if s >= 1:
        return a
    p = a.astype(np.float32)
    p[..., :3] *= p[..., 3:] / 255
    w, h = max(1, round(a.shape[1] * s)), max(1, round(a.shape[0] * s))
    q = np.dstack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.BOX)) for i in range(4)])
    q[..., :3] = np.where(q[..., 3:] > 0, q[..., :3] * 255 / np.maximum(q[..., 3:], 1), 0)
    q[q[..., 3] < 20] = 0
    return np.clip(q + .5, 0, 255).astype(np.uint8)


def catalogo(arte, imgs, arq, fundo=(40, 70, 45), tinta=(255, 255, 255)):
    cw, ch, n = 132, 146, 12
    lin = math.ceil(len(arte) / n)
    im = Image.new('RGB', (cw * n, ch * lin), fundo)
    d = ImageDraw.Draw(im)
    for i, k in enumerate(arte):
        a = Image.fromarray(imgs[k])
        x, y = i % n * cw, i // n * ch
        im.paste(a, (x + (cw - a.width) // 2, y + 4 + (124 - a.height) // 2), a)
        t = k.replace('arma_', '') if len(k) > 21 else k
        d.text((x + (cw - d.textlength(t)) // 2, y + ch - 14), t, fill=tinta)
    im.save(arq, optimize=True)


def main(raiz, saida, js):
    arte, imgs, tiros = {}, {}, {}

    def poe(pasta, k, a, ox, oy, modo, f, g=None, p=None, d=(1, -1), par=None, tq=None, v=None):
        s = 1 if max(a.shape[:2]) <= FOLGA else LADO / max(a.shape[:2])
        r = reduz(a, s) if s < 1 else a
        if g:  # cabo e ponta marcados a mao na folha
            gx, gy = (g[0] - ox) * r.shape[1] / a.shape[1], (g[1] - oy) * r.shape[0] / a.shape[0]
            px, py = (p[0] - ox) * r.shape[1] / a.shape[1], (p[1] - oy) * r.shape[0] / a.shape[0]
            ang, ln = math.atan2(py - gy, px - gx), math.hypot(px - gx, py - gy)
        else:
            gx, gy, ang, ln = eixo(r, modo, f, *d)
            if v:
                ang, ln = math.atan2(v[1], v[0]), math.hypot(*v)
        ic = icone(a if par is None else par)
        e = {'src': grava(png(r), saida, pasta, k + '.png'), 'w': r.shape[1], 'h': r.shape[0], 'gx': round(float(gx), 1), 'gy': round(float(gy), 1), 'ang': round(float(ang), 3), 'len': round(float(ln), 1),
             'ico': grava(png(ic), saida, 'icons', k + '.png'), 'iw': ICO, 'ih': ICO}
        if tq is not None:
            e['tiro'] = {'src': grava(png(tq), saida, 'projectiles', k + '.png'), 'w': tq.shape[1], 'h': tq.shape[0]}
            tiros[k] = tq
        arte[k], imgs[k] = e, r

    for fam, (pasta, ids, col, t, modo, f) in FAM.items():
        a = abre(raiz, f'Armas/{pasta}/*.webp')
        for lin, nome in enumerate(ids.split()):
            k = f'arma_{fam}_{nome}'
            j = AJ.get(k, {})

            def quadro(c, **kw):
                x0, y0 = max(0, c * PW - 8), max(0, lin * PH - 8)
                q = a[y0:lin * PH + PH + 8, x0:c * PW + PW + 12]
                o, m = isola(q, (c * PW - x0, c * PW - x0 + PW, lin * PH - y0, lin * PH - y0 + PH), kw.get('t', t), kw.get('mais', 0), k)
                o, ox, oy = junta(o, m)
                return o, ox + x0, oy + y0
            o, ox, oy = quadro(j.get('col', col), **j)
            par = quadro(0, t=j.get('tpar', t), mais=j.get('maispar', 0))[0] if fam == 'duplo' else None
            tq = tiro(a, TIRO[k][0], lin, **TIRO[k][1]) if k in TIRO else None
            poe(fam, INICIAIS.get(k, k), o, ox, oy, modo, j.get('f', f), j.get('g'), j.get('p'), (1, -1), par, tq, j.get('v'))
    a = abre(raiz, 'Armas/1f6db551*.webp')
    for k, (x0, x1, modo, f, t, mais) in GRANDES.items():
        q = a[:, x0:x1]
        o, m = isola(q, (0, x1 - x0, 0, 756), t, mais, k)
        o, ox, oy = junta(o, m)
        poe('iniciais', k, o, ox, oy, modo, f, d=(0, -1))
    for k, (pasta, x0, x1, modo, f, t, mais) in RELIQ.items():
        a = abre(raiz, f'Npcs/Personagens jogaveis/{pasta}/*.webp')
        o, m = isola(a[:, x0:x1], (0, x1 - x0, 0, 756), t, mais, k)
        o, ox, oy = junta(o, m)
        poe('reliquias', k, o, ox, oy, modo, f)
    with open(js, 'w') as f:
        f.write('// Gerado por scripts/fatiar_armas.py: arte do autor para as 92 armas. Nao editar a mao.\nwindow.ARMAS_ARTE=' + json.dumps(arte, separators=(',', ':')) + ';\n')
    catalogo(arte, imgs, os.path.join(saida, 'catalogo_armas.png'))
    confere(arte, imgs, tiros)


def confere(arte, imgs, tiros):
    assert len(arte) == 92 and sum(k.startswith('arma_') for k in arte) == 81 and sum(k.startswith('reliquia_') for k in arte) == 5, len(arte)
    vis = {}
    for k, a in imgs.items():
        e = arte[k]
        assert (a[..., 3] > 200).sum() > 300, k + ': vazia'
        assert max(e['w'], e['h']) <= FOLGA, (k, e['w'], e['h'])
        assert a[..., 3][[0, 0, -1, -1], [0, -1, 0, -1]].max() < 128, k + ': canto cheio'
        for b in (a[0], a[-1], a[:, 0], a[:, -1]):
            assert (b[:, 3] > 200).mean() < .35, k + ': borda cheia'
        assert 0 <= e['gx'] < e['w'] and 0 <= e['gy'] < e['h'] and e['len'] > 8, k + ': cabo fora'
        for campo in ('src', 'ico'):
            h = hashlib.sha256(e[campo].encode()).hexdigest()
            assert h not in vis, (k, vis.get(h), campo)
            vis[h] = k
        n = np.array(Image.open(io.BytesIO(base64.b64decode(e['src'].split(',')[1]))).convert('RGBA'))
        assert n.shape == a.shape and (n[..., 3] == 0).mean() > .2, k + ': sem transparencia'
    for k, a in tiros.items():
        assert (a[..., 3] > 60).sum() > 60, k + ': projetil vazio'
    print(len(arte), 'armas,', len(tiros), 'projeteis')


if __name__ == '__main__':
    main(*sys.argv[1:4])
