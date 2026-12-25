#!/usr/bin/env python3
"""Tiras de GOLPE das armas, feitas so com copias dos quadros de ataque do autor (nada e redesenhado).

Uso: python3 -I scripts/fatiar_golpes.py "<pasta 'Pngs aetherion'>" assets/weapons/animations web2d/armas_golpes.js [pasta de provas]
Saida: <id>.png e window.ARMAS_GOLPE = {id: {n, w, h, gx, gy, gira, src}}: n quadros de w x h lado a lado.
O golpe vai para a direita (+x), de cima para baixo; gx, gy = ponto do cabo na mao, igual em todos os quadros.
gira 1 = girar a tira para a mira; 0 (escudos) = so espelhar para a esquerda.
"""
import base64, glob, io, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

PW, PH = 168, 126  # passo dos quadros nas folhas
MIN = 6            # alfa abaixo disto e sujeira invisivel
# Quadro = (coluna, copia, angulo final do cabo para a ponta em graus, y para baixo).
# Copias exatas, sem reamostrar: '' igual, 'h' espelho, 'e' giro de 90 anti-horario, 'd' giro de 90 horario,
# 'x' espelho em torno do cabo a -45 (troca o lado da lamina), 'xe' = 'x' e depois 'e'.
E45, E135 = -45, -135
FAM = {
    'espada': ('Espadas', 'aco bronze fogo gelo vazio luz', .16, [(2, '', E135), (3, '', E45), (5, '', 16), (6, '', 16), (7, '', 0)]),
    'espadao': ('Espad*es', 'aco serrilhado fogo gelo vazio luz', .15, [(1, '', E45), (3, '', -24), (4, '', 20), (5, '', 20), (7, '', 20)]),
    'foice': ('Foices', 'ferro osso sombra gelo fogo luz', .33, [(1, 'xe', E135), (3, '', E45), (4, '', 40), (5, 'h', 48), (6, 'h', 48)]),
    'lanca': ('Lan*as', 'ferro bronze agua gelo fogo luz', .36, [(1, '', E45), (3, '', 0), (4, '', 0), (5, '', 10), (6, '', -22)]),
    'machado': ('Machados', 'aco tribal sombra fogo gelo luz', .25, [(1, 'e', E135), (2, '', E45), (4, '', 18), (5, '', 18), (6, '', 18)]),
    'duplo': ('Machados duplos', 'aco tribal sombra fogo gelo luz', .25, [(7, 'e', E135), (7, '', E45), (6, '', 22), (4, '', 45), (5, 'e', 'par')]),
    'martelo': ('Martelos', 'aco bronze pedra fogo gelo luz', .25, [(1, 'e', E135), (2, '', E45), (3, '', 16), (4, '', 16), (7, '', E45)]),
    'escudo': ('Escudos', 'madeira bronze fogo gelo vazio luz', 0, [(3, '', 'meio'), (4, '', 'meio'), (5, '', 'meio'), (6, '', 'meio'), (7, '', 'meio')]),
    'adaga': ('Adagas', 'aco osso veneno gelo sombra luz', .17, [(0, '', E45), (4, 'm', 0), (5, 'm', 0), (6, 'm', 28), (7, '', 42)]),
}
TROCA = {
    'arma_machado_aco': {0: (3, 'd', -115)},
    'arma_foice_luz': {1: (3, 'x', E45)},
    'arma_duplo_tribal': {3: None},  # a coluna 4 desta linha volta a mostrar o par erguido
    'arma_adaga_osso': {1: (5, 'm', -30), 2: (4, 'm', 8), 3: (3, '', 38)},
}
# reliquias: pasta, reducao, fracao da mao, [(x0, x1, copia, angulo, 'ponta' = medir da ponta)]
RELIQ = {
    'reliquia_brasa': ('Portador da brasa arma', .16, [(168, 336, E45, 0), (337, 505, E45, 0), (505, 673, 45, 0), (673, 846, 45, 0), (1012, 1176, 45, 0)]),
    'reliquia_geada': ('Vigia da geada arma', .30, [(168, 338, -22, 0), (338, 506, -22, 0), (506, 672, 0, 1), (672, 842, 0, 1), (842, 1012, 0, 1)]),
    'reliquia_kael': ('Kael Varnen arma', .17, [(168, 336, E45, 0), (336, 490, E45, 0), (490, 684, 0, 0), (684, 852, 32, 0), (852, 1016, E45, 0)]),
    'reliquia_vazio': ('Caminhante do vazio arma', .15, [(174, 336, E45, 0), (336, 502, 38, 0), (502, 673, 38, 0), (673, 846, 38, 0), (1004, 1168, E45, 0)]),
}


