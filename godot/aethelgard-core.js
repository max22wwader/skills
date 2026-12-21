// Gerado por scripts/build-godot.js. NÃO edite: rode `npm run build-godot`.
(function (root) {
var B = {"format_version":1,"counts":{"elementos":20,"itens":80,"reliquias":5,"magias":31,"monstros":15,"receitas":7,"faccoes":8,"missoes":29,"biomas":11,"fauna":25,"npcs":20,"estruturas":20,"construcoes_magicas":8},"tables":{"elements":{"ELEM_PHYSICAL":{"id":"ELEM_PHYSICAL","name":"Físico","color":"#b3aca0","aura_name":"Aura de Físico"},"ELEM_FIRE":{"id":"ELEM_FIRE","name":"Fogo","color":"#ee6a22","aura_name":"Aura de Fogo"},"ELEM_WATER":{"id":"ELEM_WATER","name":"Água","color":"#4796e0","aura_name":"Aura de Água"},"ELEM_ICE":{"id":"ELEM_ICE","name":"Gelo","color":"#93dcf2","aura_name":"Aura de Gelo"},"ELEM_ELECTRIC":{"id":"ELEM_ELECTRIC","name":"Eletricidade","color":"#f1d12e","aura_name":"Aura de Eletricidade"},"ELEM_EARTH":{"id":"ELEM_EARTH","name":"Terra","color":"#b0824a","aura_name":"Aura de Terra"},"ELEM_AIR":{"id":"ELEM_AIR","name":"Ar","color":"#b7d9c8","aura_name":"Aura de Ar"},"ELEM_NATURE":{"id":"ELEM_NATURE","name":"Natureza","color":"#66b351","aura_name":"Aura de Natureza"},"ELEM_LIGHT":{"id":"ELEM_LIGHT","name":"Luz","color":"#f5e6a0","aura_name":"Aura de Luz"},"ELEM_DARK":{"id":"ELEM_DARK","name":"Trevas","color":"#9170c9","aura_name":"Aura de Trevas"},"ELEM_SPIRIT":{"id":"ELEM_SPIRIT","name":"Espírito","color":"#6fd9c4","aura_name":"Aura de Espírito"},"ELEM_ARCANE":{"id":"ELEM_ARCANE","name":"Arcano","color":"#cf62dc","aura_name":"Aura de Arcano"},"ELEM_BLOOD":{"id":"ELEM_BLOOD","name":"Sangue","color":"#d02a3a","aura_name":"Aura de Sangue"},"ELEM_SOUND":{"id":"ELEM_SOUND","name":"Sonora","color":"#e8a33d","aura_name":"Aura de Sonora"},"ELEM_TIME":{"id":"ELEM_TIME","name":"Temporal","color":"#c9b36a","aura_name":"Aura de Temporal"},"ELEM_GRAVITY":{"id":"ELEM_GRAVITY","name":"Gravitacional","color":"#7a7fa8","aura_name":"Aura de Gravitacional"},"ELEM_CRYSTAL":{"id":"ELEM_CRYSTAL","name":"Cristalina","color":"#8fe3e0","aura_name":"Aura de Cristalina"},"ELEM_DREAM":{"id":"ELEM_DREAM","name":"Sonhos","color":"#c58fd9","aura_name":"Aura de Sonhos"},"ELEM_VOID":{"id":"ELEM_VOID","name":"Vazio","color":"#5b4a8a","aura_name":"Aura de Vazio"},"ELEM_ASTRAL":{"id":"ELEM_ASTRAL","name":"Astral","color":"#7fb0ff","aura_name":"Aura de Astral"}},"currencies":{"ITEM_COIN_COPPER":{"id":"ITEM_COIN_COPPER","name":"Moeda de Cobre","type":"currency","value_in_copper":1},"ITEM_COIN_SILVER":{"id":"ITEM_COIN_SILVER","name":"Moeda de Prata","type":"currency","value_in_copper":100},"ITEM_COIN_GOLD":{"id":"ITEM_COIN_GOLD","name":"Moeda de Ouro","type":"currency","value_in_copper":10000}},"items":{"ITEM_RAW_MEAT":{"id":"ITEM_RAW_MEAT","name":"Carne Crua","type":"material","rarity":"comum","quality":"normal","description":"Carne fresca de caça. Usada também no Ensopado de Caça.","stackable":true,"value_copper":8},"ITEM_SCORCHED_LEATHER":{"id":"ITEM_SCORCHED_LEATHER","name":"Couro Chamuscado","type":"material","rarity":"comum","quality":"normal","description":"Couro curtido pelas cinzas.","stackable":true,"value_copper":25},"ITEM_ASH_EYE":{"id":"ITEM_ASH_EYE","name":"Olho de Cinza","type":"material","rarity":"incomum","quality":"normal","description":"Olho vítreo que ainda parece ver.","stackable":true,"value_copper":180},"ITEM_WOLF_FANG":{"id":"ITEM_WOLF_FANG","name":"Presa de Lobo","type":"material","rarity":"comum","quality":"normal","description":"Presa afiada.","stackable":true,"value_copper":30},"ITEM_RUSTY_KNIFE":{"id":"ITEM_RUSTY_KNIFE","name":"Faca Enferrujada","type":"weapon","rarity":"comum","quality":"ruim","description":"Faca inicial, gasta pelo tempo.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","stats":{"attack":6},"durability":25,"value_copper":5},"ITEM_IRON_SWORD":{"id":"ITEM_IRON_SWORD","name":"Espada de Ferro Batido","type":"weapon","rarity":"comum","quality":"normal","description":"Lâmina simples e confiável.","slot":"main_hand","weapon_class":"sword","damage_type":"slashing","stats":{"attack":28},"value_copper":45,"requirements":{"attributes":{"strength":5}}},"ITEM_SACRED_WOOD_BOW":{"id":"ITEM_SACRED_WOOD_BOW","name":"Arco de Madeira Sagrada","type":"weapon","rarity":"incomum","quality":"boa","description":"Arco de madeira consagrada.","slot":"main_hand","weapon_class":"bow","damage_type":"piercing","stats":{"attack":48},"value_copper":180,"requirements":{"attributes":{"dexterity":10}},"special":{"damage_bonus_vs_corrupted":0.1}},"ITEM_INCA_OBSIDIAN_SPEAR":{"id":"ITEM_INCA_OBSIDIAN_SPEAR","name":"Lança de Obsidiana Inca","type":"weapon","rarity":"raro","quality":"excelente","description":"Lança de ponta vulcânica.","slot":"main_hand","weapon_class":"spear","damage_type":"piercing","culture":"Inca","stats":{"attack":95},"value_copper":850,"requirements":{"attributes":{"strength":16,"agility":12}},"special":{"ignore_defense_percent":{"ELEM_FIRE":0.15}}},"ITEM_BLACK_ASH_KATANA":{"id":"ITEM_BLACK_ASH_KATANA","name":"Katana da Cinza Negra","type":"weapon","rarity":"épico","quality":"excelente","description":"Lâmina forjada em cinza negra.","slot":"main_hand","weapon_class":"sword","damage_type":"slashing","culture":"Japonesa","stats":{"attack":165},"value_copper":14000,"requirements":{"attributes":{"dexterity":24,"spirit":14}},"special":{"bleed_bonus":0.2}},"ITEM_DWARF_MITHRIL_BREASTPLATE":{"id":"ITEM_DWARF_MITHRIL_BREASTPLATE","name":"Peitoral de Mithril Anão","type":"armor","rarity":"lendário","quality":"excelente","description":"Peitoral de mithril trabalhado por anões.","slot":"chest","armor_class":"heavy","culture":"Anã","stats":{"defense":190},"value_copper":65000,"requirements":{"attributes":{"strength":28,"vitality":20}},"resistances":{"ELEM_FIRE":0.25},"special":{"speed_percent":-0.05}},"ITEM_BOITATA_CLOAK":{"id":"ITEM_BOITATA_CLOAK","name":"Manto do Boitatá","type":"armor","rarity":"épico","quality":"boa","description":"Manto que arde sem queimar.","slot":"back","culture":"Brasileira","stats":{"defense":65},"resistances":{"ELEM_FIRE":0.6},"value_copper":22000,"requirements":{"attributes":{"intelligence":18}},"special":{"emits_light":true}},"ITEM_QUETZAL_WIND_BOOTS":{"id":"ITEM_QUETZAL_WIND_BOOTS","name":"Botas de Vento de Quetzal","type":"armor","rarity":"lendário","quality":"boa","description":"Botas leves como pluma.","slot":"feet","culture":"Asteca","stats":{"defense":50,"speed_percent":0.18},"value_copper":50000,"requirements":{"attributes":{"agility":26}},"special":{"fall_damage_percent":-0.5}},"ITEM_FERRADURA_EM_BRASA":{"id":"ITEM_FERRADURA_EM_BRASA","name":"Ferradura em Brasa","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":90,"value_provisional":true},"ITEM_ESSENCIA_DE_FOGO_MALDITO":{"id":"ITEM_ESSENCIA_DE_FOGO_MALDITO","name":"Essência de Fogo Maldito","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":90,"value_provisional":true},"ITEM_CRINA":{"id":"ITEM_CRINA","name":"Crina","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":20,"value_provisional":true},"ITEM_MADEIRA_CORACAO_VIVA":{"id":"ITEM_MADEIRA_CORACAO_VIVA","name":"Madeira-Coração Viva","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":90,"value_provisional":true},"ITEM_OLHO_ESMERALDA":{"id":"ITEM_OLHO_ESMERALDA","name":"Olho Esmeralda","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":400,"value_provisional":true},"ITEM_GARRAS_DE_RAIZ":{"id":"ITEM_GARRAS_DE_RAIZ","name":"Garras de Raiz","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":20,"value_provisional":true},"ITEM_ESCAMA_COM_GLIFOS":{"id":"ITEM_ESCAMA_COM_GLIFOS","name":"Escama com Glifos","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_CHIFRE_DE_CALCARIO":{"id":"ITEM_CHIFRE_DE_CALCARIO","name":"Chifre de Calcário","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_PEDRA_DE_RUNAS":{"id":"ITEM_PEDRA_DE_RUNAS","name":"Pedra de Runas","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_CAUDA_ETEREA":{"id":"ITEM_CAUDA_ETEREA","name":"Cauda Etérea","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":90,"value_provisional":true},"ITEM_OLHO_DE_RAPOSA_DOURADO":{"id":"ITEM_OLHO_DE_RAPOSA_DOURADO","name":"Olho de Raposa Dourado","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":400,"value_provisional":true},"ITEM_CRISTAL_DE_KITSUNE":{"id":"ITEM_CRISTAL_DE_KITSUNE","name":"Cristal de Kitsune","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":90,"value_provisional":true},"ITEM_PENA_ARCO_IRIS":{"id":"ITEM_PENA_ARCO_IRIS","name":"Pena Arco-Íris","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":90,"value_provisional":true},"ITEM_ESCAMA_DE_VENTO":{"id":"ITEM_ESCAMA_DE_VENTO","name":"Escama de Vento","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":20,"value_provisional":true},"ITEM_CHIFRE_CELESTIAL":{"id":"ITEM_CHIFRE_CELESTIAL","name":"Chifre Celestial","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":400,"value_provisional":true},"ITEM_PRESA_DE_SABRE":{"id":"ITEM_PRESA_DE_SABRE","name":"Presa de Sabre","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":90,"value_provisional":true},"ITEM_PELE_ESPESSA_DE_GELO":{"id":"ITEM_PELE_ESPESSA_DE_GELO","name":"Pele Espessa de Gelo","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":20,"value_provisional":true},"ITEM_GARRA_AFIADA":{"id":"ITEM_GARRA_AFIADA","name":"Garra Afiada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":20,"value_provisional":true},"ITEM_BANDAGEM_AMALDICOADA":{"id":"ITEM_BANDAGEM_AMALDICOADA","name":"Bandagem Amaldiçoada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":20,"value_provisional":true},"ITEM_PRESA_DE_CHACAL":{"id":"ITEM_PRESA_DE_CHACAL","name":"Presa de Chacal","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":90,"value_provisional":true},"ITEM_OLHO_DE_ANUBIS":{"id":"ITEM_OLHO_DE_ANUBIS","name":"Olho de Anúbis","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":400,"value_provisional":true},"ITEM_CHIFRE_DE_ONI_PARTIDO":{"id":"ITEM_CHIFRE_DE_ONI_PARTIDO","name":"Chifre de Oni Partido","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":90,"value_provisional":true},"ITEM_FERRO_VULCANICO":{"id":"ITEM_FERRO_VULCANICO","name":"Ferro Vulcânico","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":20,"value_provisional":true},"ITEM_CORACAO_DE_FURIA":{"id":"ITEM_CORACAO_DE_FURIA","name":"Coração de Fúria","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":400,"value_provisional":true},"ITEM_OLHO_DE_FOGO_DO_BOITATA":{"id":"ITEM_OLHO_DE_FOGO_DO_BOITATA","name":"Olho de Fogo do Boitatá","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":90,"value_provisional":true},"ITEM_ESCAMA_INCANDESCENTE":{"id":"ITEM_ESCAMA_INCANDESCENTE","name":"Escama Incandescente","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":20,"value_provisional":true},"ITEM_GAS_DO_PANTANO":{"id":"ITEM_GAS_DO_PANTANO","name":"Gás do Pântano","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":90,"value_provisional":true},"ITEM_CORACAO_DE_MITHRIL_FUNDIDO":{"id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","name":"Coração de Mithril Fundido","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":2500,"value_provisional":true},"ITEM_OLHO_DO_LEVIATA":{"id":"ITEM_OLHO_DO_LEVIATA","name":"Olho do Leviatã","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":400,"value_provisional":true},"ITEM_ESCAMA_BLINDADA":{"id":"ITEM_ESCAMA_BLINDADA","name":"Escama Blindada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":20,"value_provisional":true},"ITEM_TINTA_ABISSAL":{"id":"ITEM_TINTA_ABISSAL","name":"Tinta Abissal","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":20,"value_provisional":true},"ITEM_OLHO_DO_KRAKEN":{"id":"ITEM_OLHO_DO_KRAKEN","name":"Olho do Kraken","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":400,"value_provisional":true},"ITEM_PEROLA_DAS_PROFUNDEZAS":{"id":"ITEM_PEROLA_DAS_PROFUNDEZAS","name":"Pérola das Profundezas","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":90,"value_provisional":true},"ITEM_CORACAO_DE_ESMERALDA_VIVA":{"id":"ITEM_CORACAO_DE_ESMERALDA_VIVA","name":"Coração de Esmeralda Viva","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":2500,"value_provisional":true},"ITEM_RAIZ_ANCESTRAL":{"id":"ITEM_RAIZ_ANCESTRAL","name":"Raiz Ancestral","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":20,"value_provisional":true},"ITEM_JADE_MAIA":{"id":"ITEM_JADE_MAIA","name":"Jade Maia","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":20,"value_provisional":true},"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA":{"id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","name":"Fragmento da Trama Partida","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":2500,"value_provisional":true},"ITEM_ESSENCIA_DA_AURORA":{"id":"ITEM_ESSENCIA_DA_AURORA","name":"Essência da Aurora","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":90,"value_provisional":true},"ITEM_OLHO_DO_ESPECTRO":{"id":"ITEM_OLHO_DO_ESPECTRO","name":"Olho do Espectro","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":400,"value_provisional":true},"ITEM_MINERIO_DE_FERRO":{"id":"ITEM_MINERIO_DE_FERRO","name":"Minério de Ferro","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_MADEIRA_TEMPERADA":{"id":"ITEM_MADEIRA_TEMPERADA","name":"Madeira Temperada","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_PEDRA":{"id":"ITEM_PEDRA","name":"Pedra","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ERVA_SOLAR":{"id":"ITEM_ERVA_SOLAR","name":"Erva Solar","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_AGUA_PURIFICADA":{"id":"ITEM_AGUA_PURIFICADA","name":"Água Purificada","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting. Também pode ser bebida: restaura 45% de sede.","effect":{"thirst_restore_percent":0.45},"value_copper":20,"value_provisional":true},"ITEM_COGUMELO_LUMINOSO":{"id":"ITEM_COGUMELO_LUMINOSO","name":"Cogumelo Luminoso","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ERVA_DO_PANTANO":{"id":"ITEM_ERVA_DO_PANTANO","name":"Erva do Pântano","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_FRUTA_DE_CINZA":{"id":"ITEM_FRUTA_DE_CINZA","name":"Fruta de Cinza","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ESSENCIA_DE_FOGO_FATUO":{"id":"ITEM_ESSENCIA_DE_FOGO_FATUO","name":"Essência de Fogo Fátuo","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_BARRA_DE_MITHRIL":{"id":"ITEM_BARRA_DE_MITHRIL","name":"Barra de Mithril","type":"material","rarity":"raro","quality":"normal","description":"Material de crafting.","value_copper":400,"value_provisional":true},"ITEM_PELE_VERMELHA_ESPESSA":{"id":"ITEM_PELE_VERMELHA_ESPESSA","name":"Pele Vermelha Espessa","type":"material","rarity":"incomum","quality":"normal","description":"Material de crafting.","source":"Oni (ver PDF seção 10)","value_copper":90,"value_provisional":true},"ITEM_FACA_DE_CACA_SIMPLES":{"id":"ITEM_FACA_DE_CACA_SIMPLES","name":"Faca de Caça Simples","type":"weapon","rarity":"comum","quality":"normal","description":"Faca entregue por Mira Alvenor.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","stats":{"attack":10},"value_copper":15,"value_provisional":true},"ITEM_POCAO_DE_VIDA_SIMPLES":{"id":"ITEM_POCAO_DE_VIDA_SIMPLES","name":"Poção de Vida Simples","type":"potion","rarity":"comum","quality":"normal","description":"Restaura 120 de HP imediatamente.","effect":{"restore_hp":120},"value_copper":15},"ITEM_ELIXIR_DE_VISAO_NOTURNA":{"id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","name":"Elixir de Visão Noturna","type":"potion","rarity":"incomum","quality":"normal","description":"Concede visão clara no escuro por 15 minutos.","effect":{"night_vision_seconds":900},"value_copper":65},"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA":{"id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","name":"Antídoto da Névoa Vermelha","type":"potion","rarity":"raro","quality":"normal","description":"Cura envenenamento e a doença Névoa Vermelha.","effect":{"cure":"nevoa_vermelha"},"value_copper":250},"ITEM_ENSOPADO_DE_CACA":{"id":"ITEM_ENSOPADO_DE_CACA","name":"Ensopado de Caça","type":"food","rarity":"comum","quality":"normal","description":"Restaura 55% de fome e regenera 5 HP/s por 10 minutos.","effect":{"hunger_restore_percent":0.55,"hp_regen_per_sec":5},"value_copper":12},"ITEM_CAJADO_DE_MADEIRA_SIMPLES":{"id":"ITEM_CAJADO_DE_MADEIRA_SIMPLES","name":"Cajado de Madeira Simples","type":"weapon","rarity":"comum","quality":"normal","description":"Cajado de madeira lisa, bom para quem começa a canalizar.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":18,"mana_cost_reduction":0.05},"requirements":{"attributes":{"intelligence":5}},"value_copper":60},"ITEM_CAJADO_DE_BRASA_DO_BOITATA":{"id":"ITEM_CAJADO_DE_BRASA_DO_BOITATA","name":"Cajado de Brasa do Boitatá","type":"weapon","rarity":"raro","quality":"boa","description":"Madeira que guarda uma brasa viva em seu núcleo.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_FIRE","stats":{"magic":65,"mana_cost_reduction":0.1},"requirements":{"attributes":{"intelligence":16,"wisdom":12}},"value_copper":900},"ITEM_CAJADO_DAS_MARES_DE_IARA":{"id":"ITEM_CAJADO_DAS_MARES_DE_IARA","name":"Cajado das Marés de Iara","type":"weapon","rarity":"raro","quality":"boa","description":"Cajado coberto de sal e conchas que sussurram com a maré.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_WATER","stats":{"magic":62,"mana_cost_reduction":0.1},"requirements":{"attributes":{"intelligence":16,"spirit":12}},"value_copper":880},"ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL":{"id":"ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL","name":"Cajado da Tempestade Celestial","type":"weapon","rarity":"épico","quality":"excelente","description":"Um raio preso em cristal, sempre prestes a escapar.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_ELECTRIC","stats":{"magic":115,"mana_cost_reduction":0.15},"requirements":{"attributes":{"intelligence":24,"wisdom":18}},"value_copper":15000},"ITEM_VARINHA_DE_CRISTAL_ARCANO":{"id":"ITEM_VARINHA_DE_CRISTAL_ARCANO","name":"Varinha de Cristal Arcano","type":"weapon","rarity":"incomum","quality":"boa","description":"Varinha leve com um cristal que vibra em resposta ao Arcano.","slot":"main_hand","weapon_class":"wand","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":34},"requirements":{"attributes":{"intelligence":10}},"value_copper":220},"ITEM_GRIMORIO_DE_PEDRA_VIVA":{"id":"ITEM_GRIMORIO_DE_PEDRA_VIVA","name":"Grimório de Pedra Viva","type":"weapon","rarity":"épico","quality":"excelente","description":"Páginas de pedra polida que se reescrevem sozinhas.","slot":"off_hand","weapon_class":"grimoire","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":55,"mana_cost_reduction":0.12},"requirements":{"attributes":{"intelligence":22,"wisdom":16}},"value_copper":18000},"ITEM_MACHADO_DE_GUERRA_NORDICO":{"id":"ITEM_MACHADO_DE_GUERRA_NORDICO","name":"Machado de Guerra Nórdico","type":"weapon","rarity":"incomum","quality":"boa","description":"Machado de lâmina larga, feito para guerras no gelo.","slot":"main_hand","weapon_class":"axe","damage_type":"slashing","stats":{"attack":58},"requirements":{"attributes":{"strength":12}},"value_copper":260},"ITEM_MARTELO_DE_FERROPROFUNDO":{"id":"ITEM_MARTELO_DE_FERROPROFUNDO","name":"Martelo de Ferroprofundo","type":"weapon","rarity":"raro","quality":"boa","description":"Martelo forjado nas profundezas, pesado o bastante para quebrar gelo e pedra.","slot":"main_hand","weapon_class":"hammer","damage_type":"blunt","stats":{"attack":108},"special":{"damage_bonus_vs":{"value":0.2,"statuses":["frozen"],"elements":["ELEM_EARTH"]}},"requirements":{"attributes":{"strength":20,"resistance":12}},"value_copper":950},"ITEM_FOICE_DO_CREPUSCULO":{"id":"ITEM_FOICE_DO_CREPUSCULO","name":"Foice do Crepúsculo","type":"weapon","rarity":"épico","quality":"excelente","description":"Lâmina curva que colhe luz e deixa sombra no lugar.","slot":"main_hand","weapon_class":"scythe","damage_type":"slashing","element":"ELEM_DARK","stats":{"attack":145,"spirit":12},"requirements":{"attributes":{"strength":18,"dexterity":20}},"value_copper":16500},"ITEM_ADAGAS_GEMEAS_DA_SOMBRA":{"id":"ITEM_ADAGAS_GEMEAS_DA_SOMBRA","name":"Adagas Gêmeas da Sombra","type":"weapon","rarity":"raro","quality":"boa","description":"Par de adagas que se movem como uma só sombra.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","element":"ELEM_DARK","stats":{"attack":82},"special":{"speed_percent":0.08},"requirements":{"attributes":{"dexterity":18,"agility":14}},"value_copper":920}},"relics":{"RELIC_001":{"id":"RELIC_001","name":"Lâmina do Crepúsculo Partido","type":"weapon","slot":"main_hand","elements":["ELEM_LIGHT","ELEM_DARK"],"unique_per_server":true,"stats":{"attack":420},"requirements":{"attributes":{"wisdom":15,"strength":25}},"curse":{"effect":"drain_max_vitality_per_hour","value":1,"description":"Drena 1 de Vitalidade máxima por hora de uso.","note":"Reforja de Dorn reduz o dreno pela metade."},"voice":"Você carrega um pedaço de sol e um pedaço de noite. Eu sei o que isso custa. Me empunhe, e eu pago sua força com a sua vida, um dia de cada vez.","weapon_class":"longsword","damage_type":"slashing","tier":"mítico","special":{"alternates_elements":["ELEM_LIGHT","ELEM_DARK"],"damage_bonus_vs_dimensional":0.25}},"RELIC_002":{"id":"RELIC_002","name":"Grilhão do Leviatã Adormecido","type":"armor","slot":"shield","elements":["ELEM_WATER"],"unique_per_server":true,"stats":{"defense":310},"requirements":{"attributes":{"strength":40,"resistance":35}},"curse":{"effect":"speed_penalty_and_stamina_cost","speed_percent":-0.18,"swim_dodge_stamina_multiplier":2,"description":"-18% velocidade; dobra o custo de stamina ao nadar/esquivar."},"voice":"Fique firme como o fundo do abismo. Quem corre da tempestade não merece segurar a maré.","tier":"mítico","special":{"resistances":{"ELEM_FIRE":0.7},"on_block":"vapor_wave"}},"RELIC_003":{"id":"RELIC_003","name":"Coroa das Mil Vozes","type":"armor","slot":"head","elements":["ELEM_ARCANE"],"unique_per_server":true,"stats":{"intelligence":35,"wisdom":35,"mana_cost_reduction":0.2},"requirements":{"attributes":{"intelligence":45,"spirit":30}},"curse":{"effect":"block_random_spell_on_death","duration_seconds":3600,"spells_blocked":1,"description":"Ao morrer, bloqueia 1 magia aleatória por 1 hora.","extra":"reduz percepção sonora"},"voice":"Todos os segredos de Aethelgard cabem na sua cabeça. Só não prometa que ainda haverá espaço para lembrar do seu próprio nome.","tier":"ancestral","special":{"mana_cost_reduction":0.2,"reveals_invisible":true}},"RELIC_004":{"id":"RELIC_004","name":"Arco de Penas do Quetzal","type":"weapon","slot":"main_hand","elements":["ELEM_AIR","ELEM_ELECTRIC"],"unique_per_server":true,"stats":{"attack":340},"requirements":{"attributes":{"dexterity":40,"agility":30}},"curse":{"effect":"damage_penalty_in_caves_or_underwater","damage_percent":-0.5,"requires_hydration_above":0.5,"description":"-50% de dano em cavernas/subaquático; exige hidratação acima de 50%."},"voice":"Mire acima das nuvens. A terra prende os pés, mas o vento cobra o fôlego de quem o comanda.","weapon_class":"longbow","damage_type":"piercing","tier":"lendário","special":{"projectile_elements":["ELEM_AIR","ELEM_ELECTRIC"],"range_bonus":0.4}},"RELIC_005":{"id":"RELIC_005","name":"Anel do Rei Partido","type":"accessory","slot":"ring","elements":["ELEM_DARK","ELEM_BLOOD"],"unique_per_server":true,"stats":{"spirit":40},"requirements":{"attributes":{"spirit":35},"reputation":{"deity_id":"DEITY_SOLARA","state":"hostil"}},"curse":{"effect":"block_light_blessings_and_potion_heal_penalty","potion_heal_percent":-0.15,"description":"Bloqueia bênçãos de Luz e -15% de cura de poções comuns."},"voice":"Eles te chamam de amaldiçoado porque ainda têm medo de perder o controle. Me coloque no dedo e pare de pedir permissão aos deuses.","tier":"mítico/infernal","special":{"extra_summon":1,"damage_bonus":{"ELEM_DARK":0.3,"ELEM_BLOOD":0.3}}}},"spells":{"SPELL_001":{"id":"SPELL_001","name":"Lança Solar","school":"ELEM_FIRE","grade":1,"cost":25,"cost_type":"mana","cooldown_seconds":4,"description":"Dano de Fogo e Queimadura (5s).","effects":[{"type":"damage"},{"type":"status","status":"burn","duration":5}],"base_power":35,"category":"CAT_EVOCACAO"},"SPELL_002":{"id":"SPELL_002","name":"Maré Cortante","school":"ELEM_WATER","grade":1,"cost":22,"cost_type":"mana","cooldown_seconds":4,"description":"Dano em linha; aplica estado Molhado.","effects":[{"type":"damage_line"},{"type":"status","status":"wet"}],"base_power":30,"category":"CAT_EVOCACAO"},"SPELL_003":{"id":"SPELL_003","name":"Prisão de Geada","school":"ELEM_ICE","grade":2,"cost":35,"cost_type":"mana","cooldown_seconds":10,"description":"Congela por 2,5s se o alvo estiver Molhado.","effects":[{"type":"status","status":"freeze","duration":2.5,"requires_status":"wet"}],"base_power":40,"category":"CAT_EVOCACAO"},"SPELL_004":{"id":"SPELL_004","name":"Relâmpago em Cadeia","school":"ELEM_ELECTRIC","grade":3,"cost":45,"cost_type":"mana","cooldown_seconds":8,"description":"Salta entre até 3 inimigos (extra em molhados).","effects":[{"type":"chain","max_targets":3,"bonus_vs_status":"wet"}],"base_power":55,"category":"CAT_EVOCACAO"},"SPELL_005":{"id":"SPELL_005","name":"Muralha de Obsidiana","school":"ELEM_EARTH","grade":2,"cost":30,"cost_type":"mana","cooldown_seconds":12,"description":"Barreira destrutível; aterra raios inimigos.","effects":[{"type":"barrier","destructible":true,"grounds":"ELEM_ELECTRIC"}],"base_power":0,"category":"CAT_PROTECAO"},"SPELL_006":{"id":"SPELL_006","name":"Corte de Vácuo","school":"ELEM_AIR","grade":1,"cost":20,"cost_type":"mana","cooldown_seconds":3,"description":"Dano rápido, empurrão e aceleração.","effects":[{"type":"damage"},{"type":"knockback"},{"type":"haste"}],"base_power":28,"category":"CAT_EVOCACAO"},"SPELL_007":{"id":"SPELL_007","name":"Raízes Prisioneiras","school":"ELEM_NATURE","grade":2,"cost":32,"cost_type":"mana","cooldown_seconds":9,"description":"Imobiliza e causa dano de espinhos/veneno.","effects":[{"type":"status","status":"root"},{"type":"dot","damage_type":"thorn_poison"}],"base_power":38,"category":"CAT_EVOCACAO"},"SPELL_008":{"id":"SPELL_008","name":"Pulso de Aurora","school":"ELEM_LIGHT","grade":3,"cost":40,"cost_type":"mana","cooldown_seconds":14,"description":"Cura aliados e purifica maldições.","effects":[{"type":"heal_allies"},{"type":"cleanse","target":"curse"}],"base_power":45,"category":"CAT_RESTAURACAO"},"SPELL_009":{"id":"SPELL_009","name":"Vórtice do Crepúsculo","school":"ELEM_DARK","grade":4,"cost":55,"cost_type":"mana","cooldown_seconds":16,"description":"Puxa inimigos, aplica Cegueira e Silêncio (3s).","effects":[{"type":"pull"},{"type":"status","status":"blind","duration":3},{"type":"status","status":"silence","duration":3}],"base_power":65,"category":"CAT_EVOCACAO"},"SPELL_010":{"id":"SPELL_010","name":"Convocar Sombra","school":"ELEM_SPIRIT","grade":4,"cost":70,"cost_type":"mana","cooldown_seconds":25,"description":"Invoca criatura derrotada por 45s.","effects":[{"type":"summon","source":"defeated_creature","duration":45,"stat_percent":0.4,"max_active":1,"attack_interval":2}],"base_power":0,"category":"CAT_INVOCACAO"},"SPELL_011":{"id":"SPELL_011","name":"Fenda Dimensional","school":"ELEM_ARCANE","grade":5,"cost":90,"cost_type":"mana","cooldown_seconds":30,"description":"Teletransporte curto ou ampliação de alcance.","effects":[{"type":"teleport_or_range_boost","max_distance":10,"default_retreat":5}],"base_power":0,"category":"CAT_DESLOCAMENTO"},"SPELL_012":{"id":"SPELL_012","name":"Pacto Carmesim","school":"ELEM_BLOOD","grade":6,"cost":0.15,"cost_type":"hp_percent","cooldown_seconds":20,"description":"Converte vitalidade em +40% Dano Mágico (10s).","effects":[{"type":"buff","stat":"magic_damage_percent","value":0.4,"duration":10}],"base_power":0,"category":"CAT_ENCANTAMENTO"},"SPELL_013":{"id":"SPELL_013","name":"Chuva de Meteoro Solar","school":"ELEM_FIRE","grade":5,"cost":75,"cost_type":"mana","cooldown_seconds":18,"description":"Meteoros de fogo caem sobre a área e deixam Queimadura (6s).","effects":[{"type":"damage_aoe","radius":4},{"type":"status","status":"burn","duration":6}],"base_power":95,"category":"CAT_EVOCACAO"},"SPELL_014":{"id":"SPELL_014","name":"Tsunami Abissal","school":"ELEM_WATER","grade":5,"cost":70,"cost_type":"mana","cooldown_seconds":16,"description":"Onda gigante que causa dano em área, aplica Molhado e empurra os inimigos.","effects":[{"type":"damage_aoe","radius":4},{"type":"status","status":"wet"},{"type":"knockback"}],"base_power":85,"category":"CAT_EVOCACAO"},"SPELL_015":{"id":"SPELL_015","name":"Estalactite Glacial","school":"ELEM_ICE","grade":3,"cost":42,"cost_type":"mana","cooldown_seconds":8,"description":"Lança de gelo perfurante que causa Lentidão (4s).","effects":[{"type":"damage"},{"type":"pierce"},{"type":"status","status":"slow","duration":4}],"base_power":55,"category":"CAT_EVOCACAO"},"SPELL_016":{"id":"SPELL_016","name":"Tempestade de Raios","school":"ELEM_ELECTRIC","grade":5,"cost":80,"cost_type":"mana","cooldown_seconds":20,"description":"Raios em área; causam +25% de dano em alvos com Aura de Água (molhados).","effects":[{"type":"damage_aoe","bonus_vs_aura":"ELEM_WATER","bonus_value":0.25,"radius":4}],"base_power":100,"category":"CAT_EVOCACAO"},"SPELL_017":{"id":"SPELL_017","name":"Terremoto Ancestral","school":"ELEM_EARTH","grade":4,"cost":60,"cost_type":"mana","cooldown_seconds":14,"description":"Abalo contundente em área que atordoa levemente (1,5s).","effects":[{"type":"damage_aoe","damage_type":"blunt","radius":4},{"type":"status","status":"stun","duration":1.5}],"base_power":75,"category":"CAT_EVOCACAO"},"SPELL_018":{"id":"SPELL_018","name":"Olho do Furacão","school":"ELEM_AIR","grade":4,"cost":58,"cost_type":"mana","cooldown_seconds":15,"description":"Puxa e dispersa os inimigos e causa dano contínuo (6s).","effects":[{"type":"pull"},{"type":"dot","damage_type":"wind","duration":6,"dps_percent_of_hit":0.1}],"base_power":68,"category":"CAT_EVOCACAO"},"SPELL_019":{"id":"SPELL_019","name":"Sopro da Floresta","school":"ELEM_NATURE","grade":3,"cost":38,"cost_type":"mana","cooldown_seconds":12,"description":"Cura leve em área e remove veneno.","effects":[{"type":"heal_allies"},{"type":"cleanse","target":"poison"}],"base_power":45,"category":"CAT_RESTAURACAO"},"SPELL_020":{"id":"SPELL_020","name":"Julgamento de Solara","school":"ELEM_LIGHT","grade":6,"cost":95,"cost_type":"mana","cooldown_seconds":24,"description":"Dano sagrado em área; +25% contra mortos-vivos e demônios.","effects":[{"type":"damage_aoe","radius":4},{"type":"bonus_vs_tags","tags":["undead","demon"],"value":0.25}],"base_power":120,"category":"CAT_EVOCACAO"},"SPELL_021":{"id":"SPELL_021","name":"Passo das Sombras","school":"ELEM_DARK","grade":2,"cost":28,"cost_type":"mana","cooldown_seconds":8,"description":"Teletransporte curto para trás do alvo e furtividade breve (3s).","effects":[{"type":"teleport","distance":"short","position":"behind_target","behind_distance":1.5},{"type":"status","status":"stealth","duration":3}],"base_power":0,"category":"CAT_DESLOCAMENTO"},"SPELL_022":{"id":"SPELL_022","name":"Legião do Abismo","school":"ELEM_SPIRIT","grade":6,"cost":110,"cost_type":"mana","cooldown_seconds":35,"description":"Invoca até 2 sombras ao mesmo tempo por 35s.","effects":[{"type":"summon","source":"abyss_shadows","max_active":2,"duration":35,"count":2,"hp_percent_of_caster":0.25,"attack_percent_of_magic":0.5,"attack_interval":2,"element":"ELEM_SPIRIT"}],"base_power":0,"category":"CAT_INVOCACAO"},"SPELL_023":{"id":"SPELL_023","name":"Singularidade Arcana","school":"ELEM_ARCANE","grade":7,"cost":130,"cost_type":"mana","cooldown_seconds":40,"description":"Dano arcano massivo em área.","effects":[{"type":"damage_aoe","radius":4}],"base_power":150,"category":"CAT_EVOCACAO"},"SPELL_024":{"id":"SPELL_024","name":"Dreno Vital","school":"ELEM_BLOOD","grade":3,"cost":0.08,"cost_type":"hp_percent","cooldown_seconds":10,"description":"Causa dano e recupera 40% do dano causado em HP.","effects":[{"type":"damage"},{"type":"lifesteal","value":0.4}],"base_power":52,"category":"CAT_EVOCACAO"},"SPELL_025":{"id":"SPELL_025","name":"Onda de Ressonância","school":"ELEM_SOUND","grade":3,"cost":40,"cost_type":"mana","cooldown_seconds":9,"description":"Onda sonora que vibra no alvo e o deixa Atordoado (1s).","effects":[{"type":"damage"},{"type":"status","status":"stun","duration":1}],"base_power":52,"category":"CAT_EVOCACAO"},"SPELL_026":{"id":"SPELL_026","name":"Retrocesso Temporal","school":"ELEM_TIME","grade":4,"cost":55,"cost_type":"mana","cooldown_seconds":14,"description":"Distorce o tempo do alvo e causa Lentidão (4s).","effects":[{"type":"damage"},{"type":"status","status":"slow","duration":4}],"base_power":60,"category":"CAT_EVOCACAO"},"SPELL_027":{"id":"SPELL_027","name":"Poço Gravitacional","school":"ELEM_GRAVITY","grade":4,"cost":58,"cost_type":"mana","cooldown_seconds":15,"description":"Campo de gravidade que puxa o alvo e o esmaga.","effects":[{"type":"damage"},{"type":"pull"}],"base_power":66,"category":"CAT_EVOCACAO"},"SPELL_028":{"id":"SPELL_028","name":"Lança de Cristal","school":"ELEM_CRYSTAL","grade":3,"cost":38,"cost_type":"mana","cooldown_seconds":8,"description":"Estilhaço cristalino perfurante.","effects":[{"type":"damage"},{"type":"pierce"}],"base_power":50,"category":"CAT_EVOCACAO"},"SPELL_029":{"id":"SPELL_029","name":"Pesadelo Compartilhado","school":"ELEM_DREAM","grade":3,"cost":36,"cost_type":"mana","cooldown_seconds":10,"description":"Projeta um pesadelo na mente do alvo e causa dano contínuo por 5s.","effects":[{"type":"damage"},{"type":"dot","damage_type":"magic","duration":5,"dps_percent_of_hit":0.1}],"base_power":46,"category":"CAT_ILUSAO"},"SPELL_030":{"id":"SPELL_030","name":"Anulação do Vazio","school":"ELEM_VOID","grade":5,"cost":78,"cost_type":"mana","cooldown_seconds":20,"description":"Rasga o espaço e causa dano em área.","effects":[{"type":"damage_aoe","radius":4}],"base_power":90,"category":"CAT_EVOCACAO"},"SPELL_031":{"id":"SPELL_031","name":"Chuva de Estrelas","school":"ELEM_ASTRAL","grade":4,"cost":60,"cost_type":"mana","cooldown_seconds":13,"description":"Fragmentos estelares caem sobre o alvo.","effects":[{"type":"damage"}],"base_power":70,"category":"CAT_EVOCACAO"}},"monsters":{"MOB_001":{"id":"MOB_001","name":"Lobo-de-Cinza","level":3,"rarity":"comum","regions":["REGION_ENCOSTA_DAS_CINZAS","REGION_VALE_DOURADO"],"stats":{"hp":180,"attack":22,"defense":10,"magic":0,"speed":14},"elements":{"primary":["ELEM_PHYSICAL"],"weak_to":["ELEM_FIRE","ELEM_LIGHT"],"resistant_to":["ELEM_EARTH"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":false,"mount_type":null,"note":"Pet/Alerta; não é montaria"},"drops":[{"item_id":"ITEM_SCORCHED_LEATHER","chance":0.65,"min":1,"max":2},{"item_id":"ITEM_WOLF_FANG","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_ASH_EYE","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_RAW_MEAT","chance":0.8,"min":1,"max":3}],"respawn_seconds":600},"MOB_002":{"id":"MOB_002","name":"Mula-sem-Cabeça","level":16,"rarity":"incomum","regions":["REGION_VALE_DOURADO"],"stats":{"hp":720,"attack":64,"defense":32,"magic":78,"speed":24},"elements":{"primary":["ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_WATER","ELEM_LIGHT"],"resistant_to":[],"immune_to":["ELEM_FIRE"]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"ground","note":"Domável com ritual"},"drops":[{"item_id":"ITEM_FERRADURA_EM_BRASA","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DE_FOGO_MALDITO","chance":0.25,"min":1,"max":1},{"item_id":"ITEM_CRINA","chance":0.5,"min":1,"max":2}],"respawn_seconds":1500,"respawn_conditions":{"active_hours":{"start":22,"end":4}},"tags":["undead"]},"MOB_003":{"id":"MOB_003","name":"Curupira","level":28,"rarity":"raro","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":1650,"attack":92,"defense":58,"magic":135,"speed":26},"elements":{"primary":["ELEM_NATURE"],"weak_to":[],"resistant_to":[],"immune_to":["ELEM_NATURE"]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Aliado via Ysmara"},"drops":[{"item_id":"ITEM_MADEIRA_CORACAO_VIVA","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_OLHO_ESMERALDA","chance":0.15,"min":1,"max":1},{"item_id":"ITEM_GARRAS_DE_RAIZ","chance":0.55,"min":1,"max":2}],"element_tags":["illusion"],"weak_to_damage_types":["cold_metal"],"respawn_seconds":3600,"respawn_conditions":{"spawn_condition":"undeforested_sanctuary"}},"MOB_004":{"id":"MOB_004","name":"Lagarto-de-Pedra","level":19,"rarity":"incomum","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":980,"attack":48,"defense":85,"magic":40,"speed":10},"elements":{"primary":["ELEM_EARTH","ELEM_ARCANE"],"weak_to":["ELEM_WATER","ELEM_ICE"],"resistant_to":["ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"cargo","note":"Domável Arq. 5+; carga +120kg"},"drops":[{"item_id":"ITEM_ESCAMA_COM_GLIFOS","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_CHIFRE_DE_CALCARIO","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_PEDRA_DE_RUNAS","chance":0.2,"min":1,"max":1}],"resistant_to_damage_types":["slashing"],"respawn_seconds":1080},"MOB_005":{"id":"MOB_005","name":"Kitsune Sombria","level":36,"rarity":"elite","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":2900,"attack":118,"defense":64,"magic":195,"speed":28},"elements":{"primary":["ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_LIGHT","ELEM_WATER"],"resistant_to":["ELEM_FIRE","ELEM_SPIRIT"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":false,"mount_type":null,"note":"Contrato (familiar); não é montaria"},"drops":[{"item_id":"ITEM_CAUDA_ETEREA","chance":0.25,"min":1,"max":1},{"item_id":"ITEM_OLHO_DE_RAPOSA_DOURADO","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_CRISTAL_DE_KITSUNE","chance":0.3,"min":1,"max":1}],"element_tags":["spirit_fire"],"respawn_seconds":7200,"respawn_conditions":{"max_per_regional_instance":1}},"MOB_006":{"id":"MOB_006","name":"Quetzalcoatl Jovem","level":44,"rarity":"raro","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":4100,"attack":145,"defense":90,"magic":210,"speed":32},"elements":{"primary":["ELEM_AIR","ELEM_ELECTRIC","ELEM_LIGHT"],"weak_to":["ELEM_ICE","ELEM_EARTH"],"resistant_to":[],"immune_to":["ELEM_AIR"]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"flying","note":"Domínio 30+"},"drops":[{"item_id":"ITEM_PENA_ARCO_IRIS","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_DE_VENTO","chance":0.5,"min":1,"max":2},{"item_id":"ITEM_CHIFRE_CELESTIAL","chance":0.16,"min":1,"max":1}],"respawn_seconds":10800},"MOB_007":{"id":"MOB_007","name":"Smilodon-de-Ferro","level":24,"rarity":"incomum","regions":["REGION_FERROPROFUNDO"],"stats":{"hp":1050,"attack":88,"defense":42,"magic":10,"speed":27},"elements":{"primary":["ELEM_ICE"],"weak_to":["ELEM_FIRE","ELEM_ELECTRIC"],"resistant_to":["ELEM_ICE"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"combat","note":"Domável (furtividade)"},"drops":[{"item_id":"ITEM_PRESA_DE_SABRE","chance":0.3,"min":1,"max":1},{"item_id":"ITEM_PELE_ESPESSA_DE_GELO","chance":0.6,"min":1,"max":2},{"item_id":"ITEM_GARRA_AFIADA","chance":0.55,"min":1,"max":2}],"element_tags":["slashing"],"resistant_to_damage_types":["piercing"],"respawn_seconds":1200},"MOB_008":{"id":"MOB_008","name":"Chacal de Anúbis","level":27,"rarity":"incomum","regions":["REGION_DESERTO_DE_MALAKOR"],"stats":{"hp":1120,"attack":76,"defense":50,"magic":65,"speed":25},"elements":{"primary":["ELEM_EARTH","ELEM_DARK","ELEM_SPIRIT"],"weak_to":["ELEM_LIGHT","ELEM_WATER","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"desert","note":"Domável (oferenda)"},"drops":[{"item_id":"ITEM_BANDAGEM_AMALDICOADA","chance":0.55,"min":1,"max":2},{"item_id":"ITEM_PRESA_DE_CHACAL","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_OLHO_DE_ANUBIS","chance":0.16,"min":1,"max":1}],"respawn_seconds":1200,"tags":["spirit","undead"]},"MOB_009":{"id":"MOB_009","name":"Oni da Encosta","level":38,"rarity":"elite","regions":["REGION_ENCOSTA_DAS_CINZAS"],"stats":{"hp":3600,"attack":168,"defense":96,"magic":80,"speed":16},"elements":{"primary":["ELEM_EARTH","ELEM_FIRE"],"weak_to":["ELEM_WATER","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Invocação demoníaca"},"drops":[{"item_id":"ITEM_CHIFRE_DE_ONI_PARTIDO","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_FERRO_VULCANICO","chance":0.5,"min":1,"max":2},{"item_id":"ITEM_CORACAO_DE_FURIA","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_PELE_VERMELHA_ESPESSA","chance":0.6,"min":1,"max":2}],"respawn_seconds":5400,"tags":["demon"]},"MOB_010":{"id":"MOB_010","name":"Boitatá","level":42,"rarity":"raro_alfa","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":4400,"attack":155,"defense":82,"magic":205,"speed":29},"elements":{"primary":["ELEM_FIRE","ELEM_SPIRIT"],"weak_to":["ELEM_WATER","ELEM_EARTH","ELEM_LIGHT"],"resistant_to":[],"immune_to":["ELEM_FIRE"]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_OLHO_DE_FOGO_DO_BOITATA","chance":0.2,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_INCANDESCENTE","chance":0.55,"min":1,"max":2},{"item_id":"ITEM_GAS_DO_PANTANO","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DE_FOGO_FATUO","chance":0.45,"min":1,"max":2}],"respawn_seconds":9000,"respawn_conditions":{"spawn_condition":"night_or_storm"}},"BOSS_001":{"id":"BOSS_001","name":"Leviatã de Ferroprofundo","level":75,"rarity":"chefe_mundial","regions":["REGION_FERROPROFUNDO"],"stats":{"hp":85000,"attack":380,"defense":220,"magic":410,"speed":18},"elements":{"primary":["ELEM_FIRE"],"weak_to":["ELEM_ELECTRIC"],"resistant_to":["ELEM_FIRE"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","chance":1,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_LEVIATA","chance":0.12,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_BLINDADA","chance":0.8,"min":1,"max":1}],"element_tags":["steam","metal"],"resistant_to_damage_types":["slashing"],"weak_conditions":{"ELEM_ELECTRIC":"em_agua"},"respawn_seconds":86400,"respawn_conditions":{"world_event":true}},"BOSS_002":{"id":"BOSS_002","name":"Kraken Jovem","level":52,"rarity":"elite_chefe","regions":["REGION_CORACAO_DE_NYXALIA"],"stats":{"hp":12500,"attack":215,"defense":135,"magic":160,"speed":20},"elements":{"primary":["ELEM_WATER"],"weak_to":["ELEM_ELECTRIC","ELEM_ICE","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_EARTH"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_TINTA_ABISSAL","chance":0.7,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_KRAKEN","chance":0.14,"min":1,"max":1},{"item_id":"ITEM_PEROLA_DAS_PROFUNDEZAS","chance":0.25,"min":1,"max":1}],"respawn_seconds":14400},"BOSS_003":{"id":"BOSS_003","name":"Colosso de Ysmara","level":80,"rarity":"chefe_mundial","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":96000,"attack":410,"defense":260,"magic":320,"speed":12},"elements":{"primary":["ELEM_EARTH","ELEM_NATURE"],"weak_to":["ELEM_FIRE","ELEM_ICE"],"resistant_to":["ELEM_WATER","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_CORACAO_DE_ESMERALDA_VIVA","chance":1,"min":1,"max":1},{"item_id":"ITEM_RAIZ_ANCESTRAL","chance":0.85,"min":1,"max":1},{"item_id":"ITEM_JADE_MAIA","chance":0.6,"min":1,"max":1}],"respawn_seconds":86400,"respawn_conditions":{"world_event":true},"weak_zones":{"exposed_nature":{"ELEM_FIRE":1.5},"earth_carapace":{"ELEM_FIRE":0.5},"rule":"Fogo médio 1.0x até a carapaça de Terra quebrar; após quebrar, 1.5x pleno."}},"BOSS_004":{"id":"BOSS_004","name":"Espectro da Aurora","level":85,"rarity":"chefe_mundial","regions":["REGION_AURORA_PARTIDA"],"stats":{"hp":88000,"attack":390,"defense":195,"magic":490,"speed":38},"elements":{"primary":["ELEM_AIR","ELEM_DARK","ELEM_SPIRIT"],"weak_to":["ELEM_FIRE","ELEM_ICE","ELEM_LIGHT"],"resistant_to":["ELEM_EARTH","ELEM_DARK"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":1,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DA_AURORA","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_ESPECTRO","chance":0.12,"min":1,"max":1}],"respawn_seconds":86400,"respawn_conditions":{"world_event":true},"tags":["spirit","undead","dimensional"]},"BOSS_005":{"id":"BOSS_005","name":"Vhaelor, o Rei Partido","level":98,"rarity":"chefe_final","regions":["REGION_CORACAO_DE_NYXALIA"],"stats":{"hp":120000,"attack":480,"defense":250,"magic":520,"speed":26},"elements":{"primary":["ELEM_EARTH","ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_WATER","ELEM_LIGHT","ELEM_ICE"],"resistant_to":["ELEM_DARK","ELEM_FIRE"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Chefe final em 3 fases"},"drops":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":1,"min":1,"max":2}],"respawn_seconds":0,"respawn_conditions":{"story_boss":true},"tags":["dimensional"]}},"recipes":{"RECIPE_001":{"id":"RECIPE_001","name":"Espada de Ferro Batido","profession":"blacksmith","output":{"item_id":"ITEM_IRON_SWORD","qty":1},"ingredients":[{"item_id":"ITEM_MINERIO_DE_FERRO","qty":3},{"item_id":"ITEM_MADEIRA_TEMPERADA","qty":2},{"item_id":"ITEM_SCORCHED_LEATHER","qty":1}],"fee_copper":10},"RECIPE_002":{"id":"RECIPE_002","name":"Peitoral de Mithril Anão","profession":"blacksmith","output":{"item_id":"ITEM_DWARF_MITHRIL_BREASTPLATE","qty":1},"ingredients":[{"item_id":"ITEM_BARRA_DE_MITHRIL","qty":8},{"item_id":"ITEM_ESCAMA_BLINDADA","qty":3},{"item_id":"ITEM_PELE_VERMELHA_ESPESSA","qty":2}],"fee_copper":1500},"RECIPE_003":{"id":"RECIPE_003","name":"Reforja da Lâmina do Crepúsculo Partido","profession":"blacksmith","output":{"relic_id":"RELIC_001","effect":"halve_curse"},"ingredients":[{"item_id":"RELIC_001","qty":1},{"item_id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","qty":1},{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","qty":1}],"fee_copper":null,"npc":"Dorn Ferrocinza","faction_id":"FACTION_FORGE","kind":"relic_reforge"},"RECIPE_004":{"id":"RECIPE_004","name":"Poção de Vida Simples","profession":"alchemist","output":{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","qty":1},"ingredients":[{"item_id":"ITEM_ERVA_SOLAR","qty":2},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1}],"fee_copper":null,"npc_price_copper":15},"RECIPE_005":{"id":"RECIPE_005","name":"Elixir de Visão Noturna","profession":"alchemist","output":{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","qty":1},"ingredients":[{"item_id":"ITEM_ASH_EYE","qty":1},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1},{"item_id":"ITEM_COGUMELO_LUMINOSO","qty":1}],"fee_copper":null,"npc_price_copper":65},"RECIPE_006":{"id":"RECIPE_006","name":"Antídoto da Névoa Vermelha","profession":"alchemist","output":{"item_id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","qty":1},"ingredients":[{"item_id":"ITEM_ESSENCIA_DE_FOGO_FATUO","qty":2},{"item_id":"ITEM_TINTA_ABISSAL","qty":1},{"item_id":"ITEM_ERVA_DO_PANTANO","qty":3}],"fee_copper":null,"npc_price_copper":250},"RECIPE_007":{"id":"RECIPE_007","name":"Ensopado de Caça","profession":"cook","output":{"item_id":"ITEM_ENSOPADO_DE_CACA","qty":1},"ingredients":[{"item_id":"ITEM_RAW_MEAT","qty":2},{"item_id":"ITEM_FRUTA_DE_CINZA","qty":1},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1}],"fee_copper":null,"npc_price_copper":12}},"factions":{"FACTION_MERCHANTS":{"id":"FACTION_MERCHANTS","name":"Guilda dos Mercadores de Vale Dourado","leader":{"id":"NPC_MIRA_ALVENOR","name":"Mira Alvenor"},"philosophy":"Comércio mantém a paz. Dívidas são armas.","benefits":[{"text":"Acesso a leilões","min_reputation":"visitante"},{"text":"Contratos de transporte","min_reputation":"conhecido"},{"text":"Crédito","min_reputation":"respeitado"},{"text":"Taxa de mercado reduzida de 5% para 2%","min_reputation":"honrado","effect":{"auction_tax":0.02}}],"costs":["Pagamento em dia","Silêncio sobre rotas"],"relations":[{"faction_id":"FACTION_ASSASSINS","type":"atrito"}]},"FACTION_FORGE":{"id":"FACTION_FORGE","name":"Forja Errante","leader":{"id":"NPC_DORN_FERROCINZA","name":"Dorn Ferrocinza"},"philosophy":"Relíquias partidas devem ser reforjadas, não descartadas.","benefits":[{"text":"Reparo e reforja de itens Únicos e Míticos","min_reputation":"conhecido"},{"text":"Reduz a maldição da Lâmina do Crepúsculo Partido","min_reputation":"respeitado","recipe_id":"RECIPE_003"}],"costs":["Fornecimento de matéria-prima","Dias de trabalho"],"relations":[]},"FACTION_ASSASSINS":{"id":"FACTION_ASSASSINS","name":"Guilda dos Assassinos Silenciosos","leader":{"id":"NPC_IRRA_SOMBRAVELA","name":"Irra Sombravela"},"philosophy":"Contratos são sagrados. Deuses não merecem lealdade.","benefits":[{"text":"Missões de eliminação","min_reputation":"visitante"},{"text":"Espionagem","min_reputation":"conhecido"},{"text":"Apoio em emboscadas","min_reputation":"respeitado"}],"costs":["Reputação negativa com a Ordem do Véu Dourado","Atrito com os Mercadores"],"relations":[{"faction_id":"FACTION_GOLDEN_VEIL","type":"reputacao_negativa"},{"faction_id":"FACTION_MERCHANTS","type":"atrito"}]},"FACTION_GOLDEN_VEIL":{"id":"FACTION_GOLDEN_VEIL","name":"Ordem do Véu Dourado","leader":{"id":"NPC_SER_TOMAS_AURELIN","name":"Ser Tomas Aurelin"},"philosophy":"Proteger o povo justifica qualquer custo.","benefits":[{"text":"Bênçãos de Solara","min_reputation":"respeitado"},{"text":"Acesso a masmorras protegidas","min_reputation":"conhecido"}],"costs":["Cobra prisioneiros","Cobra obediência"],"relations":[{"faction_id":"FACTION_ASSASSINS","type":"reputacao_negativa"}],"deity_id":"DEITY_SOLARA"},"FACTION_LIBRARY":{"id":"FACTION_LIBRARY","name":"Biblioteca de Pedra Viva","leader":{"id":"NPC_YSOLDE","name":"Sábia Ysolde"},"philosophy":"O conhecimento não deve pertencer a um deus.","benefits":[{"text":"Registros de magia","min_reputation":"respeitado"},{"text":"Mapas de ruínas","min_reputation":"visitante"},{"text":"Receitas (base do Ato 2)","min_reputation":"conhecido"}],"costs":["Proteção contra a Ordem do Véu","Entrega de descobertas arqueológicas"],"relations":[{"faction_id":"FACTION_GOLDEN_VEIL","type":"ameaca"}]},"FACTION_ASH_ORDER":{"id":"FACTION_ASH_ORDER","name":"Ordem das Cinzas","leader":{"id":null,"name":"Oculto (agentes de Vhaelor)"},"philosophy":"O mundo deve ser refeito sem deuses.","benefits":[{"text":"Contrabando de relíquias","min_reputation":"conhecido"},{"text":"Informações restritas","min_reputation":"visitante"}],"costs":["Risco de traição e corrupção","Queda de reputação com todas as outras guildas"],"relations":[{"faction_id":"*","type":"reputacao_negativa"}]},"FACTION_DAWN_CULT":{"id":"FACTION_DAWN_CULT","name":"Culto da Aurora","leader":{"id":"NPC_LIRE","name":"Sacerdotisa Liré"},"philosophy":"Solara é a única luz verdadeira.","benefits":[{"text":"Bênçãos de purificação","min_reputation":"conhecido"}],"costs":["Recusa invocações de sombra","Recusa magias de Trevas/Sangue"],"relations":[],"deity_id":"DEITY_SOLARA","forbids_schools":["ELEM_DARK","ELEM_BLOOD"]},"FACTION_VHAELOR_CLAN":{"id":"FACTION_VHAELOR_CLAN","name":"Clã Vhaelor (Cavaleiros Partidos)","leader":{"id":"NPC_DREN","name":"Comandante Dren"},"philosophy":"O Rei Partido guiará o mundo.","benefits":[{"text":"Poder e maldições em troca de lealdade absoluta","min_reputation":"conhecido"}],"costs":["Hostilidade aberta contra fendas, colonos e guildas oficiais"],"relations":[{"faction_id":"*","type":"hostil"}]}},"regions":{"REGION_VALE_DOURADO":{"id":"REGION_VALE_DOURADO","name":"Vale Dourado"},"REGION_ENCOSTA_DAS_CINZAS":{"id":"REGION_ENCOSTA_DAS_CINZAS","name":"Encosta das Cinzas"},"REGION_FERROPROFUNDO":{"id":"REGION_FERROPROFUNDO","name":"Ferroprofundo"},"REGION_PANTANO_DAS_VOZES_ESQUECIDAS":{"id":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","name":"Pântano das Vozes Esquecidas"},"REGION_AURORA_PARTIDA":{"id":"REGION_AURORA_PARTIDA","name":"Aurora Partida"},"REGION_CORACAO_DE_NYXALIA":{"id":"REGION_CORACAO_DE_NYXALIA","name":"Coração de Nyxalia"},"REGION_SAVANA_DE_YSMARA":{"id":"REGION_SAVANA_DE_YSMARA","name":"Savana de Ysmara"},"REGION_DESERTO_DE_MALAKOR":{"id":"REGION_DESERTO_DE_MALAKOR","name":"Deserto de Malakor"}},"deities":{"DEITY_SOLARA":{"id":"DEITY_SOLARA","name":"Solara","domain":"Luz"},"DEITY_MALAKOR":{"id":"DEITY_MALAKOR","name":"Malakor","domain":"Trevas"},"DEITY_YSMARA":{"id":"DEITY_YSMARA","name":"Ysmara","domain":"Natureza / Mãe dos Ciclos"},"DEITY_NYXALIA":{"id":"DEITY_NYXALIA","name":"Nyxalia","domain":"Tecelã / Oceano"},"DEITY_VHAELOR":{"id":"DEITY_VHAELOR","name":"Vhaelor","domain":"Caos, ambição e a Trama partida"}},"quests":{"QUEST_001":{"id":"QUEST_001","name":"O Despertar na Fenda","act":1,"type":"main","level_range":[1,15],"regions":["REGION_ENCOSTA_DAS_CINZAS"],"giver":null,"summary":"Kael Varnen acorda sem memória à beira de uma fenda dimensional, com Faca Enferrujada, Bolsa Rasgada, Fome 45% e Sede 35%.","objectives":["Coletar frutas de cinza","Beber água de um riacho","Acender uma fogueira antes da queda de temperatura noturna"],"title_alt":"Primeiro Fôlego","start_items":["ITEM_RUSTY_KNIFE"],"start_state":{"hunger":0.45,"thirst":0.35}},"QUEST_002":{"id":"QUEST_002","name":"Fumaça no Vale","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Um Lobo-de-Cinza cerca a estrada perto de um rebanho.","objectives":["Enfrentar ou espantar o Lobo-de-Cinza (Nív. 3) com tocha (Fogo +30%)"],"monsters":["MOB_001"]},"QUEST_003":{"id":"QUEST_003","name":"Mãos à Obra","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":"NPC_MIRA_ALVENOR","summary":"Mira entrega uma Faca de Caça Simples e libera a missão.","objectives":["Coletar 10x Madeira Temperada e 8x Pedra","Construir uma cabana modular","Entregar 3x Carnes ou Couros por 50 moedas de Cobre"],"faction_id":"FACTION_MERCHANTS","rewards":{"items":[{"item_id":"ITEM_FACA_DE_CACA_SIMPLES","qty":1}],"copper":50},"requires_items":[{"item_id":"ITEM_MADEIRA_TEMPERADA","qty":10},{"item_id":"ITEM_PEDRA","qty":8}],"dialogue":[{"npc":"Mira","text":"Sonhos aqui costumam ser pistas, e pistas costumam ser dívidas. Se quer abrigo, trabalhe. Se quer respostas, procure a Ysolde antes que a Ordem a encontre."}]},"QUEST_004":{"id":"QUEST_004","name":"A Pedra de Brasa Baixa","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"No Bosque Sagrado, um monólito partido com o símbolo de luz e sombra do peito de Kael revela um eco da destruição de Brasa Baixa.","objectives":["Encontrar o monólito no Bosque Sagrado","Recuperar o eco de memória"]},"QUEST_005":{"id":"QUEST_005","name":"Noite da Tempestade Mágica","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Marco do Ato 1: manter o abrigo de pé até o amanhecer.","objectives":["Sobreviver à tempestade mágica"],"milestone":true,"choices":[{"id":"A","text":"Respeitar o Bosque: usar apenas galhos caídos","effects":{"blessing":"Bênção Menor da Mãe dos Ciclos (+10% regeneração natural, afinidade com Natureza, domação facilitada)","deity_id":"DEITY_YSMARA","monster_state":{"MOB_003":"neutro_amigavel"}}},{"id":"B","text":"Derrubar Árvores Sagradas: abrigo reforçado imediatamente","effects":{"monster_state":{"MOB_003":"hostil_na_regiao"},"deity_reputation":[{"deity_id":"DEITY_YSMARA","direction":"down"},{"deity_id":"DEITY_MALAKOR","direction":"notices"}],"hook":"escola_trevas"}}]},"QUEST_006":{"id":"QUEST_006","name":"O Contrato de Sangue e Ouro","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":"NPC_IRRA_SOMBRAVELA","summary":"Irra manda eliminar um mercador corrupto; Mira manda protegê-lo.","objectives":["Escolher um lado sobre o mercador corrupto"],"choices":[{"id":"MIRA","text":"Proteger o mercador (Mira)","effects":{"reputation":[{"faction_id":"FACTION_MERCHANTS","direction":"up"}],"rewards":"credito/leiloes"}},{"id":"IRRA","text":"Eliminar o mercador (Irra)","effects":{"reputation":[{"faction_id":"FACTION_ASSASSINS","direction":"up"}],"rewards":"espionagem","deity_reputation":[{"deity_id":"DEITY_MALAKOR","direction":"attention"}]}},{"id":"TOMAS","text":"Entregar o mercador a Ser Tomas Aurelin","effects":{"reputation":[{"faction_id":"FACTION_GOLDEN_VEIL","direction":"up"}]}}]},"QUEST_007":{"id":"QUEST_007","name":"A Forja e as Profundezas","act":2,"type":"main","level_range":[16,50],"regions":["REGION_FERROPROFUNDO","REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":"NPC_DORN_FERROCINZA","summary":"Dorn avalia as armas de Kael e revela a disputa entre Solara e Malakor. No Pântano surgem os primeiros sinais da Névoa Vermelha.","objectives":["Visitar Dorn em Ferroprofundo","Investigar os sinais da Névoa Vermelha no Pântano das Vozes Esquecidas"],"faction_id":"FACTION_FORGE"},"QUEST_008":{"id":"QUEST_008","name":"A Ascensão a Aurora Partida","act":2,"type":"main","level_range":[16,50],"regions":["REGION_AURORA_PARTIDA"],"giver":"NPC_DORN_FERROCINZA","summary":"Na ilha flutuante, Kael encontra a primeira Relíquia Única (1/1). Dorn pede a arma para reforjá-la com mithril.","objectives":["Encontrar a Lâmina do Crepúsculo Partido","Levar a Lâmina a Dorn para reforja"],"relic_id":"RELIC_001","recipe_id":"RECIPE_003","dialogue":[{"npc":"Voz da Lâmina","text":"Você carrega um pedaço de sol e um pedaço de noite. Eu sei o que isso custa. Me empunhe, e eu pago sua força com a sua vida, um dia de cada vez."}]},"QUEST_009":{"id":"QUEST_009","name":"A Prisão da Biblioteca","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"A Ordem do Véu Dourado captura a Sábia Ysolde.","objectives":["Decidir o destino de Ysolde"],"choices":[{"id":"STEALTH","text":"Resgatá-la em furtividade","effects":{"knowledge":"neutro"}},{"id":"FRONTAL","text":"Enfrentar a Ordem de frente","effects":{"reputation":[{"faction_id":"FACTION_GOLDEN_VEIL","direction":"down"}],"hook":"Ser Tomas pode mudar de lado"}},{"id":"ASH_ORDER","text":"Negociar com a Ordem das Cinzas","effects":{"reputation":[{"faction_id":"FACTION_ASH_ORDER","direction":"up"}],"knowledge":"sob_influencia_de_Vhaelor"}}],"faction_id":"FACTION_LIBRARY"},"QUEST_010":{"id":"QUEST_010","name":"A Fenda sobre o Vale","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Marco do Ato 2: uma fenda gigante se abre sobre Vale Dourado; as guildas ajudam na evacuação conforme a reputação de Kael.","objectives":["Evacuar Vale Dourado"],"milestone":true,"reputation_effects":[{"faction_id":"FACTION_MERCHANTS","help":"carroças/poções"},{"faction_id":"FACTION_ASSASSINS","help":"atiradores"},{"faction_id":"FACTION_FORGE","help":"barreiras/armas"},{"faction_id":"FACTION_GOLDEN_VEIL","help":"cura de Luz"}]},"QUEST_011":{"id":"QUEST_011","name":"O Despertar dos Gigantes","act":3,"type":"main","level_range":[51,100],"regions":["REGION_FERROPROFUNDO","REGION_SAVANA_DE_YSMARA","REGION_AURORA_PARTIDA"],"giver":null,"summary":"Três Chefes Mundiais despertam como eventos de servidor inteiro. Seus drops abrem as comportas do oceano.","objectives":["Derrotar o Leviatã de Ferroprofundo (Nív. 75)","Derrotar o Colosso de Ysmara (Nív. 80)","Derrotar o Espectro da Aurora Partida (Nív. 85)"],"monsters":["BOSS_001","BOSS_003","BOSS_004"],"world_event":true},"QUEST_012":{"id":"QUEST_012","name":"As Comportas do Oceano","act":3,"type":"main","level_range":[51,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":null,"summary":"Travessia submersa até o Coração de Nyxalia, exigindo controle de Oxigênio/poções.","objectives":["Cruzar a travessia submersa","Enfrentar Sereias, Iara e Kraken Jovem"],"monsters":["BOSS_002"]},"QUEST_013":{"id":"QUEST_013","name":"O Santuário da Tecelã","act":3,"type":"main","level_range":[51,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":"DEITY_NYXALIA","summary":"Diálogo final com Nyxalia antes da chegada de Vhaelor e dos Cavaleiros Partidos.","objectives":["Dialogar com Nyxalia"],"dialogue":[{"npc":"Nyxalia","text":"Eu não posso mais segurar o mundo. Você pode, mas só se deixar algo seu cair no fio."},{"npc":"Vhaelor","text":"Os deuses fizeram um mundo e depois o abandonaram para sangrar. Eu fiquei."}]},"QUEST_014":{"id":"QUEST_014","name":"Batalha Final contra Vhaelor","act":3,"type":"main","level_range":[95,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":null,"summary":"Combate em 3 fases contra Vhaelor, o Rei Partido.","objectives":["Fase 1 - O Rei dos Fragmentos (100-65% HP, fraco a Água+Eletricidade/Gelo)","Fase 2 - As Vozes Libertas (65-30% HP, cortar os ecos com a Lâmina e invocações)","Fase 3 - O Fio Rompido (30-0% HP, arena em plataformas flutuantes)"],"boss":{"name":"Vhaelor, o Rei Partido","boss_id":"BOSS_005"},"faction_id":"FACTION_VHAELOR_CLAN","monsters":["BOSS_005"],"choices_note":"Provisório (fase narrativa, 2026-12-21): textos e efeitos das escolhas a revisar com a lore. A escolha A liga a flag usada pelo ENDING_003 (RELIC_005).","choices":[{"id":"A","text":"Aceitar a Maldição de Vhaelor: tomar o Anel do Rei Partido e governar a Trama","effects":{"flag":"aceitou_maldicao_vhaelor","deity_reputation":[{"deity_id":"DEITY_SOLARA","direction":"down"}]}},{"id":"B","text":"Recusar a Maldição: romper o Fio e libertar as Vozes","effects":{"deity_reputation":[{"deity_id":"DEITY_SOLARA","direction":"up"}]}}]},"QUEST_015":{"id":"QUEST_015","name":"A Forja dos Restos","act":2,"type":"side","level_range":[16,50],"regions":["REGION_FERROPROFUNDO"],"giver":"NPC_DORN_FERROCINZA","summary":"Recuperar 5 fragmentos de armas partidas de culturas diferentes para Dorn reforjar uma lâmina de Solara.","objectives":["Recuperar 5 fragmentos de armas partidas (ex.: katana rachada, machado de obsidiana maia)"],"profession":"Ferreiro/Engenharia","faction_id":"FACTION_FORGE"},"QUEST_016":{"id":"QUEST_016","name":"O Elixir da Névoa Vermelha","act":2,"type":"side","level_range":[16,50],"regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":null,"summary":"Coletar ervas e essência de Boitatá/Kappa para criar a cura da Névoa Vermelha.","objectives":["Coletar ervas do Pântano","Coletar essência de Boitatá/Kappa","Criar o Antídoto da Névoa Vermelha"],"profession":"Alquimista/Curandeiro","monsters":["MOB_010"],"recipe_id":"RECIPE_006","choices":[{"id":"SELL","text":"Vender caro","effects":{}},{"id":"DONATE","text":"Doar de graça","effects":{"reputation_note":"ganha reputação"}}]},"QUEST_017":{"id":"QUEST_017","name":"As Pedras que Falam","act":2,"type":"side","level_range":[16,50],"regions":["REGION_SAVANA_DE_YSMARA"],"giver":null,"summary":"Domar um Lagarto-de-Pedra com inscrições maias/da Trama na carapaça para revelar um segredo de Nyxalia.","objectives":["Domar um Lagarto-de-Pedra"],"profession":"Arqueólogo/Domador","monsters":["MOB_004"]},"QUEST_018":{"id":"QUEST_018","name":"O Desafio do Saci","act":2,"type":"side","level_range":[16,50],"regions":["REGION_SAVANA_DE_YSMARA"],"giver":null,"summary":"Evento na Savana de Ysmara onde redemoinhos roubam itens comuns.","objectives":["Prender o chapéu ou negociar com o Saci"],"profession":"Folclore Brasileiro/Caçador","rewards":{"unlock":"invocação/montaria de Vento"}},"QUEST_019":{"id":"QUEST_019","name":"O Juramento da Kitsune","act":2,"type":"side","level_range":[16,50],"regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":"MOB_005","summary":"Recuperar um espelho sagrado roubado pela Ordem das Cinzas.","objectives":["Recuperar o espelho sagrado da Ordem das Cinzas"],"profession":"Folclore Japonês/Encantador","monsters":["MOB_005"],"faction_id":"FACTION_ASH_ORDER","rewards":{"mana_cost_reduction":{"schools":["Ilusão","ELEM_FIRE"],"value":0.12}}},"QUEST_020":{"id":"QUEST_020","name":"O Rebanho de Berta","act":2,"type":"side","level_range":[16,24],"regions":["REGION_VALE_DOURADO"],"giver":"NPC_BERTA_PASTORA","summary":"Berta perdeu ovelhas para os Lobos-de-Cinza. Reunir o rebanho e proteger o aprisco até o amanhecer.","objectives":["Reunir 3 Ovelhas-de-Lã-Dourada dispersas","Derrotar o Lobo-de-Cinza que ronda o aprisco","Proteger o aprisco até o amanhecer"],"profession":"Pastor/Caçador","monsters":["MOB_001"],"npcs":["NPC_BERTA_PASTORA"],"structures":["STRUCT_APRISCO_DO_REBANHO"],"fauna":["FAUNA_OVELHA_DOURADA"],"rewards":{"copper":120,"items":[{"item_id":"ITEM_ENSOPADO_DE_CACA","qty":2}]},"provisional":true},"QUEST_021":{"id":"QUEST_021","name":"Pesca no Gelo","act":2,"type":"side","level_range":[18,30],"regions":["REGION_FERROPROFUNDO"],"giver":"NPC_GRETA_PESCADORA","summary":"Greta precisa de 5 trutas, mas o lago está quebradiço. Congelar a água firma o gelo e prende os cardumes.","objectives":["Reforçar o gelo do lago (Prisão de Geada ou outro frio)","Colher 5 Trutas-de-Gelo","Evitar o Smilodon-de-Ferro na margem"],"profession":"Pescador/Mago","monsters":["MOB_007"],"npcs":["NPC_GRETA_PESCADORA"],"structures":["STRUCT_LAGO_CONGELADO"],"fauna":["FAUNA_TRUTA_DE_GELO"],"rewards":{"copper":200,"items":[{"item_id":"ITEM_ENSOPADO_DE_CACA","qty":3}]},"provisional":true},"QUEST_022":{"id":"QUEST_022","name":"A Ronda da Torre de Cinzas","act":2,"type":"side","level_range":[28,42],"regions":["REGION_ENCOSTA_DAS_CINZAS"],"giver":"NPC_ELDA_VIGIA","summary":"O farol da Torre de Vigia apagou. Elda pede que alguém acenda o sinal e afaste a ameaça que desceu a encosta.","objectives":["Chegar à Torre de Vigia da Encosta","Reacender o farol de sinal","Expulsar o Oni da Encosta que rondava a torre"],"profession":"Guarda/Caçador","monsters":["MOB_009"],"faction_id":"FACTION_GOLDEN_VEIL","npcs":["NPC_ELDA_VIGIA"],"structures":["STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA"],"fauna":["FAUNA_CORVO_DE_CINZA"],"rewards":{"copper":350,"items":[{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","qty":3}]},"provisional":true},"QUEST_023":{"id":"QUEST_023","name":"O Teto da Mina Velha","act":2,"type":"side","level_range":[24,40],"regions":["REGION_FERROPROFUNDO"],"giver":"NPC_KORA_MINERADORA","summary":"Kora ouve batidas na Mina Abandonada. Mapear as galerias, escorar as vigas e coletar minério.","objectives":["Escorar 3 vigas (ou criar um Pilar de Terra)","Coletar 5 Minérios de Ferro","Espantar os morcegos e afastar o Smilodon-de-Ferro"],"profession":"Mineiro/Engenheiro","monsters":["MOB_007"],"faction_id":"FACTION_FORGE","npcs":["NPC_KORA_MINERADORA"],"structures":["STRUCT_MINA_ABANDONADA"],"fauna":["FAUNA_MORCEGO_DAS_GALERIAS","FAUNA_TOUPEIRA_DE_MINERIO"],"rewards":{"copper":300,"items":[{"item_id":"ITEM_MINERIO_DE_FERRO","qty":3}]},"provisional":true},"QUEST_024":{"id":"QUEST_024","name":"A Trilha dos Vagalumes","act":2,"type":"side","level_range":[30,45],"regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":"NPC_JUNO_HERBOLARIO","summary":"Juno precisa de ervas que só nascem em uma ilhota. Seguir os vagalumes mostra o caminho seguro.","objectives":["Seguir os Vagalumes-do-Pântano até a ilhota","Coletar 4 Ervas-do-Pântano","Cruzar a Ponte de Cordas do Brejo sem cair"],"profession":"Alquimista/Explorador","monsters":["MOB_010"],"npcs":["NPC_JUNO_HERBOLARIO","NPC_MARISOL_BARQUEIRA"],"structures":["STRUCT_CABANA_DO_HERBOLARIO","STRUCT_PONTE_DE_CORDAS_DO_BREJO"],"fauna":["FAUNA_VAGALUME_DO_PANTANO","FAUNA_SAPO_DE_BREJO"],"rewards":{"copper":400,"items":[{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","qty":1}]},"provisional":true},"QUEST_025":{"id":"QUEST_025","name":"O Rastro do Búfalo","act":3,"type":"side","level_range":[51,65],"regions":["REGION_SAVANA_DE_YSMARA"],"giver":"NPC_NAYARA_RASTREADORA","summary":"Um búfalo-alfa foi ferido por um predador. Nayara quer descobrir quem o atacou sem assustar a manada.","objectives":["Seguir o rastro do Búfalo-de-Ysmara ferido","Estudar as marcas deixadas no solo","Decidir: abater o predador ou conduzir a manada"],"profession":"Rastreador/Domador","monsters":["MOB_004"],"npcs":["NPC_NAYARA_RASTREADORA"],"structures":["STRUCT_ACAMPAMENTO_DOS_DOMADORES"],"fauna":["FAUNA_BUFALO_DE_YSMARA","FAUNA_GAZELA_DA_SAVANA"],"choices":[{"id":"ABATER","text":"Abater o predador","effects":{}},{"id":"CONDUZIR","text":"Conduzir a manada para longe","effects":{"deity_reputation":[{"deity_id":"DEITY_YSMARA","direction":"up"}]}}],"rewards":{"copper":900,"items":[{"item_id":"ITEM_CRINA","qty":3}]},"provisional":true},"QUEST_026":{"id":"QUEST_026","name":"A Caravana Perdida","act":3,"type":"side","level_range":[52,68],"regions":["REGION_DESERTO_DE_MALAKOR"],"giver":"NPC_KAMAL_CARAVANEIRO","summary":"Uma caravana sumiu nas dunas à noite. Kamal paga bem pela carga e pelos sobreviventes.","objectives":["Seguir o rastro da caravana até a tumba","Recuperar a carga perdida","Escapar dos Chacais de Anúbis"],"profession":"Caravaneiro/Caçador","monsters":["MOB_008"],"faction_id":"FACTION_MERCHANTS","npcs":["NPC_KAMAL_CARAVANEIRO"],"structures":["STRUCT_OASIS_DO_CARAVANEIRO","STRUCT_TUMBA_DE_ANUBIS"],"fauna":["FAUNA_RAPOSA_DO_DESERTO","FAUNA_ESCORPIAO_DE_AREIA"],"rewards":{"copper":1500,"items":[{"item_id":"ITEM_AGUA_PURIFICADA","qty":3}]},"provisional":true},"QUEST_027":{"id":"QUEST_027","name":"A Prece na Tumba","act":3,"type":"side","level_range":[58,75],"regions":["REGION_DESERTO_DE_MALAKOR"],"giver":"NPC_AMENHET_SACERDOTE","summary":"Amenhet pede que a tumba seja purificada sem profanar o descanso dos mortos que Malakor protege.","objectives":["Entrar na Tumba de Anúbis","Acender os 3 braseiros rituais","Escolher entre purificar ou saquear o santuário"],"profession":"Sacerdote/Arqueólogo","monsters":["MOB_008"],"npcs":["NPC_AMENHET_SACERDOTE"],"structures":["STRUCT_TUMBA_DE_ANUBIS"],"fauna":["FAUNA_ESCARAVELHO_DOURADO"],"choices":[{"id":"PURIFICAR","text":"Purificar o santuário","effects":{"deity_reputation":[{"deity_id":"DEITY_MALAKOR","direction":"up"}]}},{"id":"SAQUEAR","text":"Saquear o santuário","effects":{"deity_reputation":[{"deity_id":"DEITY_MALAKOR","direction":"down"}]}}],"rewards":{"copper":2200,"items":[{"item_id":"ITEM_BANDAGEM_AMALDICOADA","qty":2}]},"provisional":true},"QUEST_028":{"id":"QUEST_028","name":"A Luz da Ermida","act":3,"type":"side","level_range":[70,90],"regions":["REGION_AURORA_PARTIDA"],"giver":"NPC_AUREN_ERMITAO","summary":"A luz da Ermida enfraquece quando a Trama estremece. Auren pede ajuda para reavivá-la.","objectives":["Subir à Ermida da Aurora","Reunir essência de luz das Borboletas-da-Aurora","Defender a ermida de ecos da Trama partida"],"profession":"Eremita/Mago","monsters":["BOSS_004"],"npcs":["NPC_AUREN_ERMITAO"],"structures":["STRUCT_ERMIDA_DA_AURORA","STRUCT_RUINA_FLUTUANTE"],"fauna":["FAUNA_BORBOLETA_DA_AURORA","FAUNA_CERVO_DE_LUZ"],"rewards":{"copper":4000,"items":[{"item_id":"ITEM_ESSENCIA_DA_AURORA","qty":1}]},"provisional":true},"QUEST_029":{"id":"QUEST_029","name":"O Último Mergulho de Thalassa","act":3,"type":"side","level_range":[78,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":"NPC_THALASSA_MERGULHADORA","summary":"Thalassa perdeu o diário de mapeamento no Recife Submerso. Recuperá-lo exige controle de oxigênio.","objectives":["Mergulhar até o Recife Submerso","Recuperar o diário de mapeamento","Voltar à superfície antes de o oxigênio acabar"],"profession":"Mergulhador/Explorador","monsters":["BOSS_002"],"npcs":["NPC_THALASSA_MERGULHADORA"],"structures":["STRUCT_RECIFE_SUBMERSO"],"fauna":["FAUNA_POLVO_DE_RECIFE","FAUNA_MEDUSA_LUMINOSA","FAUNA_CARDUME_PRATEADO"],"rewards":{"copper":8000,"items":[{"item_id":"ITEM_PEROLA_DAS_PROFUNDEZAS","qty":1}]},"provisional":true}},"endings":{"ENDING_001":{"id":"ENDING_001","name":"A Trama Refeita","condition":"Reputação alta com Ysmara e Nyxalia","outcome":"Kael torna-se o novo guardião, mas perde suas memórias. Equilíbrio restaurado; as fendas se fecham lentamente."},"ENDING_002":{"id":"ENDING_002","name":"O Crepúsculo Livre","condition":"Aliança com Malakor e Irra; Trama destruída","outcome":"Kael sobrevive como lenda mortal. Divindades perdem poder, as Vozes são libertadas e a magia desregulada se espalha."},"ENDING_003":{"id":"ENDING_003","name":"O Trono Partido","condition":"Aceitar a Maldição de Vhaelor","outcome":"Um mortal governa a Trama (ganha o Anel do Rei Partido, RELIC_005). Algumas guildas aceitam e outras se rebelam.","relic_id":"RELIC_005"},"ENDING_004":{"id":"ENDING_004","name":"As Cinzas Renascem","condition":"Reputação baixa com todos / Ordem das Cinzas","outcome":"Solara, Malakor e Nyxalia são esquecidas. O mundo se reconstrói sem deuses, com menos magia e mais comércio e engenharia."}},"biomes":{"BIOME_CAMPO":{"id":"BIOME_CAMPO","name":"Campo","regions":["REGION_VALE_DOURADO"],"provisional":true},"BIOME_BOSQUE":{"id":"BIOME_BOSQUE","name":"Bosque","regions":["REGION_VALE_DOURADO"],"provisional":true},"BIOME_ENCOSTA_VULCANICA":{"id":"BIOME_ENCOSTA_VULCANICA","name":"Encosta vulcânica","regions":["REGION_ENCOSTA_DAS_CINZAS"],"provisional":true},"BIOME_MONTANHA":{"id":"BIOME_MONTANHA","name":"Montanha","regions":["REGION_FERROPROFUNDO"],"provisional":true},"BIOME_CAVERNA":{"id":"BIOME_CAVERNA","name":"Caverna","regions":["REGION_FERROPROFUNDO","REGION_CORACAO_DE_NYXALIA"],"provisional":true},"BIOME_LAGO_CONGELADO":{"id":"BIOME_LAGO_CONGELADO","name":"Lago congelado","regions":["REGION_FERROPROFUNDO"],"provisional":true},"BIOME_PANTANO":{"id":"BIOME_PANTANO","name":"Pântano","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"provisional":true},"BIOME_ILHA_FLUTUANTE":{"id":"BIOME_ILHA_FLUTUANTE","name":"Ilha flutuante","regions":["REGION_AURORA_PARTIDA"],"provisional":true},"BIOME_OCEANO":{"id":"BIOME_OCEANO","name":"Oceano","regions":["REGION_CORACAO_DE_NYXALIA"],"provisional":true},"BIOME_SAVANA":{"id":"BIOME_SAVANA","name":"Savana","regions":["REGION_SAVANA_DE_YSMARA"],"provisional":true},"BIOME_DESERTO":{"id":"BIOME_DESERTO","name":"Deserto","regions":["REGION_DESERTO_DE_MALAKOR"],"provisional":true}},"fauna":{"FAUNA_OVELHA_DOURADA":{"id":"FAUNA_OVELHA_DOURADA","name":"Ovelha-de-Lã-Dourada","regions":["REGION_VALE_DOURADO"],"biome":"BIOME_CAMPO","behavior":"pacifico","habit":"diurno","preferred_temperature":{"min":30,"max":60},"diet":"herbivoro","hp":40,"speed":3,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.8,"min":1,"max":2}],"reacts_to":[{"type":"weather","value":"storm","effect":"abrigo","note":"o rebanho corre para o aprisco"},{"type":"element","value":"ELEM_FIRE","effect":"fuga","note":"foge de chamas"}],"note":"Rebanho do Vale; presa fácil dos Lobos-de-Cinza (QUEST_002).","provisional":true},"FAUNA_COELHO_DE_CAMPO":{"id":"FAUNA_COELHO_DE_CAMPO","name":"Coelho-de-Campo","regions":["REGION_VALE_DOURADO"],"biome":"BIOME_CAMPO","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":30,"max":65},"diet":"herbivoro","hp":12,"speed":6,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.7,"min":1,"max":1}],"reacts_to":[{"type":"phase","value":"night","effect":"inativo","note":"dorme na toca"},{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"barulho alto o espanta"}],"note":"Foge ao ver o jogador a menos de 8 m.","provisional":true},"FAUNA_CORUJA_DO_BOSQUE":{"id":"FAUNA_CORUJA_DO_BOSQUE","name":"Coruja do Bosque Sagrado","regions":["REGION_VALE_DOURADO"],"biome":"BIOME_BOSQUE","behavior":"pacifico","habit":"noturno","preferred_temperature":{"min":25,"max":60},"diet":"carnivoro","hp":14,"speed":5,"drops":[],"reacts_to":[{"type":"element","value":"ELEM_LIGHT","effect":"fuga","note":"luz forte a afasta"},{"type":"weather","value":"fog","effect":"ativo","note":"caça com mais ousadia na neblina"}],"note":"Habita as árvores perto do monólito partido.","provisional":true},"FAUNA_CABRA_DE_CINZA":{"id":"FAUNA_CABRA_DE_CINZA","name":"Cabra-de-Cinza","regions":["REGION_ENCOSTA_DAS_CINZAS"],"biome":"BIOME_ENCOSTA_VULCANICA","behavior":"territorial","habit":"diurno","preferred_temperature":{"min":45,"max":80},"diet":"herbivoro","hp":55,"speed":4,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.7,"min":1,"max":2},{"item_id":"ITEM_SCORCHED_LEATHER","chance":0.35,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_EARTH","effect":"atordoado","note":"tremores a desequilibram"}],"note":"Investe contra quem se aproxima dos filhotes.","provisional":true},"FAUNA_LAGARTIXA_DE_BRASA":{"id":"FAUNA_LAGARTIXA_DE_BRASA","name":"Lagartixa-de-Brasa","regions":["REGION_ENCOSTA_DAS_CINZAS"],"biome":"BIOME_ENCOSTA_VULCANICA","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":60,"max":95},"diet":"insetivoro","hp":8,"speed":7,"drops":[{"item_id":"ITEM_ESCAMA_INCANDESCENTE","chance":0.2,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_FIRE","effect":"atraido","note":"busca calor"},{"type":"element","value":"ELEM_WATER","effect":"fuga","note":"água fria a assusta"},{"type":"element","value":"ELEM_ICE","effect":"imobilizado","note":"o frio a paralisa"}],"note":"Vive em fendas aquecidas pela encosta.","provisional":true},"FAUNA_CORVO_DE_CINZA":{"id":"FAUNA_CORVO_DE_CINZA","name":"Corvo-de-Cinza","regions":["REGION_ENCOSTA_DAS_CINZAS"],"biome":"BIOME_ENCOSTA_VULCANICA","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":35,"max":75},"diet":"onivoro","hp":10,"speed":8,"drops":[],"reacts_to":[{"type":"weather","value":"storm","effect":"abrigo","note":"some antes da tempestade"},{"type":"phase","value":"dusk","effect":"abrigo","note":"volta ao poleiro"}],"note":"Sinal diegético: bandos agitados indicam monstros por perto.","provisional":true},"FAUNA_TRUTA_DE_GELO":{"id":"FAUNA_TRUTA_DE_GELO","name":"Truta-de-Gelo","regions":["REGION_FERROPROFUNDO"],"biome":"BIOME_LAGO_CONGELADO","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":0,"max":35},"diet":"piscivoro","hp":9,"speed":5,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.75,"min":1,"max":2}],"reacts_to":[{"type":"element","value":"ELEM_ICE","effect":"imobilizado","note":"lago congelado: peixes ficam presos sob o gelo"},{"type":"spell","value":"SPELL_003","effect":"imobilizado","note":"Prisão de Geada congela a água e prende os cardumes"},{"type":"element","value":"ELEM_ELECTRIC","effect":"atordoado","note":"descarga atordoa os peixes"},{"type":"element","value":"ELEM_FIRE","effect":"fuga","note":"o gelo derrete e eles mergulham fundo"}],"note":"Pesca (Greta, QUEST_021): congelar o lago permite colher pelos buracos no gelo.","provisional":true},"FAUNA_CARNEIRO_DA_MONTANHA":{"id":"FAUNA_CARNEIRO_DA_MONTANHA","name":"Carneiro-da-Montanha","regions":["REGION_FERROPROFUNDO"],"biome":"BIOME_MONTANHA","behavior":"territorial","habit":"diurno","preferred_temperature":{"min":5,"max":40},"diet":"herbivoro","hp":70,"speed":4,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.7,"min":1,"max":2},{"item_id":"ITEM_PELE_ESPESSA_DE_GELO","chance":0.3,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_SOUND","effect":"atordoado","note":"estrondo o desorienta"},{"type":"weather","value":"storm","effect":"abrigo","note":"desce para as saliências"}],"note":"Presa natural do Smilodon-de-Ferro.","provisional":true},"FAUNA_MORCEGO_DAS_GALERIAS":{"id":"FAUNA_MORCEGO_DAS_GALERIAS","name":"Morcego-das-Galerias","regions":["REGION_FERROPROFUNDO"],"biome":"BIOME_CAVERNA","behavior":"fuga","habit":"noturno","preferred_temperature":{"min":10,"max":50},"diet":"insetivoro","hp":6,"speed":9,"drops":[],"reacts_to":[{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"Onda de Ressonância espalha o bando"},{"type":"spell","value":"SPELL_025","effect":"fuga","note":"bando inteiro dispersa"},{"type":"element","value":"ELEM_LIGHT","effect":"fuga","note":"luz forte os afasta"}],"note":"Dorme no teto das minas; sinaliza galerias desabitadas.","provisional":true},"FAUNA_TOUPEIRA_DE_MINERIO":{"id":"FAUNA_TOUPEIRA_DE_MINERIO","name":"Toupeira-de-Minério","regions":["REGION_FERROPROFUNDO"],"biome":"BIOME_CAVERNA","behavior":"pacifico","habit":"noturno","preferred_temperature":{"min":10,"max":50},"diet":"onivoro","hp":18,"speed":3,"drops":[{"item_id":"ITEM_MINERIO_DE_FERRO","chance":0.3,"min":1,"max":1},{"item_id":"ITEM_PEDRA","chance":0.5,"min":1,"max":2}],"reacts_to":[{"type":"element","value":"ELEM_EARTH","effect":"atraido","note":"cava em direção à vibração da terra"},{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"foge para a toca"}],"note":"Revela veios de minério ao cavar.","provisional":true},"FAUNA_SAPO_DE_BREJO":{"id":"FAUNA_SAPO_DE_BREJO","name":"Sapo-de-Brejo","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"biome":"BIOME_PANTANO","behavior":"pacifico","habit":"noturno","preferred_temperature":{"min":40,"max":80},"diet":"insetivoro","hp":8,"speed":4,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.5,"min":1,"max":1},{"item_id":"ITEM_ERVA_DO_PANTANO","chance":0.25,"min":1,"max":1}],"reacts_to":[{"type":"weather","value":"rain","effect":"ativo","note":"coaxa em coro e fica mais visível"},{"type":"element","value":"ELEM_ELECTRIC","effect":"atordoado","note":"descarga o paralisa"}],"note":"O coaxar cessa quando o Boitatá se aproxima.","provisional":true},"FAUNA_VAGALUME_DO_PANTANO":{"id":"FAUNA_VAGALUME_DO_PANTANO","name":"Vagalume-do-Pântano","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"biome":"BIOME_PANTANO","behavior":"pacifico","habit":"noturno","preferred_temperature":{"min":40,"max":85},"diet":"insetivoro","hp":2,"speed":4,"drops":[{"item_id":"ITEM_ESSENCIA_DE_FOGO_FATUO","chance":0.15,"min":1,"max":1},{"item_id":"ITEM_COGUMELO_LUMINOSO","chance":0.1,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_LIGHT","effect":"atraido","note":"enxameia ao redor de luz"},{"type":"weather","value":"rain","effect":"abrigo","note":"esconde-se sob as folhas"},{"type":"element","value":"ELEM_FIRE","effect":"fuga","note":"foge do fogo"}],"note":"Enxames marcam trilhas seguras no Pântano.","provisional":true},"FAUNA_JACARE_DO_BREJO":{"id":"FAUNA_JACARE_DO_BREJO","name":"Jacaré-do-Brejo","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"biome":"BIOME_PANTANO","behavior":"territorial","habit":"diurno","preferred_temperature":{"min":50,"max":90},"diet":"carnivoro","hp":120,"speed":3,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.8,"min":1,"max":3},{"item_id":"ITEM_GARRA_AFIADA","chance":0.3,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_ICE","effect":"imobilizado","note":"o frio o deixa lento"},{"type":"weather","value":"rain","effect":"ativo","note":"caça mais perto da margem"}],"note":"Defende a margem; ignora quem fica longe da água.","provisional":true},"FAUNA_BORBOLETA_DA_AURORA":{"id":"FAUNA_BORBOLETA_DA_AURORA","name":"Borboleta-da-Aurora","regions":["REGION_AURORA_PARTIDA"],"biome":"BIOME_ILHA_FLUTUANTE","behavior":"pacifico","habit":"diurno","preferred_temperature":{"min":35,"max":65},"diet":"nectarivoro","hp":3,"speed":3,"drops":[{"item_id":"ITEM_ESSENCIA_DA_AURORA","chance":0.04,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_LIGHT","effect":"atraido","note":"segue a luz"},{"type":"element","value":"ELEM_ARCANE","effect":"atraido","note":"atraída pela Trama partida"},{"type":"weather","value":"storm","effect":"abrigo","note":"some entre as rachaduras"}],"note":"As asas refletem a luz da Aurora Partida.","provisional":true},"FAUNA_CERVO_DE_LUZ":{"id":"FAUNA_CERVO_DE_LUZ","name":"Cervo-de-Luz","regions":["REGION_AURORA_PARTIDA"],"biome":"BIOME_ILHA_FLUTUANTE","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":30,"max":60},"diet":"herbivoro","hp":60,"speed":8,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.5,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_DARK","effect":"fuga","note":"foge de Trevas"},{"type":"phase","value":"night","effect":"ativo","note":"o brilho dos chifres aumenta"}],"note":"Só se aproxima de quem anda devagar.","provisional":true},"FAUNA_PEIXE_DE_NUVEM":{"id":"FAUNA_PEIXE_DE_NUVEM","name":"Peixe-de-Nuvem","regions":["REGION_AURORA_PARTIDA"],"biome":"BIOME_ILHA_FLUTUANTE","behavior":"pacifico","habit":"diurno","preferred_temperature":{"min":20,"max":55},"diet":"planctivoro","hp":7,"speed":4,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.6,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_AIR","effect":"atraido","note":"cavalga correntes de vento"},{"type":"element","value":"ELEM_ICE","effect":"imobilizado","note":"a névoa congela e ele cai"},{"type":"element","value":"ELEM_ELECTRIC","effect":"atordoado","note":"descarga o atordoa"}],"note":"Nada em lagos suspensos entre as ilhas.","provisional":true},"FAUNA_CARDUME_PRATEADO":{"id":"FAUNA_CARDUME_PRATEADO","name":"Cardume Prateado","regions":["REGION_CORACAO_DE_NYXALIA"],"biome":"BIOME_OCEANO","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":10,"max":50},"diet":"planctivoro","hp":6,"speed":7,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.7,"min":1,"max":2}],"reacts_to":[{"type":"element","value":"ELEM_ELECTRIC","effect":"atordoado","note":"flutua atordoado após descarga"},{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"o bando se dispersa"},{"type":"element","value":"ELEM_ICE","effect":"imobilizado","note":"preso em água congelada"}],"note":"Presença indica correntes seguras para oxigênio (QUEST_012).","provisional":true},"FAUNA_POLVO_DE_RECIFE":{"id":"FAUNA_POLVO_DE_RECIFE","name":"Polvo-de-Recife","regions":["REGION_CORACAO_DE_NYXALIA"],"biome":"BIOME_OCEANO","behavior":"fuga","habit":"noturno","preferred_temperature":{"min":10,"max":50},"diet":"carnivoro","hp":30,"speed":5,"drops":[{"item_id":"ITEM_TINTA_ABISSAL","chance":0.4,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_DARK","effect":"atraido","note":"busca a escuridão"},{"type":"element","value":"ELEM_LIGHT","effect":"fuga","note":"jorra tinta e some"}],"note":"Solta tinta quando ferido.","provisional":true},"FAUNA_MEDUSA_LUMINOSA":{"id":"FAUNA_MEDUSA_LUMINOSA","name":"Medusa Luminosa","regions":["REGION_CORACAO_DE_NYXALIA"],"biome":"BIOME_OCEANO","behavior":"pacifico","habit":"noturno","preferred_temperature":{"min":10,"max":45},"diet":"planctivoro","hp":10,"speed":2,"drops":[{"item_id":"ITEM_PEROLA_DAS_PROFUNDEZAS","chance":0.03,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_ELECTRIC","effect":"atordoado","note":"pulsa em cascata"},{"type":"element","value":"ELEM_LIGHT","effect":"atraido","note":"sobe em direção à luz"}],"note":"Ilumina galerias submersas.","provisional":true},"FAUNA_GAZELA_DA_SAVANA":{"id":"FAUNA_GAZELA_DA_SAVANA","name":"Gazela-da-Savana","regions":["REGION_SAVANA_DE_YSMARA"],"biome":"BIOME_SAVANA","behavior":"fuga","habit":"diurno","preferred_temperature":{"min":45,"max":85},"diet":"herbivoro","hp":35,"speed":10,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.7,"min":1,"max":2}],"reacts_to":[{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"estoura em disparada"},{"type":"weather","value":"storm","effect":"abrigo","note":"corre para áreas abertas longe de árvores"}],"note":"Dispara em manada ao ver predadores.","provisional":true},"FAUNA_BUFALO_DE_YSMARA":{"id":"FAUNA_BUFALO_DE_YSMARA","name":"Búfalo-de-Ysmara","regions":["REGION_SAVANA_DE_YSMARA"],"biome":"BIOME_SAVANA","behavior":"territorial","habit":"diurno","preferred_temperature":{"min":45,"max":85},"diet":"herbivoro","hp":180,"speed":5,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.85,"min":2,"max":3},{"item_id":"ITEM_CRINA","chance":0.4,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_FIRE","effect":"fuga","note":"debanda com fogo na relva"},{"type":"element","value":"ELEM_NATURE","effect":"atraido","note":"pasto viçoso o atrai"}],"note":"Manada pisoteia quem invade seu território.","provisional":true},"FAUNA_ARARA_PRISMATICA":{"id":"FAUNA_ARARA_PRISMATICA","name":"Arara Prismática","regions":["REGION_SAVANA_DE_YSMARA"],"biome":"BIOME_SAVANA","behavior":"pacifico","habit":"diurno","preferred_temperature":{"min":50,"max":85},"diet":"frugivoro","hp":9,"speed":8,"drops":[{"item_id":"ITEM_PENA_ARCO_IRIS","chance":0.08,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_ELECTRIC","effect":"fuga","note":"foge de relâmpagos"},{"type":"weather","value":"storm","effect":"abrigo","note":"procura as copas das árvores"}],"note":"Parente distante do Quetzalcoatl Jovem.","provisional":true},"FAUNA_ESCARAVELHO_DOURADO":{"id":"FAUNA_ESCARAVELHO_DOURADO","name":"Escaravelho Dourado","regions":["REGION_DESERTO_DE_MALAKOR"],"biome":"BIOME_DESERTO","behavior":"pacifico","habit":"diurno","preferred_temperature":{"min":65,"max":100},"diet":"detritivoro","hp":2,"speed":2,"drops":[],"reacts_to":[{"type":"weather","value":"rain","effect":"abrigo","note":"enterra-se na areia"},{"type":"element","value":"ELEM_EARTH","effect":"atraido","note":"segue vibrações do solo"}],"note":"Presente em tumbas; ligado ao culto de Malakor.","provisional":true},"FAUNA_ESCORPIAO_DE_AREIA":{"id":"FAUNA_ESCORPIAO_DE_AREIA","name":"Escorpião-de-Areia","regions":["REGION_DESERTO_DE_MALAKOR"],"biome":"BIOME_DESERTO","behavior":"territorial","habit":"noturno","preferred_temperature":{"min":55,"max":100},"diet":"carnivoro","hp":25,"speed":5,"drops":[{"item_id":"ITEM_GARRA_AFIADA","chance":0.25,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_WATER","effect":"fuga","note":"evita água"},{"type":"phase","value":"day","effect":"inativo","note":"enterra-se sob a areia"}],"note":"Ataca quem pisa perto da toca.","provisional":true},"FAUNA_RAPOSA_DO_DESERTO":{"id":"FAUNA_RAPOSA_DO_DESERTO","name":"Raposa-do-Deserto","regions":["REGION_DESERTO_DE_MALAKOR"],"biome":"BIOME_DESERTO","behavior":"fuga","habit":"noturno","preferred_temperature":{"min":40,"max":95},"diet":"onivoro","hp":14,"speed":9,"drops":[{"item_id":"ITEM_RAW_MEAT","chance":0.5,"min":1,"max":1}],"reacts_to":[{"type":"element","value":"ELEM_SOUND","effect":"fuga","note":"orelhas sensíveis"},{"type":"phase","value":"night","effect":"ativo","note":"sai para caçar"}],"note":"Segue caravanas atrás de sobras.","provisional":true}},"npcs":{"NPC_BERTA_PASTORA":{"id":"NPC_BERTA_PASTORA","name":"Berta, a Pastora","role":"pastor","region":"REGION_VALE_DOURADO","faction_id":null,"deity_id":null,"home_structure_id":"STRUCT_APRISCO_DO_REBANHO","routine":{"manha":{"structure_id":"STRUCT_APRISCO_DO_REBANHO","activity":"conduz o rebanho ao pasto"},"tarde":{"structure_id":"STRUCT_APRISCO_DO_REBANHO","activity":"vigia as ovelhas"},"noite":{"structure_id":"STRUCT_APRISCO_DO_REBANHO","activity":"tranca o aprisco e acende o lampião"},"chuva":{"structure_id":"STRUCT_APRISCO_DO_REBANHO","activity":"abriga as ovelhas sob o telheiro"}},"dialogue":{"saudacao":"Cuidado onde pisa, forasteiro, as ovelhas se assustam fácil.","rumor":"Os lobos andam mais ousados desde que a fumaça subiu da encosta.","despedida":"Que a estrada seja leve."},"shop":null,"services":[],"note":"Pastora do Vale; apresenta QUEST_020.","provisional":true},"NPC_OSWIN_TAVERNEIRO":{"id":"NPC_OSWIN_TAVERNEIRO","name":"Oswin Pardal","role":"estalajadeiro","region":"REGION_VALE_DOURADO","faction_id":"FACTION_MERCHANTS","deity_id":null,"home_structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","routine":{"manha":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"prepara o café e limpa os quartos"},"tarde":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"atende viajantes"},"noite":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"serve o jantar e ouve conversas"},"chuva":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"recebe viajantes molhados"}},"dialogue":{"saudacao":"Uma cama quente e um prato fundo, é o que o Caminho Dourado oferece.","rumor":"Dizem que a fenda sobre o Vale ainda vai crescer.","despedida":"Volte quando o tempo fechar."},"shop":{"sells":[{"item_id":"ITEM_ENSOPADO_DE_CACA","price":15,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_AGUA_PURIFICADA","price":25,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":["SERVICE_INN"],"note":"Pousada (10 a 35 C por noite).","provisional":true},"NPC_HELDA_COMERCIANTE":{"id":"NPC_HELDA_COMERCIANTE","name":"Helda Brandt","role":"comerciante","region":"REGION_VALE_DOURADO","faction_id":"FACTION_MERCHANTS","deity_id":null,"home_structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","routine":{"manha":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"abre a banca na praça"},"tarde":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"negocia com a caravana"},"noite":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"conta as moedas da jornada"},"chuva":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"atende dentro do depósito"}},"dialogue":{"saudacao":"Boas mercadorias, preços honestos. Pagamento em dia, claro.","rumor":"Quem viaja sem contrato de transporte perde a carga na estrada.","despedida":"Dívida paga é amizade feita."},"shop":{"sells":[{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","price":20,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_FACA_DE_CACA_SIMPLES","price":25,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_IRON_SWORD","price":70,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_CAJADO_DE_MADEIRA_SIMPLES","price":90,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ERVA_SOLAR","price":25,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":["SERVICE_CARAVAN"],"note":"Comerciante da Guilda dos Mercadores.","provisional":true},"NPC_RENAN_GUARDA":{"id":"NPC_RENAN_GUARDA","name":"Cabo Renan","role":"guarda","region":"REGION_VALE_DOURADO","faction_id":"FACTION_GOLDEN_VEIL","deity_id":"DEITY_SOLARA","home_structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","routine":{"manha":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"ronda as ruas"},"tarde":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"guarda o portão"},"noite":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"troca o turno com a vigília"},"chuva":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"abriga-se sob o beiral do portão"}},"dialogue":{"saudacao":"Parado. Ah, é você. Siga em paz.","rumor":"A Ordem cobra obediência. Prefiro cobrar atenção.","despedida":"Solara guie seus passos."},"shop":null,"services":[],"note":"Guarda do Véu Dourado.","provisional":true},"NPC_CELESTE_CURANDEIRA":{"id":"NPC_CELESTE_CURANDEIRA","name":"Irmã Celeste","role":"curandeiro","region":"REGION_VALE_DOURADO","faction_id":"FACTION_DAWN_CULT","deity_id":"DEITY_SOLARA","home_structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","routine":{"manha":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"reza ao amanhecer e cuida dos doentes"},"tarde":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"atende feridos"},"noite":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"mantém a vela de Solara acesa"},"chuva":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"atende dentro da capela"}},"dialogue":{"saudacao":"A luz cura o que a pressa fere. Está ferido?","rumor":"Não aceito sombras nem sangue em minha tenda; o resto é bem-vindo.","despedida":"Que Solara ilumine o caminho."},"shop":{"sells":[{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","price":18,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ERVA_SOLAR","price":22,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Culto da Aurora recusa magias de Trevas/Sangue.","provisional":true},"NPC_TOBIAS_CACADOR":{"id":"NPC_TOBIAS_CACADOR","name":"Tobias Cinzeiro","role":"cacador","region":"REGION_ENCOSTA_DAS_CINZAS","faction_id":null,"deity_id":null,"home_structure_id":"STRUCT_ACAMPAMENTO_DO_CACADOR","routine":{"manha":{"structure_id":"STRUCT_ACAMPAMENTO_DO_CACADOR","activity":"sai para checar armadilhas"},"tarde":{"structure_id":"STRUCT_ACAMPAMENTO_DO_CACADOR","activity":"cura peles"},"noite":{"structure_id":"STRUCT_FOGUEIRA_DA_ENCOSTA","activity":"cozinha a caça na fogueira"},"chuva":{"structure_id":"STRUCT_ACAMPAMENTO_DO_CACADOR","activity":"conserta redes sob o toldo"}},"dialogue":{"saudacao":"Fale baixo, as cabras se assustam.","rumor":"Os corvos grasnam alto quando o Oni desce a encosta.","despedida":"Boa caça."},"shop":{"sells":[{"item_id":"ITEM_FACA_DE_CACA_SIMPLES","price":22,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ENSOPADO_DE_CACA","price":14,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.6},"services":[],"note":"Compra carne e couro por 60% do valor.","provisional":true},"NPC_ELDA_VIGIA":{"id":"NPC_ELDA_VIGIA","name":"Elda Falcão","role":"guarda","region":"REGION_ENCOSTA_DAS_CINZAS","faction_id":"FACTION_GOLDEN_VEIL","deity_id":"DEITY_SOLARA","home_structure_id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","routine":{"manha":{"structure_id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","activity":"vigia o topo da torre"},"tarde":{"structure_id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","activity":"anota movimento das fendas"},"noite":{"structure_id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","activity":"acende o farol de sinal"},"chuva":{"structure_id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","activity":"vigia de dentro, fechada contra o vento"}},"dialogue":{"saudacao":"Identifique-se. A encosta não perdoa descuidos.","rumor":"Vejo luzes estranhas na fenda quando a noite fecha.","despedida":"Mantenha o fogo baixo à noite."},"shop":null,"services":[],"note":"Vigia do posto do Véu Dourado.","provisional":true},"NPC_BRUNO_FERREIRO":{"id":"NPC_BRUNO_FERREIRO","name":"Bruno Malhador","role":"ferreiro","region":"REGION_FERROPROFUNDO","faction_id":"FACTION_FORGE","deity_id":null,"home_structure_id":"STRUCT_FORJA_DO_FUNDO","routine":{"manha":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"acende a fornalha"},"tarde":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"forja e repara"},"noite":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"apaga a fornalha e afia lâminas"},"chuva":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"trabalha dentro, longe da umidade"}},"dialogue":{"saudacao":"Ferro quente não espera. Diga logo o que precisa.","rumor":"Dorn diz que relíquia partida se reforja; eu digo que pesa menos que um erro.","despedida":"Cuide do aço."},"shop":{"sells":[{"item_id":"ITEM_IRON_SWORD","price":65,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_MACHADO_DE_GUERRA_NORDICO","price":4,"currency":"ITEM_COIN_SILVER"},{"item_id":"ITEM_MARTELO_DE_FERROPROFUNDO","price":11,"currency":"ITEM_COIN_SILVER"},{"item_id":"ITEM_MINERIO_DE_FERRO","price":25,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":["SERVICE_REPAIR"],"note":"Reparo: 15% do valor base.","provisional":true},"NPC_KORA_MINERADORA":{"id":"NPC_KORA_MINERADORA","name":"Kora Pedrasseca","role":"mineiro","region":"REGION_FERROPROFUNDO","faction_id":"FACTION_FORGE","deity_id":null,"home_structure_id":"STRUCT_MINA_ABANDONADA","routine":{"manha":{"structure_id":"STRUCT_MINA_ABANDONADA","activity":"escava a galeria norte"},"tarde":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"entrega minério"},"noite":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"descansa junto à fornalha"},"chuva":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"espera a chuva passar"}},"dialogue":{"saudacao":"Cuidado com o teto. As vigas já viram dias melhores.","rumor":"Ouço batidas nas paredes da mina velha, e não são minhas.","despedida":"Que o teto aguente."},"shop":{"sells":[{"item_id":"ITEM_MINERIO_DE_FERRO","price":22,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_PEDRA","price":22,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Fornece matéria-prima à Forja Errante.","provisional":true},"NPC_GRETA_PESCADORA":{"id":"NPC_GRETA_PESCADORA","name":"Greta Gelo-Fino","role":"pescador","region":"REGION_FERROPROFUNDO","faction_id":null,"deity_id":null,"home_structure_id":"STRUCT_LAGO_CONGELADO","routine":{"manha":{"structure_id":"STRUCT_LAGO_CONGELADO","activity":"fura o gelo e pesca"},"tarde":{"structure_id":"STRUCT_LAGO_CONGELADO","activity":"seca o peixe"},"noite":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"vende o peixe e se aquece"},"chuva":{"structure_id":"STRUCT_FORJA_DO_FUNDO","activity":"espera o tempo abrir"}},"dialogue":{"saudacao":"Silêncio, ou espanta a truta.","rumor":"Se o gelo ficar fino, o lago engole um homem inteiro.","despedida":"Que a linha esteja firme."},"shop":{"sells":[{"item_id":"ITEM_RAW_MEAT","price":10,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ENSOPADO_DE_CACA","price":14,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Apresenta QUEST_021.","provisional":true},"NPC_ANSELMO_ESTUDIOSO":{"id":"NPC_ANSELMO_ESTUDIOSO","name":"Anselmo Glifo","role":"estudioso","region":"REGION_SAVANA_DE_YSMARA","faction_id":"FACTION_LIBRARY","deity_id":null,"home_structure_id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","routine":{"manha":{"structure_id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","activity":"copia inscrições da parede leste"},"tarde":{"structure_id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","activity":"cataloga fragmentos"},"noite":{"structure_id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","activity":"registra descobertas à luz do fogo"},"chuva":{"structure_id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","activity":"copia sob a laje coberta"}},"dialogue":{"saudacao":"Ah, um visitante! Veja estes glifos, nunca vi arranjo igual.","rumor":"As inscrições falam da Trama, e de uma tecelã que não foi esquecida.","despedida":"Traga-me o que a pedra disser."},"shop":{"sells":[{"item_id":"ITEM_VARINHA_DE_CRISTAL_ARCANO","price":3,"currency":"ITEM_COIN_SILVER"},{"item_id":"ITEM_PEDRA_DE_RUNAS","price":130,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Biblioteca de Pedra Viva: proteção em troca de descobertas arqueológicas.","provisional":true},"NPC_SOMBRA_INFORMANTE":{"id":"NPC_SOMBRA_INFORMANTE","name":"Sombra","role":"informante","region":"REGION_VALE_DOURADO","faction_id":"FACTION_ASSASSINS","deity_id":null,"home_structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","routine":{"manha":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"dorme escondido"},"tarde":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"passeia pela praça"},"noite":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"senta ao fundo e vende segredos"},"chuva":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"fica ao canto, encapuzada"}},"dialogue":{"saudacao":"Não nos conhecemos. Se conhecêssemos, não diria.","rumor":"Um mercador paga bem para saber quem anda perguntando por contratos.","despedida":"Esqueça meu rosto."},"shop":null,"services":[],"note":"Contato da Guilda dos Assassinos Silenciosos.","provisional":true},"NPC_JUNO_HERBOLARIO":{"id":"NPC_JUNO_HERBOLARIO","name":"Juno Folhaverde","role":"alquimista","region":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","faction_id":null,"deity_id":null,"home_structure_id":"STRUCT_CABANA_DO_HERBOLARIO","routine":{"manha":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"colhe ervas na névoa"},"tarde":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"prepara tinturas"},"noite":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"observa os vagalumes"},"chuva":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"destila poções dentro da cabana"}},"dialogue":{"saudacao":"Pise onde os vagalumes acenderem; o resto é lama traiçoeira.","rumor":"A Névoa Vermelha já tirou gente forte do Pântano.","despedida":"Leve uma erva consigo."},"shop":{"sells":[{"item_id":"ITEM_ERVA_DO_PANTANO","price":24,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","price":18,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","price":80,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","price":3,"currency":"ITEM_COIN_SILVER"}],"buys_percent":0.5},"services":[],"note":"Antídoto raro; ligado a QUEST_016.","provisional":true},"NPC_MARISOL_BARQUEIRA":{"id":"NPC_MARISOL_BARQUEIRA","name":"Marisol Ponte-Baixa","role":"barqueiro","region":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","faction_id":null,"deity_id":null,"home_structure_id":"STRUCT_PONTE_DE_CORDAS_DO_BREJO","routine":{"manha":{"structure_id":"STRUCT_PONTE_DE_CORDAS_DO_BREJO","activity":"conserta as cordas da ponte"},"tarde":{"structure_id":"STRUCT_PONTE_DE_CORDAS_DO_BREJO","activity":"transporta viajantes de barco"},"noite":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"janta com Juno"},"chuva":{"structure_id":"STRUCT_CABANA_DO_HERBOLARIO","activity":"recolhe o barco"}},"dialogue":{"saudacao":"A ponte aguenta dois, o barco aguenta três. Escolha.","rumor":"Vozes chamam do meio do Pântano; não responda.","despedida":"Boa travessia."},"shop":null,"services":["SERVICE_CARAVAN"],"note":"Transporte local.","provisional":true},"NPC_NAYARA_RASTREADORA":{"id":"NPC_NAYARA_RASTREADORA","name":"Nayara Passo-Leve","role":"domador","region":"REGION_SAVANA_DE_YSMARA","faction_id":null,"deity_id":"DEITY_YSMARA","home_structure_id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","routine":{"manha":{"structure_id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","activity":"rastreia a manada"},"tarde":{"structure_id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","activity":"adestra animais"},"noite":{"structure_id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","activity":"fica de vigília à fogueira"},"chuva":{"structure_id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","activity":"abriga os animais no templo"}},"dialogue":{"saudacao":"Devagar. Os búfalos leem o seu cheiro antes de ver seu rosto.","rumor":"O Lagarto-de-Pedra ouve melhor do que parece.","despedida":"Ysmara proteja seus passos."},"shop":{"sells":[{"item_id":"ITEM_RAW_MEAT","price":10,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_CRINA","price":25,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Apresenta QUEST_025.","provisional":true},"NPC_KAMAL_CARAVANEIRO":{"id":"NPC_KAMAL_CARAVANEIRO","name":"Kamal ibn Sael","role":"caravaneiro","region":"REGION_DESERTO_DE_MALAKOR","faction_id":"FACTION_MERCHANTS","deity_id":null,"home_structure_id":"STRUCT_OASIS_DO_CARAVANEIRO","routine":{"manha":{"structure_id":"STRUCT_OASIS_DO_CARAVANEIRO","activity":"carrega os camelos"},"tarde":{"structure_id":"STRUCT_OASIS_DO_CARAVANEIRO","activity":"negocia rotas"},"noite":{"structure_id":"STRUCT_OASIS_DO_CARAVANEIRO","activity":"conta histórias à fogueira"},"chuva":{"structure_id":"STRUCT_OASIS_DO_CARAVANEIRO","activity":"cobre a carga sob a lona"}},"dialogue":{"saudacao":"Água primeiro, conversa depois.","rumor":"Rotas são segredo de caravana: o silêncio faz parte do preço.","despedida":"Que a areia seja gentil."},"shop":{"sells":[{"item_id":"ITEM_AGUA_PURIFICADA","price":30,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ENSOPADO_DE_CACA","price":16,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","price":85,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":["SERVICE_CARAVAN"],"note":"Frete de 20 a 150 C.","provisional":true},"NPC_AMENHET_SACERDOTE":{"id":"NPC_AMENHET_SACERDOTE","name":"Amenhet, o Guardião","role":"sacerdote","region":"REGION_DESERTO_DE_MALAKOR","faction_id":null,"deity_id":"DEITY_MALAKOR","home_structure_id":"STRUCT_TUMBA_DE_ANUBIS","routine":{"manha":{"structure_id":"STRUCT_TUMBA_DE_ANUBIS","activity":"oferece libações ao nascer do sol"},"tarde":{"structure_id":"STRUCT_TUMBA_DE_ANUBIS","activity":"guarda a entrada"},"noite":{"structure_id":"STRUCT_TUMBA_DE_ANUBIS","activity":"canta ao chacal da tumba"},"chuva":{"structure_id":"STRUCT_TUMBA_DE_ANUBIS","activity":"reza no átrio coberto"}},"dialogue":{"saudacao":"Malakor vê quem entra e quem sai.","rumor":"Os chacais despertam mais fortes quando a lua nasce.","despedida":"Que sua passagem seja leve."},"shop":null,"services":[],"note":"Sacerdote de Malakor.","provisional":true},"NPC_AUREN_ERMITAO":{"id":"NPC_AUREN_ERMITAO","name":"Auren, o Ermitão","role":"eremita","region":"REGION_AURORA_PARTIDA","faction_id":null,"deity_id":"DEITY_SOLARA","home_structure_id":"STRUCT_ERMIDA_DA_AURORA","routine":{"manha":{"structure_id":"STRUCT_ERMIDA_DA_AURORA","activity":"saúda a aurora"},"tarde":{"structure_id":"STRUCT_ERMIDA_DA_AURORA","activity":"medita junto ao lago suspenso"},"noite":{"structure_id":"STRUCT_ERMIDA_DA_AURORA","activity":"observa a Trama partida"},"chuva":{"structure_id":"STRUCT_ERMIDA_DA_AURORA","activity":"reza dentro da ermida"}},"dialogue":{"saudacao":"Poucos chegam até aqui. Descanse.","rumor":"As borboletas brilham mais quando a Trama estremece.","despedida":"A luz o acompanhe."},"shop":{"sells":[{"item_id":"ITEM_ERVA_SOLAR","price":25,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_AGUA_PURIFICADA","price":25,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Peregrino da Aurora Partida.","provisional":true},"NPC_THALASSA_MERGULHADORA":{"id":"NPC_THALASSA_MERGULHADORA","name":"Thalassa Fundo-Azul","role":"mergulhador","region":"REGION_CORACAO_DE_NYXALIA","faction_id":null,"deity_id":"DEITY_NYXALIA","home_structure_id":"STRUCT_RECIFE_SUBMERSO","routine":{"manha":{"structure_id":"STRUCT_RECIFE_SUBMERSO","activity":"mergulha ao recife"},"tarde":{"structure_id":"STRUCT_RECIFE_SUBMERSO","activity":"cataloga o recife"},"noite":{"structure_id":"STRUCT_RECIFE_SUBMERSO","activity":"descansa na gruta seca"},"chuva":{"structure_id":"STRUCT_RECIFE_SUBMERSO","activity":"ancorada na gruta seca"}},"dialogue":{"saudacao":"Respire fundo; lá embaixo cada fôlego conta.","rumor":"Os polvos fogem da luz, e a luz atrai coisas piores.","despedida":"Nyxalia segure o seu fôlego."},"shop":{"sells":[{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","price":22,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_TINTA_ABISSAL","price":28,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.5},"services":[],"note":"Apresenta QUEST_029.","provisional":true},"NPC_SILAS_CONTRABANDISTA":{"id":"NPC_SILAS_CONTRABANDISTA","name":"Silas Tinta-Preta","role":"contrabandista","region":"REGION_VALE_DOURADO","faction_id":"FACTION_ASH_ORDER","deity_id":null,"home_structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","routine":{"manha":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"finge ser mascate"},"tarde":{"structure_id":"STRUCT_VILAREJO_ESPIGA_DOURADA","activity":"sonda comerciantes"},"noite":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"negocia no andar de cima"},"chuva":{"structure_id":"STRUCT_ESTALAGEM_DO_CAMINHO","activity":"fica no quarto, longe da janela"}},"dialogue":{"saudacao":"Mascate honesto, ao seu dispor. Nada de perguntas.","rumor":"Dizem que algumas relíquias mudam de dono sem ninguém notar.","despedida":"Nunca me viu."},"shop":{"sells":[{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","price":100,"currency":"ITEM_COIN_COPPER"},{"item_id":"ITEM_BANDAGEM_AMALDICOADA","price":40,"currency":"ITEM_COIN_COPPER"}],"buys_percent":0.4},"services":[],"note":"Agente oculto (facção secreta; reputação caída com as demais).","provisional":true,"hidden_faction":true}},"structures":{"STRUCT_VILAREJO_ESPIGA_DOURADA":{"id":"STRUCT_VILAREJO_ESPIGA_DOURADA","name":"Vilarejo da Espiga Dourada","kind":"vilarejo","region":"REGION_VALE_DOURADO","biome":"BIOME_CAMPO","size":{"x":90,"y":70,"z":9},"collision":{"type":"box","size":{"x":90,"y":70,"z":9},"offset":{"x":0,"y":4.5,"z":0}},"material":{"type":"madeira_e_pedra","durability":800,"flammable":true,"resistances":{"ELEM_FIRE":0.7,"ELEM_WATER":1}},"loot":null,"npcs":["NPC_HELDA_COMERCIANTE","NPC_RENAN_GUARDA","NPC_CELESTE_CURANDEIRA"],"fauna":["FAUNA_COELHO_DE_CAMPO"],"monsters":[],"note":"Centro do comércio local; ponto de leilão (acesso Visitante da Guilda dos Mercadores).","provisional":true},"STRUCT_ESTALAGEM_DO_CAMINHO":{"id":"STRUCT_ESTALAGEM_DO_CAMINHO","name":"Estalagem do Caminho Dourado","kind":"estalagem","region":"REGION_VALE_DOURADO","biome":"BIOME_CAMPO","size":{"x":24,"y":18,"z":8},"collision":{"type":"box","size":{"x":24,"y":18,"z":8},"offset":{"x":0,"y":4,"z":0}},"material":{"type":"madeira","durability":500,"flammable":true,"resistances":{"ELEM_FIRE":0.6}},"loot":{"container":"bau","tier":"comum","items":[{"item_id":"ITEM_ENSOPADO_DE_CACA","chance":0.5,"min":1,"max":1},{"item_id":"ITEM_AGUA_PURIFICADA","chance":0.4,"min":1,"max":1}]},"npcs":["NPC_OSWIN_TAVERNEIRO","NPC_SOMBRA_INFORMANTE","NPC_SILAS_CONTRABANDISTA"],"fauna":[],"monsters":[],"note":"Pousada (SERVICE_INN); rumores correm à noite.","provisional":true},"STRUCT_APRISCO_DO_REBANHO":{"id":"STRUCT_APRISCO_DO_REBANHO","name":"Aprisco do Rebanho","kind":"curral","region":"REGION_VALE_DOURADO","biome":"BIOME_CAMPO","size":{"x":30,"y":30,"z":3},"collision":{"type":"box","size":{"x":30,"y":30,"z":3},"offset":{"x":0,"y":1.5,"z":0}},"material":{"type":"madeira","durability":200,"flammable":true,"resistances":{"ELEM_FIRE":0.5}},"loot":null,"npcs":["NPC_BERTA_PASTORA"],"fauna":["FAUNA_OVELHA_DOURADA"],"monsters":["MOB_001"],"note":"Cerca baixa; os Lobos-de-Cinza rondam à noite (QUEST_002).","provisional":true},"STRUCT_MONOLITO_DO_BOSQUE":{"id":"STRUCT_MONOLITO_DO_BOSQUE","name":"Monólito Partido do Bosque Sagrado","kind":"ruina","region":"REGION_VALE_DOURADO","biome":"BIOME_BOSQUE","size":{"x":8,"y":8,"z":6},"collision":{"type":"box","size":{"x":8,"y":8,"z":6},"offset":{"x":0,"y":3,"z":0}},"material":{"type":"pedra_antiga","durability":2500,"flammable":false,"resistances":{"ELEM_FIRE":1,"ELEM_EARTH":0.5,"ELEM_ARCANE":1.25}},"loot":{"container":"bau","tier":"incomum","items":[{"item_id":"ITEM_PEDRA_DE_RUNAS","chance":0.15,"min":1,"max":1}]},"npcs":[],"fauna":["FAUNA_CORUJA_DO_BOSQUE"],"monsters":[],"note":"Ligado a QUEST_004 (símbolo de luz e sombra).","provisional":true},"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA":{"id":"STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA","name":"Torre de Vigia da Encosta","kind":"torre","region":"REGION_ENCOSTA_DAS_CINZAS","biome":"BIOME_ENCOSTA_VULCANICA","size":{"x":10,"y":10,"z":18},"collision":{"type":"box","size":{"x":10,"y":10,"z":18},"offset":{"x":0,"y":9,"z":0}},"material":{"type":"pedra","durability":1800,"flammable":false,"resistances":{"ELEM_FIRE":0.3,"ELEM_EARTH":0.7}},"loot":{"container":"bau","tier":"incomum","items":[{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_FERRO_VULCANICO","chance":0.2,"min":1,"max":1}]},"npcs":["NPC_ELDA_VIGIA"],"fauna":["FAUNA_CORVO_DE_CINZA"],"monsters":["MOB_009"],"note":"Posto do Véu Dourado; avista fumaça de fendas.","provisional":true},"STRUCT_ACAMPAMENTO_DO_CACADOR":{"id":"STRUCT_ACAMPAMENTO_DO_CACADOR","name":"Acampamento de Caça","kind":"acampamento","region":"REGION_ENCOSTA_DAS_CINZAS","biome":"BIOME_ENCOSTA_VULCANICA","size":{"x":14,"y":14,"z":4},"collision":{"type":"box","size":{"x":14,"y":14,"z":4},"offset":{"x":0,"y":2,"z":0}},"material":{"type":"couro_e_madeira","durability":150,"flammable":true,"resistances":{"ELEM_FIRE":0.4}},"loot":{"container":"bau","tier":"comum","items":[{"item_id":"ITEM_RAW_MEAT","chance":0.6,"min":1,"max":2},{"item_id":"ITEM_FACA_DE_CACA_SIMPLES","chance":0.1,"min":1,"max":1}]},"npcs":["NPC_TOBIAS_CACADOR"],"fauna":["FAUNA_CABRA_DE_CINZA","FAUNA_LAGARTIXA_DE_BRASA"],"monsters":["MOB_001"],"note":"Peles curtidas e armadilhas.","provisional":true},"STRUCT_FOGUEIRA_DA_ENCOSTA":{"id":"STRUCT_FOGUEIRA_DA_ENCOSTA","name":"Fogueira da Encosta","kind":"fogueira","region":"REGION_ENCOSTA_DAS_CINZAS","biome":"BIOME_ENCOSTA_VULCANICA","size":{"x":3,"y":3,"z":1},"collision":{"type":"box","size":{"x":3,"y":3,"z":1},"offset":{"x":0,"y":0.5,"z":0}},"material":{"type":"pedra","durability":100,"flammable":false,"resistances":{"ELEM_WATER":1.5}},"loot":null,"npcs":[],"fauna":[],"monsters":[],"note":"Descanso: ponto de aquecimento (temperatura) e cozinha; apaga com chuva forte ou Água.","provisional":true},"STRUCT_FORJA_DO_FUNDO":{"id":"STRUCT_FORJA_DO_FUNDO","name":"Forja do Fundo","kind":"forja","region":"REGION_FERROPROFUNDO","biome":"BIOME_MONTANHA","size":{"x":26,"y":20,"z":10},"collision":{"type":"box","size":{"x":26,"y":20,"z":10},"offset":{"x":0,"y":5,"z":0}},"material":{"type":"pedra_e_ferro","durability":3000,"flammable":false,"resistances":{"ELEM_FIRE":0.2,"ELEM_ICE":1.25,"ELEM_WATER":1.25}},"loot":{"container":"bau","tier":"incomum","items":[{"item_id":"ITEM_MINERIO_DE_FERRO","chance":0.6,"min":1,"max":3},{"item_id":"ITEM_FERRO_VULCANICO","chance":0.3,"min":1,"max":1}]},"npcs":["NPC_BRUNO_FERREIRO"],"fauna":["FAUNA_CARNEIRO_DA_MONTANHA"],"monsters":[],"note":"Oficina da Forja Errante (SERVICE_REPAIR).","provisional":true},"STRUCT_MINA_ABANDONADA":{"id":"STRUCT_MINA_ABANDONADA","name":"Mina Abandonada de Ferroprofundo","kind":"caverna","region":"REGION_FERROPROFUNDO","biome":"BIOME_CAVERNA","size":{"x":60,"y":80,"z":12},"collision":{"type":"box","size":{"x":60,"y":80,"z":12},"offset":{"x":0,"y":6,"z":0}},"material":{"type":"rocha","durability":5000,"flammable":false,"resistances":{"ELEM_EARTH":0.5,"ELEM_SOUND":1.5}},"loot":{"container":"bau","tier":"raro","items":[{"item_id":"ITEM_MINERIO_DE_FERRO","chance":0.7,"min":2,"max":4},{"item_id":"ITEM_PEDRA","chance":0.7,"min":1,"max":3},{"item_id":"ITEM_BARRA_DE_MITHRIL","chance":0.03,"min":1,"max":1}]},"npcs":["NPC_KORA_MINERADORA"],"fauna":["FAUNA_MORCEGO_DAS_GALERIAS","FAUNA_TOUPEIRA_DE_MINERIO"],"monsters":["MOB_007"],"note":"Galerias que podem desabar sob vibração forte (Som/Terra).","provisional":true},"STRUCT_LAGO_CONGELADO":{"id":"STRUCT_LAGO_CONGELADO","name":"Lago Congelado de Ferroprofundo","kind":"lago","region":"REGION_FERROPROFUNDO","biome":"BIOME_LAGO_CONGELADO","size":{"x":70,"y":50,"z":2},"collision":{"type":"box","size":{"x":70,"y":50,"z":2},"offset":{"x":0,"y":1,"z":0}},"material":{"type":"gelo","durability":120,"flammable":false,"resistances":{"ELEM_FIRE":2,"ELEM_ICE":0.25,"ELEM_SOUND":1.5}},"loot":null,"npcs":["NPC_GRETA_PESCADORA"],"fauna":["FAUNA_TRUTA_DE_GELO"],"monsters":["MOB_007"],"note":"Gelo quebra com fogo ou som; peixes presos quando congelado.","provisional":true},"STRUCT_PONTE_DE_CORDAS_DO_BREJO":{"id":"STRUCT_PONTE_DE_CORDAS_DO_BREJO","name":"Ponte de Cordas do Brejo","kind":"ponte","region":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","biome":"BIOME_PANTANO","size":{"x":22,"y":3,"z":2},"collision":{"type":"box","size":{"x":22,"y":3,"z":2},"offset":{"x":0,"y":1,"z":0}},"material":{"type":"corda_e_madeira","durability":180,"flammable":true,"resistances":{"ELEM_FIRE":1.5,"ELEM_WATER":0.8}},"loot":null,"npcs":["NPC_MARISOL_BARQUEIRA"],"fauna":["FAUNA_SAPO_DE_BREJO"],"monsters":[],"note":"Liga duas ilhotas; cede sob peso acima do limite.","provisional":true},"STRUCT_CABANA_DO_HERBOLARIO":{"id":"STRUCT_CABANA_DO_HERBOLARIO","name":"Cabana do Herbolário","kind":"cabana","region":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","biome":"BIOME_PANTANO","size":{"x":10,"y":8,"z":5},"collision":{"type":"box","size":{"x":10,"y":8,"z":5},"offset":{"x":0,"y":2.5,"z":0}},"material":{"type":"madeira_umida","durability":300,"flammable":false,"resistances":{"ELEM_FIRE":0.8,"ELEM_WATER":0.5}},"loot":{"container":"bau","tier":"incomum","items":[{"item_id":"ITEM_ERVA_DO_PANTANO","chance":0.6,"min":1,"max":3},{"item_id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","chance":0.05,"min":1,"max":1}]},"npcs":["NPC_JUNO_HERBOLARIO"],"fauna":["FAUNA_VAGALUME_DO_PANTANO","FAUNA_JACARE_DO_BREJO"],"monsters":["MOB_010"],"note":"Palafita no Pântano; vagalumes marcam a trilha segura.","provisional":true},"STRUCT_RUINA_FLUTUANTE":{"id":"STRUCT_RUINA_FLUTUANTE","name":"Ruínas Flutuantes da Trama","kind":"ruina","region":"REGION_AURORA_PARTIDA","biome":"BIOME_ILHA_FLUTUANTE","size":{"x":40,"y":40,"z":14},"collision":{"type":"box","size":{"x":40,"y":40,"z":14},"offset":{"x":0,"y":7,"z":0}},"material":{"type":"pedra_etrea","durability":2200,"flammable":false,"resistances":{"ELEM_ARCANE":0.5,"ELEM_VOID":1.5}},"loot":{"container":"bau","tier":"epico","items":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":0.01,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DA_AURORA","chance":0.1,"min":1,"max":1}]},"npcs":[],"fauna":["FAUNA_BORBOLETA_DA_AURORA","FAUNA_CERVO_DE_LUZ"],"monsters":["BOSS_004"],"note":"Palco do Espectro da Aurora (evento mundial).","provisional":true},"STRUCT_ERMIDA_DA_AURORA":{"id":"STRUCT_ERMIDA_DA_AURORA","name":"Ermida da Aurora","kind":"ermida","region":"REGION_AURORA_PARTIDA","biome":"BIOME_ILHA_FLUTUANTE","size":{"x":12,"y":12,"z":8},"collision":{"type":"box","size":{"x":12,"y":12,"z":8},"offset":{"x":0,"y":4,"z":0}},"material":{"type":"pedra_clara","durability":900,"flammable":false,"resistances":{"ELEM_LIGHT":0.5,"ELEM_DARK":1.25}},"loot":null,"npcs":["NPC_AUREN_ERMITAO"],"fauna":["FAUNA_PEIXE_DE_NUVEM"],"monsters":[],"note":"Abrigo de peregrinos com lago suspenso.","provisional":true},"STRUCT_FORTALEZA_PARTIDA":{"id":"STRUCT_FORTALEZA_PARTIDA","name":"Fortaleza dos Cavaleiros Partidos","kind":"fortaleza","region":"REGION_CORACAO_DE_NYXALIA","biome":"BIOME_CAVERNA","size":{"x":120,"y":100,"z":40},"collision":{"type":"box","size":{"x":120,"y":100,"z":40},"offset":{"x":0,"y":20,"z":0}},"material":{"type":"pedra_negra","durability":6000,"flammable":false,"resistances":{"ELEM_FIRE":0.5,"ELEM_DARK":0.5,"ELEM_LIGHT":1.25}},"loot":{"container":"bau","tier":"epico","items":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":0.02,"min":1,"max":1}]},"npcs":[],"fauna":[],"monsters":["BOSS_005"],"note":"Cenário do confronto final (QUEST_014).","provisional":true},"STRUCT_RECIFE_SUBMERSO":{"id":"STRUCT_RECIFE_SUBMERSO","name":"Recife Submerso","kind":"caverna","region":"REGION_CORACAO_DE_NYXALIA","biome":"BIOME_OCEANO","size":{"x":50,"y":50,"z":20},"collision":{"type":"box","size":{"x":50,"y":50,"z":20},"offset":{"x":0,"y":10,"z":0}},"material":{"type":"coral_e_rocha","durability":1500,"flammable":false,"resistances":{"ELEM_ELECTRIC":1.5,"ELEM_WATER":0.5}},"loot":{"container":"bau","tier":"raro","items":[{"item_id":"ITEM_PEROLA_DAS_PROFUNDEZAS","chance":0.1,"min":1,"max":1},{"item_id":"ITEM_TINTA_ABISSAL","chance":0.3,"min":1,"max":1}]},"npcs":["NPC_THALASSA_MERGULHADORA"],"fauna":["FAUNA_CARDUME_PRATEADO","FAUNA_POLVO_DE_RECIFE","FAUNA_MEDUSA_LUMINOSA"],"monsters":["BOSS_002"],"note":"Exige controle de oxigênio (QUEST_012).","provisional":true},"STRUCT_TEMPLO_DE_PEDRA_MAIA":{"id":"STRUCT_TEMPLO_DE_PEDRA_MAIA","name":"Templo de Pedra Maia","kind":"templo","region":"REGION_SAVANA_DE_YSMARA","biome":"BIOME_SAVANA","size":{"x":36,"y":36,"z":16},"collision":{"type":"box","size":{"x":36,"y":36,"z":16},"offset":{"x":0,"y":8,"z":0}},"material":{"type":"pedra_inscrita","durability":2800,"flammable":false,"resistances":{"ELEM_EARTH":0.5,"ELEM_ARCANE":1,"ELEM_WATER":1}},"loot":{"container":"bau","tier":"raro","items":[{"item_id":"ITEM_JADE_MAIA","chance":0.4,"min":1,"max":2},{"item_id":"ITEM_PEDRA_DE_RUNAS","chance":0.2,"min":1,"max":1}]},"npcs":["NPC_ANSELMO_ESTUDIOSO"],"fauna":["FAUNA_ARARA_PRISMATICA"],"monsters":["MOB_004"],"note":"Inscrições mencionadas em QUEST_017.","provisional":true},"STRUCT_ACAMPAMENTO_DOS_DOMADORES":{"id":"STRUCT_ACAMPAMENTO_DOS_DOMADORES","name":"Acampamento dos Domadores","kind":"acampamento","region":"REGION_SAVANA_DE_YSMARA","biome":"BIOME_SAVANA","size":{"x":20,"y":20,"z":5},"collision":{"type":"box","size":{"x":20,"y":20,"z":5},"offset":{"x":0,"y":2.5,"z":0}},"material":{"type":"couro_e_madeira","durability":200,"flammable":true,"resistances":{"ELEM_FIRE":0.4}},"loot":{"container":"bau","tier":"comum","items":[{"item_id":"ITEM_RAW_MEAT","chance":0.5,"min":1,"max":2},{"item_id":"ITEM_CRINA","chance":0.3,"min":1,"max":1}]},"npcs":["NPC_NAYARA_RASTREADORA"],"fauna":["FAUNA_GAZELA_DA_SAVANA","FAUNA_BUFALO_DE_YSMARA"],"monsters":[],"note":"Cercado para estudar e adestrar a fauna.","provisional":true},"STRUCT_OASIS_DO_CARAVANEIRO":{"id":"STRUCT_OASIS_DO_CARAVANEIRO","name":"Oásis do Caravaneiro","kind":"acampamento","region":"REGION_DESERTO_DE_MALAKOR","biome":"BIOME_DESERTO","size":{"x":30,"y":30,"z":6},"collision":{"type":"box","size":{"x":30,"y":30,"z":6},"offset":{"x":0,"y":3,"z":0}},"material":{"type":"tecido_e_madeira","durability":150,"flammable":true,"resistances":{"ELEM_FIRE":0.4,"ELEM_WATER":0.5}},"loot":{"container":"bau","tier":"comum","items":[{"item_id":"ITEM_AGUA_PURIFICADA","chance":0.6,"min":1,"max":2}]},"npcs":["NPC_KAMAL_CARAVANEIRO"],"fauna":["FAUNA_ESCARAVELHO_DOURADO","FAUNA_RAPOSA_DO_DESERTO"],"monsters":[],"note":"Ponto de partida de caravanas (SERVICE_CARAVAN).","provisional":true},"STRUCT_TUMBA_DE_ANUBIS":{"id":"STRUCT_TUMBA_DE_ANUBIS","name":"Tumba de Anúbis","kind":"tumba","region":"REGION_DESERTO_DE_MALAKOR","biome":"BIOME_DESERTO","size":{"x":44,"y":44,"z":18},"collision":{"type":"box","size":{"x":44,"y":44,"z":18},"offset":{"x":0,"y":9,"z":0}},"material":{"type":"arenito","durability":2600,"flammable":false,"resistances":{"ELEM_EARTH":0.6,"ELEM_LIGHT":0.75,"ELEM_FIRE":0.8}},"loot":{"container":"bau","tier":"raro","items":[{"item_id":"ITEM_BANDAGEM_AMALDICOADA","chance":0.4,"min":1,"max":2},{"item_id":"ITEM_PRESA_DE_CHACAL","chance":0.15,"min":1,"max":1}]},"npcs":["NPC_AMENHET_SACERDOTE"],"fauna":["FAUNA_ESCORPIAO_DE_AREIA"],"monsters":["MOB_008"],"note":"Santuário a Malakor; chacais guardam o interior.","provisional":true}},"magic_constructions":{"MAGICBUILD_BARREIRA_DE_TERRA":{"id":"MAGICBUILD_BARREIRA_DE_TERRA","name":"Barreira de Terra","type":"barreira","school":"ELEM_EARTH","spell_id":"SPELL_005","min_school":"ELEM_EARTH","min_grade":2,"mana_cost":30,"max_mass_kg":800,"max_duration_s":45,"max_size_m":{"x":4,"y":0.8,"z":2.5},"cooldown_s":12,"structure_hp":400,"weak_to":["ELEM_WATER","ELEM_SOUND"],"note":"Bloqueia passagem e projéteis.","provisional":true},"MAGICBUILD_BARREIRA_DE_OBSIDIANA":{"id":"MAGICBUILD_BARREIRA_DE_OBSIDIANA","name":"Barreira de Obsidiana","type":"barreira","school":"ELEM_EARTH","spell_id":"SPELL_005","min_school":"ELEM_EARTH","min_grade":3,"mana_cost":55,"max_mass_kg":2400,"max_duration_s":60,"max_size_m":{"x":6,"y":1,"z":3},"cooldown_s":20,"structure_hp":1200,"weak_to":["ELEM_SOUND"],"note":"Versão reforçada da Muralha de Obsidiana.","provisional":true},"MAGICBUILD_ESCADA_DE_GELO":{"id":"MAGICBUILD_ESCADA_DE_GELO","name":"Escada de Gelo","type":"escada","school":"ELEM_ICE","spell_id":"SPELL_015","min_school":"ELEM_ICE","min_grade":3,"mana_cost":35,"max_mass_kg":500,"max_duration_s":30,"max_size_m":{"x":1.2,"y":6,"z":6},"cooldown_s":15,"structure_hp":150,"weak_to":["ELEM_FIRE","ELEM_SOUND"],"note":"Derrete com fogo; suporta um herói por vez.","provisional":true},"MAGICBUILD_PONTE_DE_GELO":{"id":"MAGICBUILD_PONTE_DE_GELO","name":"Ponte de Gelo","type":"ponte","school":"ELEM_ICE","spell_id":"SPELL_003","min_school":"ELEM_ICE","min_grade":2,"mana_cost":40,"max_mass_kg":1200,"max_duration_s":40,"max_size_m":{"x":2,"y":12,"z":0.5},"cooldown_s":20,"structure_hp":200,"weak_to":["ELEM_FIRE","ELEM_SOUND"],"note":"Atravessa água ou fendas curtas.","provisional":true},"MAGICBUILD_PONTE_DE_CRISTAL":{"id":"MAGICBUILD_PONTE_DE_CRISTAL","name":"Ponte de Cristal","type":"ponte","school":"ELEM_CRYSTAL","spell_id":"SPELL_028","min_school":"ELEM_CRYSTAL","min_grade":3,"mana_cost":60,"max_mass_kg":2000,"max_duration_s":90,"max_size_m":{"x":2.5,"y":20,"z":0.6},"cooldown_s":30,"structure_hp":500,"weak_to":["ELEM_SOUND"],"note":"Mais longa e durável que o gelo.","provisional":true},"MAGICBUILD_PILAR_DE_TERRA":{"id":"MAGICBUILD_PILAR_DE_TERRA","name":"Pilar de Terra","type":"pilar","school":"ELEM_EARTH","spell_id":"SPELL_017","min_school":"ELEM_EARTH","min_grade":4,"mana_cost":70,"max_mass_kg":3000,"max_duration_s":60,"max_size_m":{"x":1.5,"y":1.5,"z":8},"cooldown_s":25,"structure_hp":800,"weak_to":["ELEM_WATER","ELEM_SOUND"],"note":"Plataforma elevada ou apoio de teto.","provisional":true},"MAGICBUILD_PAREDE_DE_RAIZES":{"id":"MAGICBUILD_PAREDE_DE_RAIZES","name":"Parede de Raízes","type":"parede_de_raizes","school":"ELEM_NATURE","spell_id":"SPELL_007","min_school":"ELEM_NATURE","min_grade":2,"mana_cost":25,"max_mass_kg":300,"max_duration_s":35,"max_size_m":{"x":5,"y":0.6,"z":2.2},"cooldown_s":10,"structure_hp":250,"weak_to":["ELEM_FIRE"],"note":"Prende passagem; queima facilmente.","provisional":true},"MAGICBUILD_PAREDE_DE_RAIZES_ANCESTRAIS":{"id":"MAGICBUILD_PAREDE_DE_RAIZES_ANCESTRAIS","name":"Parede de Raízes Ancestrais","type":"parede_de_raizes","school":"ELEM_NATURE","spell_id":"SPELL_007","min_school":"ELEM_NATURE","min_grade":4,"mana_cost":60,"max_mass_kg":1500,"max_duration_s":75,"max_size_m":{"x":8,"y":1,"z":3.5},"cooldown_s":22,"structure_hp":900,"weak_to":["ELEM_FIRE"],"note":"Raízes densas; também sustenta peso como rampa curta.","provisional":true}},"mastery_grades":{"1":{"grade":1,"name":"Básico (Iniciante)","mana_cost_reduction":0,"damage_multiplier":1,"cooldown_reduction":0,"typical_requirement":"Pergaminho comum"},"2":{"grade":2,"name":"Aprendiz","mana_cost_reduction":0.1,"damage_multiplier":1.15,"cooldown_reduction":0.05,"typical_requirement":"Prática / mestre local"},"3":{"grade":3,"name":"Intermediário","mana_cost_reduction":0.2,"damage_multiplier":1.3,"cooldown_reduction":0.1,"typical_requirement":"Sabedoria/Int. 15+"},"4":{"grade":4,"name":"Avançado","mana_cost_reduction":0.3,"damage_multiplier":1.5,"cooldown_reduction":0.15,"typical_requirement":"Livro raro / guilda"},"5":{"grade":5,"name":"Mestre (Sábio)","mana_cost_reduction":0.4,"damage_multiplier":1.75,"cooldown_reduction":0.2,"typical_requirement":"Sabedoria/Int. 30+"},"6":{"grade":6,"name":"Arquimestre (Demoníaco)","mana_cost_reduction":0.5,"damage_multiplier":2.1,"cooldown_reduction":0.25,"typical_requirement":"Ruínas / facção"},"7":{"grade":7,"name":"Lendário (Nível Deus)","mana_cost_reduction":0.65,"damage_multiplier":2.6,"cooldown_reduction":0.35,"typical_requirement":"Relíquia / Bênção Divina"}}},"meta":{"multiplier_scale":{"weak":1.5,"neutral":1,"resist":0.5,"immune":0},"matrix":{"ELEM_FIRE":{"ELEM_NATURE":1.5,"ELEM_ICE":1.5,"ELEM_AIR":1.5,"ELEM_WATER":0.5,"ELEM_EARTH":0.5,"ELEM_FIRE":0.5},"ELEM_WATER":{"ELEM_FIRE":1.5,"ELEM_EARTH":1.5,"ELEM_ICE":0.5,"ELEM_ELECTRIC":0.5,"ELEM_WATER":0.5},"ELEM_EARTH":{"ELEM_FIRE":1.5,"ELEM_ELECTRIC":1.5,"ELEM_WATER":0.5,"ELEM_NATURE":0.5,"ELEM_EARTH":0.5},"ELEM_AIR":{"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_FIRE":0.5,"ELEM_ICE":0.5},"ELEM_ICE":{"ELEM_WATER":1.5,"ELEM_NATURE":1.5,"ELEM_AIR":1.5,"ELEM_FIRE":0.5,"ELEM_EARTH":0.5},"ELEM_ELECTRIC":{"ELEM_WATER":1.5,"ELEM_AIR":1.5,"ELEM_EARTH":0.5,"ELEM_NATURE":0.5},"ELEM_NATURE":{"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_FIRE":0.5,"ELEM_ICE":0.5},"ELEM_LIGHT":{"ELEM_DARK":1.5,"ELEM_SPIRIT":1.5,"ELEM_LIGHT":0.5},"ELEM_DARK":{"ELEM_LIGHT":1.5,"ELEM_SPIRIT":1.5,"ELEM_DARK":0.5,"ELEM_NATURE":0.5},"ELEM_SOUND":{"ELEM_CRYSTAL":1.5,"ELEM_WATER":1.5,"ELEM_AIR":1.5,"ELEM_VOID":0.5,"ELEM_EARTH":0.5},"ELEM_TIME":{"ELEM_PHYSICAL":1.5,"ELEM_NATURE":1.5,"ELEM_VOID":0.5,"ELEM_ASTRAL":0.5},"ELEM_GRAVITY":{"ELEM_AIR":1.5,"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_VOID":0.5,"ELEM_SPIRIT":0.5},"ELEM_CRYSTAL":{"ELEM_LIGHT":1.5,"ELEM_ELECTRIC":1.5,"ELEM_SOUND":0.5,"ELEM_EARTH":0.5},"ELEM_DREAM":{"ELEM_SPIRIT":1.5,"ELEM_DARK":1.5,"ELEM_LIGHT":0.5,"ELEM_CRYSTAL":0.5},"ELEM_VOID":{"ELEM_SOUND":1.5,"ELEM_LIGHT":1.5,"ELEM_ARCANE":1.5,"ELEM_ASTRAL":0.5,"ELEM_GRAVITY":0.5},"ELEM_ASTRAL":{"ELEM_DARK":1.5,"ELEM_VOID":1.5,"ELEM_TIME":1.5,"ELEM_LIGHT":0.5,"ELEM_SPIRIT":0.5}},"reactions":[{"id":"REACT_001","name":"Descarga em Área","elements":["ELEM_WATER","ELEM_ELECTRIC"],"effect":"area_shock","description":"Eletricidade se espalha pela água e atinge todos em área.","damage_multiplier":1.35,"duration_seconds":3,"radius_m":6,"vfx":{"color":"#7fd8f5","particle":"lightning_arc","label":"DESCARGA EM ÁREA!","screen_shake":0.3}},{"id":"REACT_002","name":"Congelamento Profundo","elements":["ELEM_WATER","ELEM_ICE"],"effect":"freeze","description":"Água congela o alvo por completo.","damage_multiplier":1.2,"duration_seconds":4,"shatter_bonus":0.5,"vfx":{"color":"#93dcf2","particle":"ice_shatter","label":"CONGELAMENTO PROFUNDO!","screen_shake":0.2}},{"id":"REACT_003","name":"Tempestade de Chamas","elements":["ELEM_FIRE","ELEM_AIR"],"effect":"area_fire","description":"Vento alimenta o fogo e o espalha em área.","damage_multiplier":1.35,"duration_seconds":0,"knockback":true,"vfx":{"color":"#f29a4a","particle":"fire_swirl","label":"TEMPESTADE DE CHAMAS!","screen_shake":0.25},"radius_m":5},{"id":"REACT_004","name":"Lama Pesada","elements":["ELEM_EARTH","ELEM_WATER"],"effect":"slow","description":"Terra e água formam lama que prende o alvo.","damage_multiplier":1.1,"duration_seconds":6,"slow_percent":0.4,"vfx":{"color":"#8a6a3f","particle":"mud_splash","label":"LAMA PESADA!","screen_shake":0.1}},{"id":"REACT_005","name":"Vapor Cegante","elements":["ELEM_FIRE","ELEM_ICE"],"effect":"blind","description":"Choque térmico gera vapor que cega.","damage_multiplier":1.25,"duration_seconds":4,"vfx":{"color":"#d8e4ea","particle":"steam_cloud","label":"VAPOR CEGANTE!","screen_shake":0.1}},{"id":"REACT_006","name":"Crescimento Selvagem","elements":["ELEM_NATURE","ELEM_WATER"],"effect":"overgrowth","description":"Água faz a vegetação crescer e prender os alvos.","damage_multiplier":1.15,"duration_seconds":5,"ally_hp_regen_percent_per_sec":0.03,"vfx":{"color":"#66b351","particle":"vine_burst","label":"CRESCIMENTO SELVAGEM!","screen_shake":0.1}},{"id":"REACT_007","name":"Purificação Divina","elements":["ELEM_LIGHT","ELEM_SPIRIT"],"effect":"purify","description":"Luz e espírito removem efeitos negativos e ferem o profano.","damage_multiplier":1.45,"duration_seconds":0,"cleanses_debuffs":true,"bonus_vs_tags":{"tags":["undead","demon"],"damage_multiplier":1.25},"vfx":{"color":"#fff3b0","particle":"holy_burst","label":"PURIFICAÇÃO DIVINA!","screen_shake":0.15}},{"id":"REACT_008","name":"Corrupção Espiritual","elements":["ELEM_DARK","ELEM_SPIRIT"],"effect":"corrupt","description":"Trevas contaminam o espírito do alvo.","damage_multiplier":1.3,"duration_seconds":6,"magic_defense_reduction":0.25,"mana_leech_percent":0.1,"vfx":{"color":"#7a5fb5","particle":"dark_spirit","label":"CORRUPÇÃO ESPIRITUAL!","screen_shake":0.2}},{"id":"REACT_009","name":"Ressonância Estilhaçante","elements":["ELEM_SOUND","ELEM_CRYSTAL"],"effect":"shatter_resonance","description":"Ressonância estilhaça o cristal e reduz a armadura do alvo.","damage_multiplier":1.4,"duration_seconds":5,"armor_shred":0.25,"vfx":{"color":"#bfeff0","particle":"shard_ring","label":"RESSONÂNCIA ESTILHAÇANTE!","screen_shake":0.3},"radius_m":5},{"id":"REACT_010","name":"Colapso Estelar","elements":["ELEM_GRAVITY","ELEM_FIRE"],"effect":"stellar_collapse","description":"Gravidade comprime o fogo e puxa os alvos para o centro.","damage_multiplier":1.45,"duration_seconds":3,"pull":true,"vfx":{"color":"#ff9a3c","particle":"singularity","label":"COLAPSO ESTELAR!","screen_shake":0.4},"radius_m":5},{"id":"REACT_011","name":"Estase Absoluta","elements":["ELEM_TIME","ELEM_ICE"],"effect":"freeze","description":"O tempo para e o gelo prende o alvo.","damage_multiplier":1.25,"duration_seconds":5,"freeze":true,"vfx":{"color":"#c9d8ff","particle":"time_freeze","label":"ESTASE ABSOLUTA!","screen_shake":0.15}},{"id":"REACT_012","name":"Dreno Dimensional","elements":["ELEM_VOID","ELEM_ARCANE"],"effect":"dimension_drain","description":"O vazio engole a magia do alvo, silenciando-o.","damage_multiplier":1.35,"duration_seconds":4,"silence":true,"mana_burn_percent":0.15,"vfx":{"color":"#6a4fa0","particle":"void_drain","label":"DRENO DIMENSIONAL!","screen_shake":0.2}},{"id":"REACT_013","name":"Pesadelo Profundo","elements":["ELEM_DREAM","ELEM_DARK"],"effect":"nightmare","description":"Sonhos e trevas despertam o medo do alvo.","damage_multiplier":1.3,"duration_seconds":4,"fear_or_blind":true,"vfx":{"color":"#8a5fa8","particle":"nightmare_mist","label":"PESADELO PROFUNDO!","screen_shake":0.2}},{"id":"REACT_014","name":"Alinhamento Cósmico","elements":["ELEM_ASTRAL","ELEM_LIGHT"],"effect":"purify","description":"Luz estelar remove efeitos negativos.","damage_multiplier":1.4,"duration_seconds":0,"cleanses_debuffs":true,"vfx":{"color":"#a8c8ff","particle":"star_flare","label":"ALINHAMENTO CÓSMICO!","screen_shake":0.15}}],"reaction_window_seconds":5,"combat":{"crit_chance":0.1,"crit_multiplier":1.5,"defense_factor":0.5,"min_damage":1,"bleed":{"duration_seconds":5,"dps_percent_of_hit":0.1},"reaction_spread":{"damage_ratio":0.5,"pull_distance_m":2,"note":"Propagação de reações de área (PROVISÓRIO): vizinhos com posição dentro de radius_m recebem 50% do dano do golpe, o efeito da reação e, no Colapso Estelar, puxão de 2 m."}},"reputation_scale":["inimigo_publico","desconhecido","visitante","conhecido","respeitado","honrado","heroi"],"weapon_classes":{"dagger":{"range_m":1.5},"sword":{"range_m":2},"longsword":{"range_m":2.2},"spear":{"range_m":3.5},"bow":{"range_m":25},"longbow":{"range_m":25},"staff":{"range_m":2},"wand":{"range_m":1.5},"axe":{"range_m":1.8},"hammer":{"range_m":1.8},"scythe":{"range_m":2.5},"grimoire":{"range_m":1},"shield":{"range_m":1}},"quality_levels":["ruim","simples","normal","boa","excelente","perfeita"],"spell_categories":[{"id":"CAT_EVOCACAO","name":"Evocação","description":"Dano direto e controle de alvo com energia elemental."},{"id":"CAT_INVOCACAO","name":"Invocação","description":"Criaturas e sombras que lutam ao seu lado."},{"id":"CAT_ENCANTAMENTO","name":"Encantamento","description":"Fortalecimento de quem conjura e de equipamentos."},{"id":"CAT_ILUSAO","name":"Ilusão","description":"Imagens, medos e distorções da percepção."},{"id":"CAT_TRANSMUTACAO","name":"Transmutação","description":"Transformação de matéria."},{"id":"CAT_ADIVINHACAO","name":"Adivinhação","description":"Percepção e previsão."},{"id":"CAT_RUNOLOGIA","name":"Runologia","description":"Símbolos e inscrições."},{"id":"CAT_ALQUIMIA","name":"Alquimia","description":"Elixires e transformações."},{"id":"CAT_PROTECAO","name":"Proteção","description":"Escudos e barreiras."},{"id":"CAT_RESTAURACAO","name":"Restauração","description":"Cura e purificação."},{"id":"CAT_DESLOCAMENTO","name":"Deslocamento","description":"Teletransporte e movimento do espaço (categoria acrescentada por mim; PROVISÓRIO)."}],"services":{"SERVICE_INN":{"id":"SERVICE_INN","name":"Pousada","price_copper":{"min":10,"max":35},"per":"night"},"SERVICE_REPAIR":{"id":"SERVICE_REPAIR","name":"Reparo","price_percent_of_base":0.15},"SERVICE_CABIN_LAND":{"id":"SERVICE_CABIN_LAND","name":"Terreno para cabana","price_copper":350},"SERVICE_SHOP_LAND":{"id":"SERVICE_SHOP_LAND","name":"Terreno para oficina/loja","price_copper":12000},"SERVICE_AUCTION_TAX":{"id":"SERVICE_AUCTION_TAX","name":"Imposto de leilão","percent":0.05,"percent_with_merchants":0.02},"SERVICE_CARAVAN":{"id":"SERVICE_CARAVAN","name":"Caravana/Transporte","price_copper":{"min":20,"max":150}}},"world":{"fauna_behaviors":["pacifico","territorial","fuga"],"fauna_habits":["diurno","noturno"],"fauna_effects":["fuga","abrigo","atordoado","imobilizado","atraido","ativo","inativo"],"npc_roles":["comerciante","ferreiro","guarda","curandeiro","cacador","estudioso","pastor","estalajadeiro","mineiro","pescador","informante","alquimista","barqueiro","domador","caravaneiro","sacerdote","eremita","mergulhador","contrabandista"],"npc_routine_slots":["manha","tarde","noite","chuva"],"structure_kinds":["vilarejo","estalagem","curral","ruina","torre","acampamento","fogueira","forja","caverna","lago","ponte","cabana","templo","fortaleza","tumba","ermida"],"magic_construction_types":["barreira","escada","ponte","pilar","parede_de_raizes"]}}};
var defs = {}, cache = {};
function require(n) { n = n.replace("./", ""); if (cache[n]) return cache[n].exports; var m = { exports: {} }; cache[n] = m; defs[n](m, m.exports, require); return m.exports; }
defs["statuses"] = function (module, exports, require) {
'use strict';
// Efeitos de status das reações elementais. Lógica pura; tempo em segundos (now).

function addStatus(entity, name, { until, debuff = false, ...props }) {
  entity.statuses = entity.statuses || {};
  entity.statuses[name] = { until, debuff, ...props };
  return entity.statuses[name];
}
function getStatus(entity, name, now) {
  const s = (entity.statuses || {})[name];
  return s && s.until > now ? s : null;
}
function cleanseDebuffs(entity) {
  let n = 0;
  for (const [k, s] of Object.entries(entity.statuses || {})) if (s.debuff) { delete entity.statuses[k]; n++; }
  return n;
}
const isStealthed = (e, now) => !!getStatus(e, 'stealth', now);
function breakStealth(e) { if (e.statuses && e.statuses.stealth) { delete e.statuses.stealth; return true; } return false; }
const isImmobilized = (e, now) => !!getStatus(e, 'frozen', now);
const canDodge = (e, now) => !isImmobilized(e, now) && !getStatus(e, 'mud_locked', now);
const canHitAtRange = (e, now) => !getStatus(e, 'blinded', now); // alvo cegado: ataques à distância falham
function moveSpeedMultiplier(e, now) {
  if (isImmobilized(e, now)) return 0;
  const s = getStatus(e, 'slowed', now);
  return s ? 1 - s.slowPercent : 1;
}
const armorShredMultiplier = (e, now) => { const s = getStatus(e, 'armor_shred', now); return s ? 1 - s.armorShred : 1; };
const magicDefenseMultiplier = (e, now) => {
  const s = getStatus(e, 'corrupted', now);
  return s ? 1 - s.magicDefenseReduction : 1;
};

// Avança o tempo: aplica regeneração e remove status expirados.
function tick(entity, now, dt = 1) {
  const max = (entity.stats && entity.stats.hp) || entity.hp;
  for (const [k, s] of Object.entries(entity.statuses || {})) {
    if (s.until <= now) { delete entity.statuses[k]; continue; }
    if (s.regenPercentPerSec) entity.hp = Math.min(max, entity.hp + Math.round(max * s.regenPercentPerSec * dt));
    if (s.regenFlatPerSec) entity.hp = Math.min(max, entity.hp + Math.round(s.regenFlatPerSec * dt));
    if (s.dotPerSec) entity.hp -= Math.round(s.dotPerSec * dt); // sangramento
  }
}

// Aplica os efeitos da reação. ctx: { caster, target, now, damage, allies = [], nearby = [] }
function applyReactionEffects(reaction, ctx) {
  if (!reaction) return [];
  const { caster, target, now, damage = 0, allies = [], nearby = [] } = ctx;
  const until = now + (reaction.duration_seconds || 0);
  const out = [];
  switch (reaction.effect) {
    case 'area_shock':
      // Vizinhos com posição só são atingidos dentro do raio; sem posição, comportamento antigo (todos).
      const hit = nearby.filter((o) => !(o.pos && target.pos) || Math.hypot(o.pos.x - target.pos.x, o.pos.y - target.pos.y) <= (reaction.radius_m || Infinity));
      for (const t of [target, ...hit]) addStatus(t, 'shocked', { until, debuff: true });
      out.push({ type: 'area_shock', radius_m: reaction.radius_m, targets: 1 + hit.length });
      break;
    case 'freeze':
      addStatus(target, 'frozen', { until, debuff: true, shatterAvailable: true, shatterBonus: reaction.shatter_bonus });
      out.push({ type: 'freeze', seconds: reaction.duration_seconds });
      break;
    case 'area_fire':
      out.push({ type: 'area_fire', knockback: !!reaction.knockback });
      break;
    case 'slow':
      addStatus(target, 'slowed', { until, debuff: true, slowPercent: reaction.slow_percent });
      addStatus(target, 'mud_locked', { until, debuff: true });
      out.push({ type: 'slow', slowPercent: reaction.slow_percent });
      break;
    case 'blind':
      addStatus(target, 'blinded', { until, debuff: true });
      out.push({ type: 'blind', seconds: reaction.duration_seconds });
      break;
    case 'overgrowth':
      for (const a of [caster, ...allies]) addStatus(a, 'regen', { until, regenPercentPerSec: reaction.ally_hp_regen_percent_per_sec });
      out.push({ type: 'overgrowth', allies: allies.length + 1 });
      break;
    case 'purify': {
      let removed = 0;
      for (const a of [caster, ...allies]) removed += cleanseDebuffs(a);
      out.push({ type: 'purify', removed });
      break;
    }
    case 'corrupt': {
      addStatus(target, 'corrupted', { until, debuff: true, magicDefenseReduction: reaction.magic_defense_reduction });
      const leech = Math.round(damage * (reaction.mana_leech_percent || 0));
      const cap = caster.stats && caster.stats.mana !== undefined ? caster.stats.mana : Infinity;
      caster.mana = Math.min(cap, (caster.mana || 0) + leech);
      out.push({ type: 'corrupt', manaLeeched: leech });
      break;
    }
    // Reações das escolas novas (2026-12-18). Armadura reduzida, silêncio e puxão ficam registrados como estado/efeito (ainda não aplicados no cálculo).
    case 'shatter_resonance':
      addStatus(target, 'armor_shred', { until, debuff: true, armorShred: reaction.armor_shred });
      out.push({ type: 'armor_shred', percent: reaction.armor_shred });
      break;
    case 'stellar_collapse':
      out.push({ type: 'pull' });
      break;
    case 'dimension_drain': {
      addStatus(target, 'silenced', { until, debuff: true });
      let burned = 0;
      if (target.mana !== undefined && target.stats && target.stats.mana) { burned = Math.min(target.mana, Math.round(target.stats.mana * (reaction.mana_burn_percent || 0))); target.mana -= burned; }
      out.push({ type: 'dimension_drain', manaBurned: burned });
      break;
    }
    case 'nightmare':
      addStatus(target, 'blinded', { until, debuff: true });
      out.push({ type: 'fear_or_blind', seconds: reaction.duration_seconds });
      break;
    default:
      break;
  }
  return out;
}

module.exports = { isStealthed, breakStealth, addStatus, getStatus, cleanseDebuffs, isImmobilized, canDodge, canHitAtRange, moveSpeedMultiplier, magicDefenseMultiplier, armorShredMultiplier, tick, applyReactionEffects };

};
defs["equipment"] = function (module, exports, require) {
'use strict';
// Equipamentos e relíquias no combate: requisitos, atributos, resistências, bônus e maldições.
// Personagem: { level, attributes:{strength..luck}, stats:{hp,attack,defense,magic,speed}, equipment:{slot:id},
//               deityReputation:{DEITY_X:'hostil'}, hydration, curseState, blockedSpells }

function itemOf(data, id) {
  return data.maps.items.get(id) || data.maps.relics.get(id) || null;
}

function canEquip(data, char, id) {
  const it = itemOf(data, id);
  if (!it) return { ok: false, reason: 'item_inexistente' };
  const req = it.requirements || {};
  if (req.level && (char.level || 1) < req.level) return { ok: false, reason: 'nivel_insuficiente' };
  // Ordem alfabética: o motivo reportado é determinístico (o port Lua não preserva a ordem do JSON).
  for (const [a, v] of Object.entries(req.attributes || {}).sort(([x], [y]) => (x < y ? -1 : 1))) {
    if (((char.attributes || {})[a] || 0) < v) return { ok: false, reason: `atributo_insuficiente:${a}` };
  }
  const rep = req.reputation;
  if (rep && rep.deity_id && (char.deityReputation || {})[rep.deity_id] !== rep.state) return { ok: false, reason: 'reputacao_divina' };
  if (rep && rep.faction_id && (char.factionReputation || {})[rep.faction_id] !== rep.state) return { ok: false, reason: 'reputacao_faccao' };
  return { ok: true };
}

function equip(data, char, id) {
  const chk = canEquip(data, char, id);
  if (!chk.ok) return chk;
  const it = itemOf(data, id);
  if (!it.slot) return { ok: false, reason: 'sem_slot' };
  char.equipment = char.equipment || {};
  char.equipment[it.slot] = id;
  return { ok: true, slot: it.slot };
}

const equipped = (data, char) => Object.values(char.equipment || {}).map((id) => itemOf(data, id)).filter(Boolean);
const isRelic = (it) => it && it.id.startsWith('RELIC_');
const curseOf = (it) => (isRelic(it) ? it.curse : null);

// Estatísticas de combate = base + equipamentos (+ modificadores de maldições/efeitos).
function combatStats(data, char) {
  const base = char.stats || {};
  const out = {
    hp: base.hp, mana: base.mana, attack: base.attack || 0, defense: base.defense || 0, magic: base.magic || 0, speed: base.speed || 0,
    speedMultiplier: 1, resistances: {}, manaCostReduction: 0, staminaCostMultiplier: 1,
    potionHealMultiplier: 1, blessingsBlocked: false, damageBonus: {}, attributeBonuses: {},
  };
  const mana = [];
  for (const it of equipped(data, char)) {
    const s = it.stats || {};
    out.attack += s.attack || 0; out.defense += s.defense || 0; out.magic += s.magic || 0;
    if (s.speed) out.speed += s.speed;
    if (s.speed_percent) out.speedMultiplier *= 1 + s.speed_percent;
    const sp = it.special || {};
    if (sp.speed_percent) out.speedMultiplier *= 1 + sp.speed_percent;
    for (const [e, v] of Object.entries({ ...(it.resistances || {}), ...(sp.resistances || {}) })) out.resistances[e] = (out.resistances[e] || 0) + v;
    mana.push(Math.max(s.mana_cost_reduction || 0, sp.mana_cost_reduction || 0));
    for (const [e, v] of Object.entries(sp.damage_bonus || {})) out.damageBonus[e] = (out.damageBonus[e] || 0) + v;
    for (const a of ['intelligence', 'wisdom', 'spirit']) if (s[a]) out.attributeBonuses[a] = (out.attributeBonuses[a] || 0) + s[a];
    const c = curseOf(it);
    if (c) {
      if (c.speed_percent) out.speedMultiplier *= 1 + c.speed_percent;
      if (c.swim_dodge_stamina_multiplier) out.staminaCostMultiplier *= c.swim_dodge_stamina_multiplier;
      if (c.potion_heal_percent) out.potionHealMultiplier *= 1 + c.potion_heal_percent;
      if (c.effect === 'block_light_blessings_and_potion_heal_penalty') out.blessingsBlocked = true;
    }
  }
  out.manaCostReduction = mana.reduce((a, b) => a + b, 0);
  for (const k of Object.keys(out.resistances)) out.resistances[k] = Math.min(1, out.resistances[k]);
  return out;
}

const weapon = (data, char) => itemOf(data, (char.equipment || {}).main_hand);

// Perfil do ataque com arma: elemento, multiplicadores e penalidades de maldição.
function attackProfile(data, char, target, { environment = 'open', element } = {}) {
  const w = weapon(data, char);
  let el = element || 'ELEM_PHYSICAL';
  if (!element && w) {
    const alt = (w.special || {}).alternates_elements;
    if (alt) { char.attackCount = (char.attackCount || 0) + 1; el = alt[(char.attackCount - 1) % alt.length]; }
    else if (isRelic(w) && w.elements && w.elements.length) el = w.elements[0];
    else if (w.element) el = w.element;
  }
  let damageMult = 1, ignoreDefensePercent = 0;
  const sp = (w && w.special) || {};
  if (sp.damage_bonus_vs_corrupted && target && target.statuses && target.statuses.corrupted) damageMult *= 1 + sp.damage_bonus_vs_corrupted;
  for (const [e, v] of Object.entries(sp.ignore_defense_percent || {})) {
    if (((target.elements || {}).primary || []).includes(e)) ignoreDefensePercent = Math.max(ignoreDefensePercent, v);
  }
  if (sp.damage_bonus_vs_dimensional && ((target && target.tags) || []).includes('dimensional')) damageMult *= 1 + sp.damage_bonus_vs_dimensional;
  // Bônus contra alvos com certo status ou elemento primário (aplica uma vez, ex.: Martelo de Ferroprofundo vs congelado/Terra).
  const vs = sp.damage_bonus_vs;
  if (vs && target) {
    const byStatus = (vs.statuses || []).some((s) => target.statuses && target.statuses[s]);
    const byElement = (vs.elements || []).some((e) => ((target.elements || {}).primary || []).includes(e));
    if (byStatus || byElement) damageMult *= 1 + vs.value;
  }
  const c = curseOf(w);
  if (c && c.effect === 'damage_penalty_in_caves_or_underwater') {
    if ((char.hydration ?? 1) <= c.requires_hydration_above) return { blocked: 'hidratacao_insuficiente', element: el };
    if (environment === 'cave' || environment === 'underwater') damageMult *= 1 + c.damage_percent;
  }
  return { element: el, damageMult, ignoreDefensePercent, bleedChance: sp.bleed_bonus || 0, damageType: w ? w.damage_type : undefined };
}

// Alcance (m) = alcance da classe da arma * (1 + bônus de alcance da arma, ex.: Arco de Penas +40%).
function attackRange(data, char) {
  const w = weapon(data, char);
  const cls = w && w.weapon_class;
  const base = ((data.raw.items.weapon_classes || {})[cls] || { range_m: 1.0 }).range_m;
  return base * (1 + (((w && w.special) || {}).range_bonus || 0));
}

// Bônus de dano por elemento (ex.: Anel do Rei Partido: +30% Trevas/Sangue).
const damageBonusFor = (data, char, element) => 1 + (combatStats(data, char).damageBonus[element] || 0);

// Maldições com tempo: Lâmina do Crepúsculo drena Vitalidade por hora de uso (reforja de Dorn reduz pela metade).
function tickCurses(data, char, dtSeconds) {
  char.curseState = char.curseState || { drained: 0 };
  for (const it of equipped(data, char)) {
    const c = curseOf(it);
    if (c && c.effect === 'drain_max_vitality_per_hour') {
      const rate = c.value * ((char.reforged || {})[it.id] ? 0.5 : 1);
      const loss = (dtSeconds / 3600) * rate;
      char.curseState.drained += loss;
      char.attributes.vitality = Math.max(0, (char.attributes.vitality || 0) - loss);
    }
  }
}

// Coroa das Mil Vozes: ao morrer, bloqueia 1 magia aleatória por 1 hora.
function onDeath(data, char, now, rng = Math.random) {
  for (const it of equipped(data, char)) {
    const c = curseOf(it);
    if (c && c.effect === 'block_random_spell_on_death') {
      const spells = [...data.maps.spells.keys()];
      const pick = spells[Math.floor(rng() * spells.length)];
      char.blockedSpells = char.blockedSpells || {};
      char.blockedSpells[pick] = now + c.duration_seconds;
      return pick;
    }
  }
  return null;
}

module.exports = { attackRange, itemOf, canEquip, equip, combatStats, attackProfile, damageBonusFor, tickCurses, onDeath };

};
defs["position"] = function (module, exports, require) {
'use strict';
// Posição 2D (metros). Entidade: { pos: { x, y }, facing?: { x, y } }. Sem `facing`, a entidade encara quem se aproxima.
// Provisórios (docs/STATUS.md): atrás do alvo = 1.5 m; piscar (Fenda Dimensional) = até 10 m, recuo padrão 5 m.
const BEHIND_DISTANCE = 1.5;
const BLINK_MAX = 10;
const BLINK_DEFAULT_RETREAT = 5;

const has = (e) => !!(e && e.pos && Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inRadius = (center, e, r) => has(e) && dist(center, e.pos) <= r;

function unit(v, fallback) {
  const len = Math.hypot(v.x, v.y);
  return len === 0 ? fallback : { x: v.x / len, y: v.y / len };
}

// Ponto atrás de `target` (oposto ao lado que ele encara), a `d` metros.
function behindOf(target, from, d = BEHIND_DISTANCE) {
  const face = target.facing && (target.facing.x || target.facing.y)
    ? unit(target.facing, { x: 1, y: 0 })
    : unit({ x: from.x - target.pos.x, y: from.y - target.pos.y }, { x: 1, y: 0 });
  return { x: target.pos.x - face.x * d, y: target.pos.y - face.y * d };
}

function teleportBehind(caster, target, d = BEHIND_DISTANCE) {
  if (!has(caster) || !has(target)) return { ok: false, reason: 'sem_posicao' };
  const from = { ...caster.pos };
  caster.pos = behindOf(target, caster.pos, d);
  return { ok: true, from, to: { ...caster.pos } };
}

// Teletransporte curto: vai até `dest`, limitado a `max` metros de distância do ponto de partida.
function blink(entity, dest, max = BLINK_MAX) {
  if (!has(entity)) return { ok: false, reason: 'sem_posicao' };
  const from = { ...entity.pos };
  const d = dist(from, dest);
  const k = d > max ? max / d : 1;
  entity.pos = { x: from.x + (dest.x - from.x) * k, y: from.y + (dest.y - from.y) * k };
  return { ok: true, from, to: { ...entity.pos }, clamped: d > max };
}

// Destino padrão sem ponto escolhido: recua em linha reta, afastando-se do alvo.
function retreatPoint(entity, away, d = BLINK_DEFAULT_RETREAT) {
  const dir = unit({ x: entity.pos.x - away.x, y: entity.pos.y - away.y }, { x: -1, y: 0 });
  return { x: entity.pos.x + dir.x * d, y: entity.pos.y + dir.y * d };
}

module.exports = { BEHIND_DISTANCE, BLINK_MAX, BLINK_DEFAULT_RETREAT, has, dist, inRadius, behindOf, teleportBehind, blink, retreatPoint };

};
defs["summons"] = function (module, exports, require) {
'use strict';
// Invocações (Convocar Sombra, Legião do Abismo). owner.summons = [{ id, spellId, name, hp, maxHp, attack, element,
// attackInterval, expiresAt, nextActionAt, createdAt, source }]. Provisórios (docs/STATUS.md): atributos e intervalo de ataque.
const DEFAULTS = { attackInterval: 2, statPercent: 0.4, hpPercentOfCaster: 0.25, attackPercentOfMagic: 0.5, maxActive: 1, count: 1 };

const active = (owner, now) => (owner.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);

// Registra a criatura derrotada (o web chama ao matar o monstro). Guarda as últimas 5.
function recordDefeat(owner, monsterId) {
  owner.defeated = [...(owner.defeated || []), monsterId].slice(-5);
}
const lastDefeated = (data, owner) => {
  const id = (owner.defeated || []).slice(-1)[0];
  return id ? data.maps.monsters.get(id) || null : null;
};
const canSummon = (data, owner, effect) => effect.source !== 'defeated_creature' || !!lastDefeated(data, owner);

// Cria as invocações do efeito `summon` e dispensa as mais antigas se passar de max_active.
function summon(data, caster, spell, effect, now, magic) {
  const duration = effect.duration || 30;
  const count = effect.count || DEFAULTS.count;
  const interval = effect.attack_interval || DEFAULTS.attackInterval;
  const created = [];
  caster.summons = (caster.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);
  for (let i = 0; i < count; i++) {
    let name, hp, attack, element;
    if (effect.source === 'defeated_creature') {
      const m = lastDefeated(data, caster);
      const pct = effect.stat_percent || DEFAULTS.statPercent;
      name = `Sombra de ${m.name}`;
      hp = Math.max(1, Math.round(m.stats.hp * pct));
      attack = Math.max(1, Math.round(Math.max(m.stats.attack || 0, m.stats.magic || 0) * pct));
      element = (m.elements && m.elements.primary && m.elements.primary[0]) || 'ELEM_PHYSICAL';
    } else {
      name = 'Sombra do Abismo';
      hp = Math.max(1, Math.round(caster.stats.hp * (effect.hp_percent_of_caster || DEFAULTS.hpPercentOfCaster)));
      attack = Math.max(1, Math.round(magic * (effect.attack_percent_of_magic || DEFAULTS.attackPercentOfMagic)));
      element = effect.element || spell.school;
    }
    caster.summonSeq = (caster.summonSeq || 0) + 1;
    const s = { id: `${spell.id}#${caster.summonSeq}`, spellId: spell.id, name, hp, maxHp: hp, attack, element, attackInterval: interval, expiresAt: now + duration, nextActionAt: now + interval, createdAt: caster.summonSeq, source: effect.source };
    caster.summons.push(s);
    created.push(s.id);
  }
  const max = effect.max_active || DEFAULTS.maxActive;
  let dismissed = 0;
  while (caster.summons.filter((s) => s.spellId === spell.id).length > max) {
    const i = caster.summons.findIndex((s) => s.spellId === spell.id);
    caster.summons.splice(i, 1); dismissed++;
  }
  return { created, dismissed, active: caster.summons.filter((s) => s.spellId === spell.id).length };
}

// Cada invocação ativa ataca o alvo a cada `attackInterval` s (nos instantes agendados, mesmo que `now` salte).
function tickSummons(data, owner, target, now) {
  const C = require('./combat'); const Eq = require('./equipment');
  const log = [];
  for (const s of (owner.summons || []).filter((x) => x.hp > 0)) {
    while (target.hp > 0 && s.nextActionAt <= now && s.nextActionAt < s.expiresAt) {
      const mult = C.elementMultiplier(s.element, target, data.raw.elements.multiplier_scale, data);
      const defense = target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense;
      const r = C.computeDamage(data, { base: s.attack, elemMult: mult, defense, rng: owner.rng });
      target.hp -= r.damage;
      log.push({ summon: s.id, damage: r.damage, isCrit: r.isCrit, at: s.nextActionAt });
      s.nextActionAt += s.attackInterval;
    }
  }
  owner.summons = (owner.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);
  return log;
}

function hitSummon(owner, id, damage) {
  const s = (owner.summons || []).find((x) => x.id === id);
  if (!s) return { ok: false, reason: 'invocacao_inexistente' };
  s.hp = Math.max(0, s.hp - damage);
  if (s.hp === 0) owner.summons = owner.summons.filter((x) => x !== s);
  return { ok: true, hp: s.hp, dead: s.hp === 0 };
}

// Quem o monstro ataca: o dono ou uma de suas invocações ativas (uniforme). Devolve { kind, id }.
function pickMonsterTarget(owner, now, rng = Math.random) {
  const list = [{ kind: 'owner', id: null }, ...active(owner, now).map((s) => ({ kind: 'summon', id: s.id }))];
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

module.exports = { DEFAULTS, active, recordDefeat, lastDefeated, canSummon, summon, tickSummons, hitSummon, pickMonsterTarget };

};
defs["combat"] = function (module, exports, require) {
'use strict';
const St = require('./statuses');
const Eq = require('./equipment');
const Pos = require('./position');
const Sm = require('./summons');
// Protótipo de combate: lógica pura (sem I/O), alimentada pelo banco em data/.
// Constantes marcadas como PROVISÓRIAS não constam no Compêndio Mestre v1.0.

// Valores definitivos vêm de data/elements.json (reactions, combat, reaction_window_seconds).
// Fórmula: bruto = base * maestria * elemento * reação * (crit ? 1.5 : 1)
//          final = elemento == 0 ? 0 : max(1, round(bruto - defesa * 0.5))
const DEFAULTS = { reactionWindowSeconds: 5, critChance: 0.10, critMultiplier: 1.5, defenseFactor: 0.5, minDamage: 1 };
function cfg(data) {
  const e = data.raw.elements, c = e.combat || {};
  return {
    reactionWindowSeconds: e.reaction_window_seconds || DEFAULTS.reactionWindowSeconds,
    critChance: c.crit_chance ?? DEFAULTS.critChance,
    critMultiplier: c.crit_multiplier ?? DEFAULTS.critMultiplier,
    defenseFactor: c.defense_factor ?? DEFAULTS.defenseFactor,
    minDamage: c.min_damage ?? DEFAULTS.minDamage,
  };
}

// Multiplicador de um elemento atacante contra um alvo (monstro).
// Usa as listas do alvo (immune_to > weak/resist); se não citado, 1.0.
function elementMultiplier(attackElement, target, scale = { weak: 1.5, neutral: 1.0, resist: 0.5, immune: 0.0 }, data) {
  const m = baseElementMultiplier(attackElement, target, scale);
  const res = data && target.equipment ? Eq.combatStats(data, target).resistances : target.resistances || {};
  return m * (1 - Math.min(1, res[attackElement] || 0)); // resistência de equipamento (ex.: Manto do Boitatá)
}

function baseElementMultiplier(attackElement, target, scale) {
  const zones = target.weak_zones;
  if (zones && zones.exposed_nature && zones.exposed_nature[attackElement] !== undefined) {
    // Ex.: Colosso de Ysmara. Carapaça de Terra: média até quebrar; depois, Natureza exposta (1.5x).
    const exposed = zones.exposed_nature[attackElement];
    const shell = (zones.earth_carapace || {})[attackElement] ?? scale.neutral;
    return target.state && target.state.carapaceBroken ? exposed : (exposed + shell) / 2;
  }
  const e = target.elements || {};
  if ((e.immune_to || []).includes(attackElement)) return scale.immune;
  const weak = (e.weak_to || []).includes(attackElement);
  const resist = (e.resistant_to || []).includes(attackElement);
  if (weak && resist) return scale.neutral;
  if (weak) return scale.weak;
  if (resist) return scale.resist;
  return scale.neutral;
}

// Multiplicador puro elemento vs elemento (tabela de elements.json).
function matrixMultiplier(elementsData, attackElement, defendElement) {
  const row = (elementsData.matrix || {})[attackElement] || {};
  return row[defendElement] !== undefined ? row[defendElement] : elementsData.multiplier_scale.neutral;
}

function masteryGrade(data, grade) {
  const g = data.raw.spells.mastery_grades.find((x) => x.grade === grade);
  if (!g) throw new Error(`Grau de maestria inválido: ${grade}`);
  return g;
}

// Custo final conforme o grau de domínio do conjurador na escola da magia.
function spellCost(data, spell, masteryLevel = 1) {
  const g = masteryGrade(data, masteryLevel);
  if (spell.cost_type === 'hp_percent') return { type: 'hp_percent', amount: spell.cost };
  return { type: 'mana', amount: Math.ceil(spell.cost * (1 - g.mana_cost_reduction)) };
}

function spellCooldown(data, spell, masteryLevel = 1) {
  return spell.cooldown_seconds * (1 - masteryGrade(data, masteryLevel).cooldown_reduction);
}

// Detecta reação entre o elemento recebido e auras ativas no alvo (janela de 5s).
function findReaction(data, target, element, now) {
  const window = cfg(data).reactionWindowSeconds;
  const auras = target.auras || {};
  for (const reaction of data.raw.elements.reactions) {
    const [a, b] = reaction.elements;
    const other = element === a ? b : element === b ? a : null;
    if (other && auras[other] !== undefined && now - auras[other] <= window) {
      return { reaction, consumed: other };
    }
  }
  return null;
}

// Aplica o elemento ao alvo: dispara reação (consumindo a aura) ou registra a aura.
function applyElement(data, target, element, now) {
  target.auras = target.auras || {};
  const hit = findReaction(data, target, element, now);
  if (hit) {
    delete target.auras[hit.consumed];
    return hit.reaction;
  }
  target.auras[element] = now;
  return null;
}

// Fórmula oficial. rng() em [0,1) é injetável para testes determinísticos.
function computeDamage(data, { base, masteryMult = 1, elemMult = 1, reactionMult = 1, defense = 0, rng = Math.random, forceCrit }) {
  const c = cfg(data);
  if (elemMult === 0) return { damage: 0, isCrit: false };
  const isCrit = forceCrit !== undefined ? forceCrit : (rng || Math.random)() < c.critChance;
  const raw = base * masteryMult * elemMult * reactionMult * (isCrit ? c.critMultiplier : 1);
  return { damage: Math.max(c.minDamage, Math.round(raw - defense * c.defenseFactor)), isCrit };
}

// Multiplicador da reação, com bônus por família do alvo (Purificação Divina vs undead/demon).
function reactionMultiplier(reaction, target) {
  if (!reaction) return 1;
  let m = reaction.damage_multiplier;
  const b = reaction.bonus_vs_tags;
  if (b && (target.tags || []).some((t) => b.tags.includes(t))) m *= b.damage_multiplier;
  return m;
}

// Congelamento Profundo: +50% no 1º golpe contundente/Terra contra alvo congelado.
function takeShatter(target, now) {
  const f = St.getStatus(target, 'frozen', now);
  if (f && f.shatterAvailable) { f.shatterAvailable = false; return 1 + f.shatterBonus; }
  return 1;
}

// Ataque físico/de arma: base = attack do atacante; element padrão = físico.
function physicalAttack(data, attacker, target, { element: elementArg, now = 0, rng, damageType, allies = [], nearby = [], ranged = false, environment = 'open', distance } = {}) {
  const elementGiven = elementArg !== undefined;
  let element = elementArg || 'ELEM_PHYSICAL';
  if (ranged && !St.canHitAtRange(attacker, now)) return { damage: 0, isCrit: false, missed: true, reason: 'cegado', reaction: null, effects: [] };
  if (ranged && !St.canHitAtRange(target, now)) return { damage: 0, isCrit: false, missed: true, reason: 'alvo_cego', reaction: null, effects: [] };
  if (distance !== undefined && attacker.equipment && distance > Eq.attackRange(data, attacker)) return { damage: 0, isCrit: false, outOfRange: true, reaction: null, effects: [] };
  const prof = attacker.equipment ? Eq.attackProfile(data, attacker, target, { environment, element: elementGiven ? element : undefined }) : { element, damageMult: 1, ignoreDefensePercent: 0 };
  if (prof.blocked) return { damage: 0, isCrit: false, blocked: prof.blocked, reaction: null, effects: [] };
  element = prof.element;
  const att = attacker.equipment ? Eq.combatStats(data, attacker) : attacker.stats;
  const tdef = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * (1 - prof.ignoreDefensePercent) * St.armorShredMultiplier(target, now);
  const mult = elementMultiplier(element, target, data.raw.elements.multiplier_scale, data);
  const reaction = element === 'ELEM_PHYSICAL' ? null : applyElement(data, target, element, now);
  // `damageType` explícito (opção do golpe) substitui o damage_type da arma, tanto para estilhaçar quanto para fraqueza/resistência.
  const dtype = damageType || prof.damageType;
  const shatter = dtype === 'blunt' || element === 'ELEM_EARTH' ? takeShatter(target, now) : 1;
  const sc = data.raw.elements.multiplier_scale;
  const typeMult = dtype && (target.weak_to_damage_types || []).includes(dtype) ? sc.weak : dtype && (target.resistant_to_damage_types || []).includes(dtype) ? sc.resist : 1;
  const r = computeDamage(data, { base: att.attack, elemMult: mult, reactionMult: reactionMultiplier(reaction, target) * shatter * typeMult * prof.damageMult * (attacker.equipment ? Eq.damageBonusFor(data, attacker, element) : 1), defense: tdef, rng: rng || attacker.rng });
  target.hp -= r.damage;
  const effects = St.applyReactionEffects(reaction, { caster: attacker, target, now, damage: r.damage, allies, nearby });
  const propagated = propagateReaction(data, reaction, target, nearby, { caster: attacker, now, damage: r.damage });
  let bleeding = false;
  if (prof.bleedChance > 0 && r.damage > 0 && (rng || attacker.rng || Math.random)() < prof.bleedChance) {
    const b = data.raw.elements.combat.bleed;
    St.addStatus(target, 'bleeding', { until: now + b.duration_seconds, debuff: true, dotPerSec: Math.max(1, Math.round(r.damage * b.dps_percent_of_hit)) });
    bleeding = true;
  }
  if (r.damage > 0) St.breakStealth(attacker);
  return { ...r, elementMultiplier: mult, reaction, effects, bleeding, propagated };
}

// Cura: (magic + base_power) * maestria, sobre conjurador e aliados, limitada ao HP máximo.
// Se a magia também purifica maldições (cleanse), remove status marcados como curse.
function castHeal(data, caster, spell, g, allies, cost, cs) {
  const amount = Math.round((cs.magic + spell.base_power) * g.damage_multiplier);
  const healed = [];
  for (const a of [caster, ...allies]) {
    const max = a.stats.hp;
    const before = a.hp;
    a.hp = Math.min(max, a.hp + amount);
    if ((spell.effects || []).some((e) => e.type === 'cleanse' && e.target === 'curse')) {
      for (const [k, s] of Object.entries(a.statuses || {})) if (s.curse) delete a.statuses[k];
    }
    if ((spell.effects || []).some((e) => e.type === 'cleanse' && e.target === 'poison')) {
      for (const [k, s] of Object.entries(a.statuses || {})) if (s.poison || k === 'poison') delete a.statuses[k];
    }
    healed.push({ target: a, amount: a.hp - before });
  }
  return { ok: true, cost, damage: 0, healed, effects: [], reaction: null, cooldownUntil: caster.cooldowns[spell.id] };
}

// Conjura uma magia. caster: { stats:{magic,hp}, hp, mana, mastery:{ELEM_X:grau}, cooldowns:{} }
function castSpell(data, caster, spell, target, now = 0, { allies = [], nearby = [], ...opts } = {}) {
  const level = (caster.mastery && caster.mastery[spell.school]) || 1;
  if (level < spell.grade) return { ok: false, reason: 'dominio_insuficiente' };
  if ((caster.cooldowns || {})[spell.id] > now) return { ok: false, reason: 'em_recarga' };
  if ((caster.blockedSpells || {})[spell.id] > now) return { ok: false, reason: 'magia_bloqueada' };
  const cs = caster.equipment ? Eq.combatStats(data, caster) : caster.stats;
  if (caster.equipment && cs.blessingsBlocked && spell.school === 'ELEM_LIGHT' && (spell.effects || []).some((e) => e.type === 'heal_allies' || e.type === 'cleanse')) return { ok: false, reason: 'bencao_bloqueada' };
  const summonEff = (spell.effects || []).find((e) => e.type === 'summon');
  if (summonEff && !Sm.canSummon(data, caster, summonEff)) return { ok: false, reason: 'sem_criatura_derrotada' };
  const cost = spellCost(data, spell, level);
  if (cost.type === 'mana' && cs.manaCostReduction) cost.amount = Math.ceil(Math.round(cost.amount * (1 - cs.manaCostReduction) * 1e6) / 1e6);
  if (cost.type === 'mana') {
    if (caster.mana < cost.amount) return { ok: false, reason: 'mana_insuficiente' };
  } else if (caster.hp <= Math.ceil(caster.stats.hp * cost.amount)) {
    return { ok: false, reason: 'hp_insuficiente' };
  }
  if (cost.type === 'mana') caster.mana -= cost.amount;
  else caster.hp -= Math.ceil(caster.stats.hp * cost.amount);
  caster.cooldowns = caster.cooldowns || {};
  caster.cooldowns[spell.id] = now + spellCooldown(data, spell, level);

  const g = masteryGrade(data, level);
  if ((spell.effects || []).some((e) => e.type === 'heal_allies')) return castHeal(data, caster, spell, g, allies, cost, cs);
  const mult = elementMultiplier(spell.school, target, data.raw.elements.multiplier_scale, data);
  const dealsDamage = spell.base_power !== undefined
    ? spell.base_power > 0 && !(spell.effects || []).some((e) => e.type === 'heal_allies')
    : (spell.effects || []).some((e) => e.type.startsWith('damage') || e.type === 'dot' || e.type === 'chain');
  // Bônus da própria magia, conferidos ANTES de aplicar o elemento (que pode consumir a aura): contra alvo com aura (ex.: molhado) e contra tags (undead/demon).
  let spellBonus = 1;
  const win = cfg(data).reactionWindowSeconds;
  for (const e of spell.effects || []) {
    if (e.bonus_vs_aura && e.bonus_value && (target.auras || {})[e.bonus_vs_aura] !== undefined && now - target.auras[e.bonus_vs_aura] <= win) spellBonus *= 1 + e.bonus_value;
    if (e.type === 'bonus_vs_tags' && (target.tags || []).some((t) => (e.tags || []).includes(t))) spellBonus *= 1 + e.value;
  }
  const reaction = applyElement(data, target, spell.school, now);
  let damage = 0, isCrit = false;
  const hpBefore = target.hp;
  if (dealsDamage) {
    const shatter = spell.school === 'ELEM_EARTH' ? takeShatter(target, now) : 1;
    const defense = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * St.magicDefenseMultiplier(target, now) * St.armorShredMultiplier(target, now);
    ({ damage, isCrit } = computeDamage(data, { base: cs.magic + (spell.base_power || 0), masteryMult: g.damage_multiplier, elemMult: mult, reactionMult: reactionMultiplier(reaction, target) * shatter * spellBonus * (caster.equipment ? Eq.damageBonusFor(data, caster, spell.school) : 1), defense, rng: caster.rng }));
    target.hp -= damage;
  }
  // Dano efetivo = limitado ao HP restante do alvo (não cura sobre excesso de dano).
  const dealt = Math.min(damage, Math.max(0, hpBefore));
  // Dano contínuo (`dot` com duração): fração do golpe por segundo, no mesmo molde do sangramento.
  const dotEff = (spell.effects || []).find((e) => e.type === 'dot' && e.duration && e.dps_percent_of_hit);
  if (dotEff && damage > 0) St.addStatus(target, `dot_${dotEff.damage_type || 'generic'}`, { until: now + dotEff.duration, debuff: true, dotPerSec: Math.max(1, Math.round(damage * dotEff.dps_percent_of_hit)) });
  // Roubo de vida: recupera parte do dano efetivo, limitado ao HP máximo.
  let lifesteal;
  const ls = (spell.effects || []).find((e) => e.type === 'lifesteal');
  if (ls && damage > 0) { const before = caster.hp; caster.hp = Math.min(caster.stats.hp, caster.hp + Math.round(dealt * ls.value)); lifesteal = caster.hp - before; }
  // Dano em área: inimigos próximos com posição dentro do raio em torno do alvo (só multiplicador elemental, sem reações).
  const aoe = [];
  const aoeEff = (spell.effects || []).find((e) => e.type === 'damage_aoe' && e.radius);
  if (aoeEff && dealsDamage && Pos.has(target)) {
    for (const o of nearby) {
      if (o === target || !o.stats || o.hp <= 0 || !Pos.inRadius(target.pos, o, aoeEff.radius)) continue;
      const om = elementMultiplier(spell.school, o, data.raw.elements.multiplier_scale, data);
      const od = computeDamage(data, { base: cs.magic + (spell.base_power || 0), masteryMult: g.damage_multiplier, elemMult: om, defense: o.equipment ? Eq.combatStats(data, o).defense : o.stats.defense, rng: caster.rng });
      o.hp -= od.damage; aoe.push({ target: o.id, damage: od.damage });
    }
  }
  // Posição: teletransportes e invocações.
  let teleport, summoned;
  for (const e of spell.effects || []) {
    if (e.type === 'teleport' && e.position === 'behind_target') teleport = Pos.teleportBehind(caster, target, e.behind_distance);
    if (e.type === 'teleport_or_range_boost') {
      const dest = opts.destination || (Pos.has(caster) && Pos.has(target) ? Pos.retreatPoint(caster, target.pos, e.default_retreat) : null);
      teleport = dest ? Pos.blink(caster, dest, e.max_distance) : { ok: false, reason: 'sem_posicao' };
    }
    if (e.type === 'status' && e.status === 'stealth') St.addStatus(caster, 'stealth', { until: now + (e.duration || 3) });
    if (e.type === 'summon') summoned = Sm.summon(data, caster, spell, e, now, cs.magic);
  }
  if (damage > 0 || aoe.length) St.breakStealth(caster);
  const effects = St.applyReactionEffects(reaction, { caster, target, now, damage, allies, nearby });
  const propagated = propagateReaction(data, reaction, target, nearby, { caster, now, damage });
  return { ok: true, propagated, cost, damage, isCrit, elementMultiplier: mult, reaction, effects, lifesteal, aoe, teleport, summoned, cooldownUntil: caster.cooldowns[spell.id] };
}

// Propagação de reação de área: vizinhos com posição dentro de radius_m recebem parte do dano, o efeito da reação,
// a aura de Fogo (Tempestade de Chamas) e, no Colapso Estelar, puxão em direção ao centro. Sem `pos`, nada muda.
function propagateReaction(data, reaction, origin, entities, { caster, now = 0, damage = 0 } = {}) {
  const out = [];
  if (!reaction || !origin || !origin.pos) return out;
  const sp = (data.raw.elements.combat || {}).reaction_spread || {};
  const radius = reaction.radius_m || 0;
  if (!(radius > 0)) return out;
  const ratio = sp.damage_ratio ?? 0.5, pullDist = sp.pull_distance_m ?? 2;
  for (const e of entities) {
    if (e === origin || !e.pos || !e.stats || e.hp <= 0) continue;
    const d = Math.hypot(e.pos.x - origin.pos.x, e.pos.y - origin.pos.y);
    if (d > radius) continue;
    const dmg = damage > 0 ? Math.max(1, Math.round(damage * ratio)) : 0;
    e.hp -= dmg;
    let fx = [];
    if (reaction.effect !== 'area_shock') fx = St.applyReactionEffects(reaction, { caster, target: e, now, damage: dmg, allies: [], nearby: [] });
    if (reaction.effect === 'area_fire') { e.auras = e.auras || {}; e.auras.ELEM_FIRE = now; }
    let pulled = 0;
    if (reaction.effect === 'stellar_collapse' && d > 0) { pulled = Math.min(pullDist, d); const k = pulled / d; e.pos = { x: e.pos.x + (origin.pos.x - e.pos.x) * k, y: e.pos.y + (origin.pos.y - e.pos.y) * k }; }
    out.push({ target: e.id, damage: dmg, pulled, effects: fx.map((x) => x.type) });
  }
  return out;
}

// Cria a instância de combate de um monstro a partir do banco.
function spawnMonster(data, monsterId) {
  const m = data.maps.monsters.get(monsterId);
  if (!m) throw new Error(`Monstro inexistente: ${monsterId}`);
  return { ...m, hp: m.stats.hp, auras: {}, state: { carapaceBroken: false } };
}

module.exports = { equipment: Eq, reactionMultiplier, statuses: St, cfg, computeDamage, physicalAttack, elementMultiplier, matrixMultiplier, spellCost, spellCooldown, findReaction, applyElement, castSpell, spawnMonster, propagateReaction };

};
defs["crafting"] = function (module, exports, require) {
'use strict';
// Inventário, receitas (incl. reforja de relíquia do Dorn) e consumíveis.
// Personagem: { inventory:{itemId:qty}, copper, factionReputation:{FACTION_X:'respeitado'}, equipment, reforged, hp, mana, stats, satiety }
const St = require('./statuses');
const Eq = require('./equipment');

const qty = (char, id) => (char.inventory || {})[id] || 0;
function add(char, id, n) { char.inventory = char.inventory || {}; char.inventory[id] = qty(char, id) + n; }
function take(char, id, n) { char.inventory[id] -= n; if (char.inventory[id] <= 0) delete char.inventory[id]; }
const ownsRelic = (char, id) => qty(char, id) > 0 || Object.values(char.equipment || {}).includes(id);

function repIndex(data, level) { return data.raw.factions.reputation_scale.indexOf(level); }

// Reputação mínima exigida por uma receita (benefício da facção que referencia a receita).
function requiredReputation(data, recipe) {
  if (!recipe.faction_id) return null;
  const f = data.maps.factions.get(recipe.faction_id);
  const b = ((f && f.benefits) || []).find((x) => x.recipe_id === recipe.id);
  return b ? b.min_reputation : null;
}

function canCraft(data, char, recipeId) {
  const r = data.maps.recipes.get(recipeId);
  if (!r) return { ok: false, reason: 'receita_inexistente' };
  const need = requiredReputation(data, r);
  if (need && repIndex(data, (char.factionReputation || {})[r.faction_id]) < repIndex(data, need)) return { ok: false, reason: 'reputacao_insuficiente' };
  if (r.output.relic_id && (char.reforged || {})[r.output.relic_id]) return { ok: false, reason: 'ja_reforjada' };
  if ((char.copper || 0) < (r.fee_copper || 0)) return { ok: false, reason: 'cobre_insuficiente' };
  for (const g of r.ingredients) {
    if (g.item_id.startsWith('RELIC_')) { if (!ownsRelic(char, g.item_id)) return { ok: false, reason: `falta:${g.item_id}` }; }
    else if (qty(char, g.item_id) < g.qty) return { ok: false, reason: `falta:${g.item_id}` };
  }
  return { ok: true };
}

function craft(data, char, recipeId) {
  const chk = canCraft(data, char, recipeId);
  if (!chk.ok) return chk;
  const r = data.maps.recipes.get(recipeId);
  char.copper = (char.copper || 0) - (r.fee_copper || 0);
  for (const g of r.ingredients) if (!g.item_id.startsWith('RELIC_')) take(char, g.item_id, g.qty);
  if (r.output.relic_id) {
    char.reforged = char.reforged || {};
    char.reforged[r.output.relic_id] = true; // reduz a maldição da relíquia pela metade (Eq.tickCurses)
    return { ok: true, reforged: r.output.relic_id };
  }
  add(char, r.output.item_id, r.output.qty);
  return { ok: true, produced: { item_id: r.output.item_id, qty: r.output.qty } };
}

// Consome 1 unidade de poção/comida e aplica o efeito.
function useItem(data, char, itemId, now = 0) {
  const it = data.maps.items.get(itemId);
  if (!it || !it.effect) return { ok: false, reason: 'sem_efeito' };
  if (qty(char, itemId) < 1) return { ok: false, reason: 'sem_item' };
  const e = it.effect;
  const cs = char.equipment ? Eq.combatStats(data, char) : { potionHealMultiplier: 1 };
  const out = {};
  if (e.restore_hp) {
    const amount = Math.round(e.restore_hp * (it.type === 'potion' ? cs.potionHealMultiplier : 1));
    const before = char.hp; char.hp = Math.min(char.stats.hp, char.hp + amount); out.healed = char.hp - before;
  }
  if (e.restore_mana) { const b = char.mana; char.mana = Math.min(char.stats.mana, char.mana + e.restore_mana); out.mana = char.mana - b; }
  if (e.hunger_restore_percent) char.satiety = Math.min(1, (char.satiety || 0) + e.hunger_restore_percent);
  if (e.thirst_restore_percent) char.hydration = Math.min(1, (char.hydration ?? 1) + e.thirst_restore_percent);
  if (e.hp_regen_per_sec) St.addStatus(char, 'food_regen', { until: now + 600, regenFlatPerSec: e.hp_regen_per_sec });
  if (e.night_vision_seconds) St.addStatus(char, 'night_vision', { until: now + e.night_vision_seconds });
  if (e.cure && char.statuses) delete char.statuses[e.cure];
  take(char, itemId, 1);
  return { ok: true, ...out };
}

module.exports = { add, qty, canCraft, craft, useItem, requiredReputation };

};
defs["progression"] = function (module, exports, require) {
'use strict';
// Progressão: níveis 1 a 10000 em 12 faixas e 10 atributos primários (nível máximo 10000 definido pelo usuário em 2026-12-18).
// Provisórios (docs/STATUS.md): XP para o próximo nível = 100 x nível; 3 pontos de atributo por nível; atributo inicial 5 (aprovado pelo usuário, 2026-12-18).
const MAX_LEVEL = 10000;
const POINTS_PER_LEVEL = 3;
const BASE_ATTRIBUTE = 5;
const ATTRIBUTES = ['strength', 'vitality', 'resistance', 'agility', 'dexterity', 'intelligence', 'wisdom', 'perception', 'spirit', 'luck'];
const TIERS = [
  { id: 'iniciante', name: 'Iniciante', min: 1, max: 10 },
  { id: 'aprendiz', name: 'Aprendiz', min: 11, max: 20 },
  { id: 'experiente', name: 'Experiente', min: 21, max: 35 },
  { id: 'veterano', name: 'Veterano', min: 36, max: 50 },
  { id: 'especialista', name: 'Especialista', min: 51, max: 65 },
  { id: 'mestre', name: 'Mestre', min: 66, max: 80 },
  { id: 'lendario', name: 'Lendário', min: 81, max: 95 },
  { id: 'mitico', name: 'Mítico', min: 96, max: 100 },
  { id: 'ascendente', name: 'Ascendente', min: 101, max: 500 }, // faixas acima de 100: nomes provisórios
  { id: 'celestial', name: 'Celestial', min: 501, max: 2000 },
  { id: 'primordial', name: 'Primordial', min: 2001, max: 5000 },
  { id: 'arquimago', name: 'Arquimago', min: 5001, max: 10000 },
];

// XP dado por um monstro (provisório; reduzido a pedido do usuário): nível do monstro x multiplicador de raridade,
// -10% por nível do herói acima de (nível do monstro + 5) (mínimo 5%), +10% por nível do monstro acima do herói (máx. 150%).
const RARITY_XP = { comum: 1, incomum: 1.5, raro: 2.5, elite: 4, raro_alfa: 5, elite_chefe: 8, chefe_mundial: 15, chefe_final: 25 };
function monsterXp(monsterLevel, rarity, heroLevel) {
  const base = monsterLevel * (RARITY_XP[rarity] ?? 1);
  const diff = heroLevel - monsterLevel;
  let factor = 1;
  if (diff < 0) factor = Math.min(1.5, 1 - 0.1 * diff);
  else if (diff > 5) factor = Math.max(0.05, 1 - 0.1 * (diff - 5));
  return Math.max(1, Math.round(base * factor));
}

function createProgression() {
  return { level: 1, xp: 0, attributePoints: 0, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, BASE_ATTRIBUTE])) };
}

function getLevelTier(level) {
  if (!Number.isInteger(level)) return null;
  return TIERS.find((t) => level >= t.min && level <= t.max) || null;
}

const xpForNextLevel = (level) => (level >= MAX_LEVEL ? null : 100 * level);

// Soma XP, sobe quantos níveis couberem e dá pontos de atributo. No nível máximo o XP não acumula.
function addXp(character, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'quantidade_invalida' };
  const startLevel = character.level;
  if (character.level >= MAX_LEVEL) return { ok: true, levelsGained: 0, level: character.level, capped: true };
  character.xp += amount;
  while (character.level < MAX_LEVEL && character.xp >= xpForNextLevel(character.level)) {
    character.xp -= xpForNextLevel(character.level);
    character.level += 1;
    character.attributePoints += POINTS_PER_LEVEL;
  }
  const capped = character.level >= MAX_LEVEL;
  if (capped) character.xp = 0;
  return { ok: true, levelsGained: character.level - startLevel, level: character.level, capped };
}

function allocateAttributePoint(character, attrName, amount = 1) {
  if (!ATTRIBUTES.includes(attrName)) return { ok: false, reason: 'atributo_invalido' };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (character.attributePoints < amount) return { ok: false, reason: 'pontos_insuficientes' };
  character.attributePoints -= amount;
  character.attributes[attrName] += amount;
  return { ok: true, attribute: attrName, value: character.attributes[attrName], pointsLeft: character.attributePoints };
}

module.exports = {
  MAX_LEVEL, POINTS_PER_LEVEL, BASE_ATTRIBUTE, ATTRIBUTES, TIERS, RARITY_XP, monsterXp,
  createProgression, getLevelTier, xpForNextLevel, addXp, allocateAttributePoint,
};

};
defs["survival"] = function (module, exports, require) {
'use strict';
// Sobrevivência. Barras 0..100: stamina, hunger (saciedade: 100 = cheio; comer aumenta), thirst (idem),
// temperature (50 = confortável, <50 frio, >50 calor) e oxygen. hp e mana são absolutos, com maxHp e maxMana.
// Todas as taxas abaixo são PROVISÓRIAS (docs/STATUS.md).
const RATES = {
  hungerPerSec: 0.02, thirstPerSec: 0.03, effortExtra: 1,       // efeito do esforço: taxa x (1 + effort x effortExtra)
  tempShiftPerSec: 0.2, tempTarget: { temperate: 50, cold: 20, hot: 80 }, tempExtremeLow: 10, tempExtremeHigh: 90,
  oxygenDrainPerSec: 2, oxygenRegenPerSec: 10,
  staminaDrainPerSec: 5, staminaRegenPerSec: 3, hpRegenPerSec: 0.1, manaRegenPerSec: 0.2,
  hpDrainDrowningPerSec: 5, hpDrainExtremeTempPerSec: 0.5,
  zeroBarRegenMultiplier: 0.5,                                   // por barra zerada (fome e/ou sede)
};
const STEP = 1; // passo máximo de integração, em segundos (resultado igual para qualquer deltaSeconds)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function createSurvival({ maxHp = 100, maxMana = 100 } = {}) {
  return { hp: maxHp, maxHp, mana: maxMana, maxMana, stamina: 100, hunger: 100, thirst: 100, temperature: 50, oxygen: 100, buffs: [], dead: false };
}

// Penalidades atuais. regenMultiplier vale para regeneração de stamina e HP.
function getPenalties(state) {
  const zeros = (state.hunger <= 0 ? 1 : 0) + (state.thirst <= 0 ? 1 : 0);
  return {
    starving: state.hunger <= 0,
    dehydrated: state.thirst <= 0,
    drowning: state.oxygen <= 0,
    hypothermia: state.temperature <= RATES.tempExtremeLow,
    overheating: state.temperature >= RATES.tempExtremeHigh,
    regenMultiplier: Math.pow(RATES.zeroBarRegenMultiplier, zeros),
  };
}

// env = { effort: 0..1, climate: 'temperate'|'cold'|'hot', warm: bool (fogueira/abrigo), underwater: bool }
function tickSurvival(state, deltaSeconds, env = {}) {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) return state;
  const effort = clamp(env.effort || 0, 0, 1);
  const target = env.warm ? RATES.tempTarget.temperate : (RATES.tempTarget[env.climate] ?? RATES.tempTarget.temperate);
  let left = deltaSeconds;
  while (left > 1e-9 && !state.dead) {
    const dt = Math.min(STEP, left);
    left -= dt;
    const pen = getPenalties(state);
    const drain = 1 + effort * RATES.effortExtra;
    state.hunger = clamp(state.hunger - RATES.hungerPerSec * drain * dt, 0, 100);
    state.thirst = clamp(state.thirst - RATES.thirstPerSec * drain * dt, 0, 100);
    const shift = Math.min(Math.abs(target - state.temperature), RATES.tempShiftPerSec * dt);
    state.temperature = clamp(state.temperature + Math.sign(target - state.temperature) * shift, 0, 100);
    state.oxygen = clamp(state.oxygen + (env.underwater ? -RATES.oxygenDrainPerSec : RATES.oxygenRegenPerSec) * dt, 0, 100);
    if (effort > 0) state.stamina = clamp(state.stamina - RATES.staminaDrainPerSec * effort * dt, 0, 100);
    else state.stamina = clamp(state.stamina + RATES.staminaRegenPerSec * pen.regenMultiplier * dt, 0, 100);
    let hpDelta = RATES.hpRegenPerSec * pen.regenMultiplier * dt;
    for (const b of state.buffs) {
      const t = Math.min(dt, b.remaining);
      hpDelta += (b.hpRegenPerSec || 0) * t;
      b.remaining -= t;
    }
    state.buffs = state.buffs.filter((b) => b.remaining > 1e-9);
    if (pen.drowning) hpDelta -= RATES.hpDrainDrowningPerSec * dt;
    if (pen.hypothermia || pen.overheating) hpDelta -= RATES.hpDrainExtremeTempPerSec * dt;
    state.hp = clamp(state.hp + hpDelta, 0, state.maxHp);
    state.mana = clamp(state.mana + RATES.manaRegenPerSec * dt, 0, state.maxMana);
    if (state.hp <= 0) state.dead = true;
  }
  return state;
}

// Aplica só os efeitos de sobrevivência de um item. Não retira o item do inventário (use Inventory.removeItem).
function consumeFoodOrPotion(state, itemId, db) {
  if (state.dead) return { ok: false, reason: 'morto' };
  const it = db.maps.items.get(itemId);
  if (!it) return { ok: false, reason: 'item_inexistente' };
  const e = it.effect;
  if (!e) return { ok: false, reason: 'sem_efeito' };
  const applied = {};
  if (e.restore_hp) { const b = state.hp; state.hp = Math.min(state.maxHp, state.hp + e.restore_hp); applied.hp = state.hp - b; }
  if (e.restore_mana) { const b = state.mana; state.mana = Math.min(state.maxMana, state.mana + e.restore_mana); applied.mana = state.mana - b; }
  if (e.hunger_restore_percent) { const b = state.hunger; state.hunger = Math.min(100, state.hunger + e.hunger_restore_percent * 100); applied.hunger = state.hunger - b; }
  if (e.thirst_restore_percent) { const b = state.thirst; state.thirst = Math.min(100, state.thirst + e.thirst_restore_percent * 100); applied.thirst = state.thirst - b; }
  if (e.hp_regen_per_sec) { state.buffs.push({ source: itemId, hpRegenPerSec: e.hp_regen_per_sec, remaining: 600 }); applied.hpRegenPerSec = e.hp_regen_per_sec; }
  if (Object.keys(applied).length === 0) return { ok: false, reason: 'sem_efeito_de_sobrevivencia' };
  return { ok: true, applied };
}

module.exports = { RATES, createSurvival, getPenalties, tickSurvival, consumeFoodOrPotion };

};
defs["inventory"] = function (module, exports, require) {
'use strict';
// Inventário com slots, pilhas e peso. Independente de src/crafting.js (que usa { itemId: qty }).
// inv = { maxWeight, maxSlots, slots: [{ itemId, qty }] }
// Valores provisórios (docs/STATUS.md): peso padrão 1 e pilha máxima 99 quando o JSON não define.
const DEFAULT_WEIGHT = 1;
const DEFAULT_MAX_STACK = 99;

function createInventory(maxWeight = 100, maxSlots = 30) {
  return { maxWeight, maxSlots, slots: [] };
}

function lookup(db, itemId) {
  const m = db.maps;
  return (m.items && m.items.get(itemId)) || (m.relics && m.relics.get(itemId)) || null;
}

const isCurrency = (db, id) => !!(db.maps.currencies && db.maps.currencies.has(id));
const isUnique = (def) => !!(def && def.unique_per_server);
const isStackable = (def) => !!(def && def.stackable) && !isUnique(def);
const weightOf = (def) => (def && Number.isFinite(def.weight) && def.weight >= 0 ? def.weight : DEFAULT_WEIGHT);
const maxStackOf = (def) => (isStackable(def) ? (Number.isInteger(def.max_stack) && def.max_stack > 0 ? def.max_stack : DEFAULT_MAX_STACK) : 1);

function getItemCount(inv, itemId) {
  return inv.slots.reduce((n, s) => (s.itemId === itemId ? n + s.qty : n), 0);
}
const hasItem = (inv, itemId, qty = 1) => getItemCount(inv, itemId) >= qty;

function getTotalWeight(inv, db) {
  return inv.slots.reduce((w, s) => w + weightOf(lookup(db, s.itemId)) * s.qty, 0);
}

// Quantos slots novos seriam necessários para guardar qty (sem alterar nada).
function slotsNeeded(inv, itemId, qty, max) {
  const room = inv.slots.filter((s) => s.itemId === itemId).reduce((n, s) => n + (max - s.qty), 0);
  const rest = Math.max(0, qty - room);
  return Math.ceil(rest / max);
}

// Tudo ou nada: se não couber (peso/slots), nada é alterado.
function addItem(inv, itemId, qty, db) {
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (isCurrency(db, itemId)) return { ok: false, reason: 'moeda_vai_para_carteira' };
  const def = lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  if (isUnique(def) && (qty > 1 || getItemCount(inv, itemId) > 0)) return { ok: false, reason: 'item_unico' };
  if (getTotalWeight(inv, db) + weightOf(def) * qty > inv.maxWeight) return { ok: false, reason: 'peso_excedido' };
  const max = maxStackOf(def);
  if (inv.slots.length + slotsNeeded(inv, itemId, qty, max) > inv.maxSlots) return { ok: false, reason: 'sem_espaco' };
  let rest = qty;
  for (const s of inv.slots) {
    if (rest === 0) break;
    if (s.itemId === itemId && s.qty < max) { const n = Math.min(rest, max - s.qty); s.qty += n; rest -= n; }
  }
  while (rest > 0) { const n = Math.min(rest, max); inv.slots.push({ itemId, qty: n }); rest -= n; }
  return { ok: true, added: qty };
}

// Tudo ou nada. Retira das pilhas mais vazias primeiro (últimas do array).
function removeItem(inv, itemId, qty) {
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (getItemCount(inv, itemId) < qty) return { ok: false, reason: 'quantidade_insuficiente' };
  let rest = qty;
  for (let i = inv.slots.length - 1; i >= 0 && rest > 0; i--) {
    const s = inv.slots[i];
    if (s.itemId !== itemId) continue;
    const n = Math.min(rest, s.qty);
    s.qty -= n; rest -= n;
    if (s.qty === 0) inv.slots.splice(i, 1);
  }
  return { ok: true, removed: qty };
}

module.exports = {
  DEFAULT_WEIGHT, DEFAULT_MAX_STACK,
  createInventory, addItem, removeItem, hasItem, getTotalWeight, getItemCount, lookup,
};

};
defs["economy"] = function (module, exports, require) {
'use strict';
// Economia: tudo em Cobre (100 C = 1 P, 10.000 C = 1 O). wallet = { copper }.
// Valores provisórios (docs/STATUS.md): NPC vende por value_copper e compra por 50% dele.
const Inv = require('./inventory');

const COPPER_PER_SILVER = 100;
const COPPER_PER_GOLD = 10000;
const SELL_RATIO = 0.5;
const DEFAULT_AUCTION_TAX = 0.05;
const DEFAULT_MERCHANT_TAX = 0.02;

function toCopper({ gold = 0, silver = 0, copper = 0 } = {}) {
  return gold * COPPER_PER_GOLD + silver * COPPER_PER_SILVER + copper;
}

function formatCurrency(copper) {
  const c = Math.max(0, Math.floor(copper));
  const g = Math.floor(c / COPPER_PER_GOLD);
  const s = Math.floor((c % COPPER_PER_GOLD) / COPPER_PER_SILVER);
  const r = c % COPPER_PER_SILVER;
  const parts = [];
  if (g) parts.push(`${g} O`);
  if (s) parts.push(`${s} P`);
  if (r || parts.length === 0) parts.push(`${r} C`);
  return parts.join(' ');
}

const buyPrice = (def) => (def && Number.isFinite(def.value_copper) && def.value_copper > 0 ? def.value_copper : null);
const sellPrice = (def) => { const p = buyPrice(def); return p === null ? null : Math.max(1, Math.floor(p * SELL_RATIO)); };

// merchantRep é aceito para compatibilidade com a API; ainda não altera preços (sem regra na lore).
function buyFromNpc(wallet, inv, itemId, qty, db, merchantRep) { // eslint-disable-line no-unused-vars
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (db.maps.currencies && db.maps.currencies.has(itemId)) return { ok: false, reason: 'item_nao_negociavel' };
  const def = Inv.lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  const unit = buyPrice(def);
  if (unit === null) return { ok: false, reason: 'item_nao_negociavel' };
  const total = unit * qty;
  if (wallet.copper < total) return { ok: false, reason: 'saldo_insuficiente' };
  const r = Inv.addItem(inv, itemId, qty, db);
  if (!r.ok) return r;
  wallet.copper -= total;
  return { ok: true, spent: total };
}

function sellToNpc(wallet, inv, itemId, qty, db, merchantRep) { // eslint-disable-line no-unused-vars
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (db.maps.currencies && db.maps.currencies.has(itemId)) return { ok: false, reason: 'item_nao_negociavel' };
  const def = Inv.lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  const unit = sellPrice(def);
  if (unit === null) return { ok: false, reason: 'item_nao_negociavel' };
  const r = Inv.removeItem(inv, itemId, qty);
  if (!r.ok) return r;
  wallet.copper += unit * qty;
  return { ok: true, earned: unit * qty };
}

// Taxa de leilão: 5%, ou 2% com reputação 'honrado' ou melhor na Guilda dos Mercadores. Arredonda para cima.
function calculateAuctionTax(amountCopper, merchantRep, db) {
  const scale = db && db.raw.factions.reputation_scale;
  const svc = db && db.raw.recipes.services.find((s) => s.id === 'SERVICE_AUCTION_TAX');
  const base = svc ? svc.percent : DEFAULT_AUCTION_TAX;
  const reduced = svc ? svc.percent_with_merchants : DEFAULT_MERCHANT_TAX;
  const order = scale || ['inimigo_publico', 'desconhecido', 'visitante', 'conhecido', 'respeitado', 'honrado', 'heroi'];
  const honored = order.indexOf('honrado');
  const rate = order.indexOf(merchantRep) >= honored && order.indexOf(merchantRep) !== -1 ? reduced : base;
  return Math.ceil(Math.max(0, amountCopper) * rate);
}

module.exports = {
  COPPER_PER_SILVER, COPPER_PER_GOLD, SELL_RATIO,
  toCopper, formatCurrency, buyPrice, sellPrice, buyFromNpc, sellToNpc, calculateAuctionTax,
};

};
defs["reputation"] = function (module, exports, require) {
'use strict';
// Reputação de facções (escala de 7 níveis) e favor das divindades.
// repState = { factions: { FACTION_X: índice 0..6 }, deities: { DEITY_X: { favor, noticed } } }
// Provisórios (docs/STATUS.md): nível inicial 'desconhecido'; 'up'/'down' = +1/-1 nível (o JSON só traz direção, sem valores);
// favor divino é um inteiro (0 = neutro); 'notices'/'attention' só marcam que a divindade notou o jogador.
const START_LEVEL = 'desconhecido';
const DIRECTIONS = { up: 1, down: -1 };
const DEITY_DIRECTIONS = { up: 1, down: -1 };
const DEITY_MARKS = ['notices', 'attention'];

const scaleOf = (db) => db.raw.factions.reputation_scale;

function createReputationState(db) {
  const scale = scaleOf(db);
  const start = scale.indexOf(START_LEVEL);
  return {
    factions: Object.fromEntries([...db.maps.factions.keys()].map((id) => [id, start])),
    deities: Object.fromEntries([...db.maps.deities.keys()].map((id) => [id, { favor: 0, noticed: false }])),
  };
}

const levelIndex = (rep, factionId) => (factionId in rep.factions ? rep.factions[factionId] : -1);
function getLevel(rep, factionId, db) { const i = levelIndex(rep, factionId); return i < 0 ? null : scaleOf(db)[i]; }

// directionOrDelta: 'up' | 'down' | número inteiro (níveis). Limita à escala.
function changeReputation(rep, factionId, directionOrDelta, db) {
  if (!(factionId in rep.factions)) return { ok: false, reason: 'faccao_inexistente' };
  const delta = typeof directionOrDelta === 'number' ? directionOrDelta : DIRECTIONS[directionOrDelta];
  if (!Number.isInteger(delta)) return { ok: false, reason: 'direcao_invalida' };
  const max = scaleOf(db).length - 1;
  const before = rep.factions[factionId];
  rep.factions[factionId] = Math.max(0, Math.min(max, before + delta));
  return { ok: true, from: before, to: rep.factions[factionId], level: scaleOf(db)[rep.factions[factionId]] };
}

function changeDeityFavor(rep, deityId, direction) {
  const d = rep.deities[deityId];
  if (!d) return { ok: false, reason: 'divindade_inexistente' };
  if (direction in DEITY_DIRECTIONS) d.favor += DEITY_DIRECTIONS[direction];
  else if (DEITY_MARKS.includes(direction)) d.noticed = true;
  else if (Number.isInteger(direction)) d.favor += direction;
  else return { ok: false, reason: 'direcao_invalida' };
  return { ok: true, favor: d.favor, noticed: d.noticed };
}

// Estado da divindade no vocabulário de equipment.js ('hostil' é o único exigido hoje, por RELIC_00x).
function deityState(rep, deityId) {
  const d = rep.deities[deityId];
  if (!d) return null;
  return d.favor <= -1 ? 'hostil' : d.favor >= 1 ? 'favorecido' : 'neutro';
}
const toDeityReputation = (rep) => Object.fromEntries(Object.keys(rep.deities).map((id) => [id, deityState(rep, id)]));
const toFactionReputation = (rep, db) => Object.fromEntries(Object.keys(rep.factions).map((id) => [id, scaleOf(db)[rep.factions[id]]]));

// benefit: texto exato do benefício, recipe_id ou índice em faction.benefits.
function canAccessBenefit(rep, factionId, benefit, db) {
  const f = db.maps.factions.get(factionId);
  if (!f || !(factionId in rep.factions)) return { ok: false, reason: 'faccao_inexistente' };
  const list = f.benefits || [];
  const b = Number.isInteger(benefit) ? list[benefit] : list.find((x) => x.text === benefit || x.recipe_id === benefit);
  if (!b) return { ok: false, reason: 'beneficio_inexistente' };
  const need = scaleOf(db).indexOf(b.min_reputation);
  if (need < 0) return { ok: true };
  return rep.factions[factionId] >= need ? { ok: true } : { ok: false, reason: 'reputacao_insuficiente', required: b.min_reputation };
}

module.exports = {
  START_LEVEL, createReputationState, getLevel, levelIndex, changeReputation, changeDeityFavor,
  deityState, toDeityReputation, toFactionReputation, canAccessBenefit,
};

};
defs["quests"] = function (module, exports, require) {
'use strict';
// Missões, escolhas e finais (data/quests.json). Estados: locked, available, active, completed.
// Provisórios (docs/STATUS.md): missão do ato A só fica disponível quando todas as missões principais do ato A-1 estão concluídas;
// principais do mesmo ato seguem a ordem dos IDs; missão com `choices` só conclui após objetivos E escolha; missão sem objetivos tem 1 objetivo implícito.
// questLog = { status, objectives, choices, blessings, hooks, knowledge, rewardFlags, monsterStates, help, flags }
const Rep = require('./reputation');

const questList = (db) => [...db.maps.quests.values()];
const isMain = (q) => q.type === 'main';

function createQuestLog(db) {
  const log = {
    status: {}, objectives: {}, choices: {}, blessings: [], hooks: [], knowledge: [], rewardFlags: [],
    monsterStates: {}, help: [], flags: {},
  };
  for (const q of questList(db)) log.status[q.id] = 'locked';
  refreshAvailability(log, db);
  return log;
}

function unlocked(log, db, q) {
  const mains = questList(db).filter(isMain);
  if (isMain(q)) {
    const prev = mains.filter((m) => m.act === q.act && m.id < q.id);
    const actOk = q.act <= 1 || mains.filter((m) => m.act === q.act - 1).every((m) => log.status[m.id] === 'completed');
    return actOk && prev.every((m) => log.status[m.id] === 'completed');
  }
  return q.act <= 1 || mains.filter((m) => m.act === q.act - 1).every((m) => log.status[m.id] === 'completed');
}

// Promove locked -> available quando as condições são atendidas. Nunca rebaixa.
function refreshAvailability(log, db) {
  for (const q of questList(db)) if (log.status[q.id] === 'locked' && unlocked(log, db, q)) log.status[q.id] = 'available';
}

function startQuest(log, questId, db, character) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  const st = log.status[questId];
  if (st === 'completed') return { ok: false, reason: 'ja_concluida' };
  if (st === 'active') return { ok: false, reason: 'ja_ativa' };
  if (st !== 'available') return { ok: false, reason: 'bloqueada' };
  if (character && q.level_range && character.level < q.level_range[0]) return { ok: false, reason: 'nivel_insuficiente', required: q.level_range[0] };
  log.status[questId] = 'active';
  log.objectives[questId] = Array.from({ length: Math.max(1, (q.objectives || []).length) }, () => false);
  return { ok: true, objectives: log.objectives[questId].length };
}

