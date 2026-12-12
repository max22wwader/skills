# Central de Arquivos e Códigos

Acesso: menu **Administração → Arquivos e códigos** (somente administrador) ou `/api/central-arquivos/pagina`.

## Segurança
- Armazenamento em `app/dados/central/<confeitaria>/<nome-aleatório>.bin` (com `.htaccess` negando acesso). Arquivos nunca são executados nem servidos diretamente; o download passa pela API (autenticada, auditada, `attachment`).
- Validação de extensão, tamanho (arquivos 10 MB; códigos 2 MB), tipo real (finfo), SVG sem conteúdo ativo, PDF/imagens verificados, bloqueio de credenciais e de PHP com funções perigosas.
- Substituir = nova versão (histórico completo, restaurável). Excluir exige senha.
- **Stored ≠ publicado**: só "Preparar publicação" (senha) cria um pacote na Central de Atualizações, onde há análise, aprovação, backup completo e reversão. Destinos críticos (config, chaves, dados) são bloqueados.

## Instalação / atualização
Copiar os arquivos do projeto sobre o site. A migração 011 roda sozinha na primeira requisição da API (com backup prévio).
