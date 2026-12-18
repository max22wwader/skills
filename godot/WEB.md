# Aethelgard no Godot 4 (exportação Web)

O motor de regras (combate, elementos, reações, equipamentos, posição, invocações, receitas, progressão, sobrevivência,
inventário, economia, reputação, missões, salvamento, enciclopédia, dispositivo, entrada, qualidade, personagem, câmera, ambiente)
está em JavaScript puro. No Godot 4 exportado para a Web ele roda pelo `JavaScriptBridge`.

Arquivos desta pasta:
- `AethelgardDB.gd` (já existia; carrega o banco, NÃO foi alterado).
- `AethelgardCore.gd` (novo; autoload que carrega o motor JavaScript na exportação Web).
- `aethelgard-core.js` (gerado; não edite).

## Gerar
```bash
npm run build-godot   # recria godot/aethelgard-core.js
```

## Usar
1. Copie `godot/aethelgard-core.js` e `godot/AethelgardCore.gd` para o projeto Godot (raiz `res://`) e registre `AethelgardCore.gd` como Autoload.
2. Em Exportar > Web > Resources, adicione `*.js` em "Filters to export non-resource files".
3. No jogo: `AethelgardCore.call_js("Aethelgard.Combat.spawnMonster(Aethelgard.data, 'MOB_001')")`.
   Para magias, passe objetos montados em JavaScript (guarde o herói em `window.hero` com `AethelgardCore.call_js("(window.hero = {...})")`).

## Estado
- NÃO testado dentro do Godot (não há Godot neste ambiente); o arquivo `.js` é testado isoladamente por `tests/godot.test.js`.
- Fora da Web (Windows/Android nativos) o JavaScript não roda; seria preciso portar o motor para GDScript (não feito).
- O protótipo `web/aethelgard.html` continua independente do Godot.
- `defold/` permanece em reserva (ports Lua em paridade, sem ports novos).
