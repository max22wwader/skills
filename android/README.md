# Aetherion — APK (Android)

Projeto Android que abre o jogo de `web2d/` em um WebView em tela cheia.

## Como gerar o APK (Android Studio)

1. Abra a pasta `android/aetherion/` no Android Studio.
2. Aguarde o Gradle sincronizar (ele baixa o SDK e as dependências).
3. Menu **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. O APK fica em `android/aetherion/app/build/outputs/apk/debug/`.

A tarefa `copiarJogo` copia `web2d/aetherion_soulknight.html` e os 7 scripts `.js`
para `app/src/main/assets/` antes de cada build. Esses arquivos copiados não devem
ser versionados.

## Observações

- Versão debug: para publicar, gere um APK assinado (Build > Generate Signed Bundle / APK).
- Não testado aqui: este ambiente não tem o Android SDK, então o build não foi executado.
- O jogo usa localStorage e IndexedDB para salvar; o WebView está configurado com `domStorageEnabled` e `databaseEnabled`. Confirmar que o save persiste após fechar e reabrir o app.
- Tela cheia: barras do sistema escondidas; a proporção do jogo é mantida (faixas nas laterais em telas mais altas).