function tryComplete(log, rep, q, db) {
  const done = log.objectives[q.id].every(Boolean);
  const needsChoice = (q.choices || []).length > 0 && !(q.id in log.choices);
  if (!done || needsChoice) return { completed: false };
  log.status[q.id] = 'completed';
  if (q.reputation_effects) for (const e of q.reputation_effects) log.help.push({ quest_id: q.id, faction_id: e.faction_id, help: e.help });
  refreshAvailability(log, db);
  return { completed: true, rewards: q.rewards || null };
}

function completeObjective(log, questId, objIndex, db, rep) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  if (log.status[questId] !== 'active') return { ok: false, reason: 'nao_ativa' };
  const objs = log.objectives[questId];
  if (!Number.isInteger(objIndex) || objIndex < 0 || objIndex >= objs.length) return { ok: false, reason: 'objetivo_invalido' };
  if (objs[objIndex]) return { ok: false, reason: 'objetivo_ja_concluido' };
  objs[objIndex] = true;
  return { ok: true, ...tryComplete(log, rep, q, db) };
}

// Aplica os efeitos da escolha: reputação de facções e divindades, bênção, estado de monstros, ganchos e conhecimento.
function applyQuestChoice(log, rep, questId, choiceId, db) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  if (log.status[questId] !== 'active') return { ok: false, reason: 'nao_ativa' };
  const c = (q.choices || []).find((x) => x.id === choiceId);
  if (!c) return { ok: false, reason: 'escolha_invalida' };
  if (questId in log.choices) return { ok: false, reason: 'ja_escolhida' };
  log.choices[questId] = choiceId;
  const e = c.effects || {};
  const applied = { reputation: [], deities: [] };
  for (const r of e.reputation || []) applied.reputation.push({ faction_id: r.faction_id, ...Rep.changeReputation(rep, r.faction_id, r.direction, db) });
  for (const r of e.deity_reputation || []) applied.deities.push({ deity_id: r.deity_id, ...Rep.changeDeityFavor(rep, r.deity_id, r.direction) });
  if (e.blessing) {
    log.blessings.push({ quest_id: questId, deity_id: e.deity_id || null, text: e.blessing });
    if (e.deity_id) Rep.changeDeityFavor(rep, e.deity_id, 'up');
  }
  if (e.flag) setFlag(log, e.flag); // decisão narrativa (ex.: QUEST_014 escolha A -> aceitou_maldicao_vhaelor -> ENDING_003)
  if (e.monster_state) Object.assign(log.monsterStates, e.monster_state);
  if (e.hook) log.hooks.push({ quest_id: questId, hook: e.hook });
  if (e.knowledge) log.knowledge.push({ quest_id: questId, knowledge: e.knowledge });
  if (e.rewards) log.rewardFlags.push({ quest_id: questId, reward: e.rewards });
  return { ok: true, choice: choiceId, applied, ...tryComplete(log, rep, q, db) };
}