def abre(raiz, padrao):
    f = sorted(glob.glob(os.path.join(raiz, padrao)))
    assert len(f) == 1, (padrao, f)
    a = np.array(Image.open(f[0]).convert('RGBA'))
    a[a[..., 3] < MIN] = 0
    return a


def corte(perfil, meio, folga):
    """posicao mais vazia perto da divisa entre dois quadros"""
    r = range(max(0, meio - folga), min(len(perfil), meio + folga + 1))
    return min(r, key=lambda i: (perfil[i], abs(i - meio)))


def quadro(a, lin, col):
    """recorta um quadro pelas faixas vazias entre os vizinhos; onde um brilho passa da divisa ele some em degrade"""
    A = a[..., 3].astype(int)
    faixa = A[lin * PH + 6:lin * PH + PH - 6].max(0)
    x0 = corte(faixa, col * PW, 26) if col else 0
    x1 = corte(faixa, col * PW + PW, 30) if col < 7 else a.shape[1]
    linha = A[:, x0:x1].max(1)
    y0 = corte(linha, lin * PH, 14) if lin else 0
    y1 = corte(linha, lin * PH + PH, 14) if lin < 5 else a.shape[0]
    return apara(a[y0:y1, x0:x1].copy())


def apara(q):
    n = 5
    for k in range(4):
        q = np.rot90(q, k).copy()
        if q[0, :, 3].max() > 0:
            f = ((np.arange(n) + .5) / n)[:, None]
            al = q[:n, :, 3]
            q[:n, :, 3] = np.where(al < 200, al * f, al)  # o desenho opaco fica inteiro; so o brilho some
        q = np.rot90(q, -k).copy()
    q[q[..., 3] < MIN] = 0
    return q


def pecas(m):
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


def copia(q, modo):
    if 'x' in modo:
        q = np.rot90(q, 2).transpose(1, 0, 2)  # espelho na diagonal que sobe para a direita
    if 'h' in modo:
        q = q[:, ::-1]
    if 'e' in modo:
        q = np.rot90(q, 1)
    if 'd' in modo:
        q = np.rot90(q, -1)
    return q.copy()


