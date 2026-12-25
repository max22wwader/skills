# Auditoria do arsenal antigo

Base: `web2d/aetherion_soulknight.html` no commit 9b360fa, antes da troca. Lista tirada do jogo em execução (`WORDER`, `WD_`, `SP`), não de memória. Linhas valem para esse commit.

## Números

- **271 armas ativas**, não 123: 21 antigas, 4 iniciais de classe e 246 geradas (6 classes × (12 biomas × 3 + 5 chefes)). A migração precisa cobrir as 246, não 102.
- **18 desenhos** para 271 armas. Os de `machado` e `machado_areia` têm pixels iguais, então são 17 imagens distintas.
- As 19 antigas sem classe já não caem nem são vendidas; existem só em saves antigos.
- Ficam 6 IDs (as iniciais); saem 265.

| Desenho | Armas |
|---|---|
| `w_gelo` | 51 |
| `w_fogo` | 45 |
| `w_espada` | 44 |
| `w_adaga` | 43 |
| `w_raio` | 43 |
| `w_veneno` | 13 |
| `w_arcano` | 11 |
| `w_vento` | 10 |
| `w_tocha` | 2 |
| `w_livro` | 1 |
| `w_lanca` | 1 |
| `w_machado` | 1 |
| `w_arco` | 1 |
| `w_arcabuz` | 1 |
| `w_arco_glacial` | 1 |
| `w_lanca_cipo` | 1 |
| `w_machado_areia` | 1 |
| `w_cajado_sombrio` | 1 |

## Destino

As sugestões de equivalente são desta auditoria; quem decide é `arsenalMigra()`. O critério foi mesma família e mesmo elemento.

- **Regra A (246 geradas):** não há equivalente um a um. Sugestão: arma nova da mesma classe, com nível e raridade mais próximos; se nada servir, só `SAVE.legado` com `para:null`. Várias antigas podem cair na mesma nova: vale o maior reforço.
- As relíquias só vêm de evolução, então `coracao`, `tocha_solar` e as armas de chefe não devem virar relíquia.
- Uma sugestão pode ser de classe que o dono do save não joga; nesse caso entra `SAVE.herd`.

## Referências no jogo

Ação: **sai**, **adaptar** ou **ficar**.

### Quebram o jogo ou o balanceamento

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 144 | Desenhos em código `w_tocha`, `w_fogo`, `w_vento`, `w_espada`, `w_gelo` (144 a 148) | sai | Troca por `ARMAS_ARTE`. Tirar junto com a 149, que os usa |
| 149 | Ícones desses cinco, em `buildSprites` | sai | `drawImage(undefined)` derruba o carregamento se só o desenho sair |
| 1472 | Dano de aliado e clone (`a.dmg\|\|wdmg('tocha')*.9`) | adaptar | `wdmg` lê `WD_.tocha.dmg`: erro a cada golpe. Usar base fixa 10, com os mesmos multiplicadores de personagem; o reforço da `tocha` em saves antigos também somava aqui |
| 2101 | Ferramenta na mão | adaptar | O **machado de cortar árvore** usa `SP.w_machado`, o desenho da arma `machado` (linha 2350). Sem ela, some da mão sem erro. Criar `SP.w_machado` à parte |
| 2336 | `WD_.tocha.evo` e `WD_.espada.evo` | sai | `undefined.evo`: a página não carrega |
| 2337 | Raridade e categoria de cinco armas | adaptar | `WD_.tocha.rar`: a página não carrega. Manter só `fogo` e `gelo`, se ainda faltarem os campos |
| 2357 | `SP['w_'+k]=SP['w_'+w.sprOf]` | sai | `sprOf` aponta para desenhos que saem: `arcano` (cajado_elemental), `raio` (cetro_aurora), `espada`, `adaga`, `vento`, `veneno` |
| 2373 | Ícones a partir de `w_` | sai | Com `sp` indefinido, erro em `drawImage`; aborta os ícones seguintes |
| 2486 | `cajado_elemental`: `sprOf` | adaptar | Idem 2357 |
| 2487 | `espada_obscura`: `sprOf` | adaptar | Idem 2357 |
| 2488 | `cetro_aurora`: `sprOf` | adaptar | Idem 2357 |
| 2489 | `adaga_vazio`: `sprOf` | adaptar | Idem 2357 |
| 211 | `saveMigrate`: carga do IndexedDB por cima da memória | adaptar | Se o save do IndexedDB não tem `arsv`, o `arsv=2` da memória sobrevive ao `Object.assign` e a migração é pulada. Apagar também `arsv`, `legado` e `eq` antes, e chamar `arsenalMigra()` depois |

### Desenho e telas

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 1158 | Ícone na barra de armas, no tamanho natural | adaptar | Ícone novo tem 63x63: passar 20x20 |
| 1203 | Ícone no botão de ataque por toque | adaptar | Idem |
| 2801 | Arma caída no chão | adaptar | Idem |
| 1226, 2298, 2556 | Loja e bolsa, baú, cartão da arma | ficar | Já passam 20x20 |
| 1002 | Arma nas costas | adaptar | Troca pela arma na mão |
| 1006 | Arma na mão (corpo antigo) | adaptar | Tamanho e ponto de pega vêm de `ARMAS_ARTE` |
| 1008 | Livro na vertical | sai | ID removido; se quiser o efeito, usar `fam==='grimorio'` |
| 1011 | Brasas na ponta: `cls===1` ou quatro IDs antigos | adaptar | Ficar só `cls===1` ou `elem==='fire'` |
| 464 | Cor do corte | adaptar | Ramo morto; `w.trail` cobre |
| 2447 | Poeira de areia no golpe | adaptar | Ramo morto; o tremor `quake` pode ficar |
| 2343, 2344 | Paletas e geradores por categoria (2343 a 2358) | sai | Exceto o de machado, até existir `SP.w_machado` próprio. A função também monta tiles, props e animações (2361 a 2371): não apagar inteira |
| 2360 | `w_livro` | sai | Só a arma usa |
| 2372 | `i_livro` | sai | Só a arma usa |
| 1925 | `LIVRO_PX` | sai | Usado só pela 2360 |
| 1926 | `LIVRO_ICON_PX` | sai | Usado só pela 2372 |
| 2451 | Aura por raridade | ficar | Usa só campos de `WD_` |
| 3098 | PNG do usuário `weapon_<id>` | adaptar | Refaz o ícone em 20x20 e o corpo no tamanho antigo; IDs removidos são ignorados |