// Decisões narrativas sem missão própria nos dados (ex.: 'trama_destruida', 'aceitou_maldicao_vhaelor').
function setFlag(log, name, value = true) { log.flags[name] = value; return log; }

// Regras provisórias dos 4 finais (as condições em quests.json são texto livre). 'alta' = favor >= 2.
// Prioridade quando mais de um bate: decisão explícita (003) > 002 > 001 > 004.
const HIGH = 2;
function evaluateEnding(rep, log, db) {
  const favor = (id) => (rep.deities[id] ? rep.deities[id].favor : 0);
  const lvl = (id) => rep.factions[id];
  const scale = db.raw.factions.reputation_scale;
  const respected = scale.indexOf('respeitado');
  const rules = {
    ENDING_003: !!log.flags.aceitou_maldicao_vhaelor,
    ENDING_002: favor('DEITY_MALAKOR') >= HIGH && lvl('FACTION_ASSASSINS') >= respected && !!log.flags.trama_destruida,
    ENDING_001: favor('DEITY_YSMARA') >= HIGH && favor('DEITY_NYXALIA') >= HIGH,
    ENDING_004: Object.keys(rep.deities).every((id) => favor(id) < 1) && lvl('FACTION_ASH_ORDER') >= respected,
  };
  const order = ['ENDING_003', 'ENDING_002', 'ENDING_001', 'ENDING_004'];
  const matches = order.filter((id) => rules[id] && db.maps.endings && db.maps.endings.has(id));
  return { ending: matches[0] || null, matches };
}

