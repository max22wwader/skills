#!/usr/bin/env bash
# Checklist dos 17 itens da expansao. Cada item usa um teste automatizado (exit 0 = passou).
# Uso: bash scripts/registro/etapa8_checklist.sh
D="$(cd "$(dirname "$0")" && pwd)"
run(){ timeout 115 node "$D/$1" >/dev/null 2>&1; echo $?; }
declare -A R
R[e2]=$(run etapa2_teste.js)      # 1-3: espada, troca por machado, espada volta
R[e5]=$(run etapa5_teste.js)      # 4-6: picareta, minerio, frutas
R[e6]=$(run etapa6_teste.js)      # 7-9: enxada, plantio, rega e colheita; 11: cercas e curral
R[e7]=$(run etapa7_teste.js)      # 10, 11-12, 13: animais, curral, reproducao e crescimento
R[e8]=$(run etapa8_teste.js)      # 14: leite e la; 17: fechar/reabrir e IndexedDB
R[e4]=$(run etapa4_teste.js)      # 16: area 15x e posicoes originais
R[al]=$(run etapa4_alcance.js)    # 15: exploracao das novas regioes
echo "== 17 itens =="
item(){ local n="$1" t="$2" k="$3"; if [ "${R[$k]}" = "0" ]; then echo "[OK]   $n $t"; else echo "[FALHA] $n $t"; fi; }
item 1  "equipar espada"                e2
item 2  "trocar espada por machado"     e2
item 3  "espada volta ao inventario"    e2
item 4  "equipar picareta"              e5
item 5  "minerar pedras e minerios"     e5
item 6  "colher frutas"                 e5
item 7  "preparar solo com enxada"      e6
item 8  "plantar sementes"              e6
item 9  "regar e colher"                e6
item 10 "comprar e alimentar animais"   e7
item 11 "construir cercas e currais"    e6
item 12 "animais respeitam cercas"      e7
item 13 "reproducao e crescimento"      e7
item 14 "ovos, leite e la"              e8
item 15 "explorar novas regioes"        al
item 16 "area 15x real"                 e4
item 17 "fechar e reabrir (IndexedDB)"  e8
