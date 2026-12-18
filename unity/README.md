# Aethelgard para Unity

Porta em C# do motor do Aethelgard (combate, reações elementais, equipamentos, crafting, inventário, economia, progressão,
sobrevivência e invocações). Fonte de verdade: `src/*.js`; referências de tradução: `godot/engine/*.gd` e `defold/aethelgard/*.lua`.

## Como abrir e rodar
1. Instale o Unity Hub e o editor **2022.3 LTS** (qualquer 2022.3.x; o `ProjectVersion.txt` aponta 2022.3.62f1, o Hub oferece atualizar/trocar).
2. Unity Hub -> **Add** -> **Add project from disk** -> escolha a pasta `unity/` deste repositório e abra.
3. Crie/abra uma **cena vazia** (File -> New Scene -> Basic/Empty).
4. **GameObject -> Create Empty**.
5. Selecione o objeto, **Add Component -> AethelgardGame** (em `Assets/Aethelgard/Runtime`).
6. Aperte **Play**. Aparece uma tela com um botão por magia (31), "Ataque físico" e "Reiniciar monstro", e um log à direita
   (o mesmo texto vai para o Console). Para ver reações: clique duas magias de elementos que reagem (ex.: Fogo e depois Água) em até 5 s de jogo.
   Cada clique avança `secondsPerAction` (1 s) no relógio interno.

Campos do componente: `monsterId` (ex.: `MOB_001`), `buildUi`, `secondsPerAction`. Pela API: `CastSpell("SPELL_001")`, `Attack()`, `ResetMonster()`.

## Estrutura
- `Assets/Aethelgard/Runtime/*.cs` - motor (namespace `Aethelgard`), C# 7.3, sem `dynamic`/Newtonsoft, compatível com IL2CPP.
  Dados dinâmicos: `Dictionary<string,object>` / `List<object>`; todo número é `double`; `null` equivale a "ausente". Acesso via `Util.Get/Num/Str/Has`.
  RNG: `Func<double>` guardado em `entity["rng"]` (`Util.SeqRng(...)` p/ testes; sem ele usa `System.Random`).
- `Assets/Aethelgard/Resources/aethelgard-db.json` - banco (cópia de `defold/custom/aethelgard-db.json`; regenere com `npm run export-bundle` e copie).
- `Assets/Aethelgard/Runtime/AethelgardGame.cs` - MonoBehaviour de demonstração + uGUI criado por código.
- `Tests~/ParityRunner.cs` - teste de paridade fora do Unity (a pasta `Tests~` é ignorada pelo Unity).

## Teste de paridade (sem Unity)
Requer `node` e `mono` (`mcs`). Na raiz do repositório:

    sh scripts/test-unity.sh

Gera o golden (`node scripts/gen-golden.js`), compila o motor com o `mcs` e reexecuta os cenários de `defold/tests/golden.json`.
Resultado atual: **924/924 cenários idênticos** ao motor JS.

## O que NÃO foi testado
- Nada foi aberto/compilado dentro do Unity: `AethelgardGame.cs` (UnityEngine/uGUI) nunca foi compilado, nem o projeto foi aberto no Editor.
  Só o motor (todos os `.cs` exceto `AethelgardGame.cs`) foi compilado e validado com Mono `mcs` 6.8.
- IL2CPP / builds Android/iOS/WebGL: não testados (o código evita reflexão e `dynamic`, mas não há garantia).
- O uGUI usa `StandaloneInputModule` (Input Manager antigo). Se o projeto usar só o novo Input System, troque por `InputSystemUIInputModule`.
- A fonte é `Font.CreateDynamicFontFromOSFont("Arial")`; pode variar por plataforma.
- `ProjectVersion.txt` e `Packages/manifest.json` são mínimos e escritos à mão; o Unity pode regenerá-los/atualizá-los ao abrir.
- Não portados (como nos outros motores): save, quests, reputação, storage, enciclopédia e módulos multiplataforma.