module.exports = {
  createQuestLog, refreshAvailability, startQuest, completeObjective, applyQuestChoice, setFlag, evaluateEnding,
};

};
defs["save"] = function (module, exports, require) {
'use strict';
// Salvamento com versão. save = { schema_version, saved_at, game_time, state }.
// state = { progression, survival, inventory, wallet, equipment, reputation, quests, position, summons, defeated, cooldowns }
// Regras: JSON inválido ou versão futura são recusados; campos ausentes (save antigo) recebem o padrão atual;
// itens/facções/missões que não existem mais no banco são descartados com aviso (nunca quebram a carga).
// Tempos de jogo (invocações, recargas) são guardados relativos a `game_time` e reajustados ao carregar.
const Prog = require('./progression');
const Surv = require('./survival');
const Inv = require('./inventory');
const Rep = require('./reputation');
const Q = require('./quests');

const SCHEMA_VERSION = 1;
const QUEST_STATES = ['locked', 'available', 'active', 'completed'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d, min = -Infinity, max = Infinity) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const clone = (o) => JSON.parse(JSON.stringify(o));

// state completo -> texto JSON. `gameTime` = relógio do jogo no momento de salvar; `savedAt` injetável (testes).
function serialize(state, { gameTime = 0, savedAt = new Date().toISOString() } = {}) {
  return JSON.stringify({ schema_version: SCHEMA_VERSION, saved_at: savedAt, game_time: gameTime, state: clone(state) });
}

function defaultState(db) {
  return {
    progression: Prog.createProgression(), survival: Surv.createSurvival(), inventory: Inv.createInventory(), wallet: { copper: 0 },
    equipment: {}, reputation: Rep.createReputationState(db), quests: Q.createQuestLog(db), position: { x: 0, y: 0 },
    summons: [], defeated: [], cooldowns: {}, discovered: [],
  };
}

const itemKnown = (db, id) => db.maps.items.has(id) || db.maps.relics.has(id);

// Mescla `src` sobre o padrão chave a chave, validando tipo numérico dos campos numéricos do padrão.
function mergeNumeric(def, src, warn, where) {
  const out = clone(def);
  if (!isObj(src)) { if (src !== undefined) warn(`${where}: formato inválido, usado o padrão`); return out; }
  for (const k of Object.keys(def)) {
    if (src[k] === undefined) continue;
    if (typeof def[k] === 'number') out[k] = num(src[k], def[k]); else if (typeof def[k] === 'boolean') out[k] = !!src[k]; else if (Array.isArray(def[k])) out[k] = Array.isArray(src[k]) ? clone(src[k]) : def[k];
  }
  return out;
}

// texto JSON -> { ok, state, warnings } ou { ok:false, reason }. `now` = relógio do jogo ao carregar.
function load(text, db, { now = 0 } = {}) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'json_invalido' }; }
  if (!isObj(raw) || !isObj(raw.state)) return { ok: false, reason: 'formato_invalido' };
  const version = raw.schema_version === undefined ? 1 : raw.schema_version;
  if (!Number.isInteger(version) || version < 1) return { ok: false, reason: 'versao_invalida' };
  if (version > SCHEMA_VERSION) return { ok: false, reason: 'versao_futura', version };
  const warnings = [];
  const warn = (m) => warnings.push(m);
  const s = raw.state, def = defaultState(db), out = defaultState(db);
  const shift = now - num(raw.game_time, 0);

  // progressão: nível 1..MAX_LEVEL, 10 atributos
  const p = isObj(s.progression) ? s.progression : {};
  out.progression.level = Math.round(num(p.level, 1, 1, Prog.MAX_LEVEL));
  out.progression.xp = Math.max(0, Math.round(num(p.xp, 0)));
  out.progression.attributePoints = Math.max(0, Math.round(num(p.attributePoints, 0)));
  for (const a of Object.keys(def.progression.attributes)) out.progression.attributes[a] = Math.max(0, Math.round(num((p.attributes || {})[a], def.progression.attributes[a])));
  // sobrevivência
  out.survival = mergeNumeric(def.survival, s.survival, warn, 'survival');
  out.survival.dead = !!(isObj(s.survival) && s.survival.dead);
  for (const [v, m] of [['hp', 'maxHp'], ['mana', 'maxMana']]) out.survival[v] = Math.max(0, Math.min(out.survival[m], out.survival[v]));
  for (const v of ['stamina', 'hunger', 'thirst', 'oxygen']) out.survival[v] = Math.max(0, Math.min(100, out.survival[v]));
  // inventário (descarta itens desconhecidos e quantidades inválidas)
  const inv = isObj(s.inventory) ? s.inventory : {};
  out.inventory.maxWeight = num(inv.maxWeight, def.inventory.maxWeight, 1);
  out.inventory.maxSlots = Math.round(num(inv.maxSlots, def.inventory.maxSlots, 1));
  for (const sl of Array.isArray(inv.slots) ? inv.slots : []) {
    if (!isObj(sl) || !Number.isInteger(sl.qty) || sl.qty < 1) { warn('inventory: pilha inválida descartada'); continue; }
    if (!itemKnown(db, sl.itemId)) { warn(`inventory: item desconhecido descartado (${sl.itemId})`); continue; }
    out.inventory.slots.push({ itemId: sl.itemId, qty: sl.qty });
  }
  out.wallet = { copper: Math.max(0, Math.round(num((s.wallet || {}).copper, 0))) };
  // equipamento: slot -> id existente
  for (const [slot, id] of Object.entries(isObj(s.equipment) ? s.equipment : {})) {
    if (itemKnown(db, id)) out.equipment[slot] = id; else warn(`equipment: item desconhecido descartado (${id})`);
  }
  // reputação
  const rep = isObj(s.reputation) ? s.reputation : {};
  const max = db.raw.factions.reputation_scale.length - 1;
  for (const f of Object.keys(def.reputation.factions)) {
    const v = (rep.factions || {})[f];
    if (v !== undefined) out.reputation.factions[f] = Number.isInteger(v) ? Math.min(max, Math.max(0, v)) : def.reputation.factions[f];
  }
  for (const d of Object.keys(def.reputation.deities)) {
    const v = (rep.deities || {})[d];
    if (isObj(v)) out.reputation.deities[d] = { favor: Math.round(num(v.favor, 0)), noticed: !!v.noticed };
  }
  // missões: estados válidos; missões novas no banco ficam com o padrão
  const q = isObj(s.quests) ? s.quests : {};
  for (const id of Object.keys(def.quests.status)) {
    const v = (q.status || {})[id];
    if (QUEST_STATES.includes(v)) out.quests.status[id] = v;
  }
  for (const k of ['objectives', 'choices', 'monsterStates', 'flags']) if (isObj(q[k])) out.quests[k] = clone(q[k]);
  for (const k of ['blessings', 'hooks', 'knowledge', 'rewardFlags', 'help']) if (Array.isArray(q[k])) out.quests[k] = clone(q[k]);
  if (isObj(q.journal)) out.quests.journal = clone(q.journal); // diário (src/questJournal.js): rastreadas, progresso por objetivo, recompensas entregues; saves antigos não têm
  Q.refreshAvailability(out.quests, db);
  // posição, derrotados, recargas e invocações (tempos reajustados)
  out.position = { x: num((s.position || {}).x, 0), y: num((s.position || {}).y, 0) };
  out.defeated = (Array.isArray(s.defeated) ? s.defeated : []).filter((id) => db.maps.monsters.has(id)).slice(-5);
  out.discovered = [...new Set((Array.isArray(s.discovered) ? s.discovered : []).filter((x) => typeof x === 'string'))];
  for (const [id, t] of Object.entries(isObj(s.cooldowns) ? s.cooldowns : {})) if (db.maps.spells.has(id) && Number.isFinite(t)) out.cooldowns[id] = t + shift;
  for (const sm of Array.isArray(s.summons) ? s.summons : []) {
    if (!isObj(sm) || !(sm.hp > 0) || !Number.isFinite(sm.expiresAt) || !db.maps.spells.has(sm.spellId)) { warn('summons: invocação inválida descartada'); continue; }
    const r = { ...clone(sm), expiresAt: sm.expiresAt + shift, nextActionAt: num(sm.nextActionAt, sm.expiresAt) + shift };
    if (r.expiresAt > now) out.summons.push(r);
  }
  return { ok: true, state: out, warnings, version };
}

