#!/usr/bin/env python3
"""Icones, efeitos e animacoes dos 36 poderes de classe, feitos so com copias dos desenhos do autor.

Uso: python3 -I scripts/fatiar_poderes.py "<pasta 'Pngs aetherion'>" assets/skills web2d/poderes_arte.js
Fontes: folha dos 36 poderes (icone + efeito), folha do Tecedor, folhas das armas de cada personagem e folha de grimorios.
Os quadros intermediarios sao os mesmos desenhos movidos, girados, ampliados ou desfeitos em blocos; os originais nao sao alterados.
Saida: <classe>/{icons,projectiles,effects,animations}/*.png e window.PODERES_ARTE = {id: {w, h, ax, ay, lw, iw, fases, src}} (lw, iw = largura do efeito e do impacto).
"""
import base64, glob, io, json, math, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

CLASSES = ['tecedor_elementos', 'portador_brasa', 'vigia_geada', 'kael_varnen', 'guardiao_aurora', 'caminhante_vazio']
IX, IY = [73, 278, 484, 689, 894, 1099], [50, 172, 294, 416, 538, 660]  # canto dos icones na folha dos 36
CAT = 'Npcs/Personagens jogaveis/8983680c*.webp'
TEC = 'Npcs/Personagens jogaveis/5840aae9*.webp'  # 6 linhas x 6 colunas: livro, livro carregado, tiro, tiro, impacto, fim
GRI = 'Armas/Grim*/*.webp'  # 6 linhas x 8 colunas
ARMA = ['Tecedor de elementos arma', 'Portador da brasa arma', 'Vigia da geada arma', 'Kael Varnen arma', 'Guardi*o da aurora arma', 'Caminhante do vazio arma']
T, G = 'T', 'G'
# id: (movimento, linha do chao 0 a 1, escala, desenho do impacto, desenho do fim); None = o proprio efeito
P = [
 [('elem_projectile', 'giro', .5, .5, None, None), ('elem_fire_burst', 'chama', .72, 1, (T, 1, 4), (T, 1, 5)), ('elem_ice_lance', 'voo', .5, .8, (T, 2, 4), (T, 2, 5)),
  ('elem_stone_prison', 'treme', .86, 1, (T, 3, 4), (T, 3, 5)), ('elem_wind_blades', 'voo', .5, .55, (T, 4, 4), (T, 4, 5)), ('elem_maelstrom_ult', 'giro', .5, 1, (T, 5, 4), (T, 5, 5))],
 [('ember_spark', 'voo', .5, .6, (T, 1, 4), (T, 1, 5)), ('ember_burst', 'chama', .86, 1, None, (T, 1, 5)), ('ember_pillar', 'chama', .92, 1, None, (T, 1, 5)),
  ('ember_meteor', 'queda', .9, 1, (T, 1, 4), (T, 1, 5)), ('ember_dragon', 'voo', .5, 1, (G, 2, 4), (T, 1, 5)), ('ember_furnace_ult', 'brilho', .62, 1, None, None)],
 [('frost_shard', 'voo', .5, .55, (T, 2, 4), (T, 2, 5)), ('frost_wave', 'onda', .85, 1, None, (T, 2, 5)), ('frost_prison', 'gelo', .88, 1, None, None),
  ('frost_lance', 'voo', .5, 1, (T, 2, 4), (T, 2, 5)), ('frost_blizzard', 'redemoinho', .8, 1, None, (T, 2, 5)), ('frost_winter_ult', 'redemoinho', .84, 1, None, None)],
 [('dark_slash', 'onda', .5, 1, None, None), ('dark_spectral', 'voo', .5, 1, None, None), ('dark_step', 'onda', .92, 1, None, None),
  ('dark_rupture', 'treme', .6, 1, None, None), ('dark_echoes', 'giro', .5, 1, None, None), ('dark_eclipse_ult', 'treme', .86, 1, None, None)],
 [('light_heal', 'brilho', .9, 1, None, None), ('light_shield', 'brilho', .5, 1, None, None), ('light_blessing', 'brilho', .86, 1, None, None),
  ('light_pulse', 'brilho', .5, 1, None, None), ('light_circle', 'brilho', .72, 1, None, None), ('light_aurora_ult', 'brilho', .88, 1, None, (G, 5, 5))],
 [('void_slash', 'brilho', .5, 1, None, None), ('void_blink', 'brilho', .92, 1, None, None), ('void_stealth', 'onda', .8, 1, None, None),
  ('void_rift', 'brilho', .5, 1, None, None), ('void_echo', 'onda', .92, 1, None, None), ('void_collapse_ult', 'giro', .5, 1, (G, 4, 4), None)]]
