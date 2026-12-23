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
spells_src = re.search(r'const SPELLS=\[(.*?)\];\n', html, re.S).group(1)
spells = re.findall(r"\{id:'([^']+)',n:'([^']+)',el:'([^']+)',cost:(\d+),cd:([\d.]+),col:'[^']*',d:'([^']*)'\}", spells_src)
weapons = [(m.group(1), dict(re.findall(r"(\w+):('[^']*'|[\d.]+)", m.group(2)))) for m in re.finditer(r"^W2\('([^']+)',\{(.*?)\}\);", html, re.M)]
out += ['', '## Magias (`SPELLS`)', '', 'Prints individuais: `docs/registro/prints/magias/`. Mosaico: `docs/registro/magias.png`.', '',
        '| Ordem | Chave | Nome | Elemento | Custo (energia) | Recarga (s) | Descrição |', '|---|---|---|---|---|---|---|']
for i, (sid, n_, el, cost, cd, d) in enumerate(spells):
    out.append(f'| {i} | {sid} | {n_} | {el} | {cost} | {cd} | {d} |')
base_src = re.search(r"const WD_=\{(.*?)\};\n", html, re.S).group(1)
base = [(m.group(1), dict(re.findall(r"(\w+):('[^']*'|[\d.]+)", m.group(2)))) for m in re.finditer(r"(\w+):\{([^{}]*)\}", base_src)]
seen = {wid for wid, _ in weapons}
weapons = [(wid, f, 'W2') for wid, f in weapons] + [(wid, f, 'base') for wid, f in base if wid not in seen]
out += ['', '## Armas (`W2` e `WD_`)', '', f'Armas listadas no código: {len(weapons)} (origem `W2` ou `base`, esta última de `WD_`). Capturas em uso: `docs/registro/prints/armas/` e mosaico `docs/registro/armas.png`.', '',
        '| Chave | Nome | Categoria | Tipo | Dano | Alcance | Recarga (s) | Elemento | Raridade | Preço | Descrição | Origem |', '|---|---|---|---|---|---|---|---|---|---|---|---|']
for wid, f, origem in weapons:
    q = lambda v: v.strip("'") if v else '-'
    out.append(f"| {wid} | {q(f.get('n'))} | {q(f.get('cat'))} | {q(f.get('type'))} | {q(f.get('dmg'))} | {q(f.get('range'))} | {q(f.get('cd'))} | {q(f.get('elem'))} | {q(f.get('rar'))} | {q(f.get('price'))} | {q(f.get('desc'))} | {origem} |")
bossn = dict(re.findall(r"(\w+):'([^']*)'", re.search(r"const BOSSN=\{(.*?)\};", html).group(1)))
belem = dict(re.findall(r"(\w+):'([^']*)'", re.search(r"const BELEM=\{(.*?)\};", html).group(1)))
out += ['', '## Chefes por reino (`BOSSN`, `BELEM`)', '', 'Sprites (frame 0, sheet original 48×52; no jogo o chefe tem altura de 24 px): `docs/registro/prints/chefes/`.', '',
        '| Reino | Chefe | Elemento | Sprite |', '|---|---|---|---|']
for rk, nome in bossn.items():
    out.append(f'| {rk} | {nome} | {belem.get(rk, "-")} | `docs/registro/prints/chefes/chefe_{rk}.png` |')
out += ['', '## Prints', '', '- Menu inicial: `docs/registro/prints/menu_inicial.png`', '- Tela de morte: `docs/registro/prints/tela_morte.png`', '']
out += ['', f'Total de entradas em `ED`: {len(rows)}. Dano de todos os monstros em `ED`: `dmg` (1, exceto cervo com 0).', '',
        '## Histórico git (desde o primeiro commit)', '', f'- Commits: {len(commits)}',
        f'- Arquivos: adicionados {cnt.get("A",0)}, modificados {cnt.get("M",0)}, removidos {cnt.get("D",0)}', '',
        '### Últimos 30 commits', ''] + [f'- `{c}`' for c in commits[:30]] + ['',
        '## Chefe Ashen Weaver (trama)', '', 'Fases e ataques do chefe: `docs/registro/CHEFE.md` (gerado por `scripts/registro/chefe.js`, lido do código).', '',
        '## Pendências do registro', ''
        '- Imagens individuais de cada monstro e bioma: incluídas em folha única; chefe e biomas de zona do mundo aberto sem imagem própria.',
        '- Padrões de dano por ataque dos monstros: `docs/registro/DANOS.md` (gerado por `scripts/registro/danos.js`). Chefe fora dessa tabela.', '',
        '- Expansão (Etapa 2): mão exclusiva da ferramenta, testada com `scripts/registro/etapa2_teste.js`.',
        '- Expansão (Etapa 3): instâncias encadeadas (mina → mina profunda) com pilha de retorno, testada com `scripts/registro/etapa3_teste.js`.',
        '- Expansão (Etapa 4): mundo aberto 15x (440x270), área original intacta, testada com `scripts/registro/etapa4_teste.js`.',
        '- Expansão (Etapa 5): picareta (tecla Y) e frutas no mundo aberto, testadas com `scripts/registro/etapa5_teste.js`.',
        '- Expansão (Etapa 6): fazenda (U/O/H, E) e cercas (B), testadas com `scripts/registro/etapa6_teste.js`.',
        '- Expansão (Etapa 7): animais em curral (galinha, vaca, ovelha), testados com `scripts/registro/etapa7_teste.js`.',
        '- Expansão (Etapa 8): checklist dos 17 itens em `scripts/registro/etapa8_checklist.sh`; save em IndexedDB com migração do localStorage (`etapa8_teste.js`).',
        '## Tamanhos', '', 'Tamanhos reais de jogador, NPCs e monstros: `docs/registro/TAMANHOS.md` (gerado por `scripts/registro/tamanhos.js`).', '']
(root / 'docs' / 'REGISTRO.md').write_text('\n'.join(out), encoding='utf-8')
print('ok', len(rows))
