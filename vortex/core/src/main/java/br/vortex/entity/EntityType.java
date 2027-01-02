package br.vortex.entity;

import static br.vortex.entity.EntityType.Cat.*;
import static br.vortex.entity.EntityType.Move.*;
import static br.vortex.entity.EntityType.Temper.*;

import java.util.HashMap;
import java.util.Map;

/** Ficha de cada especie. Velocidades em blocos por tick (20 ticks por segundo). */
public enum EntityType {
    JOGADOR("Jogador", Cat.JOGADOR, CHAO, PASSIVO, .6, 1.8, 20, .2, 1),
    ITEM("Item", COISA, CHAO, PASSIVO, .25, .25, 1, 0, 0),
    FLECHA("Flecha", COISA, VOO, PASSIVO, .25, .25, 1, 0, 0),
    LUME("Lume", COISA, VOO, PASSIVO, .35, .35, 1, 0, 0),
    BRASA("Bola de Brasa", COISA, VOO, PASSIVO, .4, .4, 1, 0, 0),
    ESPINHO("Espinho", COISA, VOO, PASSIVO, .25, .25, 1, 0, 0),
    BLOCO("Bloco em Queda", COISA, CHAO, PASSIVO, .98, .98, 1, 0, 0),
    CANOA("Canoa", COISA, NADO, PASSIVO, 1.4, .55, 1, 0, 0),

    PORCO("Porco", ANIMAL, CHAO, PASSIVO, .8, .85, 10, .12, 0, "raiz_mandioca", "batata", "espiga_milho"),
    VACA("Vaca", ANIMAL, CHAO, PASSIVO, .9, 1.35, 14, .1, 0, "espiga_milho", "cana_colmo", "capim_dourado"),
    CAPIVARA("Capivara", ANIMAL, CHAO, PASSIVO, .8, .85, 12, .13, 0, "cana_colmo", "manga", "capim_dourado"),
    ANTA("Anta", ANIMAL, CHAO, ARISCO, .9, 1.15, 18, .14, 0, "banana", "manga", "acai"),
    TAMANDUA("Tamanduá", ANIMAL, CHAO, NEUTRO, .8, .95, 16, .1, 4, "manga", "banana"),
    MACACO("Macaco", ANIMAL, CHAO, ARISCO, .5, .8, 8, .2, 0, "banana", "manga", "caju"),
    ARARA("Arara", ANIMAL, VOO, ARISCO, .4, .55, 6, .16, 0, "acai", "caju", "pinhao"),
    TUCANO("Tucano", ANIMAL, VOO, ARISCO, .4, .5, 6, .15, 0, "acai", "manga"),
    LOBO_GUARA("Lobo-Guará", ANIMAL, CHAO, PREDADOR, .7, 1.15, 16, .21, 4, "carne_caca", "carne_porco"),
    ONCA("Onça", ANIMAL, CHAO, PREDADOR, .9, .95, 30, .25, 7, "carne_boi", "carne_caca"),
    PANTERA("Pantera", ANIMAL, CHAO, PREDADOR, .9, .95, 34, .27, 8, "carne_boi", "carne_caca"),
    JACARE("Jacaré", ANIMAL, ANFIBIO, PREDADOR, 1.1, .55, 26, .15, 7, "peixe_cru", "carne_caca"),
    PEIXE("Tambaqui", ANIMAL, NADO, ARISCO, .45, .4, 4, .13, 0, "farinha"),
    SAPO("Sapo-Boi", ANIMAL, ANFIBIO, ARISCO, .4, .35, 5, .14, 0, "gosma"),
    TARTARUGA("Tartaruga", ANIMAL, ANFIBIO, PASSIVO, .8, .45, 22, .06, 0, "vitoria_regia", "banana"),
    GALINHA("Galinha", ANIMAL, CHAO, PASSIVO, .45, .65, 6, .12, 0, "espiga_milho", "farinha"),
    OVELHA("Ovelha", ANIMAL, CHAO, PASSIVO, .8, 1.05, 12, .11, 0, "capim_dourado", "espiga_milho", "cana_colmo"),