def cabo(q, ang, d, ponta=0, meia=14):
    """ponto da mao: a d px do fim do cabo (ou a 'ponta' px da ponta) no meio do cabo"""
    c = pecas(q[..., 3] >= 200)[0]
    y, x = c[:, 0], c[:, 1]
    if ang == 'meio':
        return (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
    if ang == 'par':  # par cruzado, cabos a esquerda: entre os dois cabos
        return x.min() + d, (y.min() + y.max()) / 2
    r = math.radians(ang)
    ux, uy = math.cos(r), math.sin(r)
    t, s = x * ux + y * uy, y * ux - x * uy
    if ponta:
        k = t > t.max() - 2
        return x[k].mean() - ponta * ux, y[k].mean() - ponta * uy
    s0 = np.median(s[t < t.min() + 8])
    k = (abs(t - t.min() - d) < 2.5) & (abs(s - s0) < meia)
    return x[k].mean(), y[k].mean()


def comprimento(q, ang=E45):
    c = pecas(q[..., 3] >= 200)[0]
    r = math.radians(ang)
    t = c[:, 1] * math.cos(r) + c[:, 0] * math.sin(r)
    return t.max() - t.min()


# --- adagas: o autor desenhou uma mao segurando o cabo; a copia troca mao + cabo pelo cabo limpo da mesma arma ---
def gira(q, graus):
    """giro com pixels firmes (horario positivo)"""
    im = Image.fromarray(q)
    p = im.resize((im.width * 6, im.height * 6), Image.NEAREST).rotate(-graus, Image.NEAREST, expand=True)
    w, h = p.width // 6, p.height // 6
    return np.array(p.crop((0, 0, w * 6, h * 6)).resize((w, h), Image.NEAREST))


def casa(q, m):
    """melhor encaixe do molde m sobre q: (erro, dy, dx), pela soma das diferencas (FFT)"""
    H, W = q.shape[0] + m.shape[0], q.shape[1] + m.shape[1]
    F, G = (lambda v: np.fft.rfft2(v, (H, W))), (lambda v: np.fft.irfft2(v, (H, W)))
    pm = lambda v: v[..., :3].astype(float) * (v[..., 3:] / 255.)
    k = (m[..., 3] > 200).astype(float)
    I, T = np.dstack([pm(q), q[..., 3]]), np.dstack([pm(m), m[..., 3]]) * k[..., None]
    fk = np.conj(F(k))
    e = sum((T[..., i] ** 2).sum() - 2 * G(F(I[..., i]) * np.conj(F(T[..., i]))) + G(F(I[..., i] ** 2) * fk) for i in range(4)) / k.sum()
    y, x = np.unravel_index(np.argmin(e), e.shape)
    return e[y, x], y - H if y >= q.shape[0] else y, x - W if x >= q.shape[1] else x


def sem_mao(q, limpos, ang, guarda, nome):
    """q com o cabo limpo no lugar da mao; limpos = [(quadro sem mao, angulo dele)]"""
    base, a0 = min(limpos, key=lambda v: abs(v[1] - ang))
    melhor = None
    for g in range(-14, 15):
        rot = ang + g - a0
        m = gira(base, rot)
        r = math.radians(ang + g)
        u = (math.cos(r), math.sin(r))
        c = pecas(m[..., 3] >= 200)[0]
        t = c[:, 1] * u[0] + c[:, 0] * u[1]
        T = np.add.outer(np.arange(m.shape[0]) * u[1], np.arange(m.shape[1]) * u[0]) - t.min()
        lam = m.copy()
        lam[T < guarda + 4] = 0  # compara so a lamina
        e, dy, dx = casa(q, lam)
        if melhor is None or e < melhor[0]:
            melhor = (e, g, m, T, dy, dx, u, c)
    e, g, m, T, dy, dx, u, c = melhor
    # molde na grade do quadro, com folga para o cabo
    P = 40
    o = np.pad(q, ((P, P), (P, P), (0, 0)))
    dy, dx = dy + P, dx + P
    pom = c[np.argmin(c[:, 1] * u[0] + c[:, 0] * u[1])]
    t0 = (pom[1] + dx) * u[0] + (pom[0] + dy) * u[1]
    Y, X = np.mgrid[:o.shape[0], :o.shape[1]]
    t = X * u[0] + Y * u[1] - t0
    s0 = np.median((c[:, 0] + dy) * u[0] - (c[:, 1] + dx) * u[1])
    s = Y * u[0] - X * u[1] - s0
    fora = (t < guarda) & (s < 24)
    # o brilho solto do outro lado da mao fica; tudo que e mao, punho e cabo antigo sai
    o[fora] = 0
    h = m.copy()
    h[(T >= guarda) | (m[..., 3] < 60)] = 0
    y, x = np.nonzero(h[..., 3])
    Yd, Xd = y + dy, x + dx
    o[Yd, Xd] = h[y, x]
    print(f'  {nome}: sem mao, angulo {ang + g}, erro {e ** .5:.0f}')
    return o, ang + g


def reduz(a, s):
    if s >= 1:
        return a
    p = a.astype(np.float32)
    p[..., :3] *= p[..., 3:] / 255
    w, h = max(1, round(a.shape[1] * s)), max(1, round(a.shape[0] * s))
    q = np.dstack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.BOX)) for i in range(4)])
    q[..., :3] = np.where(q[..., 3:] > 0, q[..., :3] * 255 / np.maximum(q[..., 3:], 1), 0)
    q[q[..., 3] < MIN] = 0
    return np.clip(q + .5, 0, 255).astype(np.uint8)


