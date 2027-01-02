package br.vortex.rpg;

import static br.vortex.rpg.Achievement.Cat.*;
import static br.vortex.rpg.Achievement.Rarity.*;

/** Conquistas: cada uma vale quando a conta indicada chega ao alvo. As 21 primeiras mantem a ordem dos mundos antigos. */
public enum Achievement {
    PRIMEIRO_BLOCO("Pé no Chão", "Quebre o primeiro bloco.", SOBREVIVENCIA, COMUM, Stat.BLOCOS_QUEBRADOS, 1, "pa_madeira"),
    PRIMEIRA_NOITE("Vi o Sol Nascer", "Sobreviva a uma noite.", SOBREVIVENCIA, COMUM, Stat.NOITES, 1, "tocha"),
    FERREIRO("Bigorna Cantando", "Aprimore um item na forja.", CRIACAO, INCOMUM, Stat.APRIMOROS, 1, "forja"),
    MESTRE("Mais Cinco", "Leve um item até +5.", CRIACAO, EPICA, Stat.MAIOR_APRIMORO, 5, "espada_turmalina"),
    DE_VOLTA("Ainda Não", "Seja salvo da morte por um item.", SOBREVIVENCIA, RARA, Stat.SALVO, 1, "tocha_ritual"),
    BATATA("Boa Noite, Batata", "Seja salvo pelo Totem do Bebê de Batata.", SOBREVIVENCIA, EPICA, Stat.SALVO_BATATA, 1, "totem_batata", true),
    CRIADOR("Curral Cheio", "Faça nascer 5 filhotes.", NATUREZA, INCOMUM, Stat.CRIAS, 5, "espiga_milho"),
    CACADOR("Onça Pintada", "Vença uma onça.", COMBATE, INCOMUM, Stat.ONCAS, 1, "presa"),
    ANDARILHO("Dez Paisagens", "Visite dez biomas.", EXPLORACAO, RARA, Stat.BIOMAS, 10, "bota_couro"),
    BRASEIRO("Do Avesso", "Pise no Submundo do Braseiro.", EXPLORACAO, RARA, Stat.BRASEIRO, 1, "chama_redemoinho"),
    RETORNO("Ida e Volta", "Volte vivo do Braseiro.", EXPLORACAO, RARA, Stat.RETORNO, 1, "rubi_brasa"),
    GUARDIAO("Raiz Quebrada", "Vença o Guardião do Buriti.", COMBATE, EPICA, Stat.GUARDIAO, 1, "seiva_guardia"),
    BREU("Fim do Breu", "Vença a Mãe do Breu.", COMBATE, EPICA, Stat.MAE_BREU, 1, "essencia_breu"),
    SENHOR("Cinza Fria", "Vença o Senhor do Braseiro.", COMBATE, LENDARIA, Stat.SENHOR, 1, "coracao_brasa"),
    LAVRADOR("Mão Verde", "Colha 50 plantações.", NATUREZA, INCOMUM, Stat.COLHEITAS, 50, "foice_ferro"),
    MASCATE("Freguês", "Negocie 10 vezes.", SOBREVIVENCIA, INCOMUM, Stat.TROCAS, 10, "moeda"),
    PROFUNDEZA("Fundo do Poço", "Chegue perto da Rocha-Raiz.", EXPLORACAO, INCOMUM, Stat.FUNDO, 1, "picareta_ferro"),
    CUME("Vento na Cara", "Suba acima de 150 blocos.", EXPLORACAO, INCOMUM, Stat.CUME, 1, "pena"),
    NIVEL_10("Calejado", "Alcance o nível 10.", SOBREVIVENCIA, RARA, Stat.NIVEL, 10, "couro"),
    LUA_BRASA("Lua de Brasa", "Sobreviva a uma Lua de Brasa.", COMBATE, RARA, Stat.LUA_BRASA, 1, "vortexita", true),
    MAO_AMIGA("Mão Amiga", "Entregue 10 encomendas.", SOBREVIVENCIA, RARA, Stat.ENCOMENDAS, 10, "corda"),