PROJ = {'elem_projectile', 'elem_ice_lance', 'elem_wind_blades', 'ember_spark', 'ember_dragon', 'frost_shard', 'frost_lance', 'dark_spectral'}
TY = [(15, 150), (155, 262), (275, 378), (390, 493), (508, 610), (620, 750)]  # linhas da folha do Tecedor


def pecas(m):
    """rotula objetos soltos (vizinhanca de 8)"""
    h, w = m.shape
    lab, cx = np.zeros((h, w), np.int32), [None]
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]:
            continue
        n, p, c = len(cx), [(int(y0), int(x0))], []
        lab[y0, x0] = n
        while p:
            y, x = p.pop()
            c.append((y, x))
            for yy in range(max(0, y - 1), min(h, y + 2)):
                for xx in range(max(0, x - 1), min(w, x + 2)):
                    if m[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        p.append((yy, xx))
        cx.append(np.array(c))
    return lab, cx


def justa(a):
    """corta as margens vazias"""
    y, x = np.nonzero(a[..., 3] > 10)
    return a[y.min():y.max() + 1, x.min():x.max() + 1].copy()


def limpa_texto(e, faixas):
    """tira os nomes escritos na folha: letras claras e pequenas dentro das faixas de legenda (x0, x1, y0, y1)"""
    claro = (e[..., 3] > 40) & (e[..., :3].min(-1) > 120) & (e[..., :3].max(-1).astype(int) - e[..., :3].min(-1) < 26)
    lab, cx = pecas(claro)
    for c in cx[1:]:
        (y0, x0), (y1, x1) = c.min(0), c.max(0)
        if y1 - y0 < 15 and any(a <= x0 and x1 <= b and u <= y0 and y1 <= v for a, b, u, v in faixas):
            e[max(0, y0 - 2):y1 + 3, max(0, x0 - 2):x1 + 3] = 0
    return e


def sobras(q, parte=.12):
    """tira pedacos do desenho vizinho: objetos encostados na borda do corte e bem menores que o principal"""
    lab, cx = pecas(q[..., 3] > 14)
    m = max(len(c) for c in cx[1:])
    for c in cx[1:]:
        if len(c) < m * parte and (c.min() == 0 or c[:, 0].max() == q.shape[0] - 1 or c[:, 1].max() == q.shape[1] - 1):
            q[c[:, 0], c[:, 1]] = 0
    return q


def reduz(a, s):
    if s == 1:
        return a
    p = a.astype(float)
    p[..., :3] *= p[..., 3:] / 255
    im = [Image.fromarray(p[..., i].astype(np.float32)).resize((max(1, round(a.shape[1] * s)), max(1, round(a.shape[0] * s))), Image.BOX) for i in range(4)]
    q = np.dstack([np.array(i) for i in im])
    q[..., :3] = np.where(q[..., 3:] > 0, q[..., :3] * 255 / np.maximum(q[..., 3:], 1), 0)
    q[q[..., 3] < 12] = 0
    return np.clip(q, 0, 255).astype(np.uint8)


class Tela:
    """quadro com origem fixa: todo desenho entra com a sua ancora sobre a mesma ancora"""

    def __init__(s, w, h, ax, ay):
        s.w, s.h, s.ax, s.ay = w, h, ax, ay

    def poe(s, a, fy, esc=1, gx=1, dx=0, dy=0, rot=0):
        sy, sx = esc, esc * gx
        Y, X = np.mgrid[0:s.h, 0:s.w]
        u, v = X - s.ax - dx, Y - s.ay - dy
        if rot:
            c, z = math.cos(rot), math.sin(rot)
            u, v = u * c + v * z, -u * z + v * c
        px, py = np.floor(u / sx + a.shape[1] / 2).astype(int), np.floor(v / sy + a.shape[0] * fy).astype(int)
        ok = (px >= 0) & (py >= 0) & (px < a.shape[1]) & (py < a.shape[0])
        o = np.zeros((s.h, s.w, 4), np.uint8)
        o[ok] = a[py[ok], px[ok]]
        return o


def claro(a, k):
    b = a.copy()
    b[..., :3] = np.clip(a[..., :3] * (1 + k) + 60 * k, 0, 255)
    return b


def desfaz(q, k, ax, ay, dirx, diry, n=3, abre=16):
    """desfaz o quadro em blocos de n px: parte some, o resto se afasta do centro"""
    h, w = q.shape[:2]
    o = np.zeros_like(q)
    bh, bw = h // n + 1, w // n + 1
    lim = np.random.default_rng(7).random((bh, bw))
    for by in range(bh):
        for bx in range(bw):
            b = q[by * n:by * n + n, bx * n:bx * n + n]
            if lim[by, bx] < k or not b.size or not b[..., 3].any():
                continue
            dx, dy = bx * n - ax, by * n - ay
            d = math.hypot(dx, dy) or 1
            f = k * abre * (.4 + lim[by, bx])
            x, y = round(bx * n + dx / d * f + dirx * k), round(by * n + dy / d * f + diry * k)
            if 0 <= x and 0 <= y and x + b.shape[1] <= w and y + b.shape[0] <= h:
                o[y:y + b.shape[0], x:x + b.shape[1]] = b
    return o


def move_linhas(q, f):
    o = np.zeros_like(q)
    for y in range(q.shape[0]):
        o[y] = np.roll(q[y], int(round(f(y))), 0)
    return o


def ciclo(t, M, fy, mov, n):
    base, s = t.poe(M, fy), []
    ang = lambda i: i / n * 2 * math.pi
    alt = M.shape[0] * fy
    for i in range(n):
        a = ang(i)
        if mov == 'giro':
            q = t.poe(M, .5, rot=a)
        elif mov == 'chama':  # a base fica parada e as pontas ondulam
            q = move_linhas(t.poe(M, fy, 1 + .03 * math.sin(a)), lambda y: 4 * max(0, (t.ay - y) / alt) * math.sin(y * .16 + a))
        elif mov == 'voo':  # a ponta fica firme e a cauda serpenteia
            q = move_linhas(np.transpose(base, (1, 0, 2)), lambda x: 3.2 * min(1, max(0, (t.ax + M.shape[1] * .25 - x) / M.shape[1])) * math.sin(x * .13 + a))
            q = np.transpose(q, (1, 0, 2))
        elif mov == 'onda':
            q = t.poe(M, fy, gx=1 + .05 * math.sin(a), dy=round(-1.5 * math.cos(a)))
        elif mov == 'redemoinho':  # so a parte alta gira; o gelo do chao fica parado
            q = move_linhas(base, lambda y: 6 * max(0, (t.ay - y) / alt) * math.sin(y * .22 - a))
        elif mov == 'treme':
            q = claro(t.poe(M, fy, dx=[0, 1, 0, -1][i % 4]), .1 + .1 * math.sin(a))
        elif mov == 'gelo':  # brilho diagonal atravessa os cristais
            Y, X = np.mgrid[0:t.h, 0:t.w]
            d = np.abs((X + Y) - (i / n) * (t.w + t.h))
            q = base.copy()
            q[..., :3] = np.clip(q[..., :3] + np.clip(1 - d / 18, 0, 1)[..., None] * 90, 0, 255)
        else:  # brilho
            q = claro(t.poe(M, fy, 1 + .035 * math.sin(a)), .06 + .06 * math.sin(a))
        s.append(q)
    return s


def png(a, arq):
    os.makedirs(os.path.dirname(arq), exist_ok=True)
    Image.fromarray(a).save(arq, optimize=True)


def uri(a):
    b = io.BytesIO()
    Image.fromarray(a).save(b, 'WEBP', lossless=True, quality=100, method=5)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def classe(arg):
    raiz, saida, cl = arg
    linha = P[cl]
    abre = lambda g: np.array(Image.open(glob.glob(os.path.join(raiz, g))[0]).convert('RGBA'))
    cat, tec, gri = abre(CAT), abre(TEC), abre(GRI)

    def cel(ref):
        f, r, c = ref
        q = (tec[TY[r][0]:TY[r][1], c * 224:c * 224 + 224] if f == T else gri[r * 126:r * 126 + 126, c * 168:c * 168 + 168]).copy()
        q[q[..., 3] <= 14] = 0
        return justa(sobras(q))
    arte, ico = {}, {}
    dcl = os.path.join(saida, CLASSES[cl])
    for c, (pid, mov, fy, esc, imp, fim) in enumerate(linha):
        x, y = IX[c], IY[cl]
        ic = cat[y:y + (62 if cl > 3 else 63), x:x + 63].copy()
        png(ic, f'{dcl}/icons/{pid}.png')
        ico[pid] = uri(ic)
        x0, x1 = x + 65, (IX[c + 1] - 2 if c < 5 else 1290)
        y0, y1 = max(0, y - (6 if c < 2 else 24)), min(756, y + 90)  # nas duas primeiras colunas o titulo da classe passa por cima
        e = cat[y0:y1, x0:x1].copy()
        lin = lambda q: (q - y0 - 2, q - y0 + 34)
        e = limpa_texto(e, [(-1, 28, *lin(y + 64)), (x1 - x0 - 30, x1 - x0 + 1, *lin(y + 64)), (-1, 999, -1, 9)])
        # so o efeito deste poder: fica o maior objeto e o que estiver na sua altura
        lab, cx = pecas(e[..., 3] > 14)
        maior = max(cx[1:], key=len)
        (my0, mx0), (my1, mx1) = maior.min(0), maior.max(0)
        for p in cx[1:]:
            cy, cxx = p.mean(0)
            if cy < my0 - 14 or cy > my1 + 6 or len(p) < 4:
                e[p[:, 0], p[:, 1]] = 0
        e[e[..., 3] <= 14] = 0
        M = reduz(justa(e), esc)
        png(M, f'{dcl}/{"projectiles" if pid in PROJ else "effects"}/{pid}.png')
        I = reduz(cel(imp), min(1, esc * 1.2)) if imp else M
        E = reduz(cel(fim), min(1, esc * 1.2)) if fim else I
        maxw = max(q.shape[1] for q in (M, I, E))
        fi, fe = [fy if not k else .8 if fy > .55 else .5 for k in (imp, fim)]
        alt = max(M.shape[0] * fy, I.shape[0] * fi, E.shape[0] * fe)
        bai = max(M.shape[0] * (1 - fy), I.shape[0] * (1 - fi), E.shape[0] * (1 - fe)) * 1.06 + 6
        if mov == 'giro':
            maxw = max(maxw, math.hypot(*M.shape[:2])); alt = max(alt, maxw / 2); bai = max(bai, maxw / 2)
        w = int(maxw + 28) // 2 * 2
        h = int(alt * 1.06 + bai + 22) // 2 * 2
        t = Tela(w, h, w // 2, int(alt * 1.06) + 12)
        sup = c == 5
        if pid == 'elem_projectile':  # tiro, impacto e fim proprios de cada elemento
            red = lambda q: reduz(cel(q), .55)
            L = [red((T, i, k)) for i in (1, 2, 3, 4) for k in (2, 3)] + [red((T, i, 4)) for i in (1, 2, 3, 4)] + [red((T, i, 5)) for i in (1, 2, 3, 4)]
            w = max(q.shape[1] for q in L) + 8; h = max(q.shape[0] for q in L) + 8
            t = Tela(w, h, w // 2, h // 2)
            F = {'surge': [t.poe(M, .5, s, rot=-s * 3) for s in (.3, .55, .8, 1)], 'ciclo': [t.poe(q, .5) for q in L[:8]], 'impacto': [t.poe(q, .5) for q in L[8:12]], 'fim': [t.poe(q, .5) for q in L[12:]]}
        else:
            if mov == 'queda':  # meteoro: a rocha em chamas cai; a cratera aparece no impacto
                roc = cel((T, 1, 3))
                F = {'surge': [t.poe(M, fy, s) for s in (.35, .6, .85, 1)]}
                w0 = Tela(w, h, w // 2, h // 2)
                F['ciclo'] = [move_linhas(w0.poe(reduz(roc, .72), .5, rot=math.radians(118)), lambda y, i=i: 1.6 * max(0, (h / 2 - y) / h * 2) * math.sin(y * .2 + i * 1.57)) for i in range(4)]
            else:
                F = {'surge': [t.poe(M, fy, s, gx=g) for s, g in ((.3, 1), (.55, 1.1), (.8, 1.05), (1, 1))], 'ciclo': ciclo(t, M, fy, mov, 8 if sup or mov == 'giro' else 6)}
            F['impacto'] = [claro(t.poe(I, fi, .6), .5), claro(t.poe(I, fi, 1.05 if imp else .9), .35), t.poe(I, fi)] + ([claro(t.poe(I, fi, 1.05), .1)] if sup else [])
            q, dy = t.poe(E, fe), -10 if cl in (1, 4) or pid == 'elem_fire_burst' else 8 if pid == 'elem_stone_prison' else 0
            F['fim'] = [desfaz(q, k, t.ax, t.ay - (alt * .45 if fy > .55 else 0), 0, dy) for k in (.18, .4, .62, .82)]
        fases, qs = {}, []
        for k, v in F.items():
            fases[k] = [len(qs), len(v)]
            qs += v
        assert all((q[..., 3] > 0).sum() > 12 for q in qs), pid + ': quadro vazio'
        f = np.concatenate(qs, 1)
        png(f, f'{dcl}/animations/{pid}.png')
        arte[pid] = {'w': t.w, 'h': t.h, 'ax': t.ax, 'ay': t.ay, 'lw': M.shape[1], 'iw': I.shape[1], 'lh': M.shape[0], 'n': len(qs), 'fases': fases, 'src': uri(f)}
    # conjuracao: a arma do personagem, 6 quadros desenhados pelo autor (repouso, carga, disparo, impacto, fim)
    a = abre(f'Npcs/Personagens jogaveis/{ARMA[cl]}/*.webp')
    vao = ~(a[..., 3] > 24).any(0)
    qs = []
    for i in range(6):
        lim = []
        for k in (i, i + 1):  # corta no vao mais proximo do passo de 168 px
            m = min(range(max(0, k * 168 - 14), min(1343, k * 168 + 20)), key=lambda x: (not vao[x], int(a[:, x, 3].sum()) // 400, abs(x - k * 168 - 6)))
            lim.append(m)
        q = sobras(a[:, lim[0]:lim[1]].copy(), .3)
        yy = np.nonzero((a[..., 3] > 24).any(1))[0]
        qs.append(reduz(q[yy.min():yy.max() + 1], .5))
    w, h = max(q.shape[1] for q in qs), max(q.shape[0] for q in qs)
    t = Tela(w, h, w // 2, h // 2)
    f = np.concatenate([t.poe(q, .5) for q in qs], 1)
    png(f, f'{dcl}/animations/conjuracao.png')
    arte[f'conj{cl}'] = {'w': w, 'h': h, 'ax': w // 2, 'ay': h // 2, 'lw': w, 'lh': h, 'n': 6, 'fases': {'ciclo': [0, 6]}, 'src': uri(f)}
    return arte, ico


def main(raiz, saida, js):
    arte, ico = {}, {}
    with Pool(min(3, os.cpu_count() or 1)) as pool:
        for a, i in pool.imap(classe, [(raiz, saida, c) for c in range(6)]):
            arte.update(a)
            ico.update(i)
    with open(js, 'w') as f:
        f.write('// Gerado por scripts/fatiar_poderes.py: arte do autor para os 36 poderes. Nao editar a mao.\n')
        f.write('window.PODERES_ARTE=' + json.dumps(arte, separators=(',', ':')) + ';\nwindow.PODERES_ICO=' + json.dumps(ico, separators=(',', ':')) + ';\n')


main(*sys.argv[1:4])
