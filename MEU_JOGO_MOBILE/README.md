# Aetherion — versão mobile (Capacitor)

Aetherion: As Cinzas da Trama, empacotado com Capacitor 6 para Android e iOS.
O jogo original continua em `../web2d/` e não foi alterado. Esta pasta apenas o empacota.

## Estrutura

```
MEU_JOGO_MOBILE/
  android/       projeto Android Studio (Gradle)
  ios/           projeto Xcode (App.xcworkspace)
  www/           cópia do jogo gerada por scripts/sync-web.sh (não versionada)
  scripts/       sync-web.sh: copia ../web2d -> www e roda cap sync
  assets/        reservado para arte de ícone/splash (pendente)
  src/           reservado (vazio)
  build/         APK e AAB gerados (não versionados)
  capacitor.config.json
  README.md
```

Identificadores: `appId` / Bundle ID `com.aetherion.game` (provisório), nome `Aetherion`.

## Pré-requisitos

- Node.js 18+ e npm
- Android: Android Studio, JDK 17, Android SDK 34
- iOS: Mac com Xcode 15+ e CocoaPods

## Instalação e sincronização

```bash
cd MEU_JOGO_MOBILE
npm install
npm run web:sync      # copia o jogo de ../web2d para www/ e roda cap sync
```

Rode `npm run web:sync` sempre que mudar o jogo em `../web2d/`.

## Android

APK de teste (debug):
```bash
cd android
./gradlew assembleDebug
# saída: app/build/outputs/apk/debug/app-debug.apk
```

AAB para Google Play (release):
```bash
cd android
./gradlew bundleRelease
# saída: app/build/outputs/bundle/release/app-release.aab
```

**O AAB gerado não está assinado.** A Google Play exige assinatura com a sua chave de upload.
Crie a chave com `keytool` no seu computador, guarde-a fora do repositório e configure um
`signingConfig` em `android/app/build.gradle`. Não há senha nem chave neste projeto.

Ou abra com `npm run android:open` no Android Studio e use **Build > Generate Signed App Bundle**.

## iOS (precisa de Mac)

```bash
cd MEU_JOGO_MOBILE
npx cap open ios      # abre o App.xcworkspace no Xcode
```

No Xcode:
1. Em **Signing & Capabilities**, escolha seu Team e confirme o Bundle ID.
2. Rode `pod install` em `ios/App` se o Xcode pedir.
3. Escolha um iPhone ou iPad (simulador ou aparelho) e clique em Run.
4. Para a App Store: Product > Archive e envie pelo Organizer.

## Configurações aplicadas

- Orientação: paisagem (Android `sensorLandscape`; iOS LandscapeLeft/Right em iPhone e iPad).
- Android: tela cheia imersiva e tela sempre ligada (como o original).
- iOS: barra de status oculta; `TARGETED_DEVICE_FAMILY = 1,2` (iPhone e iPad); iOS mínimo 13.0.
- Permissões: nenhuma extra. A permissão de internet foi removida porque o jogo roda offline e não usa URLs externas.
- Progresso: salvo em `localStorage` (chave `aetherion2d_save_v1`), como no jogo original.

## Status

| Item | Situação |
|---|---|
| Projeto Capacitor (Android + iOS) | Gerado |
| APK de debug | Compilado e instalável; enviado em `build/MeuJogo-debug.apk` |
| AAB de release | Compilado, **não assinado** |
| Teste de fumaça no navegador (Chromium) | Passou: canvas, save e menu sem erro de JavaScript |
| Projeto iOS | Gerado; **não compilado** (exige Xcode e Mac) |
| Ícone e splash | Ainda são os padrões do Capacitor. Falta a arte definitiva |
| Teste em aparelho real | Pendente: toque, áudio e save dentro do WebView |
| Assinatura para Play Store e App Store | Pendente (sua conta e chave) |

## Observação sobre o projeto anterior

`../android/aetherion/` é uma versão anterior, sem Capacitor, que também empacota o jogo em WebView.
Ela foi mantida sem alterações. Use esta pasta (`MEU_JOGO_MOBILE`) como versão oficial.