    PRIMEIROS_PASSOS("Primeiras Paisagens", "Descubra três biomas.", EXPLORACAO, COMUM, Stat.BIOMAS, 3, "samambaia"),
    ALDEIA("Tem Café?", "Encontre uma aldeia.", EXPLORACAO, COMUM, Stat.ALDEIAS, 1, "cafe_coado"),
    TRES_ALDEIAS("Conhecido na Região", "Encontre três aldeias diferentes.", EXPLORACAO, RARA, Stat.ALDEIAS, 3, "berrante"),
    LUGARES("Curioso", "Descubra três lugares especiais: ruínas, templos, faróis, minas e outros.", EXPLORACAO, INCOMUM, Stat.LUGARES, 3, "lanterna"),
    LUGARES_10("Dono dos Caminhos", "Descubra dez lugares especiais.", EXPLORACAO, EPICA, Stat.LUGARES, 10, "lamparina_vo"),
    CAMINHADA("Sola Gasta", "Ande 5.000 blocos.", EXPLORACAO, INCOMUM, Stat.CAMINHADA, 5000, "trilha"),
    CANOEIRO("Remanso", "Reme 500 blocos de canoa.", EXPLORACAO, INCOMUM, Stat.CANOA, 500, "canoa"),

    PRIMEIRO_SONO("Na Rede", "Durma até amanhecer.", SOBREVIVENCIA, COMUM, Stat.SONOS, 1, "rede"),
    SETE_NOITES("Uma Semana", "Sobreviva a sete noites.", SOBREVIVENCIA, INCOMUM, Stat.NOITES, 7, "lamparina"),
    TRINTA_NOITES("Morador Antigo", "Sobreviva a trinta noites.", SOBREVIVENCIA, EPICA, Stat.NOITES, 30, "lanterna_almas"),

    PRIMEIRA_CASA("Um Teto", "Construa uma casa: espaço fechado, com porta, teto e blocos postos por você.", CONSTRUCAO, COMUM, Stat.CASAS, 1, "porta"),
    CASARAO("Casarão", "Construa uma casa com 100 blocos de espaço interno.", CONSTRUCAO, RARA, Stat.MAIOR_CASA, 100, "telha"),
    PEDREIRO("Pedreiro", "Coloque 500 blocos.", CONSTRUCAO, INCOMUM, Stat.BLOCOS_POSTOS, 500, "tijolo"),
    OBRA_GRANDE("Obra Grande", "Coloque 5.000 blocos.", CONSTRUCAO, EPICA, Stat.BLOCOS_POSTOS, 5000, "pedra_lavrada"),
    MATERIAIS("De Tudo um Pouco", "Use 25 materiais diferentes em construções.", CONSTRUCAO, INCOMUM, Stat.MATERIAIS_POSTOS, 25, "azulejo"),

    PRIMEIRO_FEITO("Feito à Mão", "Fabrique o primeiro item.", CRIACAO, COMUM, Stat.FABRICADOS, 1, "bancada"),
    FERRAMENTEIRO("Caixa de Ferramentas", "Fabrique cinco tipos de ferramenta.", CRIACAO, INCOMUM, Stat.FERRAMENTAS, 5, "machado_ferro"),
    ARMEIRO("Vestido para Brigar", "Fabrique quatro peças de armadura diferentes.", CRIACAO, INCOMUM, Stat.EQUIPAMENTOS, 4, "peitoral_ferro"),
    RECEITAS_50("Livro Cheio", "Descubra 50 receitas.", CRIACAO, RARA, Stat.RECEITAS, 50, "estante"),
    VORTEXITA("Metal do Redemoinho", "Fabrique um item de Vortexita.", CRIACAO, EPICA, Stat.VORTEXITA, 1, "barra_vortexita"),

