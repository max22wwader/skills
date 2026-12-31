# Arquivos de configuração

## `mundos/<mundo>/regras.properties`
Edite com o mundo fechado.

| Chave | Padrão | Significado |
|---|---|---|
| `nome`, `semente` | | identificação e semente |
| `modo` | 0 | 0 Sobrevivência, 1 Criativo, 2 Aventura, 3 Espectador |
| `dificuldade` | 2 | 0 pacífico a 3 difícil |
| `sede`, `temperatura`, `pvp` | true | liga ou desliga cada regra |
| `amigos_no_mapa` | true | cada um vê os outros no mapa e na bússola; quem se agacha some |
| `manter_inventario` | false | não perder itens ao morrer |
| `distancia_visao` | 12 | máximo enviado aos jogadores, em chunks (3 a 24) |
| `max_jogadores` | 8 | 1 a 64 |
| `renascimento.itens` | `figa_guine,tocha_ritual,escudo_sentinela,lanterna_almas,lamparina_vo,totem_batata` | itens que evitam a morte, na ordem em que são gastos |
| `renascimento.descanso` | 300 | segundos entre dois usos |
| `operadores`, `banidos` | | nomes separados por vírgula |

## `mundos/<mundo>/drops.properties` (opcional)
Muda o que cada criatura deixa cair. Só é preciso escrever as criaturas alteradas:

```properties
# criatura = item:mínimo:máximo:chance, ...
porco = carne_porco:2:4:1.0, couro:1:1:0.5
```

O arquivo padrão completo está em `core/src/main/resources/drops.properties`.

Os dois arquivos podem ser salvos em UTF-8 ou na codificação antiga do Windows (ANSI). Se uma linha de `drops.properties` estiver errada, o mundo não abre e o aviso diz qual é; corrigida a linha, é só abrir de novo.

## `opcoes.properties`
Gravado pelo jogo na pasta de dados. Se for apagado, volta ao padrão. Contém a `chave`, o segredo que identifica você nos servidores: não a compartilhe. Sem ela, seus próprios mundos continuam abrindo com o seu personagem, mas os servidores dos outros não reconhecem mais você. Para jogar com o mesmo personagem em outro computador, leve este arquivo.

Efeitos de vídeo, também no menu Opções > Vídeo:

| Chave | Valores |
|---|---|
| `materiais` | 0 simples, 1 com relevo, 2 profundos |
| `luz_indireta` | 0 sem, 1 normal, 2 fina |
| `luz_volumetrica`, `desfoque` | true ou false |