## Desempenho (medição)

- `perf/medir-custo-quadro.js`: mede o custo de cada quadro no Chromium (desktop).
- `perf/medir-no-aparelho.js`: cole no console do WebView do aparelho (`chrome://inspect`) dentro de uma masmorra. É a medição que vale para o celular.
- Resultado no ambiente de desenvolvimento (Chromium, CPU desktop): ~5–7 ms por quadro, com 0 a 60 inimigos. O gargalo nativo é `drawImage` e preenchimento de tela cheia.

## Personalização dos controles de toque (Etapa 1)

- Pausa (`II` / Esc) > **CONTROLES** abre o editor: arraste joystick, ATAQUE, ESQUIVA, SKILL 1/2, ARMA, MAGIA e PROX. MAGIA.
- Por elemento: tamanho (60–160%), opacidade (20–100%) e visibilidade. O joystick fica sempre visível.
- **SALVAR E SAIR** grava em `localStorage` na chave `aetherion_hud_layout` (versão 1, posições normalizadas pela área da tela). **CANCELAR** descarta. **RESTAURAR PADRÃO** pede confirmação dentro do jogo.
- O save do jogo não é alterado por essa configuração.

### Etapa 2: grupos da HUD
- Editor (pausa > CONTROLES) também move a **barra de habilidades** (arma, slots, DASH, magia, F/R) e o grupo **II / BAG / MAG**, com tamanho, opacidade e visibilidade.
- Posições em fração da área da HUD; padrão igual ao layout original.

### Desempenho e ciclo de vida (refatoração inicial)
- **Gráficos** (pausa > GRAFICOS): ALTA / EQUILIB. / ECONOMICO. Muda só a resolução interna do canvas (100%, 80%, 60%). A lógica continua em 480x270 e o tamanho do mundo visível não muda. Preferência salva em `localStorage['aetherion_qualidade']`.
- **Segundo plano**: ao ocultar o app, a partida pausa automaticamente.
- Já existentes e mantidos: câmera com culling por chunks, inimigos fora da tela não são desenhados, passo de tempo limitado, sem sombras/filtros/gradientes por quadro.
- **Modo AUTO** (pausa > GRAFICOS, primeiro item do ciclo): começa em ALTA e mede o intervalo real entre quadros no próprio aparelho. Se a média de 120 quadros passar de 26 ms (abaixo de ~38 FPS), reduz para EQUILIB. e depois ECONOMICO. Nunca sobe de novo (evita oscilação). Intervalos acima de 200 ms (tela oculta) não contam. Não altera lógica, dano, inimigos nem saves.

### Inicialização mais rápida (sem mudar o mundo)
- A geração de biomas do mundo aberto teve seus laços internos reescritos sem alterar a lógica nem o resultado. Verificado por hash do mapa (biomas, tiles, caminhos, vegetação e chunks iguais antes e depois). A tarefa longa do carregamento caiu de ~1110 ms para ~850 ms no teste de desktop.
- A geração continua no boot de propósito: ela lê `SAVE.cercas` e o save pode ser atualizado de forma assíncrona depois, então adiá-la mudaria o mapa de alguns saves.

### Menu responsivo (OPÇÃO 2: UI fora da arte)
- A arte de fundo (`bg_menu`) agora traz só a cena: título, AUDIO, SAIR, setas, JOGAR e o painel antigo foram removidos e a área foi reconstruída (inpaint). Backup anterior: `menu2/backup_original_menu2.html` (fora do repositório).
- Título, subtítulo, AUDIO, SAIR, JOGAR e setas são sprites independentes (`MENU_UI`), desenhados sobre a área útil (`menuLayout()`), com clamps para nada cortar.
- Painel de atributos (VIDA/ESCUDO/ENERGIA) é desenhado pelo jogo com proporção 170:94, preso à área útil.
- Funções preservadas: AUDIO → menu de áudio; SAIR → fecha; JOGAR → `startGame()`; setas → troca de personagem + `save()`.
- Tela vertical: mostra "GIRE O APARELHO"; JOGAR e setas ficam bloqueados, AUDIO e SAIR continuam.
- Testado em simulação (Chromium) em 640×360, 1344×756, 1280×720, 1280×600, 915×412, 851×393, 896×414, 360×640, 360×720, 360×800, 384×854, 393×873, 412×915: nenhum elemento fora da tela, 0 erros de JS, cliques em setas/AUDIO/JOGAR confirmados. Não foi testado em aparelho Moto G real.
- Geração de biomas não foi alterada (hash `da346423` / `d4d11f05` / `71997d0e` / `63057:949`, 476 chunks).

