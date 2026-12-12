# Gerador Inteligente de Posts
Página: `https://souzagourmet.com/api/posts/pagina` (administrador). Também há links em Marketing e Central de IA.
- **IA**: usa a integração Anthropic existente (`app/chave-ia.php`). Sem chave: criação manual de posts e artes continua funcionando.
- **Preços**: a IA nunca escreve valores; usa `{{preco:ID}}` e o servidor troca pelo preço do catálogo. Valores em R$ que não constem no catálogo são removidos (texto da IA) ou sinalizados (edição manual).
- **Artes**: PHP GD + fontes embutidas (`app/posts/fontes`). Modelos: classico, chocolate, rosa, minimal. Formatos: feed, quadrado, story, carrossel. Foto do produto vem do catálogo; sem foto, arte tipográfica (aviso exibido).
- **Referências**: link (só páginas públicas; sem login/scraping; IPs internos bloqueados) ou imagem JPG/PNG/WEBP até 8 MB (re-codificada). Link ilegível → pede captura de tela. Análise em cache por hash. Nunca afirma viralidade sem evidência no material.
- **Arquivos**: `app/uploads/<confeitaria>/{posts,referencias,cache}` (pasta bloqueada ao acesso direto; servidos só por rota autenticada de administrador).
- **Preparado para IA de imagem**: interface `ArteFundo` em `app/posts/arte.php` (não usada nesta versão; sem API paga).