### Folhas de golpe (atk_*)

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 1914 | Sete folhas: `atk_espada`, `atk_lanca`, `atk_martelo`, `atk_adaga`, `atk_arco`, `atk_cajado`, `atk_livro` | sai | Só o corpo antigo do Tecedor (1931) as mostra; quatro nunca foram ligadas a arma. Tirar depois que a arma na mão valer para todos |
| 1915 | `ATK_MAP`: `espada`, `fogo`, `gelo`, `livro` | sai | Junto com as folhas |
| 1916 | Carga das folhas | sai | Idem; `sheetLoad` fica (Kael, monstros, efeitos) |
| 993 | `atkSheet` em `drawPlayer` | adaptar | Lê `ATK_MAP`; tirar com ele |
| 1931 | Golpe em `kaelImg` | adaptar | Idem |
| 2789 | `ATKC` preenche `ATK_MAP` por classe | sai | Idem |

### Cadastro, sorteio e inventário

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 216 | Seis armas base (217 a 222) | adaptar | Ficam `fogo` e `gelo` |
| 223 | `WORDER` inicial | adaptar | Só IDs novos |
| 2321 | 15 armas `W2` (2321 a 2335) | sai | Todas fora do arsenal |
| 2338 | Loja | ficar | `realm`, `evoOf` e `sp` deixam de ter efeito prático |
| 2490 | Classe de `fogo` e `gelo` | adaptar | Passa ao cadastro novo |
| 2492 | Nível máximo por bioma, vizinhos e armas geradas (2492 a 2504) | adaptar | A lista `a` sai; as chaves de bioma, `max` e `viz` são lidas por testes e pelo sorteio |
| 2506 | Armas de chefe | sai | Substituído pelo campo `chefe` |
| 2507 | Nomes e base por classe (2507 a 2513) | sai | Só `novaArma` usa |
| 2515 | Gerador das 246 armas (2515 a 2521) | sai | Fonte da repetição de desenho |
| 2522 | Nível pela raridade | sai | Nível é do cadastro |
| 2544 | Efeito especial por `w.esp` e classe | ficar | `esp` vinha de `novaArma`; o cadastro novo precisa defini-lo ou épicas e lendárias perdem o efeito |
| 272 | Personagem começa com `cur:0` | adaptar | Usar `SAVE.eq` |
| 275 | Bolsa; ordena por `cat` | adaptar | Categoria passa a `fam` |
| 276 | Arma em uso; sem nenhuma, a inicial | ficar | As seis iniciais continuam |
| 278 | Travadas na bolsa | adaptar | `herdada` com `SAVE.herd` novo |
| 840 | Preço de venda por raridade | ficar | Sem ID |
| 1231 | Tela da bolsa: `cls===undefined` | adaptar | Toda arma tem classe; "NIVEL" e "REFORJA" separados |
| 2281 | Lista do baú | adaptar | Idem 278 |
| 2300 | Baú mostra `cat` | adaptar | Passa a `fam` |
| 2470 | Elemento para escola (armas antigas) | sai | Só `usavel` antigo usa |
| 2471 | `herdada` | adaptar | Novo sentido de `SAVE.herd` |
| 2472 | `usavel` aceita herdada por escola | adaptar | Contrato: só `cls===s` |
| 2478 | Arma inicial; grava `SAVE.ini[s]=1` | adaptar | Contrato grava o ID; saves atuais têm `1` |
| 2529 | Elegíveis, sorteio e queda (2529 a 2535) | ficar | Lê só campos do cadastro |
| 2791 | Quem pode receber | ficar | Conferir com `usavel` novo |
| 2796 | Migração anterior | ficar | Roda antes de `arsenalMigra()`; saves sem `lootv` dependem dela |
| 2807 | Evolução no ferreiro | ficar | Lê `evo` |
| 2813 | Evoluída marcada como herdada | adaptar | Sem necessidade: a evoluída tem a classe da inicial |

### Magias com `wdmg('fogo')`

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 479, 483 | Maré e Relâmpago (F/R) | ficar | `fogo` continua no arsenal. Atenção: o dano sai de `WD_.fogo.dmg` (11) e do reforço em `SAVE.weapons.fogo`, para todas as classes. Mudar esse 11 no cadastro, ou subir o reforço de `fogo` na migração, altera as magias |
| 1435, 1436, 1438, 1440, 1445, 1453, 1464, 1465, 1468 | Lança, vácuo, geada, raízes, aurora, fenda, combustão, vórtice | ficar | Idem |
| 2563, 2565, 2566 | Explosão, rajada, seta | ficar | Idem |
| 2632 | Os 36 poderes | ficar | Divide pelo dano-base, então não muda com o cadastro; ainda sobe com o reforço de `fogo` |

### Som, efeitos e trilhas

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 2951 | Som por `cat`: adaga, lança, machado, espada, arco, fogo | adaptar | Faltam foice, martelo, duplo, espadão, escudo: caem em `sw_sword`. Trocar `cat` por `fam` |
| 2952 | Escolha do som | adaptar | Idem |
| 463, 2448 | Corte curto da adaga | adaptar | Usa `cat`; com `fam`, a adaga perde o corte duplo sem aviso |
| 470 | Tipo `tornado` | sai | Só `vento` usava; confirmar que nenhuma arma nova usa |
| 472 | Tipo `book` | ficar | Serve aos grimórios, se o cadastro usar |
| 2435 | Tipos `arrow`, `bullet`, `venom`, `orb`, `dark`, `chain` (2435 a 2444) | ficar | Tirar só os que nenhuma arma nova usar; os projéteis `shadow` e `shard` também são de magias |
| 2445 | `thrust` e `quake` | ficar | Servem a lanças, machados e martelos |
| 2970, 3063, 3064 | Trilhas por reino | ficar | `gelo` é reino, não arma |

### Textos

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 1859 | Vesper vende arma sorteada | ficar | Usa `armasElegiveis`; só muda o acervo |
| 1668 | Ferreiro | ficar | Texto genérico |
| 1853 | Tomas | ficar | Texto genérico |
| 2814 | Aviso do ferreiro | adaptar | Contrato: reforço aparece como "+N" |
| 1233 | Botão do ferreiro | adaptar | Idem |
| 2459 | Comentário sobre armas herdadas (2459 a 2461) | adaptar | Descreve a regra antiga |

### Mesmo nome, outra coisa (não tocar)

| Linha | O que é | Ação | Por quê |
|---|---|---|---|
| 1409, 1435, 1745, 2953 | Magia `lanca`, projétil `lanca` (679, 685, 1027, 2430) e os `ic:'lanca'` | ficar | É a magia Lança Solar |
| 790, 2056, 2060, 2086 | Ferramenta `machado` (`SAVE.axe`, `toolSel`) | ficar | É a ferramenta, não a arma |
| 463 | Efeito `arco_espada` (também 2390 e 3085) | ficar | Efeito de corte de todo golpe corpo a corpo |
| 2366 | Tocha de parede (1909, 2162, 2195, 2364) | ficar | Cenário |
| 1319 | Tocha do menu sem arte nova | ficar | Reserva do menu |
| 2118, 2265, 2275, 2339, 2506, 2525 | `gelo` como material e reino | ficar | Não é a arma |
| 2225 | Nome do último bioma | ficar | Não é a arma `coracao` |