module.exports = { SCHEMA_VERSION, serialize, load, defaultState };

};
defs["storage"] = function (module, exports, require) {
'use strict';
// Persistência independente de plataforma. Adaptador = { getItem(k), setItem(k,v), removeItem(k) } (localStorage, Godot Web via JavaScriptBridge, memória).
// Gravação segura: o save anterior vira cópia (`.bak`) e só é substituído por texto que o próprio carregador aceita.
// Se o save principal estiver corrompido, o carregamento recupera a cópia. Exportar/importar = texto JSON do save.
const Save = require('./save');
const PREFIX = 'aethelgard:save:';
const key = (slot) => `${PREFIX}${slot}`;
const validSlot = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(s);

function memoryAdapter(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, keys: () => [...m.keys()] };
}

function saveGame(adapter, slot, state, db, { gameTime = 0, savedAt } = {}) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const text = Save.serialize(state, { gameTime, ...(savedAt ? { savedAt } : {}) });
  const check = Save.load(text, db, { now: gameTime });
  if (!check.ok) return { ok: false, reason: check.reason };
  const prev = adapter.getItem(key(slot));
  try {
    if (prev && Save.load(prev, db).ok) adapter.setItem(key(slot) + '.bak', prev);
    adapter.setItem(key(slot), text);
  } catch (e) { return { ok: false, reason: 'falha_armazenamento' }; }
  return { ok: true, bytes: text.length };
}

