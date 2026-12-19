# Protótipo web (sem GPU)

`web/aethelgard.html` é um arquivo único (banco + motor de combate + interface). Dê dois cliques para abrir em qualquer navegador;
não usa WebGL, canvas nem servidor, então funciona em PCs sem suporte a OpenGL/Vulkan.

Regenerar após mudar `data/` ou `src/`: `npm run build-web` (usa `web/main.js` e `web/app.template.html`).