    TOCO_VIVO("Toco-Vivo", MONSTRO, CHAO, HOSTIL, .8, 1.5, 22, .13, 4),
    VULTO("Vulto da Mata", MONSTRO, CHAO, HOSTIL, .6, 1.95, 18, .2, 5),
    ESPINHACO("Espinhaço", MONSTRO, CHAO, HOSTIL, .9, .9, 18, .14, 3),
    LAMACENTO("Lamacento", MONSTRO, CHAO, HOSTIL, .9, .9, 24, .11, 4),
    MARIPOSA_LUME("Mariposa-Lume", MONSTRO, VOO, HOSTIL, .7, .6, 12, .18, 3),
    PEIXE_BREU("Peixe do Breu", MONSTRO, NADO, HOSTIL, .9, .6, 18, .2, 5),
    CASCA_OCA("Casca-Oca", MONSTRO, CHAO, HOSTIL, .7, 1.95, 28, .15, 6),
    BRASINO("Brasino", MONSTRO, CHAO, HOSTIL, .6, 1.2, 20, .18, 5),
    CARCARA_CINZA("Carcará de Cinza", MONSTRO, VOO, HOSTIL, .8, .7, 18, .26, 6),
    FORNALHEIRO("Fornalheiro", MONSTRO, CHAO, HOSTIL, 1.3, 2.4, 60, .12, 11),
    ALMA_PENADA("Alma Penada", MONSTRO, VOO, HOSTIL, .6, 1.7, 22, .15, 6),

    GUARDIAO_BURITI("Guardião do Buriti", CHEFE, CHAO, HOSTIL, 1.8, 3.6, 220, .16, 11),
    MAE_BREU("Mãe do Breu", CHEFE, VOO, HOSTIL, 1.4, 3, 260, .2, 10),
    SENHOR_BRASEIRO("Senhor do Braseiro", CHEFE, CHAO, HOSTIL, 1.9, 4.4, 420, .17, 15),

    NPC_MASCATE("Mascate", NPC, CHAO, PASSIVO, .6, 1.8, 40, .1, 0),
    NPC_FERREIRA("Ferreira", NPC, CHAO, PASSIVO, .6, 1.8, 40, .1, 0),
    NPC_CURANDEIRA("Curandeira", NPC, CHAO, PASSIVO, .6, 1.8, 40, .1, 0),
    NPC_LAVRADOR("Lavrador", NPC, CHAO, PASSIVO, .6, 1.8, 40, .1, 0),
    NPC_CONTADOR("Contadora de Causos", NPC, CHAO, PASSIVO, .6, 1.8, 40, .1, 0),
    NPC_GUARDA("Guarda da Aldeia", NPC, CHAO, NEUTRO, .6, 1.8, 60, .17, 7);

    public enum Cat { JOGADOR, ANIMAL, MONSTRO, CHEFE, NPC, COISA }
    public enum Move { CHAO, VOO, NADO, ANFIBIO }
    /** ARISCO foge de quem chega perto; NEUTRO revida; PREDADOR caca. */
    public enum Temper { PASSIVO, ARISCO, NEUTRO, PREDADOR, HOSTIL }

    public final String nome, key;
    public final Cat cat;
    public final Move move;
    public final Temper temper;
    public final float w, h, hp, speed, damage;
    public final String[] foods;

    EntityType(String nome, Cat cat, Move move, Temper temper, double w, double h, double hp, double speed, double damage, String... foods) {
        this.nome = nome;
        this.key = name().toLowerCase(java.util.Locale.ROOT);
        this.cat = cat;
        this.move = move;
        this.temper = temper;
        this.w = (float) w;
        this.h = (float) h;
        this.hp = (float) hp;
        this.speed = (float) speed;
        this.damage = (float) damage;
        this.foods = foods;
    }

    private static final EntityType[] ALL = values();
    private static final Map<String, EntityType> BY_KEY = new HashMap<>();

    static {
        for (EntityType t : ALL) BY_KEY.put(t.key, t);
    }

    public static EntityType of(int i) { return ALL[i]; }
    public static EntityType byKey(String k) { return BY_KEY.get(k); }

    public boolean living() { return cat != COISA; }
    public boolean monster() { return cat == MONSTRO || cat == CHEFE; }
    public boolean fireproof() { return this == BRASINO || this == CARCARA_CINZA || this == FORNALHEIRO || this == SENHOR_BRASEIRO || this == ALMA_PENADA; }

    /** Tamanho relativo para decidir quem pode ser presa de quem. */
    public boolean preyOf(EntityType hunter) {
        if (cat != ANIMAL || this == hunter || temper == PREDADOR) return false;
        return switch (hunter) {
            case ONCA, PANTERA -> this != VACA || hunter == PANTERA;
            case JACARE -> this == PEIXE || this == CAPIVARA || this == SAPO || this == PORCO || this == GALINHA;
            case LOBO_GUARA -> this == SAPO || this == ARARA || this == TUCANO || this == GALINHA || this == OVELHA;
            default -> false;
        };
    }
}