    PRIMEIRA_FRUTA("Do Pé", "Colha uma fruta de uma árvore.", NATUREZA, COMUM, Stat.FRUTAS, 1, "manga"),
    POMAR("Pomar", "Colha sete frutas diferentes.", NATUREZA, RARA, Stat.TIPOS_FRUTA, 7, "laranja"),
    SEMEADOR("Sombra Futura", "Plante dez mudas de árvore.", NATUREZA, INCOMUM, Stat.MUDAS, 10, "muda_ipe"),
    ESPECIES("Olho de Bicho", "Encontre dez espécies de animais.", NATUREZA, INCOMUM, Stat.ESPECIES, 10, "pena"),
    TODAS_ESPECIES("Amigo da Fauna", "Encontre todas as espécies de animais.", NATUREZA, LENDARIA, Stat.ESPECIES, 17, "capim_dourado"),
    GALINHEIRO("Galinheiro", "Recolha 12 ovos.", NATUREZA, INCOMUM, Stat.OVOS, 12, "ovo"),
    TOSQUIADOR("Novelo", "Tosquie 10 ovelhas.", NATUREZA, INCOMUM, Stat.TOSQUIAS, 10, "la"),

    PRIMEIRO_MONSTRO("Quem Foi que Mexeu?", "Vença um monstro.", COMBATE, COMUM, Stat.MONSTROS, 1, "espada_madeira"),
    CEM_MONSTROS("Lenda da Mata", "Vença cem monstros.", COMBATE, RARA, Stat.MONSTROS, 100, "espada_ferro"),
    VIGILIA("Vigília", "Vença dez monstros em uma só noite.", COMBATE, RARA, Stat.MONSTROS_NOITE, 10, "arco"),
    BESTIARIO("Bestiário", "Vença oito tipos de monstro.", COMBATE, EPICA, Stat.TIPOS_MONSTRO, 8, "glandula"),
    INTOCADO("Sem um Arranhão na Alma", "Vença os três chefes sem morrer entre um e outro.", COMBATE, LENDARIA, Stat.CHEFES_SEM_CAIR, 3, "arco_vortice", true);

    public enum Cat {
        EXPLORACAO("Exploração"), SOBREVIVENCIA("Sobrevivência"), CONSTRUCAO("Construção"), CRIACAO("Criação"), NATUREZA("Animais e natureza"), COMBATE("Combate e desafios");

        public final String nome;

        Cat(String n) { nome = n; }
    }

    public enum Rarity {
        COMUM("Comum", 0xc8d4c8, 15), INCOMUM("Incomum", 0x7fd06a, 25), RARA("Rara", 0x5ab4f0, 45), EPICA("Épica", 0xc07af0, 80), LENDARIA("Lendária", 0xffb03a, 150);

        public final String nome;
        /** Cor da interface e experiencia ganha. */
        public final int color, xp;

        Rarity(String n, int c, int x) {
            nome = n;
            color = c;
            xp = x;
        }
    }

    public final String nome, desc, icon;
    public final Cat cat;
    public final Rarity rarity;
    public final Stat stat;
    public final int goal;
    /** Enquanto trancada, a tela mostra so que existe. */
    public final boolean secret;

    Achievement(String nome, String desc, Cat cat, Rarity rarity, Stat stat, int goal, String icon) { this(nome, desc, cat, rarity, stat, goal, icon, false); }

    Achievement(String nome, String desc, Cat cat, Rarity rarity, Stat stat, int goal, String icon, boolean secret) {
        this.nome = nome;
        this.desc = desc;
        this.cat = cat;
        this.rarity = rarity;
        this.stat = stat;
        this.goal = goal;
        this.icon = icon;
        this.secret = secret;
    }

    public static Achievement find(String key) {
        for (Achievement a : values()) if (a.name().equals(key)) return a;
        return null;
    }
}
