# Mapa por regiões (src/worldMap.js) — Fase 3a, módulo puro

- Regiões: 8 anéis centrados em (0,0) (iguais ao REG_BANDS do main3d). PROVISÓRIO: o terreno 3D ainda não tem regiões reais. Vale Dourado = r<=112 (cobre Kael em 0,4).
- Marcadores (11 categorias) vêm só de dados reais: estruturas, fogueira/ruína iniciais, monstros/chefes (toca em estrutura ou zona), fauna (zona), missões. Zonas e portais: provisórios/inexistentes.
- Névoa: células de 16 m (mesma do main3d). Formato salvo em `discovered`: `EXPL:` (igual ao atual), `STRUCT_*`, `REGION_*`, novos `MSEEN:`, `MCOLL:`, `MDISC:`; filtros: `MAPF:cat,cat`.
- Regras: estruturas só após descobertas/dentro de 70 m ("?" até 150 m); monstros/chefes só ao vivo (<=40 m) ou espécie avistada + região visitada; recursos após avistados/coletados; missões ativas sempre.
- Integração 3D: `world={data,structPos,camp,ruin}` -> `buildMarkers`; por passo `markExplored`, `discoverNear`, `liveMarkers`; desenho com `visibleMarkers`; painel com `markerDetail`.

## Fase 3b — interface 3D (web3d/main3d.js + template.html)
- Um único `WS = WM.createState()` substitui explored/knownStructs/visitedRegions (apelidos `knownStructs=WS.found`, `visitedRegions=WS.regions`, `explored=WS.cells`). Módulo embutido no build; saves antigos (EXPL/STRUCT_/REGION_) carregam; novos: MSEEN/MCOLL/MDISC e `MAPF:` (filtros, também em prefs `aeth3d:prefs`).
- Mapa cheio (M, minimapa, botão do pausa): ícones por categoria (`drawIcon`), névoa real, regiões visitadas com nome/limite, seleção -> `markerDetail`, filtros/legenda/lista, zoom/arrastar/pinça. Celular: filtros e detalhe em folha inferior. Minimapa: mesmos marcadores/filtros, zoom +/- (`mm.r`).
- Eventos: movimento (markExplored/discoverNear), monstro/fauna a <= 40 m ou morto (markSeen), drop coletado (markCollected). Toast de 2 s: região nova e cidade/vilarejo/abrigo/caverna/masmorra/portal descobertos.
- PROVISÓRIO: regiões = anéis; portais sem posição nos dados; recursos = zonas de fauna aproximadas; zonas de monstro aproximadas; rios/montanhas só como cor do terreno (água <WATER = azul, estrada = faixa de areia).