function loadGame(adapter, slot, db, { now = 0 } = {}) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const main = adapter.getItem(key(slot));
  if (main === null || main === undefined) return { ok: false, reason: 'sem_save' };
  const r = Save.load(main, db, { now });
  if (r.ok) return r;
  const bak = adapter.getItem(key(slot) + '.bak');
  if (bak) { const b = Save.load(bak, db, { now }); if (b.ok) return { ...b, recovered: true, warnings: [...b.warnings, `save principal inválido (${r.reason}); usada a cópia`] }; }
  return r;
}

function exportSave(adapter, slot) {
  const t = adapter.getItem(key(slot));
  return t === null || t === undefined ? { ok: false, reason: 'sem_save' } : { ok: true, text: t };
}
// Importa só se o texto for um save válido; não toca no slot se for inválido.
function importSave(adapter, slot, text, db) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const r = Save.load(text, db);
  if (!r.ok) return { ok: false, reason: r.reason };
  const prev = adapter.getItem(key(slot));
  if (prev && Save.load(prev, db).ok) adapter.setItem(key(slot) + '.bak', prev);
  adapter.setItem(key(slot), text);
  return { ok: true, warnings: r.warnings };
}
function deleteSave(adapter, slot) { adapter.removeItem(key(slot)); adapter.removeItem(key(slot) + '.bak'); return { ok: true }; }
function listSlots(adapter) {
  const ks = typeof adapter.keys === 'function' ? adapter.keys() : [];
  return ks.filter((k) => k.startsWith(PREFIX) && !k.endsWith('.bak')).map((k) => k.slice(PREFIX.length)).sort();
}