def monta(qs):
    """[(quadro, gx, gy)] -> tira com o cabo no mesmo ponto"""
    ex = []
    for q, gx, gy in qs:
        gx, gy = round(gx), round(gy)
        y, x = np.nonzero(q[..., 3])
        y0, y1, x0, x1 = y.min(), y.max() + 1, x.min(), x.max() + 1
        ex.append((q[y0:y1, x0:x1], gx - x0, gy - y0))
    b = 2
    L, T = max(e[1] for e in ex) + b, max(e[2] for e in ex) + b
    R = max(e[0].shape[1] - e[1] for e in ex) + b
    B = max(e[0].shape[0] - e[2] for e in ex) + b
    w, h = L + R, T + B
    o = np.zeros((h, w * len(ex), 4), np.uint8)
    for i, (q, gx, gy) in enumerate(ex):
        o[T - gy:T - gy + q.shape[0], i * w + L - gx:i * w + L - gx + q.shape[1]] = q
    return o, len(ex), w, h, L, T


def png(a):
    """a paleta de 256 deixava degraus no brilho suave: cores cheias, arredondadas de 4 em 4 (invisivel) para caber"""
    b = io.BytesIO()
    a = np.where(a[..., 3:] > 0, np.minimum((a.astype(int) + 2) // 4 * 4, 255), 0).astype(np.uint8)
    a[a[..., 3] >= 248, 3] = 255
    Image.fromarray(a).save(b, 'PNG', optimize=True)
    return b.getvalue()


# px do fim do cabo ate a guarda, onde o cabo limpo encontra a lamina do quadro
GUARDA = {'aco': 52, 'osso': 45, 'veneno': 45, 'gelo': 45, 'sombra': 45, 'luz': 45}


def main(raiz, saida, js, provas=None):
    os.makedirs(saida, exist_ok=True)
    golpe = {}

    def poe(k, qs, gira=1):
        t, n, w, h, gx, gy = monta(qs)
        b = png(t)
        with open(os.path.join(saida, k + '.png'), 'wb') as f:
            f.write(b)
        golpe[k] = {'n': n, 'w': int(w), 'h': int(h), 'gx': int(gx), 'gy': int(gy), 'gira': gira, 'src': 'data:image/png;base64,' + base64.b64encode(b).decode()}

    for fam, (pasta, ids, f, seq) in FAM.items():
        a = abre(raiz, f'Armas/{pasta}/*.webp')
        for lin, nome in enumerate(ids.split()):
            k = f'arma_{fam}_{nome}'
            tr = TROCA.get(k, {})
            d = f * comprimento(quadro(a, lin, 7 if fam == 'duplo' else 0))
            qs = []
            for i, passo in enumerate(seq):
                passo = tr.get(i, passo)
                if passo is None:
                    continue
                col, modo, ang = passo
                q = quadro(a, lin, col)
                if modo == 'm':
                    q, ang = sem_mao(q, [(quadro(a, lin, 0), E45), (quadro(a, lin, 7), 42)], ang, GUARDA[nome], f'{k} {col}')
                else:
                    q = copia(q, modo)
                qs.append((q, *cabo(q, ang, d, 0, 5 if fam == 'lanca' else 14)))  # lanca: haste reta, com agua e brilho em volta
            poe(k, qs, 0 if fam == 'escudo' else 1)
    for k, (pasta, f, seq) in RELIQ.items():
        a = abre(raiz, f'Npcs/Personagens jogaveis/{pasta}/*.webp')
        rep = apara(a[:, 1012 if 'kael' in k else 1176 if 'vazio' in k else 0:1176 if 'kael' in k else 1344 if 'vazio' in k else 168].copy())
        c = pecas(rep[..., 3] >= (245 if 'brasa' in k else 200))[0]
        lado = max(np.ptp(c[:, 0]), np.ptp(c[:, 1])) + 5  # contorno e folga, como em fatiar_armas.py
        s, L = 1 if lado <= 134 else 120 / lado, comprimento(rep)
        print(' ', k, 'lado', lado, 'escala', round(s, 3))
        qs = []
        for x0, x1, ang, pt in seq:
            q = apara(a[:, x0:x1].copy())
            gx, gy = cabo(q, ang, f * L, (1 - f) * L if pt else 0)
            r = reduz(q, s)
            qs.append((r, gx * r.shape[1] / q.shape[1], gy * r.shape[0] / q.shape[0]))
        poe(k, qs)
    with open(js, 'w') as f:
        f.write('// Gerado por scripts/fatiar_golpes.py: golpes desenhados pelo autor. Nao editar a mao.\nwindow.ARMAS_GOLPE=' + json.dumps(golpe, separators=(',', ':')) + ';\n')
    confere(golpe)
    print(len(golpe), 'golpes,', round(os.path.getsize(js) / 1e6, 2), 'MB')
    if provas:
        prova(golpe, provas)


def abre_tira(e):
    return np.array(Image.open(io.BytesIO(base64.b64decode(e['src'].split(',')[1]))).convert('RGBA'))


def confere(golpe):
    assert len(golpe) == 9 * 6 + 4, len(golpe)
    for k, e in golpe.items():
        a = abre_tira(e)
        assert 3 <= e['n'] <= 5 and a.shape[:2] == (e['h'], e['w'] * e['n']), k
        assert 0 <= e['gx'] < e['w'] and 0 <= e['gy'] < e['h'], k + ': cabo fora'
        for i in range(e['n']):
            q = a[:, i * e['w']:(i + 1) * e['w'], 3]
            assert (q > 200).sum() > 600, (k, i, 'vazio')
            assert max(q[0].max(), q[-1].max(), q[:, 0].max(), q[:, -1].max()) == 0, (k, i, 'borda')
            if 'duplo' not in k or i < e['n'] - 1:
                assert (q[e['gy'] - 3:e['gy'] + 4, e['gx'] - 3:e['gx'] + 4] > 200).sum() > 12, (k, i, 'cabo no vazio')


def prova(golpe, pasta):
    os.makedirs(pasta, exist_ok=True)
    fams = {}
    for k in golpe:
        fams.setdefault(k.split('_')[1] if k.startswith('arma') else 'reliquia', []).append(k)
    for fam, ks in fams.items():
        for nome, fundo in (('escuro', (24, 52, 34)), ('claro', (214, 220, 200))):
            W, H = max(golpe[k]['w'] * golpe[k]['n'] for k in ks), sum(golpe[k]['h'] for k in ks)
            im = Image.new('RGBA', (W, H), fundo + (255,))
            d, y = ImageDraw.Draw(im), 0
            for k in ks:
                e = golpe[k]
                im.alpha_composite(Image.fromarray(abre_tira(e)), (0, y))
                for i in range(e['n']):
                    x = i * e['w']
                    d.line((x, y, x, y + e['h']), fill=(120, 120, 120))
                    if nome == 'escuro':
                        d.line((x + e['gx'] - 4, y + e['gy'], x + e['gx'] + 4, y + e['gy']), fill=(255, 0, 255))
                        d.line((x + e['gx'], y + e['gy'] - 4, x + e['gx'], y + e['gy'] + 4), fill=(255, 0, 255))
                y += e['h']
            im = im.convert('RGB')
            im.resize((im.width * 3 // 2, im.height * 3 // 2), Image.NEAREST).save(os.path.join(pasta, f'{fam}_{nome}.png'))
        # girada para 0, 90 e 180 graus a partir da mao
        k = ks[2 % len(ks)]
        e, t = golpe[k], abre_tira(golpe[k])
        S = 340
        im = Image.new('RGBA', (S * e['n'], S * 3), (24, 52, 34, 255))
        for l, g in enumerate((0, 90, 180)):
            for i in range(e['n']):
                q = np.zeros((S, S, 4), np.uint8)
                y0, x0 = S // 2 - e['gy'], S // 2 - e['gx']
                f = t[:, i * e['w']:(i + 1) * e['w']]
                yy, xx = np.nonzero(f[..., 3])
                ok = (yy + y0 >= 0) & (yy + y0 < S) & (xx + x0 >= 0) & (xx + x0 < S)
                q[yy[ok] + y0, xx[ok] + x0] = f[yy[ok], xx[ok]]
                if g == 180 or not e['gira']:
                    q = q[:, ::-1] if g == 180 else q
                elif g:
                    q = np.rot90(q, -1)
                im.alpha_composite(Image.fromarray(q.copy()), (i * S, l * S))
                ImageDraw.Draw(im).ellipse((i * S + S // 2 - 4, l * S + S // 2 - 4, i * S + S // 2 + 4, l * S + S // 2 + 4), outline=(255, 0, 255))
        im.convert('RGB').save(os.path.join(pasta, f'{fam}_girada.png'))


if __name__ == '__main__':
    main(*sys.argv[1:5])