Missões: nenhuma missão do jogo cita ID de arma antiga.

## Fora do jogo

| Arquivo | O que é | Ação | Por quê |
|---|---|---|---|
| scripts/gerar-armas.js | Gera `docs/ARMAS.md` | refeito | Lê o arsenal novo e recusa o antigo |
| docs/ARMAS.md | Catálogo antigo | adaptar | Rodar o gerador depois da integração; até lá mostra o jogo anterior |
| scripts/empacotar_jogo.js:6 | Lista fixa de arquivos de arte embutidos | adaptar | Falta `armas_arte.js`: sem ele o jogo empacotado fica sem arte de arma |
| scripts/gerar-registro.py:38, 43 a 53 | Tabela de armas lida por regex de `W2(` e `const WD_={` | adaptar | Se o cadastro mudar de forma, a 43 falha com `None.group` ou a tabela sai vazia |
| scripts/registro/armas.js:16 a 20 | Captura cada arma de `WORDER` | ficar | Segue o cadastro; o trecho de arma sem classe vira morto |
| scripts/registro/etapa2_teste.js:15, 22, 23 | Usa `espada`, `tocha`, `SP.w_espada`, `SP.w_machado` | adaptar | Equipa arma removida; a 23 protege o desenho do machado |
| scripts/registro/etapa8_checklist.sh:7 | Itens 1 a 3 dependem da etapa 2 | ficar | Acompanha a etapa 2 |
| scripts/registro/etapa36_raridade_mitica_teste.js:11, 12 | `WD_.coracao.rar` | adaptar | Erro de `undefined`; trocar por uma relíquia (raridade 5, nunca sorteada) |
| scripts/registro/etapa44_loot_classes_teste.js:27 a 29, 50 a 65, 73, 114 a 122 | 252 armas, 25 combinações, `base`, `ARMA_BIO`, save antigo | adaptar | Descreve o arsenal antigo; reescrever para o contrato, sem afrouxar |
| scripts/registro/etapa38_hud_padroes_teste.js:19 a 23 | Percorre `WORDER` | ficar | Segue o cadastro |
| scripts/registro/etapa45_personagens_teste.js:45 | Procura `SP['w_'+curW()]` no desenho | adaptar | Se a arma na mão usar outra imagem, o teste não a encontra |
| scripts/registro/etapa48_poderes_teste.js:31, 68 | `wdmg('fogo')/WD_.fogo.dmg` | ficar | `fogo` continua |
| scripts/registro/etapa12, 13, 16, 18 | `lanca` | ficar | É a magia |
| scripts/fatiar_folhas.py:38, 43 | Recortes de ferramentas (`ferr_espada`, `ferr_machado`...) | ficar | Arte do autor; o `ferr_machado` pode virar o `SP.w_machado` próprio |
| assets/sheets/recortes/ferramentas/ | Recortes acima | ficar | Idem |
| web2d/assets_pack/, assets_pack.zip | Monstros, NPCs e pisos | ficar | Nenhum desenho de arma |
| docs/registro/prints/armas/ (21 PNG), docs/registro/armas.png | Capturas das 21 antigas | sai depois | `docs/REGISTRO.md` e `gerar-registro.py` ainda apontam para elas; refazer com `armas.js` e apagar as velhas no mesmo passo |
| docs/REGISTRO.md:93 a 119 | Tabela das 21 antigas | adaptar | Gerado; refazer |
| docs/STATUS.md:53, 69 a 72, 133 a 141 | Histórico das armas antigas | ficar | Registro datado; acrescentar a troca, sem reescrever |
| docs/ASSETS.md:13, 48 a 51, 59 | `weapon_espada.png`, `atk_*`, `LIVRO_PX` | adaptar | Exemplo e folhas que saem |
| docs/ROADMAP_VISUAL.md:26, 27, 192, 259 a 265 | `atk_espada`, `coracao`, regras de sorteio e herança | adaptar | Regras mudam; chance do monstro era 10% e o contrato pede 25% |
| data/*.json | `weapon_class`, "Espada de Ferro Batido", relíquias | ficar | Outro modelo (IDs `ITEM_` e `RELIC_`); usado por validate-data, tests, defold e godot |
| src/, tests/, scripts/gen-golden.js, scripts/export-bundle.js | `weapon_class` e alcance | ficar | Idem; nenhum ID do jogo web |
| defold/, godot/ | Banco exportado e `equipment.lua` | ficar | Idem |
| docs/*_PROMPTS.md, docs/EXPANSAO_PUBLICACAO.md, docs/CHANGELOG.md | Textos de lore e pedidos | ficar | Sem ID de arma do jogo web |

Nenhum arquivo foi apagado: não há arquivo exclusivo do arsenal antigo sem alguém que ainda aponte para ele.

## Armas

### Antigas (21)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `tocha` | Tocha Elemental | sem classe | 1 | COMUM | 10 | `w_tocha` (2) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `fogo` | Cajado de Fogo | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |
| `vento` | Orbe de Vento | sem classe | 2 | INCOMUM | 4 | `w_vento` (10) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `espada` | Espada Longa Runica | sem classe | 3 | RARA | 19 | `w_espada` (44) | só save antigo | sai; sugestão `arma_espada_fogo` |
| `gelo` | Cajado de Gelo | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |
| `livro` | Livro de Magia | sem classe | 1 | undefined | 4 | `w_livro` (1) | só save antigo | sai; sugestão `arma_grimorio_comum` |
| `adaga` | Adaga Silente | sem classe | 1 | COMUM | 7 | `w_adaga` (43) | só save antigo | sai; sugestão `arma_adaga_aco` |
| `lanca` | Lanca de Guarda | sem classe | 2 | INCOMUM | 16 | `w_lanca` (1) | só save antigo | sai; sugestão `arma_lanca_ferro` |
| `machado` | Machado de Batalha | sem classe | 3 | RARA | 27 | `w_machado` (1) | só save antigo | sai; sugestão `arma_machado_aco` |
| `arco` | Arco Curto | sem classe | 2 | INCOMUM | 11 | `w_arco` (1) | só save antigo | sai; sugestão `arma_arco_madeira` |
| `raio` | Cajado Tempestade | sem classe | 3 | RARA | 9 | `w_raio` (43) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `veneno` | Cajado Peconhento | sem classe | 2 | INCOMUM | 6 | `w_veneno` (13) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `arcano` | Cajado Arcano | sem classe | 3 | RARA | 14 | `w_arcano` (11) | só save antigo | sai; sugestão `arma_cajado_vazio` |
| `arcabuz` | Arcabuz Rubro | sem classe | 3 | RARA | 22 | `w_arcabuz` (1) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `arco_glacial` | Arco Glacial | sem classe | 4 | EPICA | 16 | `w_arco_glacial` (1) | só save antigo | sai; sugestão `arma_arco_gelo` |
| `lanca_cipo` | Lanca de Cipo | sem classe | 4 | EPICA | 20 | `w_lanca_cipo` (1) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `machado_areia` | Machado de Malakor | sem classe | 4 | EPICA | 32 | `w_machado_areia` (1) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |
| `cajado_sombrio` | Cajado Sombrio | sem classe | 4 | EPICA | 13 | `w_cajado_sombrio` (1) | só save antigo | sai; sugestão `arma_cetro_vazio` |
| `tocha_solar` | Tocha Solar | sem classe | 5 | LENDARIA | 16 | `w_tocha` (2) | evolução de `tocha` no ferreiro (só com save antigo) | sai; sem equivalente claro, só `SAVE.legado` |
| `espada_aurora` | Lamina da Aurora | sem classe | 5 | LENDARIA | 30 | `w_espada` (44) | evolução de `espada` no ferreiro (só com save antigo) | sai; sugestão `arma_espada_luz` |
| `coracao` | Coracao de Nyxalia | sem classe | 5 | MITICA | 20 | `w_arcano` (11) | só save antigo | sai; sem equivalente claro, só `SAVE.legado` |

### Iniciais de classe (4)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `cajado_elemental` | Cajado Elemental | Tecedor de Elementos | 1 | COMUM | 10 | `w_arcano` (11) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |
| `espada_obscura` | Espada Obscura | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |
| `cetro_aurora` | Cetro da Aurora | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |
| `adaga_vazio` | Adaga do Vazio | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | inicial; loja (se não possuir) | **fica** (ID mantido, desenho novo) |

### Geradas: Tecedor de Elementos (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `tecedor_planicie_1` | Cajado do Trigal | Tecedor de Elementos | 1 | COMUM | 10 | `w_vento` (10) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_planicie_2` | Cajado Runico da Campina | Tecedor de Elementos | 1 | INCOMUM | 11,5 | `w_vento` (10) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_planicie_3` | Baculo do Vento Largo | Tecedor de Elementos | 2 | RARA | 14,9 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_floresta_1` | Cajado do Carvalho | Tecedor de Elementos | 1 | COMUM | 10 | `w_veneno` (13) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_floresta_2` | Cajado Runico da Folha Viva | Tecedor de Elementos | 2 | INCOMUM | 12,6 | `w_veneno` (13) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_floresta_3` | Baculo do Bosque | Tecedor de Elementos | 1 | RARA | 13,5 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_praia_1` | Cajado Runico da Mare | Tecedor de Elementos | 1 | INCOMUM | 11,5 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_praia_2` | Cajado da Concha | Tecedor de Elementos | 2 | COMUM | 11 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_praia_3` | Baculo do Recife | Tecedor de Elementos | 3 | RARA | 16,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `tecedor_lago_1` | Cajado da Lagoa | Tecedor de Elementos | 1 | COMUM | 10 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_lago_2` | Cajado Runico do Nenufar | Tecedor de Elementos | 3 | INCOMUM | 13,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `tecedor_lago_3` | Baculo Primal da Ninfa | Tecedor de Elementos | 2 | EPICA | 18,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `tecedor_pantano_1` | Cajado do Lodo | Tecedor de Elementos | 2 | COMUM | 11 | `w_veneno` (13) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_pantano_2` | Baculo do Brejo | Tecedor de Elementos | 1 | RARA | 13,5 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_pantano_3` | Baculo Primal da Nevoa | Tecedor de Elementos | 3 | EPICA | 19,8 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_selva_1` | Cajado do Cipo | Tecedor de Elementos | 1 | COMUM | 10 | `w_veneno` (13) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_selva_2` | Cajado da Onca | Tecedor de Elementos | 3 | COMUM | 12 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_selva_3` | Baculo da Copa | Tecedor de Elementos | 4 | RARA | 17,6 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_montanha_1` | Cajado da Rocha | Tecedor de Elementos | 4 | COMUM | 13 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_montanha_2` | Baculo Primal do Pico | Tecedor de Elementos | 1 | EPICA | 16,5 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_montanha_3` | Cajado Primordial da Escarpa | Tecedor de Elementos | 3 | LENDARIA | 24 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_deserto_1` | Cajado da Duna | Tecedor de Elementos | 1 | COMUM | 10 | `w_veneno` (13) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_deserto_2` | Cajado Runico do Oasis | Tecedor de Elementos | 4 | INCOMUM | 15 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_deserto_3` | Cajado Primordial do Sol Seco | Tecedor de Elementos | 2 | LENDARIA | 22 | `w_veneno` (13) | drop, baú, Vesper | sai; regra A |
| `tecedor_tundra_1` | Cajado da Neve | Tecedor de Elementos | 3 | COMUM | 12 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `tecedor_tundra_2` | Cajado Runico do Gelo Antigo | Tecedor de Elementos | 1 | INCOMUM | 11,5 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_tundra_3` | Baculo Primal da Aurora Fria | Tecedor de Elementos | 5 | EPICA | 23,1 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `tecedor_encantada_1` | Cajado Runico da Fada | Tecedor de Elementos | 5 | INCOMUM | 16,1 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_encantada_2` | Baculo Primal do Cristal | Tecedor de Elementos | 4 | EPICA | 21,5 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_encantada_3` | Cajado Primordial da Lua Azul | Tecedor de Elementos | 1 | LENDARIA | 20 | `w_vento` (10) | drop, baú, Vesper | sai; regra A |
| `tecedor_vulcanica_1` | Cajado Runico da Cinza | Tecedor de Elementos | 1 | INCOMUM | 11,5 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_vulcanica_2` | Baculo do Magma | Tecedor de Elementos | 5 | RARA | 18,9 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `tecedor_vulcanica_3` | Cajado Primordial da Caldeira | Tecedor de Elementos | 4 | LENDARIA | 26 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `tecedor_masmorra_1` | Cajado da Cripta | Tecedor de Elementos | 1 | COMUM | 10 | `w_arcano` (11) | loja; drop, baú, Vesper | sai; regra A |
| `tecedor_masmorra_2` | Cajado da Geoda | Tecedor de Elementos | 5 | COMUM | 14 | `w_arcano` (11) | drop, baú, Vesper | sai; regra A |
| `tecedor_masmorra_3` | Cajado Primordial do Abismo | Tecedor de Elementos | 5 | LENDARIA | 28 | `w_arcano` (11) | drop, baú, Vesper | sai; regra A |
| `tecedor_chefe_gelo` | Baculo do Trono de Gelo | Tecedor de Elementos | 3 | RARA | 16,2 | `w_arcano` (11) | chefe: gelo | sai; regra A |
| `tecedor_chefe_selva` | Baculo da Raiz Antiga | Tecedor de Elementos | 3 | RARA | 16,2 | `w_arcano` (11) | chefe: selva | sai; regra A |
| `tecedor_chefe_deserto` | Baculo Primal de Malakor | Tecedor de Elementos | 3 | EPICA | 19,8 | `w_arcano` (11) | chefe: deserto | sai; regra A |
| `tecedor_chefe_masmorra` | Baculo Primal do Carcereiro | Tecedor de Elementos | 4 | EPICA | 21,5 | `w_arcano` (11) | chefe: masmorra | sai; regra A |
| `tecedor_chefe_trama` | Cajado Primordial de Nyxalia | Tecedor de Elementos | 5 | LENDARIA | 28 | `w_arcano` (11) | chefe: trama | sai; regra A |

### Geradas: Portador da Brasa (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `brasa_planicie_1` | Cajado de Brasa do Trigal | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_planicie_2` | Cajado Igneo da Campina | Portador da Brasa | 1 | INCOMUM | 12,6 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_planicie_3` | Cajado Ardente do Vento Largo | Portador da Brasa | 2 | RARA | 16,3 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_floresta_1` | Cajado de Brasa do Carvalho | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_floresta_2` | Cajado Igneo da Folha Viva | Portador da Brasa | 2 | INCOMUM | 13,9 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_floresta_3` | Cajado Ardente do Bosque | Portador da Brasa | 1 | RARA | 14,9 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_praia_1` | Cajado Igneo da Mare | Portador da Brasa | 1 | INCOMUM | 12,6 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_praia_2` | Cajado de Brasa da Concha | Portador da Brasa | 2 | COMUM | 12,1 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_praia_3` | Cajado Ardente do Recife | Portador da Brasa | 3 | RARA | 17,8 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_lago_1` | Cajado de Brasa da Lagoa | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_lago_2` | Cajado Igneo do Nenufar | Portador da Brasa | 3 | INCOMUM | 15,2 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_lago_3` | Baculo de Chamas da Ninfa | Portador da Brasa | 2 | EPICA | 20 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_pantano_1` | Cajado de Brasa do Lodo | Portador da Brasa | 2 | COMUM | 12,1 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_pantano_2` | Cajado Ardente do Brejo | Portador da Brasa | 1 | RARA | 14,9 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_pantano_3` | Baculo de Chamas da Nevoa | Portador da Brasa | 3 | EPICA | 21,8 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_selva_1` | Cajado de Brasa do Cipo | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_selva_2` | Cajado de Brasa da Onca | Portador da Brasa | 3 | COMUM | 13,2 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_selva_3` | Cajado Ardente da Copa | Portador da Brasa | 4 | RARA | 19,3 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_montanha_1` | Cajado de Brasa da Rocha | Portador da Brasa | 4 | COMUM | 14,3 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_montanha_2` | Baculo de Chamas do Pico | Portador da Brasa | 1 | EPICA | 18,2 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_montanha_3` | Baculo Infernal da Escarpa | Portador da Brasa | 3 | LENDARIA | 26,4 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_deserto_1` | Cajado de Brasa da Duna | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_deserto_2` | Cajado Igneo do Oasis | Portador da Brasa | 4 | INCOMUM | 16,4 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_deserto_3` | Baculo Infernal do Sol Seco | Portador da Brasa | 2 | LENDARIA | 24,2 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_tundra_1` | Cajado de Brasa da Neve | Portador da Brasa | 3 | COMUM | 13,2 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_tundra_2` | Cajado Igneo do Gelo Antigo | Portador da Brasa | 1 | INCOMUM | 12,6 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_tundra_3` | Baculo de Chamas da Aurora Fria | Portador da Brasa | 5 | EPICA | 25,4 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_encantada_1` | Cajado Igneo da Fada | Portador da Brasa | 5 | INCOMUM | 17,7 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_encantada_2` | Baculo de Chamas do Cristal | Portador da Brasa | 4 | EPICA | 23,6 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_encantada_3` | Baculo Infernal da Lua Azul | Portador da Brasa | 1 | LENDARIA | 22 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_vulcanica_1` | Cajado Igneo da Cinza | Portador da Brasa | 1 | INCOMUM | 12,6 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_vulcanica_2` | Cajado Ardente do Magma | Portador da Brasa | 5 | RARA | 20,8 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_vulcanica_3` | Baculo Infernal da Caldeira | Portador da Brasa | 4 | LENDARIA | 28,6 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_masmorra_1` | Cajado de Brasa da Cripta | Portador da Brasa | 1 | COMUM | 11 | `w_fogo` (45) | loja; drop, baú, Vesper | sai; regra A |
| `brasa_masmorra_2` | Cajado de Brasa da Geoda | Portador da Brasa | 5 | COMUM | 15,4 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_masmorra_3` | Baculo Infernal do Abismo | Portador da Brasa | 5 | LENDARIA | 30,8 | `w_fogo` (45) | drop, baú, Vesper | sai; regra A |
| `brasa_chefe_gelo` | Cajado Ardente do Trono de Gelo | Portador da Brasa | 3 | RARA | 17,8 | `w_fogo` (45) | chefe: gelo | sai; regra A |
| `brasa_chefe_selva` | Cajado Ardente da Raiz Antiga | Portador da Brasa | 3 | RARA | 17,8 | `w_fogo` (45) | chefe: selva | sai; regra A |
| `brasa_chefe_deserto` | Baculo de Chamas de Malakor | Portador da Brasa | 3 | EPICA | 21,8 | `w_fogo` (45) | chefe: deserto | sai; regra A |
| `brasa_chefe_masmorra` | Baculo de Chamas do Carcereiro | Portador da Brasa | 4 | EPICA | 23,6 | `w_fogo` (45) | chefe: masmorra | sai; regra A |
| `brasa_chefe_trama` | Baculo Infernal de Nyxalia | Portador da Brasa | 5 | LENDARIA | 30,8 | `w_fogo` (45) | chefe: trama | sai; regra A |

### Geradas: Vigia da Geada (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `geada_planicie_1` | Cajado Frio do Trigal | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_planicie_2` | Cajado de Geada da Campina | Vigia da Geada | 1 | INCOMUM | 9,2 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_planicie_3` | Cajado Glacial do Vento Largo | Vigia da Geada | 2 | RARA | 11,9 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_floresta_1` | Cajado Frio do Carvalho | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_floresta_2` | Cajado de Geada da Folha Viva | Vigia da Geada | 2 | INCOMUM | 10,1 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_floresta_3` | Cajado Glacial do Bosque | Vigia da Geada | 1 | RARA | 10,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_praia_1` | Cajado de Geada da Mare | Vigia da Geada | 1 | INCOMUM | 15,6 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_praia_2` | Cajado Frio da Concha | Vigia da Geada | 2 | COMUM | 15 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_praia_3` | Cajado Glacial do Recife | Vigia da Geada | 3 | RARA | 22 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_lago_1` | Cajado Frio da Lagoa | Vigia da Geada | 1 | COMUM | 13,6 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_lago_2` | Cajado de Geada do Nenufar | Vigia da Geada | 3 | INCOMUM | 18,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_lago_3` | Baculo Polar da Ninfa | Vigia da Geada | 2 | EPICA | 24,7 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_pantano_1` | Cajado Frio do Lodo | Vigia da Geada | 2 | COMUM | 8,8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_pantano_2` | Cajado Glacial do Brejo | Vigia da Geada | 1 | RARA | 10,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_pantano_3` | Baculo Polar da Nevoa | Vigia da Geada | 3 | EPICA | 15,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_selva_1` | Cajado Frio do Cipo | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_selva_2` | Cajado Frio da Onca | Vigia da Geada | 3 | COMUM | 9,6 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_selva_3` | Cajado Glacial da Copa | Vigia da Geada | 4 | RARA | 14 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_montanha_1` | Cajado Frio da Rocha | Vigia da Geada | 4 | COMUM | 10,4 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_montanha_2` | Baculo Polar do Pico | Vigia da Geada | 1 | EPICA | 13,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_montanha_3` | Baculo do Zero da Escarpa | Vigia da Geada | 3 | LENDARIA | 19,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_deserto_1` | Cajado Frio da Duna | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_deserto_2` | Cajado de Geada do Oasis | Vigia da Geada | 4 | INCOMUM | 12 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_deserto_3` | Baculo do Zero do Sol Seco | Vigia da Geada | 2 | LENDARIA | 17,6 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_tundra_1` | Cajado Frio da Neve | Vigia da Geada | 3 | COMUM | 16,3 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_tundra_2` | Cajado de Geada do Gelo Antigo | Vigia da Geada | 1 | INCOMUM | 15,6 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_tundra_3` | Baculo Polar da Aurora Fria | Vigia da Geada | 5 | EPICA | 31,4 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_encantada_1` | Cajado de Geada da Fada | Vigia da Geada | 5 | INCOMUM | 12,9 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_encantada_2` | Baculo Polar do Cristal | Vigia da Geada | 4 | EPICA | 17,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_encantada_3` | Baculo do Zero da Lua Azul | Vigia da Geada | 1 | LENDARIA | 16 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_vulcanica_1` | Cajado de Geada da Cinza | Vigia da Geada | 1 | INCOMUM | 9,2 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_vulcanica_2` | Cajado Glacial do Magma | Vigia da Geada | 5 | RARA | 15,1 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_vulcanica_3` | Baculo do Zero da Caldeira | Vigia da Geada | 4 | LENDARIA | 20,8 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_masmorra_1` | Cajado Frio da Cripta | Vigia da Geada | 1 | COMUM | 8 | `w_gelo` (51) | loja; drop, baú, Vesper | sai; regra A |
| `geada_masmorra_2` | Cajado Frio da Geoda | Vigia da Geada | 5 | COMUM | 11,2 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_masmorra_3` | Baculo do Zero do Abismo | Vigia da Geada | 5 | LENDARIA | 22,4 | `w_gelo` (51) | drop, baú, Vesper | sai; regra A |
| `geada_chefe_gelo` | Cajado Glacial do Trono de Gelo | Vigia da Geada | 3 | RARA | 13 | `w_gelo` (51) | chefe: gelo | sai; regra A |
| `geada_chefe_selva` | Cajado Glacial da Raiz Antiga | Vigia da Geada | 3 | RARA | 13 | `w_gelo` (51) | chefe: selva | sai; regra A |
| `geada_chefe_deserto` | Baculo Polar de Malakor | Vigia da Geada | 3 | EPICA | 15,8 | `w_gelo` (51) | chefe: deserto | sai; regra A |
| `geada_chefe_masmorra` | Baculo Polar do Carcereiro | Vigia da Geada | 4 | EPICA | 17,2 | `w_gelo` (51) | chefe: masmorra | sai; regra A |
| `geada_chefe_trama` | Baculo do Zero de Nyxalia | Vigia da Geada | 5 | LENDARIA | 22,4 | `w_gelo` (51) | chefe: trama | sai; regra A |

### Geradas: Kael Varnen (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `kael_planicie_1` | Espada Sombria do Trigal | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_planicie_2` | Lamina Umbria da Campina | Kael Varnen | 1 | INCOMUM | 15 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_planicie_3` | Sabre Obscuro do Vento Largo | Kael Varnen | 2 | RARA | 19,3 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_floresta_1` | Espada Sombria do Carvalho | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_floresta_2` | Lamina Umbria da Folha Viva | Kael Varnen | 2 | INCOMUM | 16,4 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_floresta_3` | Sabre Obscuro do Bosque | Kael Varnen | 1 | RARA | 17,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_praia_1` | Lamina Umbria da Mare | Kael Varnen | 1 | INCOMUM | 15 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_praia_2` | Espada Sombria da Concha | Kael Varnen | 2 | COMUM | 14,3 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_praia_3` | Sabre Obscuro do Recife | Kael Varnen | 3 | RARA | 21,1 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_lago_1` | Espada Sombria da Lagoa | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_lago_2` | Lamina Umbria do Nenufar | Kael Varnen | 3 | INCOMUM | 17,9 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_lago_3` | Montante do Breu da Ninfa | Kael Varnen | 2 | EPICA | 23,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_pantano_1` | Espada Sombria do Lodo | Kael Varnen | 2 | COMUM | 14,3 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_pantano_2` | Sabre Obscuro do Brejo | Kael Varnen | 1 | RARA | 17,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_pantano_3` | Montante do Breu da Nevoa | Kael Varnen | 3 | EPICA | 25,7 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_selva_1` | Espada Sombria do Cipo | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_selva_2` | Espada Sombria da Onca | Kael Varnen | 3 | COMUM | 15,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_selva_3` | Sabre Obscuro da Copa | Kael Varnen | 4 | RARA | 22,8 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_montanha_1` | Espada Sombria da Rocha | Kael Varnen | 4 | COMUM | 16,9 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_montanha_2` | Montante do Breu do Pico | Kael Varnen | 1 | EPICA | 21,5 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_montanha_3` | Ceifadora da Escarpa | Kael Varnen | 3 | LENDARIA | 31,2 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_deserto_1` | Espada Sombria da Duna | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_deserto_2` | Lamina Umbria do Oasis | Kael Varnen | 4 | INCOMUM | 19,4 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_deserto_3` | Ceifadora do Sol Seco | Kael Varnen | 2 | LENDARIA | 28,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_tundra_1` | Espada Sombria da Neve | Kael Varnen | 3 | COMUM | 15,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_tundra_2` | Lamina Umbria do Gelo Antigo | Kael Varnen | 1 | INCOMUM | 15 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_tundra_3` | Montante do Breu da Aurora Fria | Kael Varnen | 5 | EPICA | 30 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_encantada_1` | Lamina Umbria da Fada | Kael Varnen | 5 | INCOMUM | 20,9 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_encantada_2` | Montante do Breu do Cristal | Kael Varnen | 4 | EPICA | 27,9 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_encantada_3` | Ceifadora da Lua Azul | Kael Varnen | 1 | LENDARIA | 26 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_vulcanica_1` | Lamina Umbria da Cinza | Kael Varnen | 1 | INCOMUM | 15 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_vulcanica_2` | Sabre Obscuro do Magma | Kael Varnen | 5 | RARA | 24,6 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_vulcanica_3` | Ceifadora da Caldeira | Kael Varnen | 4 | LENDARIA | 33,8 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_masmorra_1` | Espada Sombria da Cripta | Kael Varnen | 1 | COMUM | 13 | `w_espada` (44) | loja; drop, baú, Vesper | sai; regra A |
| `kael_masmorra_2` | Espada Sombria da Geoda | Kael Varnen | 5 | COMUM | 18,2 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_masmorra_3` | Ceifadora do Abismo | Kael Varnen | 5 | LENDARIA | 36,4 | `w_espada` (44) | drop, baú, Vesper | sai; regra A |
| `kael_chefe_gelo` | Sabre Obscuro do Trono de Gelo | Kael Varnen | 3 | RARA | 21,1 | `w_espada` (44) | chefe: gelo | sai; regra A |
| `kael_chefe_selva` | Sabre Obscuro da Raiz Antiga | Kael Varnen | 3 | RARA | 21,1 | `w_espada` (44) | chefe: selva | sai; regra A |
| `kael_chefe_deserto` | Montante do Breu de Malakor | Kael Varnen | 3 | EPICA | 25,7 | `w_espada` (44) | chefe: deserto | sai; regra A |
| `kael_chefe_masmorra` | Montante do Breu do Carcereiro | Kael Varnen | 4 | EPICA | 27,9 | `w_espada` (44) | chefe: masmorra | sai; regra A |
| `kael_chefe_trama` | Ceifadora de Nyxalia | Kael Varnen | 5 | LENDARIA | 36,4 | `w_espada` (44) | chefe: trama | sai; regra A |

### Geradas: Guardião da Aurora (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `aurora_planicie_1` | Cetro Claro do Trigal | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_planicie_2` | Cetro Bento da Campina | Guardião da Aurora | 1 | INCOMUM | 11,5 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_planicie_3` | Cetro Radiante do Vento Largo | Guardião da Aurora | 2 | RARA | 14,9 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_floresta_1` | Cetro Claro do Carvalho | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_floresta_2` | Cetro Bento da Folha Viva | Guardião da Aurora | 2 | INCOMUM | 12,6 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_floresta_3` | Cetro Radiante do Bosque | Guardião da Aurora | 1 | RARA | 13,5 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_praia_1` | Cetro Bento da Mare | Guardião da Aurora | 1 | INCOMUM | 11,5 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_praia_2` | Cetro Claro da Concha | Guardião da Aurora | 2 | COMUM | 11 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_praia_3` | Cetro Radiante do Recife | Guardião da Aurora | 3 | RARA | 16,2 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_lago_1` | Cetro Claro da Lagoa | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_lago_2` | Cetro Bento do Nenufar | Guardião da Aurora | 3 | INCOMUM | 13,8 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_lago_3` | Cetro Sagrado da Ninfa | Guardião da Aurora | 2 | EPICA | 18,2 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_pantano_1` | Cetro Claro do Lodo | Guardião da Aurora | 2 | COMUM | 11 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_pantano_2` | Cetro Radiante do Brejo | Guardião da Aurora | 1 | RARA | 13,5 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_pantano_3` | Cetro Sagrado da Nevoa | Guardião da Aurora | 3 | EPICA | 19,8 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_selva_1` | Cetro Claro do Cipo | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_selva_2` | Cetro Claro da Onca | Guardião da Aurora | 3 | COMUM | 12 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_selva_3` | Cetro Radiante da Copa | Guardião da Aurora | 4 | RARA | 17,6 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_montanha_1` | Cetro Claro da Rocha | Guardião da Aurora | 4 | COMUM | 13 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_montanha_2` | Cetro Sagrado do Pico | Guardião da Aurora | 1 | EPICA | 16,5 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_montanha_3` | Cetro Celestial da Escarpa | Guardião da Aurora | 3 | LENDARIA | 24 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_deserto_1` | Cetro Claro da Duna | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_deserto_2` | Cetro Bento do Oasis | Guardião da Aurora | 4 | INCOMUM | 15 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_deserto_3` | Cetro Celestial do Sol Seco | Guardião da Aurora | 2 | LENDARIA | 22 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_tundra_1` | Cetro Claro da Neve | Guardião da Aurora | 3 | COMUM | 12 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_tundra_2` | Cetro Bento do Gelo Antigo | Guardião da Aurora | 1 | INCOMUM | 11,5 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_tundra_3` | Cetro Sagrado da Aurora Fria | Guardião da Aurora | 5 | EPICA | 23,1 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_encantada_1` | Cetro Bento da Fada | Guardião da Aurora | 5 | INCOMUM | 16,1 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_encantada_2` | Cetro Sagrado do Cristal | Guardião da Aurora | 4 | EPICA | 21,5 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_encantada_3` | Cetro Celestial da Lua Azul | Guardião da Aurora | 1 | LENDARIA | 20 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_vulcanica_1` | Cetro Bento da Cinza | Guardião da Aurora | 1 | INCOMUM | 11,5 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_vulcanica_2` | Cetro Radiante do Magma | Guardião da Aurora | 5 | RARA | 18,9 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_vulcanica_3` | Cetro Celestial da Caldeira | Guardião da Aurora | 4 | LENDARIA | 26 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_masmorra_1` | Cetro Claro da Cripta | Guardião da Aurora | 1 | COMUM | 10 | `w_raio` (43) | loja; drop, baú, Vesper | sai; regra A |
| `aurora_masmorra_2` | Cetro Claro da Geoda | Guardião da Aurora | 5 | COMUM | 14 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_masmorra_3` | Cetro Celestial do Abismo | Guardião da Aurora | 5 | LENDARIA | 28 | `w_raio` (43) | drop, baú, Vesper | sai; regra A |
| `aurora_chefe_gelo` | Cetro Radiante do Trono de Gelo | Guardião da Aurora | 3 | RARA | 16,2 | `w_raio` (43) | chefe: gelo | sai; regra A |
| `aurora_chefe_selva` | Cetro Radiante da Raiz Antiga | Guardião da Aurora | 3 | RARA | 16,2 | `w_raio` (43) | chefe: selva | sai; regra A |
| `aurora_chefe_deserto` | Cetro Sagrado de Malakor | Guardião da Aurora | 3 | EPICA | 19,8 | `w_raio` (43) | chefe: deserto | sai; regra A |
| `aurora_chefe_masmorra` | Cetro Sagrado do Carcereiro | Guardião da Aurora | 4 | EPICA | 21,5 | `w_raio` (43) | chefe: masmorra | sai; regra A |
| `aurora_chefe_trama` | Cetro Celestial de Nyxalia | Guardião da Aurora | 5 | LENDARIA | 28 | `w_raio` (43) | chefe: trama | sai; regra A |

### Geradas: Caminhante do Vazio (41)

| ID | Nome | Classe | Nível | Raridade | Dano | Desenho (quantas usam) | De onde vinha | Destino |
|---|---|---|---|---|---|---|---|---|
| `vazio_planicie_1` | Adaga Oca do Trigal | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_planicie_2` | Adaga Fendida da Campina | Caminhante do Vazio | 1 | INCOMUM | 8,6 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_planicie_3` | Punhal do Vazio do Vento Largo | Caminhante do Vazio | 2 | RARA | 11,1 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_floresta_1` | Adaga Oca do Carvalho | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_floresta_2` | Adaga Fendida da Folha Viva | Caminhante do Vazio | 2 | INCOMUM | 9,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_floresta_3` | Punhal do Vazio do Bosque | Caminhante do Vazio | 1 | RARA | 10,1 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_praia_1` | Adaga Fendida da Mare | Caminhante do Vazio | 1 | INCOMUM | 8,6 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_praia_2` | Adaga Oca da Concha | Caminhante do Vazio | 2 | COMUM | 8,3 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_praia_3` | Punhal do Vazio do Recife | Caminhante do Vazio | 3 | RARA | 12,2 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_lago_1` | Adaga Oca da Lagoa | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_lago_2` | Adaga Fendida do Nenufar | Caminhante do Vazio | 3 | INCOMUM | 10,4 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_lago_3` | Punhal Astral da Ninfa | Caminhante do Vazio | 2 | EPICA | 13,6 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_pantano_1` | Adaga Oca do Lodo | Caminhante do Vazio | 2 | COMUM | 8,3 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_pantano_2` | Punhal do Vazio do Brejo | Caminhante do Vazio | 1 | RARA | 10,1 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_pantano_3` | Punhal Astral da Nevoa | Caminhante do Vazio | 3 | EPICA | 14,9 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_selva_1` | Adaga Oca do Cipo | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_selva_2` | Adaga Oca da Onca | Caminhante do Vazio | 3 | COMUM | 9 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_selva_3` | Punhal do Vazio da Copa | Caminhante do Vazio | 4 | RARA | 13,2 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_montanha_1` | Adaga Oca da Rocha | Caminhante do Vazio | 4 | COMUM | 9,8 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_montanha_2` | Punhal Astral do Pico | Caminhante do Vazio | 1 | EPICA | 12,4 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_montanha_3` | Lamina do Nada da Escarpa | Caminhante do Vazio | 3 | LENDARIA | 18 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_deserto_1` | Adaga Oca da Duna | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_deserto_2` | Adaga Fendida do Oasis | Caminhante do Vazio | 4 | INCOMUM | 11,2 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_deserto_3` | Lamina do Nada do Sol Seco | Caminhante do Vazio | 2 | LENDARIA | 16,5 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_tundra_1` | Adaga Oca da Neve | Caminhante do Vazio | 3 | COMUM | 9 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_tundra_2` | Adaga Fendida do Gelo Antigo | Caminhante do Vazio | 1 | INCOMUM | 8,6 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_tundra_3` | Punhal Astral da Aurora Fria | Caminhante do Vazio | 5 | EPICA | 17,3 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_encantada_1` | Adaga Fendida da Fada | Caminhante do Vazio | 5 | INCOMUM | 12,1 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_encantada_2` | Punhal Astral do Cristal | Caminhante do Vazio | 4 | EPICA | 16,1 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_encantada_3` | Lamina do Nada da Lua Azul | Caminhante do Vazio | 1 | LENDARIA | 15 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_vulcanica_1` | Adaga Fendida da Cinza | Caminhante do Vazio | 1 | INCOMUM | 8,6 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_vulcanica_2` | Punhal do Vazio do Magma | Caminhante do Vazio | 5 | RARA | 14,2 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_vulcanica_3` | Lamina do Nada da Caldeira | Caminhante do Vazio | 4 | LENDARIA | 19,5 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_masmorra_1` | Adaga Oca da Cripta | Caminhante do Vazio | 1 | COMUM | 7,5 | `w_adaga` (43) | loja; drop, baú, Vesper | sai; regra A |
| `vazio_masmorra_2` | Adaga Oca da Geoda | Caminhante do Vazio | 5 | COMUM | 10,5 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_masmorra_3` | Lamina do Nada do Abismo | Caminhante do Vazio | 5 | LENDARIA | 21 | `w_adaga` (43) | drop, baú, Vesper | sai; regra A |
| `vazio_chefe_gelo` | Punhal do Vazio do Trono de Gelo | Caminhante do Vazio | 3 | RARA | 12,2 | `w_adaga` (43) | chefe: gelo | sai; regra A |
| `vazio_chefe_selva` | Punhal do Vazio da Raiz Antiga | Caminhante do Vazio | 3 | RARA | 12,2 | `w_adaga` (43) | chefe: selva | sai; regra A |
| `vazio_chefe_deserto` | Punhal Astral de Malakor | Caminhante do Vazio | 3 | EPICA | 14,9 | `w_adaga` (43) | chefe: deserto | sai; regra A |
| `vazio_chefe_masmorra` | Punhal Astral do Carcereiro | Caminhante do Vazio | 4 | EPICA | 16,1 | `w_adaga` (43) | chefe: masmorra | sai; regra A |
| `vazio_chefe_trama` | Lamina do Nada de Nyxalia | Caminhante do Vazio | 5 | LENDARIA | 21 | `w_adaga` (43) | chefe: trama | sai; regra A |