module.exports = { PREFIX, memoryAdapter, saveGame, loadGame, exportSave, importSave, deleteSave, listSlots };

};
defs["encyclopedia"] = function (module, exports, require) {
'use strict';
// Enciclopédia alimentada pelo próprio banco (data/). Seções: elementos, magias, criaturas, itens, relíquias, facções, divindades.
// Descoberta (PROVISÓRIO): entrada não descoberta mostra só o nome oculto ("???") e nenhum detalhe; `discovered` é uma lista de IDs
// guardada no save (campo `discovered`). Sem lista (null), tudo aparece (modo desenvolvedor/web).
const SECTIONS = ['elements', 'spells', 'monsters', 'items', 'relics', 'factions', 'deities'];
const TITLES = { elements: 'Elementos', spells: 'Magias', monsters: 'Criaturas', items: 'Itens', relics: 'Relíquias', factions: 'Facções', deities: 'Divindades' };

const nm = (db, id) => { for (const t of ['elements', 'items', 'relics', 'monsters', 'factions', 'deities', 'spells']) { const x = db.maps[t] && db.maps[t].get(id); if (x) return x.name; } return id; };
const names = (db, ids) => (ids || []).map((i) => nm(db, i));

function elementEntry(db, e) {
  const m = db.raw.elements.matrix || {};
  const row = m[e.id] || {};
  const strong = Object.keys(row).filter((k) => row[k] > 1), weak = Object.keys(row).filter((k) => row[k] < 1);
  const hitBy = Object.keys(m).filter((a) => (m[a][e.id] || 1) > 1);
  return {
    id: e.id, section: 'elements', name: e.name, color: e.color, summary: e.aura_name,
    details: { eficiente_contra: names(db, strong), ineficiente_contra: names(db, weak), fraco_a: names(db, hitBy),
      reacoes: db.raw.elements.reactions.filter((r) => r.elements.includes(e.id)).map((r) => ({ nome: r.name, com: names(db, r.elements.filter((x) => x !== e.id)) })) },
  };
}
function spellEntry(db, s) {
  const cat = ((db.raw.spells.categories) || []).find((c) => c.id === s.category);
  return { id: s.id, section: 'spells', name: s.name, color: (db.maps.elements.get(s.school) || {}).color, summary: s.description,
    details: { escola: nm(db, s.school), categoria: cat ? cat.name : null, grau: s.grade, custo: s.cost, tipo_custo: s.cost_type, recarga_s: s.cooldown_seconds, poder_base: s.base_power } };
}
function monsterEntry(db, m) {
  const e = m.elements || {};
  return { id: m.id, section: 'monsters', name: m.name, summary: `Nível ${m.level} · ${m.rarity}`,
    details: { regioes: m.regions || [], elementos: names(db, e.primary), fraco_a: names(db, e.weak_to), resiste_a: names(db, e.resistant_to), imune_a: names(db, e.immune_to),
      domavel: !!(m.taming && m.taming.can_tame), drops: (m.drops || []).map((d) => nm(db, d.item_id || d.id || d)) } };
}
function itemEntry(db, it, section) {
  return { id: it.id, section, name: it.name, summary: it.description || it.type, details: { tipo: it.type, raridade: it.rarity, valor_cobre: it.value_copper, slot: it.slot, atributos: it.stats } };
}
function factionEntry(db, f) {
  return { id: f.id, section: 'factions', name: f.name, summary: f.philosophy, details: { lider: f.leader && f.leader.name, beneficios: (f.benefits || []).map((b) => `${b.text} (${b.min_reputation})`) } };
}
function deityEntry(db, d) { return { id: d.id, section: 'deities', name: d.name, summary: `Domínio: ${d.domain}`, details: { dominio: d.domain } }; }

function buildEncyclopedia(db) {
  const entries = [];
  for (const e of db.maps.elements.values()) if (e.color) entries.push(elementEntry(db, e));
  for (const s of db.maps.spells.values()) entries.push(spellEntry(db, s));
  for (const m of db.maps.monsters.values()) entries.push(monsterEntry(db, m));
  for (const i of db.maps.items.values()) entries.push(itemEntry(db, i, 'items'));
  for (const r of db.maps.relics.values()) entries.push(itemEntry(db, r, 'relics'));
  for (const f of db.maps.factions.values()) entries.push(factionEntry(db, f));
  for (const d of db.maps.deities.values()) entries.push(deityEntry(db, d));
  return { sections: SECTIONS.map((id) => ({ id, title: TITLES[id] })), entries };
}

const isKnown = (discovered, id) => discovered === null || discovered === undefined || discovered.includes(id);
// Visão do jogador: entradas não descobertas viram { hidden: true } sem nome nem detalhes.
function view(enc, discovered = null) {
  return enc.entries.map((e) => (isKnown(discovered, e.id) ? e : { id: e.id, section: e.section, name: '???', hidden: true }));
}
const sectionEntries = (enc, section, discovered = null) => view(enc, discovered).filter((e) => e.section === section);
function search(enc, query, discovered = null) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nq = norm(q);
  return enc.entries.filter((e) => isKnown(discovered, e.id) && (norm(e.name).includes(nq) || norm(e.summary).includes(nq)));
}
// Registra descoberta (sem duplicar; ID desconhecido recusado).
function discover(enc, discovered, id) {
  if (!enc.entries.some((e) => e.id === id)) return { ok: false, reason: 'entrada_inexistente' };
  if (discovered.includes(id)) return { ok: true, added: false };
  discovered.push(id); return { ok: true, added: true };
}

