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
out = ['# Registro do projeto', '', 'Gerado por `scripts/gerar-registro.py`. Não editar à mão.', '',
       '## Padrão de altura', '', '- Todos os monstros e o chefe: **24 px** (`MON_H`, `web2d/aetherion_soulknight.html`).', '',
       '## Monstros e chefe (`ED`)', '', '| Chave | Nome | HP | Velocidade | Raio | Dano | Altura |', '|---|---|---|---|---|---|---|']
for k, n, hp, spd, r, dmg in rows:
    out.append(f'| {k} | {n} | {hp} | {spd} | {r} | {dmg} | 24 px |')
out += ['', f'Total de entradas em `ED`: {len(rows)}. Dano de todos os monstros em `ED`: `dmg` (1, exceto cervo com 0).', '',
        '## Histórico git (desde o primeiro commit)', '', f'- Commits: {len(commits)}',
        f'- Arquivos: adicionados {cnt.get("A",0)}, modificados {cnt.get("M",0)}, removidos {cnt.get("D",0)}', '',
        '### Últimos 30 commits', ''] + [f'- `{c}`' for c in commits[:30]] + ['',
        '## Pendências do registro', '',
        '- Imagens individuais de cada monstro, chefe e bioma: não incluídas aqui.',
        '- Magias, menu inicial, tela de morte, prints e armas: não incluídos aqui; listar em etapa separada.',
        '- Tamanhos de NPCs e personagens e padrões de dano por ataque: não incluídos aqui.', '']
(root / 'docs' / 'REGISTRO.md').write_text('\n'.join(out), encoding='utf-8')
print('ok', len(rows))
