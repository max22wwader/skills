#!/usr/bin/env python3
"""Gera docs/REGISTRO.md: monstros/chefe (ED), altura padrao, historico git."""
import re, subprocess, collections, pathlib
root = pathlib.Path(__file__).resolve().parents[1]
html = (root / 'web2d' / 'aetherion_soulknight.html').read_text(encoding='utf-8')
ed = re.search(r'const ED=\{(.*?)\};\nconst ELC', html, re.S).group(1)
rows = []
for m in re.finditer(r"(\w+):\{n:'([^']+)',hp:(\d+),spd:(\d+),r:(\d+),dmg:(\d+)", ed):
    rows.append(m.groups())
commits = subprocess.run(['git', 'log', '--format=%h %ad %s', '--date=short'], cwd=root, capture_output=True, text=True).stdout.splitlines()
first = subprocess.run(['git', 'rev-list', '--max-parents=0', 'HEAD'], cwd=root, capture_output=True, text=True).stdout.split()[-1]
status = subprocess.run(['git', 'diff', '--name-status', first, 'HEAD'], cwd=root, capture_output=True, text=True).stdout.splitlines()
cnt = collections.Counter(s.split('\t')[0] for s in status)
bio_src = re.search(r'const BIOMES=\[(.*?)\];\n', html, re.S).group(1)
biomes = []
for ln in bio_src.split('\n'):
    m = re.search(r"\{n:'([^']+)',sub:'([^']*)'", ln)
    if m:
        mm = re.search(r"mons:\[([^\]]*)\]", ln)
        biomes.append((m.group(1), m.group(2), mm.group(1) if mm else ''))
out = ['# Registro do projeto', '', 'Gerado por `scripts/gerar-registro.py`. Não editar à mão.', '',
       '## Padrão de altura', '', '- Todos os monstros e o chefe: **24 px** (`MON_H`, `web2d/aetherion_soulknight.html`).', '',
       '## Imagens','','- Monstros e chefe (36 tipos, com HP e dano): `docs/registro/monstros.png`',
       '- Pisos dos biomas de masmorra (6): `docs/registro/biomas_piso.png`',
       '- Para regenerar as imagens: `node scripts/registro/fichas.js TMP && node scripts/registro/biomas.js TMP && python3 scripts/registro/rotular.py TMP`', '',
       '## Biomas de masmorra (`BIOMES`)', '', '| Bioma | Subtítulo | Monstros específicos (`mons`) |', '|---|---|---|']
for n, sub, mons in biomes:
    out.append(f'| {n} | {sub} | {mons.replace(chr(39), "") if mons else "-"} |')
realms = [(m.group(1), m.group(2).replace("'", '')) for m in re.finditer(r"mkBiome\('([^']+)','[^']*'.*?\[([^\]]*)\]\)", html)]
out += ['', '## Reinos (biomas jogáveis, `REALMS`)', '', '| Bioma do reino | Monstros específicos (`mons`) |', '|---|---|']
for n, mons_ in realms:
    out.append(f'| {n} | {mons_} |')
out += ['', 'Zonas do mundo aberto (`NEW_W`, conferidas por `hubZone`): zona 1 = Vila/Floresta (lobo_floresta, cogu_esporo, goblin, cervo); zona 2 = Montanha (aranha_cristal, besouro_minerio, garg, lobo); zona 3 = Pântano (ra_toxica, sanguessuga só em água rasa, esqueleto_pantano, diabrete); zona 4 = Longe da vila (treant, besta, urso, javali).', '']
for k, n, hp, spd, r, dmg in rows:
    out.append(f'| {k} | {n} | {hp} | {spd} | {r} | {dmg} | 24 px |')
out += ['', f'Total de entradas em `ED`: {len(rows)}. Dano de todos os monstros em `ED`: `dmg` (1, exceto cervo com 0).', '',
        '## Histórico git (desde o primeiro commit)', '', f'- Commits: {len(commits)}',
        f'- Arquivos: adicionados {cnt.get("A",0)}, modificados {cnt.get("M",0)}, removidos {cnt.get("D",0)}', '',
        '### Últimos 30 commits', ''] + [f'- `{c}`' for c in commits[:30]] + ['',
        '## Pendências do registro', '',
        '- Imagens individuais de cada monstro e bioma: incluídas em folha única; chefe e biomas de zona do mundo aberto sem imagem própria.',
        '- Magias, menu inicial, tela de morte, prints e armas: não incluídos aqui; listar em etapa separada.',
        '- Tamanhos de NPCs e personagens e padrões de dano por ataque: não incluídos aqui.', '']
(root / 'docs' / 'REGISTRO.md').write_text('\n'.join(out), encoding='utf-8')
print('ok', len(rows))