module.exports = { SECTIONS, buildEncyclopedia, view, sectionEntries, search, discover };

};
defs["device"] = function (module, exports, require) {
'use strict';
// Detecção de dispositivo (módulo puro; recebe os dados por parâmetro, sem DOM).
// VALORES PROVISÓRIOS (heurísticas minhas, a confirmar):
//  - kind: UA com "iPad"/"Tablet" ou Android sem "Mobile" => tablet; "iPhone"/"Mobile" => phone;
//    com toque e sem UA conclusivo, menor lado < 600 px => phone, < 1024 px => tablet; senão desktop.
//    (iPadOS se declara Macintosh: Mac com maxTouchPoints > 1 => tablet.)
//  - capability: pontuação por memória (>=8 GB +2, >=4 GB +1, <=2 GB -1), núcleos (>=8 +2, >=4 +1, <=2 -1),
//    pixels físicos (> 4 MP -1). Pontos: <=0 low, 1-2 medium, >=3 high. Ausentes não pontuam.
//  - padrão sem informação: desktop, teclado/mouse, landscape, medium, tela 1280x720.
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function detectKind(ua, touch, minSide) {
  const u = String(ua || '');
  if (/iPad|Tablet/i.test(u)) return 'tablet';
  if (/Macintosh/i.test(u) && touch > 1) return 'tablet';
  if (/Android/i.test(u)) return /Mobile/i.test(u) ? 'phone' : 'tablet';
  if (/iPhone|iPod|Mobile/i.test(u)) return 'phone';
  if (touch > 0 && /Android|iPhone|iPad/i.test(u) === false && /Windows|Linux|X11/i.test(u) === false && minSide > 0) {
    return minSide < 600 ? 'phone' : minSide < 1024 ? 'tablet' : 'desktop';
  }
  return 'desktop';
}

function detectDevice(info = {}) {
  const i = info || {};
  const touch = Math.max(0, num(i.maxTouchPoints, 0));
  const width = num(i.width, 1280) > 0 ? num(i.width, 1280) : 1280;
  const height = num(i.height, 720) > 0 ? num(i.height, 720) : 720;
  const pixelRatio = num(i.pixelRatio, 1) > 0 ? num(i.pixelRatio, 1) : 1;
  const kind = detectKind(i.userAgent, touch, Math.min(width, height));
  const input = [];
  if (touch > 0 || kind !== 'desktop') input.push('touch');
  if (kind === 'desktop' || (kind === 'tablet' && !touch)) input.push('keyboard_mouse');
  if (i.hasGamepad) input.push('gamepad');
  if (!input.length) input.push('keyboard_mouse');
  const order = ['touch', 'keyboard_mouse', 'gamepad'];
  input.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  let pts = 0;
  const mem = num(i.deviceMemory, null), cores = num(i.hardwareConcurrency, null);
  if (mem !== null) pts += mem >= 8 ? 2 : mem >= 4 ? 1 : mem <= 2 ? -1 : 0;
  if (cores !== null) pts += cores >= 8 ? 2 : cores >= 4 ? 1 : cores <= 2 ? -1 : 0;
  if (width * height * pixelRatio * pixelRatio > 4e6) pts -= 1;
  const capability = mem === null && cores === null ? 'medium' : pts <= 0 ? 'low' : pts <= 2 ? 'medium' : 'high';

  return { kind, input, orientation: height > width ? 'portrait' : 'landscape', capability, screen: { width, height } };
}

module.exports = { detectDevice };

};
defs["input"] = function (module, exports, require) {
'use strict';
// Camada de comandos comum (módulo puro). O núcleo só vê comandos { action, value }, nunca teclas.
// VALORES PROVISÓRIOS (a confirmar): teclas padrão, nomes dos botões virtuais de gamepad/toque,
// zona morta 0.15 e raio 50 px do joystick virtual.
// Eventos brutos aceitos por resolve: { source:'keyboard'|'gamepad'|'touch', key, pressed? (padrão true) }
//   e { source:'joystick', dx, dy, deadzone?, radius? } para o joystick virtual (movimento).
const DEFAULT_BINDINGS = {
  move_up: { keyboard: ['w', 'ArrowUp'], gamepad: ['dpad_up'], touch: [] },
  move_down: { keyboard: ['s', 'ArrowDown'], gamepad: ['dpad_down'], touch: [] },
  move_left: { keyboard: ['a', 'ArrowLeft'], gamepad: ['dpad_left'], touch: [] },
  move_right: { keyboard: ['d', 'ArrowRight'], gamepad: ['dpad_right'], touch: [] },
  interact: { keyboard: ['e'], gamepad: ['button_x'], touch: ['btn_interact'] },
  jump: { keyboard: [' '], gamepad: ['button_a'], touch: ['btn_jump'] },
  menu: { keyboard: ['Escape'], gamepad: ['button_start'], touch: ['btn_menu'] },
};
for (let n = 1; n <= 9; n++) {
  DEFAULT_BINDINGS['spell_' + n] = { keyboard: [String(n)], gamepad: n <= 4 ? ['button_' + ['a', 'b', 'x', 'y'][n - 1] + '_alt'] : [], touch: ['btn_spell_' + n] };
}
const SOURCES = ['keyboard', 'gamepad', 'touch'];

function createInputMap(bindings) {
  const map = {};
  const src = bindings || DEFAULT_BINDINGS;
  for (const [a, b] of Object.entries(src)) {
    map[a] = {};
    for (const s of SOURCES) map[a][s] = [...((b && b[s]) || [])];
  }
  return map;
}

function rebind(map, action, source, key) {
  if (!map[action]) return { ok: false, reason: 'acao_desconhecida' };
  if (!SOURCES.includes(source)) return { ok: false, reason: 'fonte_invalida' };
  for (const [a, b] of Object.entries(map)) {
    if (a !== action && b[source].includes(key)) return { ok: false, reason: 'conflito', with: a };
  }
  map[action][source] = [key];
  return { ok: true };
}

// Vetor (dx,dy) -> { x, y } com magnitude 0..1; abaixo da zona morta => 0; reescala após a zona morta.
function joystick(dx, dy, { deadzone = 0.15, radius = 50 } = {}) {
  const r = radius > 0 ? radius : 50;
  const mag = Math.hypot(dx || 0, dy || 0) / r;
  if (!(mag > deadzone)) return { x: 0, y: 0 };
  const m = Math.min(1, mag);
  const scaled = Math.min(1, (m - deadzone) / (1 - deadzone || 1));
  const k = scaled / mag;
  return { x: (dx / r) * k * 1, y: (dy / r) * k * 1 };
}

function actionFor(map, source, key) {
  for (const [a, b] of Object.entries(map)) if (b[source] && b[source].includes(key)) return a;
  return null;
}

// `held` (opcional): Set de ações de movimento já seguradas (persiste entre quadros; o chamador guarda e reutiliza).
function resolve(map, rawEvents = [], held = new Set()) {
  const out = [];
  let stick = null;
  for (const ev of rawEvents || []) {
    if (!ev) continue;
    if (ev.source === 'joystick') { stick = joystick(ev.dx, ev.dy, ev); continue; }
    const a = actionFor(map, ev.source, ev.key);
    if (!a) continue;
    const down = ev.pressed !== false;
    if (/^move_/.test(a)) { if (down) held.add(a); else held.delete(a); }
    else if (down) out.push({ action: a, value: 1 });
  }
  let x = (held.has('move_right') ? 1 : 0) - (held.has('move_left') ? 1 : 0);
  let y = (held.has('move_down') ? 1 : 0) - (held.has('move_up') ? 1 : 0);
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  if (stick && (stick.x || stick.y)) { x = stick.x; y = stick.y; }
  if (x || y) out.unshift({ action: 'move', value: { x, y } });
  return out;
}

module.exports = { DEFAULT_BINDINGS, createInputMap, rebind, joystick, resolve };

};
defs["quality"] = function (module, exports, require) {
'use strict';
// Perfis de qualidade (módulo puro). VALORES PROVISÓRIOS (a confirmar): todos os números da tabela,
// N=30 amostras ruins para descer, 120 boas para subir, FPS ruim < 24, bom >= 55.
// Histerese: contadores de amostras consecutivas; um quadro isolado nunca troca de perfil.
const LEVELS = ['low', 'medium', 'high'];
const PROFILES = {
  low: { maxParticles: 100, shadows: false, drawDistance: 40, vegetationDensity: 0.3, textureScale: 0.5, lightingEffects: false },
  medium: { maxParticles: 400, shadows: true, drawDistance: 80, vegetationDensity: 0.65, textureScale: 0.75, lightingEffects: false },
  high: { maxParticles: 1000, shadows: true, drawDistance: 140, vegetationDensity: 1, textureScale: 1, lightingEffects: true },
};
const CONFIG = { badFps: 24, goodFps: 55, badSamples: 30, goodSamples: 120 };

function createState(profile = 'medium', auto = true) {
  return { profile, auto, bad: 0, good: 0 };
}
function params(profile) { return { ...(PROFILES[profile] || PROFILES.medium) }; }
function autoProfile(device) {
  const cap = device && device.capability;
  const profile = LEVELS.includes(cap) ? cap : 'medium';
  return createState(profile, true);
}
function adjustForFps(state, fpsSamples = [], cfg = CONFIG) {
  const s = { ...state };
  if (!s.auto) return s;
  for (const fps of fpsSamples) {
    if (!(fps >= 0)) continue;
    if (fps < cfg.badFps) { s.bad++; s.good = 0; }
    else if (fps >= cfg.goodFps) { s.good++; s.bad = 0; }
    else { s.bad = 0; s.good = 0; }
    const i = LEVELS.indexOf(s.profile);
    if (s.bad >= cfg.badSamples && i > 0) { s.profile = LEVELS[i - 1]; s.bad = 0; s.good = 0; }
    else if (s.good >= cfg.goodSamples && i < LEVELS.length - 1) { s.profile = LEVELS[i + 1]; s.bad = 0; s.good = 0; }
  }
  return s;
}
function setManual(state, profile) {
  if (!LEVELS.includes(profile)) return { ...state };
  return { ...state, profile, auto: false, bad: 0, good: 0 };
}

module.exports = { LEVELS, PROFILES, CONFIG, createState, params, autoProfile, adjustForFps, setManual };

};
defs["loop"] = function (module, exports, require) {
'use strict';
// Passo fixo independente de FPS (módulo puro). VALORES PROVISÓRIOS: step 1/30 s, maxFrame 0.25 s
// (dt real acima disso é cortado: evita a espiral da morte; o tempo excedente é descartado).
function createLoop({ step = 1 / 30, maxFrame = 0.25 } = {}) {
  return { step, maxFrame, acc: 0, paused: false };
}
function advance(loop, dtReal, onStep) {
  if (loop.paused) return loop.acc / loop.step;
  let dt = Number.isFinite(dtReal) && dtReal > 0 ? dtReal : 0;
  if (dt > loop.maxFrame) dt = loop.maxFrame;
  loop.acc += dt;
  const eps = 1e-9;
  while (loop.acc + eps >= loop.step) {
    if (typeof onStep === 'function') onStep(loop.step);
    loop.acc -= loop.step;
  }
  if (loop.acc < 0) loop.acc = 0;
  return loop.acc / loop.step;
}
function pause(loop) { loop.paused = true; return loop; }
function resume(loop) { loop.paused = false; return loop; }

module.exports = { createLoop, advance, pause, resume };

};
defs["character"] = function (module, exports, require) {
'use strict';
// Controlador de personagem 2D (metros, passo fixo, puro, sem DOM/engine).
// char: { pos:{x,y}, vel:{x,y}, facing:{x,y}, state, z, vz, radius }.  `facing` é compatível com src/position.js.
// Valores PROVISÓRIOS (ajustar em playtest):
//   WALK_SPEED 2.0 m/s | RUN_SPEED 4.5 m/s | ACCEL 18 m/s² | DECEL 14 m/s² (ao soltar o comando)
//   JUMP_SPEED 5.0 m/s | GRAVITY 14 m/s² (eixo vertical z, independente do plano) | RADIUS 0.4 m
//   Terreno (multiplicador de velocidade): normal 1.0, grass 1.0, mud 0.6, water 0.5, snow 0.75, sand 0.85
const WALK_SPEED = 2.0;
const RUN_SPEED = 4.5;
const ACCEL = 18;
const DECEL = 14;
const JUMP_SPEED = 5.0;
const GRAVITY = 14;
const RADIUS = 0.4;
const TERRAIN = { normal: 1, grass: 1, mud: 0.6, water: 0.5, snow: 0.75, sand: 0.85 };
const MIN_SPEED = 0.05;

function createCharacter(extra = {}) {
  return { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, facing: { x: 1, y: 0 }, state: 'idle', z: 0, vz: 0, radius: RADIUS, ...extra };
}

function terrainMultiplier(terrain, pos) {
  let t = typeof terrain === 'function' ? terrain(pos) : terrain;
  if (t == null) return 1;
  if (typeof t === 'number') return t >= 0 ? t : 1;
  return TERRAIN[t] ?? 1;
}

function moveToward(v, target, maxDelta) {
  const dx = target.x - v.x, dy = target.y - v.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxDelta || d === 0) return { x: target.x, y: target.y };
  return { x: v.x + (dx / d) * maxDelta, y: v.y + (dy / d) * maxDelta };
}

// Empurra o círculo (pos, r) para fora de um colisor. Retorna a nova posição.
function pushOut(pos, r, c) {
  if (c.type === 'circle') {
    const dx = pos.x - c.x, dy = pos.y - c.y;
    const d = Math.hypot(dx, dy), min = r + c.r;
    if (d >= min) return pos;
    if (d === 0) return { x: pos.x + min, y: pos.y };
    return { x: c.x + (dx / d) * min, y: c.y + (dy / d) * min };
  }
  // rect: { x, y, w, h } (canto mínimo)
  const nx = Math.max(c.x, Math.min(pos.x, c.x + c.w));
  const ny = Math.max(c.y, Math.min(pos.y, c.y + c.h));
  const dx = pos.x - nx, dy = pos.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return pos;
  if (d > 0) return { x: nx + (dx / d) * r, y: ny + (dy / d) * r };
  // centro dentro do retângulo: sai pela face mais próxima
  const left = pos.x - c.x, right = c.x + c.w - pos.x, top = pos.y - c.y, bottom = c.y + c.h - pos.y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: c.x - r, y: pos.y };
  if (m === right) return { x: c.x + c.w + r, y: pos.y };
  if (m === top) return { x: pos.x, y: c.y - r };
  return { x: pos.x, y: c.y + c.h + r };
}

// bounds: { minX, minY, maxX, maxY }
function clampBounds(pos, r, b) {
  if (!b) return pos;
  return {
    x: Math.max(b.minX + r, Math.min(b.maxX - r, pos.x)),
    y: Math.max(b.minY + r, Math.min(b.maxY - r, pos.y)),
  };
}

function stepCharacter(char, command = {}, dt, env = {}) {
  const { terrain, bounds, colliders } = env;
  const mv = command.move || { x: 0, y: 0 };
  const len = Math.hypot(mv.x, mv.y);
  const dir = len > 0 ? { x: mv.x / len, y: mv.y / len } : null;
  const mult = terrainMultiplier(terrain, char.pos);
  const top = (command.run ? RUN_SPEED : WALK_SPEED) * mult;
  const mag = Math.min(1, len);
  const target = dir ? { x: dir.x * top * mag, y: dir.y * top * mag } : { x: 0, y: 0 };
  // acelera ao dar comando; desacelera (em vez de parar) ao soltar ou quando o alvo é mais lento
  const rate = dir && Math.hypot(target.x, target.y) >= Math.hypot(char.vel.x, char.vel.y) ? ACCEL : DECEL;
  let vel = moveToward(char.vel, target, rate * dt);
  if (!dir && Math.hypot(vel.x, vel.y) < MIN_SPEED) vel = { x: 0, y: 0 };
  if (dir) char.facing = { x: dir.x, y: dir.y };

  let pos = { x: char.pos.x + vel.x * dt, y: char.pos.y + vel.y * dt };
  const r = char.radius ?? RADIUS;
  for (const c of colliders || []) pos = pushOut(pos, r, c);
  pos = clampBounds(pos, r, bounds);
  // velocidade efetiva: se bloqueado, remove componente perdida
  vel = { x: (pos.x - char.pos.x) / dt, y: (pos.y - char.pos.y) / dt };
  if (!dt) vel = { x: 0, y: 0 };

  // eixo vertical (pulo)
  let { z, vz } = char;
  const grounded = z <= 0 && vz <= 0;
  if (grounded && command.jump) vz = JUMP_SPEED;
  if (z > 0 || vz > 0) {
    vz -= GRAVITY * dt;
    z += vz * dt;
    if (z <= 0) { z = 0; vz = 0; }
  }

  char.pos = pos;
  char.vel = vel;
  char.z = z;
  char.vz = vz;
  const speed = Math.hypot(vel.x, vel.y);
  char.state = z > 0 ? (vz > 0 ? 'jump' : 'fall') : speed < MIN_SPEED ? 'idle' : (command.run && speed > WALK_SPEED * 1.2 ? 'run' : 'walk');
  return char;
}

module.exports = { WALK_SPEED, RUN_SPEED, ACCEL, DECEL, JUMP_SPEED, GRAVITY, RADIUS, TERRAIN, createCharacter, terrainMultiplier, stepCharacter };

};
defs["animation"] = function (module, exports, require) {
'use strict';
// Máquina de estados de animação (pura, passo fixo; separada da lógica de combate).
// anim: { state, time (s no estado), progress 0..1, lastFacing }.
// Valores PROVISÓRIOS (ajustar com as animações reais):
//   duração mínima (s): turn 0.2 | jump 0.15 | land 0.15 | interact 0.6 | cast 0.5 | hurt 0.3 | death 1.0 | demais 0
//   Estados "únicos" (turn, land, interact, cast, hurt) voltam sozinhos para idle ao fim da duração.
//   hurt e death ignoram o tempo mínimo do estado atual (interrompem; hurt interrompe cast).
//   Limiares de velocidade: idle < 0.05 m/s; run acima de 3.0 m/s; turn se a direção inverte (dot < -0.5) com velocidade > 1.0 m/s.
const STATES = ['idle', 'walk', 'run', 'turn', 'jump', 'fall', 'land', 'interact', 'cast', 'hurt', 'death'];
const MIN_TIME = { turn: 0.2, jump: 0.15, land: 0.15, interact: 0.6, cast: 0.5, hurt: 0.3, death: 1.0 };
const ONE_SHOT = new Set(['turn', 'land', 'interact', 'cast', 'hurt']);
const IDLE_SPEED = 0.05;
const RUN_SPEED_MIN = 3.0;
const TURN_SPEED_MIN = 1.0;
const TURN_DOT = -0.5;

const TRANSITIONS = {
  idle: ['walk', 'run', 'turn', 'jump', 'fall', 'interact', 'cast', 'hurt', 'death'],
  walk: ['idle', 'run', 'turn', 'jump', 'fall', 'interact', 'cast', 'hurt', 'death'],
  run: ['idle', 'walk', 'turn', 'jump', 'fall', 'cast', 'hurt', 'death'],
  turn: ['idle', 'walk', 'run', 'jump', 'fall', 'cast', 'hurt', 'death'],
  jump: ['fall', 'land', 'hurt', 'death'],
  fall: ['land', 'hurt', 'death'],
  land: ['idle', 'walk', 'run', 'jump', 'hurt', 'death'],
  interact: ['idle', 'hurt', 'death'],
  cast: ['idle', 'hurt', 'death'],
  hurt: ['idle', 'walk', 'run', 'hurt', 'cast', 'fall', 'death'],
  death: [],
};

const PRIORITY = new Set(['hurt', 'death']);

function createAnimation(state = 'idle') {
  return { state, time: 0, progress: 0, lastFacing: null };
}

function canTransition(from, to) {
  return !!TRANSITIONS[from] && TRANSITIONS[from].includes(to);
}

function requestState(anim, next) {
  if (!STATES.includes(next)) return { ok: false, reason: 'estado_invalido' };
  if (anim.state === 'death') return { ok: false, reason: 'terminal' };
  if (next === anim.state && !(next === 'hurt')) return { ok: false, reason: 'mesmo_estado' };
  if (!canTransition(anim.state, next)) return { ok: false, reason: 'transicao_proibida' };
  const min = MIN_TIME[anim.state] || 0;
  if (!PRIORITY.has(next) && anim.time < min) return { ok: false, reason: 'tempo_minimo' };
  anim.state = next;
  anim.time = 0;
  anim.progress = 0;
  return { ok: true };
}

function updateAnimation(anim, char, dt) {
  if (anim.state === 'death') {
    anim.time += dt;
    anim.progress = Math.min(1, anim.time / MIN_TIME.death);
    return anim;
  }
  anim.time += dt;
  const dur = MIN_TIME[anim.state] || 0;
  anim.progress = dur > 0 ? Math.min(1, anim.time / dur) : 0;

  const vel = (char && char.vel) || { x: 0, y: 0 };
  const speed = Math.hypot(vel.x, vel.y);
  const airborne = !!char && (char.z > 0 || char.vz > 0);

  // ar / queda / aterrissagem
  if (char && airborne) {
    if (char.vz > 0 && anim.state !== 'jump') requestState(anim, 'jump');
    else if (char.vz <= 0 && anim.state !== 'fall') requestState(anim, 'fall');
    if (anim.state === 'jump' && char.vz <= 0) requestState(anim, 'fall');
    return anim;
  }
  if (anim.state === 'jump' || anim.state === 'fall') {
    requestState(anim, 'land');
    return anim;
  }

  // estados únicos terminam sozinhos
  if (ONE_SHOT.has(anim.state)) {
    if (anim.time >= dur) requestState(anim, 'idle');
    else return anim;
  }

  // turn: inversão brusca de direção
  const f = char && char.facing;
  if (f && anim.lastFacing && speed > TURN_SPEED_MIN && ['walk', 'run'].includes(anim.state)) {
    if (f.x * anim.lastFacing.x + f.y * anim.lastFacing.y < TURN_DOT) {
      anim.lastFacing = { x: f.x, y: f.y };
      requestState(anim, 'turn');
      return anim;
    }
  }
  if (f) anim.lastFacing = { x: f.x, y: f.y };

  // locomoção por velocidade
  if (['idle', 'walk', 'run', 'land', 'turn', 'hurt'].includes(anim.state)) {
    const want = speed < IDLE_SPEED ? 'idle' : speed > RUN_SPEED_MIN ? 'run' : 'walk';
    if (want !== anim.state) requestState(anim, want);
  }
  return anim;
}

module.exports = { STATES, MIN_TIME, TRANSITIONS, createAnimation, canTransition, requestState, updateAnimation };

};
defs["camera"] = function (module, exports, require) {
'use strict';
// Câmera (pura, passo fixo, sem DOM/engine). Estado: { focus:{x,y}, pos:{x,y}, height, distance, yaw (rad), shake 0..1, offset:{x,y}, time }.
// Alvo: { pos:{x,y}, facing?:{x,y} }. `shake(cam, intensity)` recebe vfx.screen_shake (0..1) das reações.
// Valores PROVISÓRIOS (ajustar em playtest):
//   modo        distância  altura  suavização(1/s)  avanço do enquadramento (m à frente do facing)
//   exploration    8.0      5.0        6                 1.5
//   combat        10.0      7.0       10                 0.5
//   narrative      4.0      2.0        3                 0
//   Seguimento exponencial: alpha = 1 - exp(-k*dt) (independente de FPS). Rotação (yaw) com a mesma suavização.
//   Colisão: amostra o raio foco->câmera; se há obstáculo, aproxima com margem 0.3 m (distância mínima 1.0 m);
//   aproxima instantaneamente e afasta suavemente (rate 4/s).
//   Tremor: amplitude máx 0.4 m x intensidade; decai 2.0 intensidade/s. Acessibilidade (reduceMotion): sem suavização e sem tremor.
const MODES = {
  exploration: { distance: 8, height: 5, smooth: 6, lead: 1.5 },
  combat: { distance: 10, height: 7, smooth: 10, lead: 0.5 },
  narrative: { distance: 4, height: 2, smooth: 3, lead: 0 },
};
const SHAKE_MAX = 0.4;
const SHAKE_DECAY = 2.0;
const MIN_DISTANCE = 1.0;
const COLLISION_MARGIN = 0.3;
const RECOVER_RATE = 4;
const SAMPLES = 24;

function createCamera(extra = {}) {
  return { focus: { x: 0, y: 0 }, pos: { x: 0, y: 0 }, height: 5, distance: 8, yaw: 0, shake: 0, offset: { x: 0, y: 0 }, time: 0, mode: 'exploration', ...extra };
}

const alphaFor = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function inside(p, c) {
  if (c.type === 'circle') return Math.hypot(p.x - c.x, p.y - c.y) <= c.r;
  return p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
}

// Maior distância livre (0..maxD) do foco ao longo de dir.
function freeDistance(focus, dir, maxD, colliders) {
  for (let i = 1; i <= SAMPLES; i++) {
    const d = (maxD * i) / SAMPLES;
    const p = { x: focus.x + dir.x * d, y: focus.y + dir.y * d };
    if (colliders.some((c) => inside(p, c))) return Math.max(0, (maxD * (i - 1)) / SAMPLES);
  }
  return maxD;
}

function shake(cam, intensity) {
  const v = Math.max(0, Math.min(1, Number(intensity) || 0));
  cam.shake = Math.max(cam.shake || 0, v);
  return cam;
}

// opts: { colliders, yaw (rad alvo), reduceMotion }
function stepCamera(cam, target, dt, mode = 'exploration', opts = {}) {
  const cfg = MODES[mode] || MODES.exploration;
  const reduce = !!opts.reduceMotion;
  cam.mode = MODES[mode] ? mode : 'exploration';
  cam.time += dt;

  // enquadramento: ponto de foco levemente à frente de quem se move
  const f = target.facing || { x: 0, y: 0 };
  const fl = Math.hypot(f.x, f.y) || 1;
  const goal = { x: target.pos.x + (f.x / fl) * cfg.lead, y: target.pos.y + (f.y / fl) * cfg.lead };
  const a = reduce ? 1 : alphaFor(cfg.smooth, dt);
  cam.focus = { x: cam.focus.x + (goal.x - cam.focus.x) * a, y: cam.focus.y + (goal.y - cam.focus.y) * a };
  cam.height += (cfg.height - cam.height) * a;

  if (opts.yaw != null) cam.yaw = wrap(cam.yaw + wrap(opts.yaw - cam.yaw) * a);

  // distância desejada com limite por colisão
  const dir = { x: -Math.cos(cam.yaw), y: -Math.sin(cam.yaw) };
  let wanted = cfg.distance;
  if (opts.colliders && opts.colliders.length) {
    const free = freeDistance(cam.focus, dir, cfg.distance, opts.colliders);
    wanted = Math.max(MIN_DISTANCE, Math.min(cfg.distance, free - COLLISION_MARGIN));
  }
  if (wanted < cam.distance || reduce) cam.distance = wanted;
  else cam.distance += (wanted - cam.distance) * alphaFor(RECOVER_RATE, dt);
  cam.pos = { x: cam.focus.x + dir.x * cam.distance, y: cam.focus.y + dir.y * cam.distance };

  // tremor
  if (reduce) { cam.shake = 0; cam.offset = { x: 0, y: 0 }; }
  else {
    const s = cam.shake;
    cam.offset = { x: Math.sin(cam.time * 47) * SHAKE_MAX * s, y: Math.cos(cam.time * 61) * SHAKE_MAX * s };
    cam.shake = Math.max(0, s - SHAKE_DECAY * dt);
  }
  return cam;
}

module.exports = { MODES, SHAKE_MAX, createCamera, stepCamera, shake };

};
defs["environment"] = function (module, exports, require) {
'use strict';
// Ambiente (puro, passo fixo, sem aleatoriedade global): ciclo dia/noite, clima e vento compartilhado.
// env: { seed, time (s), hour 0-24, phase, light 0..1, weather, wind:{direction rad, strength 0..1} }.
// Todo sorteio usa mulberry32 com semente: mesmo seed => mesma sequência, independente do dt usado.
// Valores PROVISÓRIOS (ajustar em playtest):
//   Dia = 1200 s (configurável: dayLength); hora inicial 8 (startHour).
//   Fases: dawn 5-7h | day 7-18h | dusk 18-20h | night 20-5h.
//   Luz: night 0.15; dawn sobe 0.15->1; day 1; dusk desce 1->0.15. Clima reduz a luz (cloudy x0.85, rain x0.7, storm x0.5, fog x0.75).
//   Clima: cadeia de Markov sorteada a cada weatherInterval = 120 s (começa em 'clear'); matriz em WEATHER_CHAIN.
//   Vento: ruído de valor determinístico (direção muda a cada ~90 s, força a cada ~45 s) + base do clima
//          (clear 0.2, cloudy 0.35, rain 0.5, storm 0.9, fog 0.1), força suavizada (1/s = 0.5).
//   windHint = alinhamento (cos, só positivo) entre o vento e a direção do objetivo x força do vento.
const PHASES = { dawn: [5, 7], day: [7, 18], dusk: [18, 20] };
const NIGHT_LIGHT = 0.15;
const WEATHERS = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
const WEATHER_CHAIN = {
  clear: { clear: 0.6, cloudy: 0.25, rain: 0.05, storm: 0.0, fog: 0.1 },
  cloudy: { clear: 0.25, cloudy: 0.35, rain: 0.25, storm: 0.05, fog: 0.1 },
  rain: { clear: 0.1, cloudy: 0.3, rain: 0.35, storm: 0.2, fog: 0.05 },
  storm: { clear: 0.0, cloudy: 0.3, rain: 0.5, storm: 0.2, fog: 0.0 },
  fog: { clear: 0.3, cloudy: 0.3, rain: 0.1, storm: 0.0, fog: 0.3 },
};
const WEATHER_LIGHT = { clear: 1, cloudy: 0.85, rain: 0.7, storm: 0.5, fog: 0.75 };
const WIND_BASE = { clear: 0.2, cloudy: 0.35, rain: 0.5, storm: 0.9, fog: 0.1 };
const WEATHER_INTERVAL = 120;
const DIR_PERIOD = 90;
const STR_PERIOD = 45;
const WIND_SMOOTH = 0.5;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hashRand = (seed, salt, i) => mulberry32((seed ^ Math.imul(salt, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA6B)) >>> 0)();
function valueNoise(seed, salt, t) {
  const i = Math.floor(t), f = t - i;
  const s = f * f * (3 - 2 * f);
  const a = hashRand(seed, salt, i), b = hashRand(seed, salt, i + 1);
  return a + (b - a) * s;
}

function hourToPhase(h) {
  for (const [name, [a, b]] of Object.entries(PHASES)) if (h >= a && h < b) return name;
  return 'night';
}

function baseLight(h) {
  if (h >= 7 && h < 18) return 1;
  if (h >= 5 && h < 7) return NIGHT_LIGHT + (1 - NIGHT_LIGHT) * ((h - 5) / 2);
  if (h >= 18 && h < 20) return 1 - (1 - NIGHT_LIGHT) * ((h - 18) / 2);
  return NIGHT_LIGHT;
}

function nextWeather(current, rng) {
  const row = WEATHER_CHAIN[current];
  let r = rng(), acc = 0;
  for (const w of WEATHERS) { acc += row[w]; if (r < acc) return w; }
  return current;
}

// O rng é um fechamento e não sobrevive a JSON: se faltar, reconstrói pela semente repetindo os sorteios já feitos.
function ensureRng(env) {
  if (typeof env._weatherRng === 'function') return;
  env._weatherRng = mulberry32((env.seed ^ 0xA5A5A5A5) >>> 0);
  for (let i = 1; i < env._weatherSeq.length; i++) nextWeather(env._weatherSeq[i - 1], env._weatherRng);
}

function weatherAt(env, index) {
  ensureRng(env);
  // sequência pura: o k-ésimo estado depende só do seed (cache em env)
  while (env._weatherSeq.length <= index) {
    const prev = env._weatherSeq[env._weatherSeq.length - 1];
    env._weatherSeq.push(nextWeather(prev, env._weatherRng));
  }
  return env._weatherSeq[index];
}

function computeWind(env, dtSmooth) {
  const t = env.time;
  const dir = valueNoise(env.seed, 1, t / DIR_PERIOD) * Math.PI * 2;
  const base = WIND_BASE[env.weather];
  const target = clamp01(base + (valueNoise(env.seed, 2, t / STR_PERIOD) - 0.5) * 0.3);
  const k = dtSmooth == null ? 1 : 1 - Math.exp(-WIND_SMOOTH * dtSmooth);
  env.wind = { direction: dir, strength: env.wind.strength + (target - env.wind.strength) * k };
}

function refresh(env) {
  const day = env.dayLength;
  env.hour = (((env.startHour + (env.time / day) * 24) % 24) + 24) % 24;
  env.phase = hourToPhase(env.hour);
  env.light = clamp01(baseLight(env.hour) * WEATHER_LIGHT[env.weather]);
}

function createEnvironment({ seed = 1, dayLength = 1200, startHour = 8, weatherInterval = WEATHER_INTERVAL } = {}) {
  const env = {
    seed: seed >>> 0, dayLength, startHour, weatherInterval, time: 0, weather: 'clear',
    wind: { direction: 0, strength: 0 }, hour: 0, phase: 'day', light: 1,
    _weatherRng: mulberry32((seed ^ 0xA5A5A5A5) >>> 0), _weatherSeq: ['clear'],
  };
  refresh(env);
  computeWind(env, null);
  return env;
}

function stepEnvironment(env, dt) {
  env.time += dt;
  env.weather = weatherAt(env, Math.floor(env.time / env.weatherInterval));
  refresh(env);
  computeWind(env, dt);
  return env;
}

// 0..1: quanto o vento sopra na direção do objetivo (vento favorável = pista diegética de navegação).
function windHint(env, from, goal) {
  const dx = goal.x - from.x, dy = goal.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return 0;
  const cos = (Math.cos(env.wind.direction) * dx + Math.sin(env.wind.direction) * dy) / d;
  return clamp01(Math.max(0, cos) * env.wind.strength);
}

// 0..1: inclinação da vegetação em `pos` (força do vento com leve variação espacial/temporal).
function bendFactor(env, pos) {
  const wobble = 0.85 + 0.15 * Math.sin(env.time * 1.7 + pos.x * 0.9 + pos.y * 1.3);
  return clamp01(env.wind.strength * wobble);
}

module.exports = { WEATHERS, WEATHER_CHAIN, mulberry32, createEnvironment, stepEnvironment, windHint, bendFactor, hourToPhase };

};
var t = B.tables, meta = B.meta;
var asMap = function (o) { return new Map(Object.entries(o)); };
var data = {
  maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions), currencies: asMap(t.currencies), deities: asMap(t.deities), quests: asMap(t.quests), endings: asMap(t.endings), fauna: asMap(t.fauna), npcs: asMap(t.npcs), structures: asMap(t.structures), magic_constructions: asMap(t.magic_constructions), biomes: asMap(t.biomes) },
  raw: {
    elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
    spells: { categories: meta.spell_categories, mastery_grades: Object.keys(t.mastery_grades).sort().map(function (k) { return t.mastery_grades[k]; }) },
    items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }, recipes: { services: Object.keys(meta.services).map(function (k) { return meta.services[k]; }) }
  }
};
root.Aethelgard = { data: data, Combat: require('combat'), Statuses: require('statuses'), Equipment: require('equipment'), Position: require('position'), Summons: require('summons'), Crafting: require('crafting'), Progression: require('progression'), Survival: require('survival'), Inventory: require('inventory'), Economy: require('economy'), Reputation: require('reputation'), Quests: require('quests'), Save: require('save'), Storage: require('storage'), Encyclopedia: require('encyclopedia'), Device: require('device'), Input: require('input'), Quality: require('quality'), Loop: require('loop'), Character: require('character'), Animation: require('animation'), Camera: require('camera'), Environment: require('environment') };
})(typeof window !== 'undefined' ? window : globalThis);
