// Gerado por scripts/build-gdevelop.js. NÃO edite: rode `npm run build-gdevelop`.
(function (root) {
var B = {"format_version":1,"counts":{"elementos":20,"itens":80,"reliquias":5,"magias":31,"monstros":15,"receitas":7,"faccoes":8,"missoes":19},"tables":{"elements":{"ELEM_PHYSICAL":{"id":"ELEM_PHYSICAL","name":"Físico"},"ELEM_FIRE":{"id":"ELEM_FIRE","name":"Fogo"},"ELEM_WATER":{"id":"ELEM_WATER","name":"Água"},"ELEM_ICE":{"id":"ELEM_ICE","name":"Gelo"},"ELEM_ELECTRIC":{"id":"ELEM_ELECTRIC","name":"Eletricidade"},"ELEM_EARTH":{"id":"ELEM_EARTH","name":"Terra"},"ELEM_AIR":{"id":"ELEM_AIR","name":"Ar"},"ELEM_NATURE":{"id":"ELEM_NATURE","name":"Natureza"},"ELEM_LIGHT":{"id":"ELEM_LIGHT","name":"Luz"},"ELEM_DARK":{"id":"ELEM_DARK","name":"Trevas"},"ELEM_SPIRIT":{"id":"ELEM_SPIRIT","name":"Espírito"},"ELEM_ARCANE":{"id":"ELEM_ARCANE","name":"Arcano"},"ELEM_BLOOD":{"id":"ELEM_BLOOD","name":"Sangue"},"ELEM_SOUND":{"id":"ELEM_SOUND","name":"Sonora"},"ELEM_TIME":{"id":"ELEM_TIME","name":"Temporal"},"ELEM_GRAVITY":{"id":"ELEM_GRAVITY","name":"Gravitacional"},"ELEM_CRYSTAL":{"id":"ELEM_CRYSTAL","name":"Cristalina"},"ELEM_DREAM":{"id":"ELEM_DREAM","name":"Sonhos"},"ELEM_VOID":{"id":"ELEM_VOID","name":"Vazio"},"ELEM_ASTRAL":{"id":"ELEM_ASTRAL","name":"Astral"}},"currencies":{"ITEM_COIN_COPPER":{"id":"ITEM_COIN_COPPER","name":"Moeda de Cobre","type":"currency","value_in_copper":1},"ITEM_COIN_SILVER":{"id":"ITEM_COIN_SILVER","name":"Moeda de Prata","type":"currency","value_in_copper":100},"ITEM_COIN_GOLD":{"id":"ITEM_COIN_GOLD","name":"Moeda de Ouro","type":"currency","value_in_copper":10000}},"items":{"ITEM_RAW_MEAT":{"id":"ITEM_RAW_MEAT","name":"Carne Crua","type":"material","rarity":"comum","quality":"normal","description":"Carne fresca de caça. Usada também no Ensopado de Caça.","stackable":true,"value_copper":8},"ITEM_SCORCHED_LEATHER":{"id":"ITEM_SCORCHED_LEATHER","name":"Couro Chamuscado","type":"material","rarity":"comum","quality":"normal","description":"Couro curtido pelas cinzas.","stackable":true,"value_copper":25},"ITEM_ASH_EYE":{"id":"ITEM_ASH_EYE","name":"Olho de Cinza","type":"material","rarity":"incomum","quality":"normal","description":"Olho vítreo que ainda parece ver.","stackable":true,"value_copper":180},"ITEM_WOLF_FANG":{"id":"ITEM_WOLF_FANG","name":"Presa de Lobo","type":"material","rarity":"comum","quality":"normal","description":"Presa afiada.","stackable":true,"value_copper":30},"ITEM_RUSTY_KNIFE":{"id":"ITEM_RUSTY_KNIFE","name":"Faca Enferrujada","type":"weapon","rarity":"comum","quality":"ruim","description":"Faca inicial, gasta pelo tempo.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","stats":{"attack":6},"durability":25,"value_copper":5},"ITEM_IRON_SWORD":{"id":"ITEM_IRON_SWORD","name":"Espada de Ferro Batido","type":"weapon","rarity":"comum","quality":"normal","description":"Lâmina simples e confiável.","slot":"main_hand","weapon_class":"sword","damage_type":"slashing","stats":{"attack":28},"value_copper":45,"requirements":{"attributes":{"strength":5}}},"ITEM_SACRED_WOOD_BOW":{"id":"ITEM_SACRED_WOOD_BOW","name":"Arco de Madeira Sagrada","type":"weapon","rarity":"incomum","quality":"boa","description":"Arco de madeira consagrada.","slot":"main_hand","weapon_class":"bow","damage_type":"piercing","stats":{"attack":48},"value_copper":180,"requirements":{"attributes":{"dexterity":10}},"special":{"damage_bonus_vs_corrupted":0.1}},"ITEM_INCA_OBSIDIAN_SPEAR":{"id":"ITEM_INCA_OBSIDIAN_SPEAR","name":"Lança de Obsidiana Inca","type":"weapon","rarity":"raro","quality":"excelente","description":"Lança de ponta vulcânica.","slot":"main_hand","weapon_class":"spear","damage_type":"piercing","culture":"Inca","stats":{"attack":95},"value_copper":850,"requirements":{"attributes":{"strength":16,"agility":12}},"special":{"ignore_defense_percent":{"ELEM_FIRE":0.15}}},"ITEM_BLACK_ASH_KATANA":{"id":"ITEM_BLACK_ASH_KATANA","name":"Katana da Cinza Negra","type":"weapon","rarity":"épico","quality":"excelente","description":"Lâmina forjada em cinza negra.","slot":"main_hand","weapon_class":"sword","damage_type":"slashing","culture":"Japonesa","stats":{"attack":165},"value_copper":14000,"requirements":{"attributes":{"dexterity":24,"spirit":14}},"special":{"bleed_bonus":0.2}},"ITEM_DWARF_MITHRIL_BREASTPLATE":{"id":"ITEM_DWARF_MITHRIL_BREASTPLATE","name":"Peitoral de Mithril Anão","type":"armor","rarity":"lendário","quality":"excelente","description":"Peitoral de mithril trabalhado por anões.","slot":"chest","armor_class":"heavy","culture":"Anã","stats":{"defense":190},"value_copper":65000,"requirements":{"attributes":{"strength":28,"vitality":20}},"resistances":{"ELEM_FIRE":0.25},"special":{"speed_percent":-0.05}},"ITEM_BOITATA_CLOAK":{"id":"ITEM_BOITATA_CLOAK","name":"Manto do Boitatá","type":"armor","rarity":"épico","quality":"boa","description":"Manto que arde sem queimar.","slot":"back","culture":"Brasileira","stats":{"defense":65},"resistances":{"ELEM_FIRE":0.6},"value_copper":22000,"requirements":{"attributes":{"intelligence":18}},"special":{"emits_light":true}},"ITEM_QUETZAL_WIND_BOOTS":{"id":"ITEM_QUETZAL_WIND_BOOTS","name":"Botas de Vento de Quetzal","type":"armor","rarity":"lendário","quality":"boa","description":"Botas leves como pluma.","slot":"feet","culture":"Asteca","stats":{"defense":50,"speed_percent":0.18},"value_copper":50000,"requirements":{"attributes":{"agility":26}},"special":{"fall_damage_percent":-0.5}},"ITEM_FERRADURA_EM_BRASA":{"id":"ITEM_FERRADURA_EM_BRASA","name":"Ferradura em Brasa","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":90,"value_provisional":true},"ITEM_ESSENCIA_DE_FOGO_MALDITO":{"id":"ITEM_ESSENCIA_DE_FOGO_MALDITO","name":"Essência de Fogo Maldito","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":90,"value_provisional":true},"ITEM_CRINA":{"id":"ITEM_CRINA","name":"Crina","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_002","value_copper":20,"value_provisional":true},"ITEM_MADEIRA_CORACAO_VIVA":{"id":"ITEM_MADEIRA_CORACAO_VIVA","name":"Madeira-Coração Viva","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":90,"value_provisional":true},"ITEM_OLHO_ESMERALDA":{"id":"ITEM_OLHO_ESMERALDA","name":"Olho Esmeralda","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":400,"value_provisional":true},"ITEM_GARRAS_DE_RAIZ":{"id":"ITEM_GARRAS_DE_RAIZ","name":"Garras de Raiz","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_003","value_copper":20,"value_provisional":true},"ITEM_ESCAMA_COM_GLIFOS":{"id":"ITEM_ESCAMA_COM_GLIFOS","name":"Escama com Glifos","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_CHIFRE_DE_CALCARIO":{"id":"ITEM_CHIFRE_DE_CALCARIO","name":"Chifre de Calcário","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_PEDRA_DE_RUNAS":{"id":"ITEM_PEDRA_DE_RUNAS","name":"Pedra de Runas","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_004","value_copper":90,"value_provisional":true},"ITEM_CAUDA_ETEREA":{"id":"ITEM_CAUDA_ETEREA","name":"Cauda Etérea","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":90,"value_provisional":true},"ITEM_OLHO_DE_RAPOSA_DOURADO":{"id":"ITEM_OLHO_DE_RAPOSA_DOURADO","name":"Olho de Raposa Dourado","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":400,"value_provisional":true},"ITEM_CRISTAL_DE_KITSUNE":{"id":"ITEM_CRISTAL_DE_KITSUNE","name":"Cristal de Kitsune","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_005","value_copper":90,"value_provisional":true},"ITEM_PENA_ARCO_IRIS":{"id":"ITEM_PENA_ARCO_IRIS","name":"Pena Arco-Íris","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":90,"value_provisional":true},"ITEM_ESCAMA_DE_VENTO":{"id":"ITEM_ESCAMA_DE_VENTO","name":"Escama de Vento","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":20,"value_provisional":true},"ITEM_CHIFRE_CELESTIAL":{"id":"ITEM_CHIFRE_CELESTIAL","name":"Chifre Celestial","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_006","value_copper":400,"value_provisional":true},"ITEM_PRESA_DE_SABRE":{"id":"ITEM_PRESA_DE_SABRE","name":"Presa de Sabre","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":90,"value_provisional":true},"ITEM_PELE_ESPESSA_DE_GELO":{"id":"ITEM_PELE_ESPESSA_DE_GELO","name":"Pele Espessa de Gelo","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":20,"value_provisional":true},"ITEM_GARRA_AFIADA":{"id":"ITEM_GARRA_AFIADA","name":"Garra Afiada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_007","value_copper":20,"value_provisional":true},"ITEM_BANDAGEM_AMALDICOADA":{"id":"ITEM_BANDAGEM_AMALDICOADA","name":"Bandagem Amaldiçoada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":20,"value_provisional":true},"ITEM_PRESA_DE_CHACAL":{"id":"ITEM_PRESA_DE_CHACAL","name":"Presa de Chacal","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":90,"value_provisional":true},"ITEM_OLHO_DE_ANUBIS":{"id":"ITEM_OLHO_DE_ANUBIS","name":"Olho de Anúbis","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_008","value_copper":400,"value_provisional":true},"ITEM_CHIFRE_DE_ONI_PARTIDO":{"id":"ITEM_CHIFRE_DE_ONI_PARTIDO","name":"Chifre de Oni Partido","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":90,"value_provisional":true},"ITEM_FERRO_VULCANICO":{"id":"ITEM_FERRO_VULCANICO","name":"Ferro Vulcânico","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":20,"value_provisional":true},"ITEM_CORACAO_DE_FURIA":{"id":"ITEM_CORACAO_DE_FURIA","name":"Coração de Fúria","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"MOB_009","value_copper":400,"value_provisional":true},"ITEM_OLHO_DE_FOGO_DO_BOITATA":{"id":"ITEM_OLHO_DE_FOGO_DO_BOITATA","name":"Olho de Fogo do Boitatá","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":90,"value_provisional":true},"ITEM_ESCAMA_INCANDESCENTE":{"id":"ITEM_ESCAMA_INCANDESCENTE","name":"Escama Incandescente","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":20,"value_provisional":true},"ITEM_GAS_DO_PANTANO":{"id":"ITEM_GAS_DO_PANTANO","name":"Gás do Pântano","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"MOB_010","value_copper":90,"value_provisional":true},"ITEM_CORACAO_DE_MITHRIL_FUNDIDO":{"id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","name":"Coração de Mithril Fundido","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":2500,"value_provisional":true},"ITEM_OLHO_DO_LEVIATA":{"id":"ITEM_OLHO_DO_LEVIATA","name":"Olho do Leviatã","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":400,"value_provisional":true},"ITEM_ESCAMA_BLINDADA":{"id":"ITEM_ESCAMA_BLINDADA","name":"Escama Blindada","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_001","value_copper":20,"value_provisional":true},"ITEM_TINTA_ABISSAL":{"id":"ITEM_TINTA_ABISSAL","name":"Tinta Abissal","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":20,"value_provisional":true},"ITEM_OLHO_DO_KRAKEN":{"id":"ITEM_OLHO_DO_KRAKEN","name":"Olho do Kraken","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":400,"value_provisional":true},"ITEM_PEROLA_DAS_PROFUNDEZAS":{"id":"ITEM_PEROLA_DAS_PROFUNDEZAS","name":"Pérola das Profundezas","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"BOSS_002","value_copper":90,"value_provisional":true},"ITEM_CORACAO_DE_ESMERALDA_VIVA":{"id":"ITEM_CORACAO_DE_ESMERALDA_VIVA","name":"Coração de Esmeralda Viva","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":2500,"value_provisional":true},"ITEM_RAIZ_ANCESTRAL":{"id":"ITEM_RAIZ_ANCESTRAL","name":"Raiz Ancestral","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":20,"value_provisional":true},"ITEM_JADE_MAIA":{"id":"ITEM_JADE_MAIA","name":"Jade Maia","type":"material","rarity":"comum","quality":"normal","description":"Material de criatura.","source":"BOSS_003","value_copper":20,"value_provisional":true},"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA":{"id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","name":"Fragmento da Trama Partida","type":"material","rarity":"épico","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":2500,"value_provisional":true},"ITEM_ESSENCIA_DA_AURORA":{"id":"ITEM_ESSENCIA_DA_AURORA","name":"Essência da Aurora","type":"material","rarity":"incomum","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":90,"value_provisional":true},"ITEM_OLHO_DO_ESPECTRO":{"id":"ITEM_OLHO_DO_ESPECTRO","name":"Olho do Espectro","type":"material","rarity":"raro","quality":"normal","description":"Material de criatura.","source":"BOSS_004","value_copper":400,"value_provisional":true},"ITEM_MINERIO_DE_FERRO":{"id":"ITEM_MINERIO_DE_FERRO","name":"Minério de Ferro","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_MADEIRA_TEMPERADA":{"id":"ITEM_MADEIRA_TEMPERADA","name":"Madeira Temperada","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_PEDRA":{"id":"ITEM_PEDRA","name":"Pedra","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ERVA_SOLAR":{"id":"ITEM_ERVA_SOLAR","name":"Erva Solar","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_AGUA_PURIFICADA":{"id":"ITEM_AGUA_PURIFICADA","name":"Água Purificada","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting. Também pode ser bebida: restaura 45% de sede.","effect":{"thirst_restore_percent":0.45},"value_copper":20,"value_provisional":true},"ITEM_COGUMELO_LUMINOSO":{"id":"ITEM_COGUMELO_LUMINOSO","name":"Cogumelo Luminoso","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ERVA_DO_PANTANO":{"id":"ITEM_ERVA_DO_PANTANO","name":"Erva do Pântano","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_FRUTA_DE_CINZA":{"id":"ITEM_FRUTA_DE_CINZA","name":"Fruta de Cinza","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_ESSENCIA_DE_FOGO_FATUO":{"id":"ITEM_ESSENCIA_DE_FOGO_FATUO","name":"Essência de Fogo Fátuo","type":"material","rarity":"comum","quality":"normal","description":"Material de crafting.","value_copper":20,"value_provisional":true},"ITEM_BARRA_DE_MITHRIL":{"id":"ITEM_BARRA_DE_MITHRIL","name":"Barra de Mithril","type":"material","rarity":"raro","quality":"normal","description":"Material de crafting.","value_copper":400,"value_provisional":true},"ITEM_PELE_VERMELHA_ESPESSA":{"id":"ITEM_PELE_VERMELHA_ESPESSA","name":"Pele Vermelha Espessa","type":"material","rarity":"incomum","quality":"normal","description":"Material de crafting.","source":"Oni (ver PDF seção 10)","value_copper":90,"value_provisional":true},"ITEM_FACA_DE_CACA_SIMPLES":{"id":"ITEM_FACA_DE_CACA_SIMPLES","name":"Faca de Caça Simples","type":"weapon","rarity":"comum","quality":"normal","description":"Faca entregue por Mira Alvenor.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","stats":{"attack":10},"value_copper":15,"value_provisional":true},"ITEM_POCAO_DE_VIDA_SIMPLES":{"id":"ITEM_POCAO_DE_VIDA_SIMPLES","name":"Poção de Vida Simples","type":"potion","rarity":"comum","quality":"normal","description":"Restaura 120 de HP imediatamente.","effect":{"restore_hp":120},"value_copper":15},"ITEM_ELIXIR_DE_VISAO_NOTURNA":{"id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","name":"Elixir de Visão Noturna","type":"potion","rarity":"incomum","quality":"normal","description":"Concede visão clara no escuro por 15 minutos.","effect":{"night_vision_seconds":900},"value_copper":65},"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA":{"id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","name":"Antídoto da Névoa Vermelha","type":"potion","rarity":"raro","quality":"normal","description":"Cura envenenamento e a doença Névoa Vermelha.","effect":{"cure":"nevoa_vermelha"},"value_copper":250},"ITEM_ENSOPADO_DE_CACA":{"id":"ITEM_ENSOPADO_DE_CACA","name":"Ensopado de Caça","type":"food","rarity":"comum","quality":"normal","description":"Restaura 55% de fome e regenera 5 HP/s por 10 minutos.","effect":{"hunger_restore_percent":0.55,"hp_regen_per_sec":5},"value_copper":12},"ITEM_CAJADO_DE_MADEIRA_SIMPLES":{"id":"ITEM_CAJADO_DE_MADEIRA_SIMPLES","name":"Cajado de Madeira Simples","type":"weapon","rarity":"comum","quality":"normal","description":"Cajado de madeira lisa, bom para quem começa a canalizar.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":18,"mana_cost_reduction":0.05},"requirements":{"attributes":{"intelligence":5}},"value_copper":60},"ITEM_CAJADO_DE_BRASA_DO_BOITATA":{"id":"ITEM_CAJADO_DE_BRASA_DO_BOITATA","name":"Cajado de Brasa do Boitatá","type":"weapon","rarity":"raro","quality":"boa","description":"Madeira que guarda uma brasa viva em seu núcleo.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_FIRE","stats":{"magic":65,"mana_cost_reduction":0.1},"requirements":{"attributes":{"intelligence":16,"wisdom":12}},"value_copper":900},"ITEM_CAJADO_DAS_MARES_DE_IARA":{"id":"ITEM_CAJADO_DAS_MARES_DE_IARA","name":"Cajado das Marés de Iara","type":"weapon","rarity":"raro","quality":"boa","description":"Cajado coberto de sal e conchas que sussurram com a maré.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_WATER","stats":{"magic":62,"mana_cost_reduction":0.1},"requirements":{"attributes":{"intelligence":16,"spirit":12}},"value_copper":880},"ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL":{"id":"ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL","name":"Cajado da Tempestade Celestial","type":"weapon","rarity":"épico","quality":"excelente","description":"Um raio preso em cristal, sempre prestes a escapar.","slot":"main_hand","weapon_class":"staff","damage_type":"magic","element":"ELEM_ELECTRIC","stats":{"magic":115,"mana_cost_reduction":0.15},"requirements":{"attributes":{"intelligence":24,"wisdom":18}},"value_copper":15000},"ITEM_VARINHA_DE_CRISTAL_ARCANO":{"id":"ITEM_VARINHA_DE_CRISTAL_ARCANO","name":"Varinha de Cristal Arcano","type":"weapon","rarity":"incomum","quality":"boa","description":"Varinha leve com um cristal que vibra em resposta ao Arcano.","slot":"main_hand","weapon_class":"wand","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":34},"requirements":{"attributes":{"intelligence":10}},"value_copper":220},"ITEM_GRIMORIO_DE_PEDRA_VIVA":{"id":"ITEM_GRIMORIO_DE_PEDRA_VIVA","name":"Grimório de Pedra Viva","type":"weapon","rarity":"épico","quality":"excelente","description":"Páginas de pedra polida que se reescrevem sozinhas.","slot":"off_hand","weapon_class":"grimoire","damage_type":"magic","element":"ELEM_ARCANE","stats":{"magic":55,"mana_cost_reduction":0.12},"requirements":{"attributes":{"intelligence":22,"wisdom":16}},"value_copper":18000},"ITEM_MACHADO_DE_GUERRA_NORDICO":{"id":"ITEM_MACHADO_DE_GUERRA_NORDICO","name":"Machado de Guerra Nórdico","type":"weapon","rarity":"incomum","quality":"boa","description":"Machado de lâmina larga, feito para guerras no gelo.","slot":"main_hand","weapon_class":"axe","damage_type":"slashing","stats":{"attack":58},"requirements":{"attributes":{"strength":12}},"value_copper":260},"ITEM_MARTELO_DE_FERROPROFUNDO":{"id":"ITEM_MARTELO_DE_FERROPROFUNDO","name":"Martelo de Ferroprofundo","type":"weapon","rarity":"raro","quality":"boa","description":"Martelo forjado nas profundezas, pesado o bastante para quebrar gelo e pedra.","slot":"main_hand","weapon_class":"hammer","damage_type":"blunt","stats":{"attack":108},"special":{"damage_bonus_vs":{"value":0.2,"statuses":["frozen"],"elements":["ELEM_EARTH"]}},"requirements":{"attributes":{"strength":20,"resistance":12}},"value_copper":950},"ITEM_FOICE_DO_CREPUSCULO":{"id":"ITEM_FOICE_DO_CREPUSCULO","name":"Foice do Crepúsculo","type":"weapon","rarity":"épico","quality":"excelente","description":"Lâmina curva que colhe luz e deixa sombra no lugar.","slot":"main_hand","weapon_class":"scythe","damage_type":"slashing","element":"ELEM_DARK","stats":{"attack":145,"spirit":12},"requirements":{"attributes":{"strength":18,"dexterity":20}},"value_copper":16500},"ITEM_ADAGAS_GEMEAS_DA_SOMBRA":{"id":"ITEM_ADAGAS_GEMEAS_DA_SOMBRA","name":"Adagas Gêmeas da Sombra","type":"weapon","rarity":"raro","quality":"boa","description":"Par de adagas que se movem como uma só sombra.","slot":"main_hand","weapon_class":"dagger","damage_type":"piercing","element":"ELEM_DARK","stats":{"attack":82},"special":{"speed_percent":0.08},"requirements":{"attributes":{"dexterity":18,"agility":14}},"value_copper":920}},"relics":{"RELIC_001":{"id":"RELIC_001","name":"Lâmina do Crepúsculo Partido","type":"weapon","slot":"main_hand","elements":["ELEM_LIGHT","ELEM_DARK"],"unique_per_server":true,"stats":{"attack":420},"requirements":{"attributes":{"wisdom":15,"strength":25}},"curse":{"effect":"drain_max_vitality_per_hour","value":1,"description":"Drena 1 de Vitalidade máxima por hora de uso.","note":"Reforja de Dorn reduz o dreno pela metade."},"voice":"Você carrega um pedaço de sol e um pedaço de noite. Eu sei o que isso custa. Me empunhe, e eu pago sua força com a sua vida, um dia de cada vez.","weapon_class":"longsword","damage_type":"slashing","tier":"mítico","special":{"alternates_elements":["ELEM_LIGHT","ELEM_DARK"],"damage_bonus_vs_dimensional":0.25}},"RELIC_002":{"id":"RELIC_002","name":"Grilhão do Leviatã Adormecido","type":"armor","slot":"shield","elements":["ELEM_WATER"],"unique_per_server":true,"stats":{"defense":310},"requirements":{"attributes":{"strength":40,"resistance":35}},"curse":{"effect":"speed_penalty_and_stamina_cost","speed_percent":-0.18,"swim_dodge_stamina_multiplier":2,"description":"-18% velocidade; dobra o custo de stamina ao nadar/esquivar."},"voice":"Fique firme como o fundo do abismo. Quem corre da tempestade não merece segurar a maré.","tier":"mítico","special":{"resistances":{"ELEM_FIRE":0.7},"on_block":"vapor_wave"}},"RELIC_003":{"id":"RELIC_003","name":"Coroa das Mil Vozes","type":"armor","slot":"head","elements":["ELEM_ARCANE"],"unique_per_server":true,"stats":{"intelligence":35,"wisdom":35,"mana_cost_reduction":0.2},"requirements":{"attributes":{"intelligence":45,"spirit":30}},"curse":{"effect":"block_random_spell_on_death","duration_seconds":3600,"spells_blocked":1,"description":"Ao morrer, bloqueia 1 magia aleatória por 1 hora.","extra":"reduz percepção sonora"},"voice":"Todos os segredos de Aethelgard cabem na sua cabeça. Só não prometa que ainda haverá espaço para lembrar do seu próprio nome.","tier":"ancestral","special":{"mana_cost_reduction":0.2,"reveals_invisible":true}},"RELIC_004":{"id":"RELIC_004","name":"Arco de Penas do Quetzal","type":"weapon","slot":"main_hand","elements":["ELEM_AIR","ELEM_ELECTRIC"],"unique_per_server":true,"stats":{"attack":340},"requirements":{"attributes":{"dexterity":40,"agility":30}},"curse":{"effect":"damage_penalty_in_caves_or_underwater","damage_percent":-0.5,"requires_hydration_above":0.5,"description":"-50% de dano em cavernas/subaquático; exige hidratação acima de 50%."},"voice":"Mire acima das nuvens. A terra prende os pés, mas o vento cobra o fôlego de quem o comanda.","weapon_class":"longbow","damage_type":"piercing","tier":"lendário","special":{"projectile_elements":["ELEM_AIR","ELEM_ELECTRIC"],"range_bonus":0.4}},"RELIC_005":{"id":"RELIC_005","name":"Anel do Rei Partido","type":"accessory","slot":"ring","elements":["ELEM_DARK","ELEM_BLOOD"],"unique_per_server":true,"stats":{"spirit":40},"requirements":{"attributes":{"spirit":35},"reputation":{"deity_id":"DEITY_SOLARA","state":"hostil"}},"curse":{"effect":"block_light_blessings_and_potion_heal_penalty","potion_heal_percent":-0.15,"description":"Bloqueia bênçãos de Luz e -15% de cura de poções comuns."},"voice":"Eles te chamam de amaldiçoado porque ainda têm medo de perder o controle. Me coloque no dedo e pare de pedir permissão aos deuses.","tier":"mítico/infernal","special":{"extra_summon":1,"damage_bonus":{"ELEM_DARK":0.3,"ELEM_BLOOD":0.3}}}},"spells":{"SPELL_001":{"id":"SPELL_001","name":"Lança Solar","school":"ELEM_FIRE","grade":1,"cost":25,"cost_type":"mana","cooldown_seconds":4,"description":"Dano de Fogo e Queimadura (5s).","effects":[{"type":"damage"},{"type":"status","status":"burn","duration":5}],"base_power":35},"SPELL_002":{"id":"SPELL_002","name":"Maré Cortante","school":"ELEM_WATER","grade":1,"cost":22,"cost_type":"mana","cooldown_seconds":4,"description":"Dano em linha; aplica estado Molhado.","effects":[{"type":"damage_line"},{"type":"status","status":"wet"}],"base_power":30},"SPELL_003":{"id":"SPELL_003","name":"Prisão de Geada","school":"ELEM_ICE","grade":2,"cost":35,"cost_type":"mana","cooldown_seconds":10,"description":"Congela por 2,5s se o alvo estiver Molhado.","effects":[{"type":"status","status":"freeze","duration":2.5,"requires_status":"wet"}],"base_power":40},"SPELL_004":{"id":"SPELL_004","name":"Relâmpago em Cadeia","school":"ELEM_ELECTRIC","grade":3,"cost":45,"cost_type":"mana","cooldown_seconds":8,"description":"Salta entre até 3 inimigos (extra em molhados).","effects":[{"type":"chain","max_targets":3,"bonus_vs_status":"wet"}],"base_power":55},"SPELL_005":{"id":"SPELL_005","name":"Muralha de Obsidiana","school":"ELEM_EARTH","grade":2,"cost":30,"cost_type":"mana","cooldown_seconds":12,"description":"Barreira destrutível; aterra raios inimigos.","effects":[{"type":"barrier","destructible":true,"grounds":"ELEM_ELECTRIC"}],"base_power":0},"SPELL_006":{"id":"SPELL_006","name":"Corte de Vácuo","school":"ELEM_AIR","grade":1,"cost":20,"cost_type":"mana","cooldown_seconds":3,"description":"Dano rápido, empurrão e aceleração.","effects":[{"type":"damage"},{"type":"knockback"},{"type":"haste"}],"base_power":28},"SPELL_007":{"id":"SPELL_007","name":"Raízes Prisioneiras","school":"ELEM_NATURE","grade":2,"cost":32,"cost_type":"mana","cooldown_seconds":9,"description":"Imobiliza e causa dano de espinhos/veneno.","effects":[{"type":"status","status":"root"},{"type":"dot","damage_type":"thorn_poison"}],"base_power":38},"SPELL_008":{"id":"SPELL_008","name":"Pulso de Aurora","school":"ELEM_LIGHT","grade":3,"cost":40,"cost_type":"mana","cooldown_seconds":14,"description":"Cura aliados e purifica maldições.","effects":[{"type":"heal_allies"},{"type":"cleanse","target":"curse"}],"base_power":45},"SPELL_009":{"id":"SPELL_009","name":"Vórtice do Crepúsculo","school":"ELEM_DARK","grade":4,"cost":55,"cost_type":"mana","cooldown_seconds":16,"description":"Puxa inimigos, aplica Cegueira e Silêncio (3s).","effects":[{"type":"pull"},{"type":"status","status":"blind","duration":3},{"type":"status","status":"silence","duration":3}],"base_power":65},"SPELL_010":{"id":"SPELL_010","name":"Convocar Sombra","school":"ELEM_SPIRIT","grade":4,"cost":70,"cost_type":"mana","cooldown_seconds":25,"description":"Invoca criatura derrotada por 45s.","effects":[{"type":"summon","source":"defeated_creature","duration":45,"stat_percent":0.4,"max_active":1,"attack_interval":2}],"base_power":0},"SPELL_011":{"id":"SPELL_011","name":"Fenda Dimensional","school":"ELEM_ARCANE","grade":5,"cost":90,"cost_type":"mana","cooldown_seconds":30,"description":"Teletransporte curto ou ampliação de alcance.","effects":[{"type":"teleport_or_range_boost","max_distance":10,"default_retreat":5}],"base_power":0},"SPELL_012":{"id":"SPELL_012","name":"Pacto Carmesim","school":"ELEM_BLOOD","grade":6,"cost":0.15,"cost_type":"hp_percent","cooldown_seconds":20,"description":"Converte vitalidade em +40% Dano Mágico (10s).","effects":[{"type":"buff","stat":"magic_damage_percent","value":0.4,"duration":10}],"base_power":0},"SPELL_013":{"id":"SPELL_013","name":"Chuva de Meteoro Solar","school":"ELEM_FIRE","grade":5,"cost":75,"cost_type":"mana","cooldown_seconds":18,"description":"Meteoros de fogo caem sobre a área e deixam Queimadura (6s).","effects":[{"type":"damage_aoe","radius":4},{"type":"status","status":"burn","duration":6}],"base_power":95},"SPELL_014":{"id":"SPELL_014","name":"Tsunami Abissal","school":"ELEM_WATER","grade":5,"cost":70,"cost_type":"mana","cooldown_seconds":16,"description":"Onda gigante que causa dano em área, aplica Molhado e empurra os inimigos.","effects":[{"type":"damage_aoe","radius":4},{"type":"status","status":"wet"},{"type":"knockback"}],"base_power":85},"SPELL_015":{"id":"SPELL_015","name":"Estalactite Glacial","school":"ELEM_ICE","grade":3,"cost":42,"cost_type":"mana","cooldown_seconds":8,"description":"Lança de gelo perfurante que causa Lentidão (4s).","effects":[{"type":"damage"},{"type":"pierce"},{"type":"status","status":"slow","duration":4}],"base_power":55},"SPELL_016":{"id":"SPELL_016","name":"Tempestade de Raios","school":"ELEM_ELECTRIC","grade":5,"cost":80,"cost_type":"mana","cooldown_seconds":20,"description":"Raios em área; causam +25% de dano em alvos com Aura de Água (molhados).","effects":[{"type":"damage_aoe","bonus_vs_aura":"ELEM_WATER","bonus_value":0.25,"radius":4}],"base_power":100},"SPELL_017":{"id":"SPELL_017","name":"Terremoto Ancestral","school":"ELEM_EARTH","grade":4,"cost":60,"cost_type":"mana","cooldown_seconds":14,"description":"Abalo contundente em área que atordoa levemente (1,5s).","effects":[{"type":"damage_aoe","damage_type":"blunt","radius":4},{"type":"status","status":"stun","duration":1.5}],"base_power":75},"SPELL_018":{"id":"SPELL_018","name":"Olho do Furacão","school":"ELEM_AIR","grade":4,"cost":58,"cost_type":"mana","cooldown_seconds":15,"description":"Puxa e dispersa os inimigos e causa dano contínuo (6s).","effects":[{"type":"pull"},{"type":"dot","damage_type":"wind","duration":6,"dps_percent_of_hit":0.1}],"base_power":68},"SPELL_019":{"id":"SPELL_019","name":"Sopro da Floresta","school":"ELEM_NATURE","grade":3,"cost":38,"cost_type":"mana","cooldown_seconds":12,"description":"Cura leve em área e remove veneno.","effects":[{"type":"heal_allies"},{"type":"cleanse","target":"poison"}],"base_power":45},"SPELL_020":{"id":"SPELL_020","name":"Julgamento de Solara","school":"ELEM_LIGHT","grade":6,"cost":95,"cost_type":"mana","cooldown_seconds":24,"description":"Dano sagrado em área; +25% contra mortos-vivos e demônios.","effects":[{"type":"damage_aoe","radius":4},{"type":"bonus_vs_tags","tags":["undead","demon"],"value":0.25}],"base_power":120},"SPELL_021":{"id":"SPELL_021","name":"Passo das Sombras","school":"ELEM_DARK","grade":2,"cost":28,"cost_type":"mana","cooldown_seconds":8,"description":"Teletransporte curto para trás do alvo e furtividade breve (3s).","effects":[{"type":"teleport","distance":"short","position":"behind_target","behind_distance":1.5},{"type":"status","status":"stealth","duration":3}],"base_power":0},"SPELL_022":{"id":"SPELL_022","name":"Legião do Abismo","school":"ELEM_SPIRIT","grade":6,"cost":110,"cost_type":"mana","cooldown_seconds":35,"description":"Invoca até 2 sombras ao mesmo tempo por 35s.","effects":[{"type":"summon","source":"abyss_shadows","max_active":2,"duration":35,"count":2,"hp_percent_of_caster":0.25,"attack_percent_of_magic":0.5,"attack_interval":2,"element":"ELEM_SPIRIT"}],"base_power":0},"SPELL_023":{"id":"SPELL_023","name":"Singularidade Arcana","school":"ELEM_ARCANE","grade":7,"cost":130,"cost_type":"mana","cooldown_seconds":40,"description":"Dano arcano massivo em área.","effects":[{"type":"damage_aoe","radius":4}],"base_power":150},"SPELL_024":{"id":"SPELL_024","name":"Dreno Vital","school":"ELEM_BLOOD","grade":3,"cost":0.08,"cost_type":"hp_percent","cooldown_seconds":10,"description":"Causa dano e recupera 40% do dano causado em HP.","effects":[{"type":"damage"},{"type":"lifesteal","value":0.4}],"base_power":52},"SPELL_025":{"id":"SPELL_025","name":"Onda de Ressonância","school":"ELEM_SOUND","grade":3,"cost":40,"cost_type":"mana","cooldown_seconds":9,"description":"Onda sonora que vibra no alvo e o deixa Atordoado (1s).","effects":[{"type":"damage"},{"type":"status","status":"stun","duration":1}],"base_power":52},"SPELL_026":{"id":"SPELL_026","name":"Retrocesso Temporal","school":"ELEM_TIME","grade":4,"cost":55,"cost_type":"mana","cooldown_seconds":14,"description":"Distorce o tempo do alvo e causa Lentidão (4s).","effects":[{"type":"damage"},{"type":"status","status":"slow","duration":4}],"base_power":60},"SPELL_027":{"id":"SPELL_027","name":"Poço Gravitacional","school":"ELEM_GRAVITY","grade":4,"cost":58,"cost_type":"mana","cooldown_seconds":15,"description":"Campo de gravidade que puxa o alvo e o esmaga.","effects":[{"type":"damage"},{"type":"pull"}],"base_power":66},"SPELL_028":{"id":"SPELL_028","name":"Lança de Cristal","school":"ELEM_CRYSTAL","grade":3,"cost":38,"cost_type":"mana","cooldown_seconds":8,"description":"Estilhaço cristalino perfurante.","effects":[{"type":"damage"},{"type":"pierce"}],"base_power":50},"SPELL_029":{"id":"SPELL_029","name":"Pesadelo Compartilhado","school":"ELEM_DREAM","grade":3,"cost":36,"cost_type":"mana","cooldown_seconds":10,"description":"Projeta um pesadelo na mente do alvo e causa dano contínuo por 5s.","effects":[{"type":"damage"},{"type":"dot","damage_type":"magic","duration":5,"dps_percent_of_hit":0.1}],"base_power":46},"SPELL_030":{"id":"SPELL_030","name":"Anulação do Vazio","school":"ELEM_VOID","grade":5,"cost":78,"cost_type":"mana","cooldown_seconds":20,"description":"Rasga o espaço e causa dano em área.","effects":[{"type":"damage_aoe","radius":4}],"base_power":90},"SPELL_031":{"id":"SPELL_031","name":"Chuva de Estrelas","school":"ELEM_ASTRAL","grade":4,"cost":60,"cost_type":"mana","cooldown_seconds":13,"description":"Fragmentos estelares caem sobre o alvo.","effects":[{"type":"damage"}],"base_power":70}},"monsters":{"MOB_001":{"id":"MOB_001","name":"Lobo-de-Cinza","level":3,"rarity":"comum","regions":["REGION_ENCOSTA_DAS_CINZAS","REGION_VALE_DOURADO"],"stats":{"hp":180,"attack":22,"defense":10,"magic":0,"speed":14},"elements":{"primary":["ELEM_PHYSICAL"],"weak_to":["ELEM_FIRE","ELEM_LIGHT"],"resistant_to":["ELEM_EARTH"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":false,"mount_type":null,"note":"Pet/Alerta; não é montaria"},"drops":[{"item_id":"ITEM_SCORCHED_LEATHER","chance":0.65,"min":1,"max":2},{"item_id":"ITEM_WOLF_FANG","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_ASH_EYE","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_RAW_MEAT","chance":0.8,"min":1,"max":3}],"respawn_seconds":600},"MOB_002":{"id":"MOB_002","name":"Mula-sem-Cabeça","level":16,"rarity":"incomum","regions":["REGION_VALE_DOURADO"],"stats":{"hp":720,"attack":64,"defense":32,"magic":78,"speed":24},"elements":{"primary":["ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_WATER","ELEM_LIGHT"],"resistant_to":[],"immune_to":["ELEM_FIRE"]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"ground","note":"Domável com ritual"},"drops":[{"item_id":"ITEM_FERRADURA_EM_BRASA","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DE_FOGO_MALDITO","chance":0.25,"min":1,"max":1},{"item_id":"ITEM_CRINA","chance":0.5,"min":1,"max":2}],"respawn_seconds":1500,"respawn_conditions":{"active_hours":{"start":22,"end":4}},"tags":["undead"]},"MOB_003":{"id":"MOB_003","name":"Curupira","level":28,"rarity":"raro","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":1650,"attack":92,"defense":58,"magic":135,"speed":26},"elements":{"primary":["ELEM_NATURE"],"weak_to":[],"resistant_to":[],"immune_to":["ELEM_NATURE"]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Aliado via Ysmara"},"drops":[{"item_id":"ITEM_MADEIRA_CORACAO_VIVA","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_OLHO_ESMERALDA","chance":0.15,"min":1,"max":1},{"item_id":"ITEM_GARRAS_DE_RAIZ","chance":0.55,"min":1,"max":2}],"element_tags":["illusion"],"weak_to_damage_types":["cold_metal"],"respawn_seconds":3600,"respawn_conditions":{"spawn_condition":"undeforested_sanctuary"}},"MOB_004":{"id":"MOB_004","name":"Lagarto-de-Pedra","level":19,"rarity":"incomum","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":980,"attack":48,"defense":85,"magic":40,"speed":10},"elements":{"primary":["ELEM_EARTH","ELEM_ARCANE"],"weak_to":["ELEM_WATER","ELEM_ICE"],"resistant_to":["ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"cargo","note":"Domável Arq. 5+; carga +120kg"},"drops":[{"item_id":"ITEM_ESCAMA_COM_GLIFOS","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_CHIFRE_DE_CALCARIO","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_PEDRA_DE_RUNAS","chance":0.2,"min":1,"max":1}],"resistant_to_damage_types":["slashing"],"respawn_seconds":1080},"MOB_005":{"id":"MOB_005","name":"Kitsune Sombria","level":36,"rarity":"elite","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":2900,"attack":118,"defense":64,"magic":195,"speed":28},"elements":{"primary":["ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_LIGHT","ELEM_WATER"],"resistant_to":["ELEM_FIRE","ELEM_SPIRIT"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":false,"mount_type":null,"note":"Contrato (familiar); não é montaria"},"drops":[{"item_id":"ITEM_CAUDA_ETEREA","chance":0.25,"min":1,"max":1},{"item_id":"ITEM_OLHO_DE_RAPOSA_DOURADO","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_CRISTAL_DE_KITSUNE","chance":0.3,"min":1,"max":1}],"element_tags":["spirit_fire"],"respawn_seconds":7200,"respawn_conditions":{"max_per_regional_instance":1}},"MOB_006":{"id":"MOB_006","name":"Quetzalcoatl Jovem","level":44,"rarity":"raro","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":4100,"attack":145,"defense":90,"magic":210,"speed":32},"elements":{"primary":["ELEM_AIR","ELEM_ELECTRIC","ELEM_LIGHT"],"weak_to":["ELEM_ICE","ELEM_EARTH"],"resistant_to":[],"immune_to":["ELEM_AIR"]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"flying","note":"Domínio 30+"},"drops":[{"item_id":"ITEM_PENA_ARCO_IRIS","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_DE_VENTO","chance":0.5,"min":1,"max":2},{"item_id":"ITEM_CHIFRE_CELESTIAL","chance":0.16,"min":1,"max":1}],"respawn_seconds":10800},"MOB_007":{"id":"MOB_007","name":"Smilodon-de-Ferro","level":24,"rarity":"incomum","regions":["REGION_FERROPROFUNDO"],"stats":{"hp":1050,"attack":88,"defense":42,"magic":10,"speed":27},"elements":{"primary":["ELEM_ICE"],"weak_to":["ELEM_FIRE","ELEM_ELECTRIC"],"resistant_to":["ELEM_ICE"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"combat","note":"Domável (furtividade)"},"drops":[{"item_id":"ITEM_PRESA_DE_SABRE","chance":0.3,"min":1,"max":1},{"item_id":"ITEM_PELE_ESPESSA_DE_GELO","chance":0.6,"min":1,"max":2},{"item_id":"ITEM_GARRA_AFIADA","chance":0.55,"min":1,"max":2}],"element_tags":["slashing"],"resistant_to_damage_types":["piercing"],"respawn_seconds":1200},"MOB_008":{"id":"MOB_008","name":"Chacal de Anúbis","level":27,"rarity":"incomum","regions":["REGION_DESERTO_DE_MALAKOR"],"stats":{"hp":1120,"attack":76,"defense":50,"magic":65,"speed":25},"elements":{"primary":["ELEM_EARTH","ELEM_DARK","ELEM_SPIRIT"],"weak_to":["ELEM_LIGHT","ELEM_WATER","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":true,"can_mount":true,"mount_type":"desert","note":"Domável (oferenda)"},"drops":[{"item_id":"ITEM_BANDAGEM_AMALDICOADA","chance":0.55,"min":1,"max":2},{"item_id":"ITEM_PRESA_DE_CHACAL","chance":0.4,"min":1,"max":1},{"item_id":"ITEM_OLHO_DE_ANUBIS","chance":0.16,"min":1,"max":1}],"respawn_seconds":1200,"tags":["spirit","undead"]},"MOB_009":{"id":"MOB_009","name":"Oni da Encosta","level":38,"rarity":"elite","regions":["REGION_ENCOSTA_DAS_CINZAS"],"stats":{"hp":3600,"attack":168,"defense":96,"magic":80,"speed":16},"elements":{"primary":["ELEM_EARTH","ELEM_FIRE"],"weak_to":["ELEM_WATER","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Invocação demoníaca"},"drops":[{"item_id":"ITEM_CHIFRE_DE_ONI_PARTIDO","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_FERRO_VULCANICO","chance":0.5,"min":1,"max":2},{"item_id":"ITEM_CORACAO_DE_FURIA","chance":0.18,"min":1,"max":1},{"item_id":"ITEM_PELE_VERMELHA_ESPESSA","chance":0.6,"min":1,"max":2}],"respawn_seconds":5400,"tags":["demon"]},"MOB_010":{"id":"MOB_010","name":"Boitatá","level":42,"rarity":"raro_alfa","regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"stats":{"hp":4400,"attack":155,"defense":82,"magic":205,"speed":29},"elements":{"primary":["ELEM_FIRE","ELEM_SPIRIT"],"weak_to":["ELEM_WATER","ELEM_EARTH","ELEM_LIGHT"],"resistant_to":[],"immune_to":["ELEM_FIRE"]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_OLHO_DE_FOGO_DO_BOITATA","chance":0.2,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_INCANDESCENTE","chance":0.55,"min":1,"max":2},{"item_id":"ITEM_GAS_DO_PANTANO","chance":0.35,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DE_FOGO_FATUO","chance":0.45,"min":1,"max":2}],"respawn_seconds":9000,"respawn_conditions":{"spawn_condition":"night_or_storm"}},"BOSS_001":{"id":"BOSS_001","name":"Leviatã de Ferroprofundo","level":75,"rarity":"chefe_mundial","regions":["REGION_FERROPROFUNDO"],"stats":{"hp":85000,"attack":380,"defense":220,"magic":410,"speed":18},"elements":{"primary":["ELEM_FIRE"],"weak_to":["ELEM_ELECTRIC"],"resistant_to":["ELEM_FIRE"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","chance":1,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_LEVIATA","chance":0.12,"min":1,"max":1},{"item_id":"ITEM_ESCAMA_BLINDADA","chance":0.8,"min":1,"max":1}],"element_tags":["steam","metal"],"resistant_to_damage_types":["slashing"],"weak_conditions":{"ELEM_ELECTRIC":"em_agua"},"respawn_seconds":86400,"respawn_conditions":{"world_event":true}},"BOSS_002":{"id":"BOSS_002","name":"Kraken Jovem","level":52,"rarity":"elite_chefe","regions":["REGION_CORACAO_DE_NYXALIA"],"stats":{"hp":12500,"attack":215,"defense":135,"magic":160,"speed":20},"elements":{"primary":["ELEM_WATER"],"weak_to":["ELEM_ELECTRIC","ELEM_ICE","ELEM_NATURE"],"resistant_to":["ELEM_FIRE","ELEM_EARTH"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_TINTA_ABISSAL","chance":0.7,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_KRAKEN","chance":0.14,"min":1,"max":1},{"item_id":"ITEM_PEROLA_DAS_PROFUNDEZAS","chance":0.25,"min":1,"max":1}],"respawn_seconds":14400},"BOSS_003":{"id":"BOSS_003","name":"Colosso de Ysmara","level":80,"rarity":"chefe_mundial","regions":["REGION_SAVANA_DE_YSMARA"],"stats":{"hp":96000,"attack":410,"defense":260,"magic":320,"speed":12},"elements":{"primary":["ELEM_EARTH","ELEM_NATURE"],"weak_to":["ELEM_FIRE","ELEM_ICE"],"resistant_to":["ELEM_WATER","ELEM_ELECTRIC"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_CORACAO_DE_ESMERALDA_VIVA","chance":1,"min":1,"max":1},{"item_id":"ITEM_RAIZ_ANCESTRAL","chance":0.85,"min":1,"max":1},{"item_id":"ITEM_JADE_MAIA","chance":0.6,"min":1,"max":1}],"respawn_seconds":86400,"respawn_conditions":{"world_event":true},"weak_zones":{"exposed_nature":{"ELEM_FIRE":1.5},"earth_carapace":{"ELEM_FIRE":0.5},"rule":"Fogo médio 1.0x até a carapaça de Terra quebrar; após quebrar, 1.5x pleno."}},"BOSS_004":{"id":"BOSS_004","name":"Espectro da Aurora","level":85,"rarity":"chefe_mundial","regions":["REGION_AURORA_PARTIDA"],"stats":{"hp":88000,"attack":390,"defense":195,"magic":490,"speed":38},"elements":{"primary":["ELEM_AIR","ELEM_DARK","ELEM_SPIRIT"],"weak_to":["ELEM_FIRE","ELEM_ICE","ELEM_LIGHT"],"resistant_to":["ELEM_EARTH","ELEM_DARK"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":null},"drops":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":1,"min":1,"max":1},{"item_id":"ITEM_ESSENCIA_DA_AURORA","chance":0.45,"min":1,"max":1},{"item_id":"ITEM_OLHO_DO_ESPECTRO","chance":0.12,"min":1,"max":1}],"respawn_seconds":86400,"respawn_conditions":{"world_event":true},"tags":["spirit","undead","dimensional"]},"BOSS_005":{"id":"BOSS_005","name":"Vhaelor, o Rei Partido","level":98,"rarity":"chefe_final","regions":["REGION_CORACAO_DE_NYXALIA"],"stats":{"hp":120000,"attack":480,"defense":250,"magic":520,"speed":26},"elements":{"primary":["ELEM_EARTH","ELEM_FIRE","ELEM_DARK"],"weak_to":["ELEM_WATER","ELEM_LIGHT","ELEM_ICE"],"resistant_to":["ELEM_DARK","ELEM_FIRE"],"immune_to":[]},"taming":{"can_tame":false,"can_mount":false,"mount_type":null,"note":"Chefe final em 3 fases"},"drops":[{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","chance":1,"min":1,"max":2}],"respawn_seconds":0,"respawn_conditions":{"story_boss":true},"tags":["dimensional"]}},"recipes":{"RECIPE_001":{"id":"RECIPE_001","name":"Espada de Ferro Batido","profession":"blacksmith","output":{"item_id":"ITEM_IRON_SWORD","qty":1},"ingredients":[{"item_id":"ITEM_MINERIO_DE_FERRO","qty":3},{"item_id":"ITEM_MADEIRA_TEMPERADA","qty":2},{"item_id":"ITEM_SCORCHED_LEATHER","qty":1}],"fee_copper":10},"RECIPE_002":{"id":"RECIPE_002","name":"Peitoral de Mithril Anão","profession":"blacksmith","output":{"item_id":"ITEM_DWARF_MITHRIL_BREASTPLATE","qty":1},"ingredients":[{"item_id":"ITEM_BARRA_DE_MITHRIL","qty":8},{"item_id":"ITEM_ESCAMA_BLINDADA","qty":3},{"item_id":"ITEM_PELE_VERMELHA_ESPESSA","qty":2}],"fee_copper":1500},"RECIPE_003":{"id":"RECIPE_003","name":"Reforja da Lâmina do Crepúsculo Partido","profession":"blacksmith","output":{"relic_id":"RELIC_001","effect":"halve_curse"},"ingredients":[{"item_id":"RELIC_001","qty":1},{"item_id":"ITEM_CORACAO_DE_MITHRIL_FUNDIDO","qty":1},{"item_id":"ITEM_FRAGMENTO_DA_TRAMA_PARTIDA","qty":1}],"fee_copper":null,"npc":"Dorn Ferrocinza","faction_id":"FACTION_FORGE","kind":"relic_reforge"},"RECIPE_004":{"id":"RECIPE_004","name":"Poção de Vida Simples","profession":"alchemist","output":{"item_id":"ITEM_POCAO_DE_VIDA_SIMPLES","qty":1},"ingredients":[{"item_id":"ITEM_ERVA_SOLAR","qty":2},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1}],"fee_copper":null,"npc_price_copper":15},"RECIPE_005":{"id":"RECIPE_005","name":"Elixir de Visão Noturna","profession":"alchemist","output":{"item_id":"ITEM_ELIXIR_DE_VISAO_NOTURNA","qty":1},"ingredients":[{"item_id":"ITEM_ASH_EYE","qty":1},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1},{"item_id":"ITEM_COGUMELO_LUMINOSO","qty":1}],"fee_copper":null,"npc_price_copper":65},"RECIPE_006":{"id":"RECIPE_006","name":"Antídoto da Névoa Vermelha","profession":"alchemist","output":{"item_id":"ITEM_ANTIDOTO_DA_NEVOA_VERMELHA","qty":1},"ingredients":[{"item_id":"ITEM_ESSENCIA_DE_FOGO_FATUO","qty":2},{"item_id":"ITEM_TINTA_ABISSAL","qty":1},{"item_id":"ITEM_ERVA_DO_PANTANO","qty":3}],"fee_copper":null,"npc_price_copper":250},"RECIPE_007":{"id":"RECIPE_007","name":"Ensopado de Caça","profession":"cook","output":{"item_id":"ITEM_ENSOPADO_DE_CACA","qty":1},"ingredients":[{"item_id":"ITEM_RAW_MEAT","qty":2},{"item_id":"ITEM_FRUTA_DE_CINZA","qty":1},{"item_id":"ITEM_AGUA_PURIFICADA","qty":1}],"fee_copper":null,"npc_price_copper":12}},"factions":{"FACTION_MERCHANTS":{"id":"FACTION_MERCHANTS","name":"Guilda dos Mercadores de Vale Dourado","leader":{"id":"NPC_MIRA_ALVENOR","name":"Mira Alvenor"},"philosophy":"Comércio mantém a paz. Dívidas são armas.","benefits":[{"text":"Acesso a leilões","min_reputation":"visitante"},{"text":"Contratos de transporte","min_reputation":"conhecido"},{"text":"Crédito","min_reputation":"respeitado"},{"text":"Taxa de mercado reduzida de 5% para 2%","min_reputation":"honrado","effect":{"auction_tax":0.02}}],"costs":["Pagamento em dia","Silêncio sobre rotas"],"relations":[{"faction_id":"FACTION_ASSASSINS","type":"atrito"}]},"FACTION_FORGE":{"id":"FACTION_FORGE","name":"Forja Errante","leader":{"id":"NPC_DORN_FERROCINZA","name":"Dorn Ferrocinza"},"philosophy":"Relíquias partidas devem ser reforjadas, não descartadas.","benefits":[{"text":"Reparo e reforja de itens Únicos e Míticos","min_reputation":"conhecido"},{"text":"Reduz a maldição da Lâmina do Crepúsculo Partido","min_reputation":"respeitado","recipe_id":"RECIPE_003"}],"costs":["Fornecimento de matéria-prima","Dias de trabalho"],"relations":[]},"FACTION_ASSASSINS":{"id":"FACTION_ASSASSINS","name":"Guilda dos Assassinos Silenciosos","leader":{"id":"NPC_IRRA_SOMBRAVELA","name":"Irra Sombravela"},"philosophy":"Contratos são sagrados. Deuses não merecem lealdade.","benefits":[{"text":"Missões de eliminação","min_reputation":"visitante"},{"text":"Espionagem","min_reputation":"conhecido"},{"text":"Apoio em emboscadas","min_reputation":"respeitado"}],"costs":["Reputação negativa com a Ordem do Véu Dourado","Atrito com os Mercadores"],"relations":[{"faction_id":"FACTION_GOLDEN_VEIL","type":"reputacao_negativa"},{"faction_id":"FACTION_MERCHANTS","type":"atrito"}]},"FACTION_GOLDEN_VEIL":{"id":"FACTION_GOLDEN_VEIL","name":"Ordem do Véu Dourado","leader":{"id":"NPC_SER_TOMAS_AURELIN","name":"Ser Tomas Aurelin"},"philosophy":"Proteger o povo justifica qualquer custo.","benefits":[{"text":"Bênçãos de Solara","min_reputation":"respeitado"},{"text":"Acesso a masmorras protegidas","min_reputation":"conhecido"}],"costs":["Cobra prisioneiros","Cobra obediência"],"relations":[{"faction_id":"FACTION_ASSASSINS","type":"reputacao_negativa"}],"deity_id":"DEITY_SOLARA"},"FACTION_LIBRARY":{"id":"FACTION_LIBRARY","name":"Biblioteca de Pedra Viva","leader":{"id":"NPC_YSOLDE","name":"Sábia Ysolde"},"philosophy":"O conhecimento não deve pertencer a um deus.","benefits":[{"text":"Registros de magia","min_reputation":"respeitado"},{"text":"Mapas de ruínas","min_reputation":"visitante"},{"text":"Receitas (base do Ato 2)","min_reputation":"conhecido"}],"costs":["Proteção contra a Ordem do Véu","Entrega de descobertas arqueológicas"],"relations":[{"faction_id":"FACTION_GOLDEN_VEIL","type":"ameaca"}]},"FACTION_ASH_ORDER":{"id":"FACTION_ASH_ORDER","name":"Ordem das Cinzas","leader":{"id":null,"name":"Oculto (agentes de Vhaelor)"},"philosophy":"O mundo deve ser refeito sem deuses.","benefits":[{"text":"Contrabando de relíquias","min_reputation":"conhecido"},{"text":"Informações restritas","min_reputation":"visitante"}],"costs":["Risco de traição e corrupção","Queda de reputação com todas as outras guildas"],"relations":[{"faction_id":"*","type":"reputacao_negativa"}]},"FACTION_DAWN_CULT":{"id":"FACTION_DAWN_CULT","name":"Culto da Aurora","leader":{"id":"NPC_LIRE","name":"Sacerdotisa Liré"},"philosophy":"Solara é a única luz verdadeira.","benefits":[{"text":"Bênçãos de purificação","min_reputation":"conhecido"}],"costs":["Recusa invocações de sombra","Recusa magias de Trevas/Sangue"],"relations":[],"deity_id":"DEITY_SOLARA","forbids_schools":["ELEM_DARK","ELEM_BLOOD"]},"FACTION_VHAELOR_CLAN":{"id":"FACTION_VHAELOR_CLAN","name":"Clã Vhaelor (Cavaleiros Partidos)","leader":{"id":"NPC_DREN","name":"Comandante Dren"},"philosophy":"O Rei Partido guiará o mundo.","benefits":[{"text":"Poder e maldições em troca de lealdade absoluta","min_reputation":"conhecido"}],"costs":["Hostilidade aberta contra fendas, colonos e guildas oficiais"],"relations":[{"faction_id":"*","type":"hostil"}]}},"regions":{"REGION_VALE_DOURADO":{"id":"REGION_VALE_DOURADO","name":"Vale Dourado"},"REGION_ENCOSTA_DAS_CINZAS":{"id":"REGION_ENCOSTA_DAS_CINZAS","name":"Encosta das Cinzas"},"REGION_FERROPROFUNDO":{"id":"REGION_FERROPROFUNDO","name":"Ferroprofundo"},"REGION_PANTANO_DAS_VOZES_ESQUECIDAS":{"id":"REGION_PANTANO_DAS_VOZES_ESQUECIDAS","name":"Pântano das Vozes Esquecidas"},"REGION_AURORA_PARTIDA":{"id":"REGION_AURORA_PARTIDA","name":"Aurora Partida"},"REGION_CORACAO_DE_NYXALIA":{"id":"REGION_CORACAO_DE_NYXALIA","name":"Coração de Nyxalia"},"REGION_SAVANA_DE_YSMARA":{"id":"REGION_SAVANA_DE_YSMARA","name":"Savana de Ysmara"},"REGION_DESERTO_DE_MALAKOR":{"id":"REGION_DESERTO_DE_MALAKOR","name":"Deserto de Malakor"}},"deities":{"DEITY_SOLARA":{"id":"DEITY_SOLARA","name":"Solara","domain":"Luz"},"DEITY_MALAKOR":{"id":"DEITY_MALAKOR","name":"Malakor","domain":"Trevas"},"DEITY_YSMARA":{"id":"DEITY_YSMARA","name":"Ysmara","domain":"Natureza / Mãe dos Ciclos"},"DEITY_NYXALIA":{"id":"DEITY_NYXALIA","name":"Nyxalia","domain":"Tecelã / Oceano"},"DEITY_VHAELOR":{"id":"DEITY_VHAELOR","name":"Vhaelor","domain":"Caos, ambição e a Trama partida"}},"quests":{"QUEST_001":{"id":"QUEST_001","name":"O Despertar na Fenda","act":1,"type":"main","level_range":[1,15],"regions":["REGION_ENCOSTA_DAS_CINZAS"],"giver":null,"summary":"Kael Varnen acorda sem memória à beira de uma fenda dimensional, com Faca Enferrujada, Bolsa Rasgada, Fome 45% e Sede 35%.","objectives":["Coletar frutas de cinza","Beber água de um riacho","Acender uma fogueira antes da queda de temperatura noturna"],"title_alt":"Primeiro Fôlego","start_items":["ITEM_RUSTY_KNIFE"],"start_state":{"hunger":0.45,"thirst":0.35}},"QUEST_002":{"id":"QUEST_002","name":"Fumaça no Vale","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Um Lobo-de-Cinza cerca a estrada perto de um rebanho.","objectives":["Enfrentar ou espantar o Lobo-de-Cinza (Nív. 3) com tocha (Fogo +30%)"],"monsters":["MOB_001"]},"QUEST_003":{"id":"QUEST_003","name":"Mãos à Obra","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":"NPC_MIRA_ALVENOR","summary":"Mira entrega uma Faca de Caça Simples e libera a missão.","objectives":["Coletar 10x Madeira Temperada e 8x Pedra","Construir uma cabana modular","Entregar 3x Carnes ou Couros por 50 moedas de Cobre"],"faction_id":"FACTION_MERCHANTS","rewards":{"items":[{"item_id":"ITEM_FACA_DE_CACA_SIMPLES","qty":1}],"copper":50},"requires_items":[{"item_id":"ITEM_MADEIRA_TEMPERADA","qty":10},{"item_id":"ITEM_PEDRA","qty":8}],"dialogue":[{"npc":"Mira","text":"Sonhos aqui costumam ser pistas, e pistas costumam ser dívidas. Se quer abrigo, trabalhe. Se quer respostas, procure a Ysolde antes que a Ordem a encontre."}]},"QUEST_004":{"id":"QUEST_004","name":"A Pedra de Brasa Baixa","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"No Bosque Sagrado, um monólito partido com o símbolo de luz e sombra do peito de Kael revela um eco da destruição de Brasa Baixa.","objectives":["Encontrar o monólito no Bosque Sagrado","Recuperar o eco de memória"]},"QUEST_005":{"id":"QUEST_005","name":"Noite da Tempestade Mágica","act":1,"type":"main","level_range":[1,15],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Marco do Ato 1: manter o abrigo de pé até o amanhecer.","objectives":["Sobreviver à tempestade mágica"],"milestone":true,"choices":[{"id":"A","text":"Respeitar o Bosque: usar apenas galhos caídos","effects":{"blessing":"Bênção Menor da Mãe dos Ciclos (+10% regeneração natural, afinidade com Natureza, domação facilitada)","deity_id":"DEITY_YSMARA","monster_state":{"MOB_003":"neutro_amigavel"}}},{"id":"B","text":"Derrubar Árvores Sagradas: abrigo reforçado imediatamente","effects":{"monster_state":{"MOB_003":"hostil_na_regiao"},"deity_reputation":[{"deity_id":"DEITY_YSMARA","direction":"down"},{"deity_id":"DEITY_MALAKOR","direction":"notices"}],"hook":"escola_trevas"}}]},"QUEST_006":{"id":"QUEST_006","name":"O Contrato de Sangue e Ouro","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":"NPC_IRRA_SOMBRAVELA","summary":"Irra manda eliminar um mercador corrupto; Mira manda protegê-lo.","objectives":["Escolher um lado sobre o mercador corrupto"],"choices":[{"id":"MIRA","text":"Proteger o mercador (Mira)","effects":{"reputation":[{"faction_id":"FACTION_MERCHANTS","direction":"up"}],"rewards":"credito/leiloes"}},{"id":"IRRA","text":"Eliminar o mercador (Irra)","effects":{"reputation":[{"faction_id":"FACTION_ASSASSINS","direction":"up"}],"rewards":"espionagem","deity_reputation":[{"deity_id":"DEITY_MALAKOR","direction":"attention"}]}},{"id":"TOMAS","text":"Entregar o mercador a Ser Tomas Aurelin","effects":{"reputation":[{"faction_id":"FACTION_GOLDEN_VEIL","direction":"up"}]}}]},"QUEST_007":{"id":"QUEST_007","name":"A Forja e as Profundezas","act":2,"type":"main","level_range":[16,50],"regions":["REGION_FERROPROFUNDO","REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":"NPC_DORN_FERROCINZA","summary":"Dorn avalia as armas de Kael e revela a disputa entre Solara e Malakor. No Pântano surgem os primeiros sinais da Névoa Vermelha.","objectives":["Visitar Dorn em Ferroprofundo","Investigar os sinais da Névoa Vermelha no Pântano das Vozes Esquecidas"],"faction_id":"FACTION_FORGE"},"QUEST_008":{"id":"QUEST_008","name":"A Ascensão a Aurora Partida","act":2,"type":"main","level_range":[16,50],"regions":["REGION_AURORA_PARTIDA"],"giver":"NPC_DORN_FERROCINZA","summary":"Na ilha flutuante, Kael encontra a primeira Relíquia Única (1/1). Dorn pede a arma para reforjá-la com mithril.","objectives":["Encontrar a Lâmina do Crepúsculo Partido","Levar a Lâmina a Dorn para reforja"],"relic_id":"RELIC_001","recipe_id":"RECIPE_003","dialogue":[{"npc":"Voz da Lâmina","text":"Você carrega um pedaço de sol e um pedaço de noite. Eu sei o que isso custa. Me empunhe, e eu pago sua força com a sua vida, um dia de cada vez."}]},"QUEST_009":{"id":"QUEST_009","name":"A Prisão da Biblioteca","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"A Ordem do Véu Dourado captura a Sábia Ysolde.","objectives":["Decidir o destino de Ysolde"],"choices":[{"id":"STEALTH","text":"Resgatá-la em furtividade","effects":{"knowledge":"neutro"}},{"id":"FRONTAL","text":"Enfrentar a Ordem de frente","effects":{"reputation":[{"faction_id":"FACTION_GOLDEN_VEIL","direction":"down"}],"hook":"Ser Tomas pode mudar de lado"}},{"id":"ASH_ORDER","text":"Negociar com a Ordem das Cinzas","effects":{"reputation":[{"faction_id":"FACTION_ASH_ORDER","direction":"up"}],"knowledge":"sob_influencia_de_Vhaelor"}}],"faction_id":"FACTION_LIBRARY"},"QUEST_010":{"id":"QUEST_010","name":"A Fenda sobre o Vale","act":2,"type":"main","level_range":[16,50],"regions":["REGION_VALE_DOURADO"],"giver":null,"summary":"Marco do Ato 2: uma fenda gigante se abre sobre Vale Dourado; as guildas ajudam na evacuação conforme a reputação de Kael.","objectives":["Evacuar Vale Dourado"],"milestone":true,"reputation_effects":[{"faction_id":"FACTION_MERCHANTS","help":"carroças/poções"},{"faction_id":"FACTION_ASSASSINS","help":"atiradores"},{"faction_id":"FACTION_FORGE","help":"barreiras/armas"},{"faction_id":"FACTION_GOLDEN_VEIL","help":"cura de Luz"}]},"QUEST_011":{"id":"QUEST_011","name":"O Despertar dos Gigantes","act":3,"type":"main","level_range":[51,100],"regions":["REGION_FERROPROFUNDO","REGION_SAVANA_DE_YSMARA","REGION_AURORA_PARTIDA"],"giver":null,"summary":"Três Chefes Mundiais despertam como eventos de servidor inteiro. Seus drops abrem as comportas do oceano.","objectives":["Derrotar o Leviatã de Ferroprofundo (Nív. 75)","Derrotar o Colosso de Ysmara (Nív. 80)","Derrotar o Espectro da Aurora Partida (Nív. 85)"],"monsters":["BOSS_001","BOSS_003","BOSS_004"],"world_event":true},"QUEST_012":{"id":"QUEST_012","name":"As Comportas do Oceano","act":3,"type":"main","level_range":[51,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":null,"summary":"Travessia submersa até o Coração de Nyxalia, exigindo controle de Oxigênio/poções.","objectives":["Cruzar a travessia submersa","Enfrentar Sereias, Iara e Kraken Jovem"],"monsters":["BOSS_002"]},"QUEST_013":{"id":"QUEST_013","name":"O Santuário da Tecelã","act":3,"type":"main","level_range":[51,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":"DEITY_NYXALIA","summary":"Diálogo final com Nyxalia antes da chegada de Vhaelor e dos Cavaleiros Partidos.","objectives":["Dialogar com Nyxalia"],"dialogue":[{"npc":"Nyxalia","text":"Eu não posso mais segurar o mundo. Você pode, mas só se deixar algo seu cair no fio."},{"npc":"Vhaelor","text":"Os deuses fizeram um mundo e depois o abandonaram para sangrar. Eu fiquei."}]},"QUEST_014":{"id":"QUEST_014","name":"Batalha Final contra Vhaelor","act":3,"type":"main","level_range":[95,100],"regions":["REGION_CORACAO_DE_NYXALIA"],"giver":null,"summary":"Combate em 3 fases contra Vhaelor, o Rei Partido.","objectives":["Fase 1 - O Rei dos Fragmentos (100-65% HP, fraco a Água+Eletricidade/Gelo)","Fase 2 - As Vozes Libertas (65-30% HP, cortar os ecos com a Lâmina e invocações)","Fase 3 - O Fio Rompido (30-0% HP, arena em plataformas flutuantes)"],"boss":{"name":"Vhaelor, o Rei Partido","boss_id":"BOSS_005"},"faction_id":"FACTION_VHAELOR_CLAN","monsters":["BOSS_005"]},"QUEST_015":{"id":"QUEST_015","name":"A Forja dos Restos","act":2,"type":"side","level_range":[16,50],"regions":["REGION_FERROPROFUNDO"],"giver":"NPC_DORN_FERROCINZA","summary":"Recuperar 5 fragmentos de armas partidas de culturas diferentes para Dorn reforjar uma lâmina de Solara.","objectives":["Recuperar 5 fragmentos de armas partidas (ex.: katana rachada, machado de obsidiana maia)"],"profession":"Ferreiro/Engenharia","faction_id":"FACTION_FORGE"},"QUEST_016":{"id":"QUEST_016","name":"O Elixir da Névoa Vermelha","act":2,"type":"side","level_range":[16,50],"regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":null,"summary":"Coletar ervas e essência de Boitatá/Kappa para criar a cura da Névoa Vermelha.","objectives":["Coletar ervas do Pântano","Coletar essência de Boitatá/Kappa","Criar o Antídoto da Névoa Vermelha"],"profession":"Alquimista/Curandeiro","monsters":["MOB_010"],"recipe_id":"RECIPE_006","choices":[{"id":"SELL","text":"Vender caro","effects":{}},{"id":"DONATE","text":"Doar de graça","effects":{"reputation_note":"ganha reputação"}}]},"QUEST_017":{"id":"QUEST_017","name":"As Pedras que Falam","act":2,"type":"side","level_range":[16,50],"regions":["REGION_SAVANA_DE_YSMARA"],"giver":null,"summary":"Domar um Lagarto-de-Pedra com inscrições maias/da Trama na carapaça para revelar um segredo de Nyxalia.","objectives":["Domar um Lagarto-de-Pedra"],"profession":"Arqueólogo/Domador","monsters":["MOB_004"]},"QUEST_018":{"id":"QUEST_018","name":"O Desafio do Saci","act":2,"type":"side","level_range":[16,50],"regions":["REGION_SAVANA_DE_YSMARA"],"giver":null,"summary":"Evento na Savana de Ysmara onde redemoinhos roubam itens comuns.","objectives":["Prender o chapéu ou negociar com o Saci"],"profession":"Folclore Brasileiro/Caçador","rewards":{"unlock":"invocação/montaria de Vento"}},"QUEST_019":{"id":"QUEST_019","name":"O Juramento da Kitsune","act":2,"type":"side","level_range":[16,50],"regions":["REGION_PANTANO_DAS_VOZES_ESQUECIDAS"],"giver":"MOB_005","summary":"Recuperar um espelho sagrado roubado pela Ordem das Cinzas.","objectives":["Recuperar o espelho sagrado da Ordem das Cinzas"],"profession":"Folclore Japonês/Encantador","monsters":["MOB_005"],"faction_id":"FACTION_ASH_ORDER","rewards":{"mana_cost_reduction":{"schools":["Ilusão","ELEM_FIRE"],"value":0.12}}}},"endings":{"ENDING_001":{"id":"ENDING_001","name":"A Trama Refeita","condition":"Reputação alta com Ysmara e Nyxalia","outcome":"Kael torna-se o novo guardião, mas perde suas memórias. Equilíbrio restaurado; as fendas se fecham lentamente."},"ENDING_002":{"id":"ENDING_002","name":"O Crepúsculo Livre","condition":"Aliança com Malakor e Irra; Trama destruída","outcome":"Kael sobrevive como lenda mortal. Divindades perdem poder, as Vozes são libertadas e a magia desregulada se espalha."},"ENDING_003":{"id":"ENDING_003","name":"O Trono Partido","condition":"Aceitar a Maldição de Vhaelor","outcome":"Um mortal governa a Trama (ganha o Anel do Rei Partido, RELIC_005). Algumas guildas aceitam e outras se rebelam.","relic_id":"RELIC_005"},"ENDING_004":{"id":"ENDING_004","name":"As Cinzas Renascem","condition":"Reputação baixa com todos / Ordem das Cinzas","outcome":"Solara, Malakor e Nyxalia são esquecidas. O mundo se reconstrói sem deuses, com menos magia e mais comércio e engenharia."}},"mastery_grades":{"1":{"grade":1,"name":"Básico (Iniciante)","mana_cost_reduction":0,"damage_multiplier":1,"cooldown_reduction":0,"typical_requirement":"Pergaminho comum"},"2":{"grade":2,"name":"Aprendiz","mana_cost_reduction":0.1,"damage_multiplier":1.15,"cooldown_reduction":0.05,"typical_requirement":"Prática / mestre local"},"3":{"grade":3,"name":"Intermediário","mana_cost_reduction":0.2,"damage_multiplier":1.3,"cooldown_reduction":0.1,"typical_requirement":"Sabedoria/Int. 15+"},"4":{"grade":4,"name":"Avançado","mana_cost_reduction":0.3,"damage_multiplier":1.5,"cooldown_reduction":0.15,"typical_requirement":"Livro raro / guilda"},"5":{"grade":5,"name":"Mestre (Sábio)","mana_cost_reduction":0.4,"damage_multiplier":1.75,"cooldown_reduction":0.2,"typical_requirement":"Sabedoria/Int. 30+"},"6":{"grade":6,"name":"Arquimestre (Demoníaco)","mana_cost_reduction":0.5,"damage_multiplier":2.1,"cooldown_reduction":0.25,"typical_requirement":"Ruínas / facção"},"7":{"grade":7,"name":"Lendário (Nível Deus)","mana_cost_reduction":0.65,"damage_multiplier":2.6,"cooldown_reduction":0.35,"typical_requirement":"Relíquia / Bênção Divina"}}},"meta":{"multiplier_scale":{"weak":1.5,"neutral":1,"resist":0.5,"immune":0},"matrix":{"ELEM_FIRE":{"ELEM_NATURE":1.5,"ELEM_ICE":1.5,"ELEM_AIR":1.5,"ELEM_WATER":0.5,"ELEM_EARTH":0.5,"ELEM_FIRE":0.5},"ELEM_WATER":{"ELEM_FIRE":1.5,"ELEM_EARTH":1.5,"ELEM_ICE":0.5,"ELEM_ELECTRIC":0.5,"ELEM_WATER":0.5},"ELEM_EARTH":{"ELEM_FIRE":1.5,"ELEM_ELECTRIC":1.5,"ELEM_WATER":0.5,"ELEM_NATURE":0.5,"ELEM_EARTH":0.5},"ELEM_AIR":{"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_FIRE":0.5,"ELEM_ICE":0.5},"ELEM_ICE":{"ELEM_WATER":1.5,"ELEM_NATURE":1.5,"ELEM_AIR":1.5,"ELEM_FIRE":0.5,"ELEM_EARTH":0.5},"ELEM_ELECTRIC":{"ELEM_WATER":1.5,"ELEM_AIR":1.5,"ELEM_EARTH":0.5,"ELEM_NATURE":0.5},"ELEM_NATURE":{"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_FIRE":0.5,"ELEM_ICE":0.5},"ELEM_LIGHT":{"ELEM_DARK":1.5,"ELEM_SPIRIT":1.5,"ELEM_LIGHT":0.5},"ELEM_DARK":{"ELEM_LIGHT":1.5,"ELEM_SPIRIT":1.5,"ELEM_DARK":0.5,"ELEM_NATURE":0.5},"ELEM_SOUND":{"ELEM_CRYSTAL":1.5,"ELEM_WATER":1.5,"ELEM_AIR":1.5,"ELEM_VOID":0.5,"ELEM_EARTH":0.5},"ELEM_TIME":{"ELEM_PHYSICAL":1.5,"ELEM_NATURE":1.5,"ELEM_VOID":0.5,"ELEM_ASTRAL":0.5},"ELEM_GRAVITY":{"ELEM_AIR":1.5,"ELEM_EARTH":1.5,"ELEM_WATER":1.5,"ELEM_VOID":0.5,"ELEM_SPIRIT":0.5},"ELEM_CRYSTAL":{"ELEM_LIGHT":1.5,"ELEM_ELECTRIC":1.5,"ELEM_SOUND":0.5,"ELEM_EARTH":0.5},"ELEM_DREAM":{"ELEM_SPIRIT":1.5,"ELEM_DARK":1.5,"ELEM_LIGHT":0.5,"ELEM_CRYSTAL":0.5},"ELEM_VOID":{"ELEM_SOUND":1.5,"ELEM_LIGHT":1.5,"ELEM_ARCANE":1.5,"ELEM_ASTRAL":0.5,"ELEM_GRAVITY":0.5},"ELEM_ASTRAL":{"ELEM_DARK":1.5,"ELEM_VOID":1.5,"ELEM_TIME":1.5,"ELEM_LIGHT":0.5,"ELEM_SPIRIT":0.5}},"reactions":[{"id":"REACT_001","name":"Descarga em Área","elements":["ELEM_WATER","ELEM_ELECTRIC"],"effect":"area_shock","description":"Eletricidade se espalha pela água e atinge todos em área.","damage_multiplier":1.35,"duration_seconds":3,"radius_m":6},{"id":"REACT_002","name":"Congelamento Profundo","elements":["ELEM_WATER","ELEM_ICE"],"effect":"freeze","description":"Água congela o alvo por completo.","damage_multiplier":1.2,"duration_seconds":4,"shatter_bonus":0.5},{"id":"REACT_003","name":"Tempestade de Chamas","elements":["ELEM_FIRE","ELEM_AIR"],"effect":"area_fire","description":"Vento alimenta o fogo e o espalha em área.","damage_multiplier":1.35,"duration_seconds":0,"knockback":true},{"id":"REACT_004","name":"Lama Pesada","elements":["ELEM_EARTH","ELEM_WATER"],"effect":"slow","description":"Terra e água formam lama que prende o alvo.","damage_multiplier":1.1,"duration_seconds":6,"slow_percent":0.4},{"id":"REACT_005","name":"Vapor Cegante","elements":["ELEM_FIRE","ELEM_ICE"],"effect":"blind","description":"Choque térmico gera vapor que cega.","damage_multiplier":1.25,"duration_seconds":4},{"id":"REACT_006","name":"Crescimento Selvagem","elements":["ELEM_NATURE","ELEM_WATER"],"effect":"overgrowth","description":"Água faz a vegetação crescer e prender os alvos.","damage_multiplier":1.15,"duration_seconds":5,"ally_hp_regen_percent_per_sec":0.03},{"id":"REACT_007","name":"Purificação Divina","elements":["ELEM_LIGHT","ELEM_SPIRIT"],"effect":"purify","description":"Luz e espírito removem efeitos negativos e ferem o profano.","damage_multiplier":1.45,"duration_seconds":0,"cleanses_debuffs":true,"bonus_vs_tags":{"tags":["undead","demon"],"damage_multiplier":1.25}},{"id":"REACT_008","name":"Corrupção Espiritual","elements":["ELEM_DARK","ELEM_SPIRIT"],"effect":"corrupt","description":"Trevas contaminam o espírito do alvo.","damage_multiplier":1.3,"duration_seconds":6,"magic_defense_reduction":0.25,"mana_leech_percent":0.1},{"id":"REACT_009","name":"Ressonância Estilhaçante","elements":["ELEM_SOUND","ELEM_CRYSTAL"],"effect":"shatter_resonance","description":"Ressonância estilhaça o cristal e reduz a armadura do alvo.","damage_multiplier":1.4,"duration_seconds":5,"armor_shred":0.25},{"id":"REACT_010","name":"Colapso Estelar","elements":["ELEM_GRAVITY","ELEM_FIRE"],"effect":"stellar_collapse","description":"Gravidade comprime o fogo e puxa os alvos para o centro.","damage_multiplier":1.45,"duration_seconds":3,"pull":true},{"id":"REACT_011","name":"Estase Absoluta","elements":["ELEM_TIME","ELEM_ICE"],"effect":"freeze","description":"O tempo para e o gelo prende o alvo.","damage_multiplier":1.25,"duration_seconds":5,"freeze":true},{"id":"REACT_012","name":"Dreno Dimensional","elements":["ELEM_VOID","ELEM_ARCANE"],"effect":"dimension_drain","description":"O vazio engole a magia do alvo, silenciando-o.","damage_multiplier":1.35,"duration_seconds":4,"silence":true,"mana_burn_percent":0.15},{"id":"REACT_013","name":"Pesadelo Profundo","elements":["ELEM_DREAM","ELEM_DARK"],"effect":"nightmare","description":"Sonhos e trevas despertam o medo do alvo.","damage_multiplier":1.3,"duration_seconds":4,"fear_or_blind":true},{"id":"REACT_014","name":"Alinhamento Cósmico","elements":["ELEM_ASTRAL","ELEM_LIGHT"],"effect":"purify","description":"Luz estelar remove efeitos negativos.","damage_multiplier":1.4,"duration_seconds":0,"cleanses_debuffs":true}],"reaction_window_seconds":5,"combat":{"crit_chance":0.1,"crit_multiplier":1.5,"defense_factor":0.5,"min_damage":1,"bleed":{"duration_seconds":5,"dps_percent_of_hit":0.1}},"reputation_scale":["inimigo_publico","desconhecido","visitante","conhecido","respeitado","honrado","heroi"],"weapon_classes":{"dagger":{"range_m":1.5},"sword":{"range_m":2},"longsword":{"range_m":2.2},"spear":{"range_m":3.5},"bow":{"range_m":25},"longbow":{"range_m":25},"staff":{"range_m":2},"wand":{"range_m":1.5},"axe":{"range_m":1.8},"hammer":{"range_m":1.8},"scythe":{"range_m":2.5},"grimoire":{"range_m":1},"shield":{"range_m":1}},"quality_levels":["ruim","simples","normal","boa","excelente","perfeita"],"services":{"SERVICE_INN":{"id":"SERVICE_INN","name":"Pousada","price_copper":{"min":10,"max":35},"per":"night"},"SERVICE_REPAIR":{"id":"SERVICE_REPAIR","name":"Reparo","price_percent_of_base":0.15},"SERVICE_CABIN_LAND":{"id":"SERVICE_CABIN_LAND","name":"Terreno para cabana","price_copper":350},"SERVICE_SHOP_LAND":{"id":"SERVICE_SHOP_LAND","name":"Terreno para oficina/loja","price_copper":12000},"SERVICE_AUCTION_TAX":{"id":"SERVICE_AUCTION_TAX","name":"Imposto de leilão","percent":0.05,"percent_with_merchants":0.02},"SERVICE_CARAVAN":{"id":"SERVICE_CARAVAN","name":"Caravana/Transporte","price_copper":{"min":20,"max":150}}}}};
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
      for (const t of [target, ...nearby]) addStatus(t, 'shocked', { until, debuff: true });
      out.push({ type: 'area_shock', radius_m: reaction.radius_m, targets: 1 + nearby.length });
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

module.exports = { isStealthed, breakStealth, addStatus, getStatus, cleanseDebuffs, isImmobilized, canDodge, canHitAtRange, moveSpeedMultiplier, magicDefenseMultiplier, tick, applyReactionEffects };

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
  const tdef = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * (1 - prof.ignoreDefensePercent);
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
  let bleeding = false;
  if (prof.bleedChance > 0 && r.damage > 0 && (rng || attacker.rng || Math.random)() < prof.bleedChance) {
    const b = data.raw.elements.combat.bleed;
    St.addStatus(target, 'bleeding', { until: now + b.duration_seconds, debuff: true, dotPerSec: Math.max(1, Math.round(r.damage * b.dps_percent_of_hit)) });
    bleeding = true;
  }
  if (r.damage > 0) St.breakStealth(attacker);
  return { ...r, elementMultiplier: mult, reaction, effects, bleeding };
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
    const defense = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * St.magicDefenseMultiplier(target, now);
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
  return { ok: true, cost, damage, isCrit, elementMultiplier: mult, reaction, effects, lifesteal, aoe, teleport, summoned, cooldownUntil: caster.cooldowns[spell.id] };
}

// Cria a instância de combate de um monstro a partir do banco.
function spawnMonster(data, monsterId) {
  const m = data.maps.monsters.get(monsterId);
  if (!m) throw new Error(`Monstro inexistente: ${monsterId}`);
  return { ...m, hp: m.stats.hp, auras: {}, state: { carapaceBroken: false } };
}

module.exports = { equipment: Eq, reactionMultiplier, statuses: St, cfg, computeDamage, physicalAttack, elementMultiplier, matrixMultiplier, spellCost, spellCooldown, findReaction, applyElement, castSpell, spawnMonster };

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
var t = B.tables, meta = B.meta;
var asMap = function (o) { return new Map(Object.entries(o)); };
var data = {
  maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions) },
  raw: {
    elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
    spells: { mastery_grades: Object.keys(t.mastery_grades).sort().map(function (k) { return t.mastery_grades[k]; }) },
    items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }
  }
};
root.Aethelgard = { data: data, Combat: require('combat'), Statuses: require('statuses'), Equipment: require('equipment'), Position: require('position'), Summons: require('summons'), Crafting: require('crafting') };
})(typeof window !== 'undefined' ? window : globalThis);