### Seleção visual de personagens no menu
- As setas trocam o personagem exibido no pedestal entre os seis (`KSK[0..5]`), com os mesmos sprites do autor (`PERS['j'+n]`) usados na partida.
- Troca com fade curto (0,18 s) e leve subida do novo personagem. Toques rápidos só encadeiam a troca, sem empilhar sprites.
- Painel de atributos, nome na placa e descrição seguem o personagem escolhido.
- Personagens não comprados (`SAVE.unl`) aparecem em silhueta escura e rótulo BLOQUEADO. JOGAR com um bloqueado mostra aviso e não entra na partida.
- JOGAR grava `SAVE.skin` com o personagem selecionado e inicia a partida com ele (sincronizado). Sistema de compra e progressão não mudou.
- Arte de fundo sem o Kael e sem a placa (preenchidos com inpaint); um palco escuro suave fica atrás do personagem.
- Testado em simulação (Chromium): as 6 posições, voltas pela seta esquerda, bloqueio, entrada com personagem liberado (0 erros de JS). Não testado em aparelho real.

## Animação de golpe com a arma própria

Os seis personagens iniciais atacam com a própria arma, sem socos ou ataques desarmados.

- Arquivo de dados: `web2d/armas_golpe_visual.js` (`window.GOLPE_VISUAL`). Gerado a partir da folha de referência das seis armas; sprites recortados por contorno e GrabCut, sem fumaça, halo ou rastros de fogo.
- Mapeamento (IDs mantidos): `cajado_elemental` → grimório, `fogo` → espada de fogo, `gelo` → lança de gelo, `espada_obscura` → espada sombria, `cetro_aurora` → cetro sagrado, `adaga_vazio` → lâmina roxa.
- Cada arma tem ponto de empunhadura (`gx`, `gy`) usado como pivô. Durante o golpe são usados 8 ângulos de giro (`GOLPE_ANG` em `aetherion_soulknight.html`), ligados ao progresso do golpe.
- Efeito de impacto: um brilho pequeno na ponta da lâmina, só nos dois últimos quadros, na cor da arma. Não há projétil, magia nem custo de energia.
- O corpo acompanha o golpe com uma inclinação e um avanço leve. Não há novos sprites de corpo.
- Limitação: outras armas (fora das seis iniciais) continuam com o ataque anterior.
- Atributos, dano, IDs, progressão e saves não foram alterados. Bioma validado (`da346423 / d4d11f05 / 71997d0e / 63057:949`).

### Tecedor: pivô e escala do grimório (aprovado)
- Corpo durante o golpe usa os quadros 0, 7, 8 e 9 da folha `d0` (sem arma pintada), nas fases preparação, execução, impacto e recuperação.
- O grimório (`cajado_elemental`) está na escala 0,5 e o pivô segue a mão em cada fase: `PV` em `drawGolpeArma()` (`[4.57,-7.96]`, `[6.01,-13.99]`, `[6.01,-14.47]`, `[6.97,-13.27]`).
- Os outros cinco personagens mantêm o pivô e a escala anteriores.

### Menu: arte inteira e UI ancorada à arte (aprovado)
- Fundo mostrado sem cortes (escala "contain"); as faixas sobrantes usam a própria arte suavizada (`menuFill()`).
- Título, AUDIO, SAIR, setas, painel e JOGAR são posicionados em relação à arte. JOGAR tem a largura e a borda direita do painel.

