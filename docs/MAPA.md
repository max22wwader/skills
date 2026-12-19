# Mapa por regiões (src/worldMap.js) — Fase 3a, módulo puro

- Regiões: 8 anéis centrados em (0,0) (iguais ao REG_BANDS do main3d). PROVISÓRIO: o terreno 3D ainda não tem regiões reais. Vale Dourado = r<=112 (cobre Kael em 0,4).
- Marcadores (11 categorias) vêm só de dados reais: estruturas, fogueira/ruína iniciais, monstros/chefes (toca em estrutura ou zona), fauna (zona), missões. Zonas e portais: provisórios/inexistentes.
- Névoa: células de 16 m (mesma do main3d). Formato salvo em `discovered`: `EXPL:` (igual ao atual), `STRUCT_*`, `REGION_*`, novos `MSEEN:`, `MCOLL:`, `MDISC:`; filtros: `MAPF:cat,cat`.
- Regras: estruturas só após descobertas/dentro de 70 m ("?" até 150 m); monstros/chefes só ao vivo (<=40 m) ou espécie avistada + região visitada; recursos após avistados/coletados; missões ativas sempre.
- Integração 3D: `world={data,structPos,camp,ruin}` -> `buildMarkers`; por passo `markExplored`, `discoverNear`, `liveMarkers`; desenho com `visibleMarkers`; painel com `markerDetail`.
