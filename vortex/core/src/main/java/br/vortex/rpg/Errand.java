package br.vortex.rpg;

import br.vortex.entity.EntityType;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.util.Hash;
import java.util.List;

/** Encomenda pedida por um morador: levar algo (item) ou vencer criaturas (alvo). Uma por vez, sem fim. */
public record Errand(String key, EntityType giver, int level, String title, String text, Item item, String prey, int amount, int xp, ItemStack[] reward) {
    private static Errand e(String k, EntityType g, int lv, String t, String txt, String item, String prey, int n, int xp, Object... rw) {
        ItemStack[] a = new ItemStack[rw.length / 2];
        for (int i = 0; i < a.length; i++) a[i] = ItemStack.of((String) rw[i * 2], (Integer) rw[i * 2 + 1]);
        return new Errand(k, g, lv, t, txt, item == null ? null : Items.get(item), prey, n, xp, a);
    }

    /** Alvo "monstro" aceita qualquer criatura hostil. */
    public boolean hunts(EntityType t) {
        return prey != null && (prey.equals(t.key) || prey.equals("monstro") && t.monster());
    }

    public static final List<Errand> ALL = List.of(
            e("penas", EntityType.NPC_MASCATE, 1, "Penas para a Feira", "Quero 6 penas coloridas para os chapéus da feira.", "pena", null, 6, 25, "moeda", 9),
            e("couros", EntityType.NPC_MASCATE, 1, "Couro na Banca", "Traga 5 couros crus. O resto eu costuro.", "couro", null, 5, 25, "moeda", 11),
            e("lume", EntityType.NPC_MASCATE, 4, "Pó que Brilha", "Preciso de 6 punhados de pó de lume.", "po_lume", null, 6, 45, "moeda", 18),
            e("turmalinas", EntityType.NPC_MASCATE, 8, "Pedra de Encomenda", "Um freguês da capital quer 2 turmalinas.", "turmalina", null, 2, 80, "moeda", 40),

            e("turfa", EntityType.NPC_FERREIRA, 1, "Fogo da Forja", "A forja come 12 turfas por dia. Hoje a conta é sua.", "turfa", null, 12, 25, "moeda", 6, "barra_cobre", 2),
            e("cobre", EntityType.NPC_FERREIRA, 2, "Tacho Novo", "Seis barras de cobre viram um tacho de doce.", "barra_cobre", null, 6, 35, "moeda", 14),
            e("ferro", EntityType.NPC_FERREIRA, 4, "Ferraduras", "Traga 5 barras de ferro para as ferraduras.", "barra_ferro", null, 5, 50, "moeda", 22),
            e("cascas", EntityType.NPC_FERREIRA, 5, "Metal Andante", "Vença 3 Cascas-Ocas. Armadura vazia não devia andar.", null, "casca_oca", 3, 70, "moeda", 16, "barra_ferro", 3),

            e("arruda", EntityType.NPC_CURANDEIRA, 1, "Banho de Arruda", "Colha 6 arrudas. Mau-olhado não tira folga.", "arruda", null, 6, 25, "moeda", 5, "unguento", 1),
            e("boldo", EntityType.NPC_CURANDEIRA, 1, "Chá para Todos", "A aldeia inteira comeu demais. Traga 6 boldos.", "boldo", null, 6, 25, "moeda", 5, "cha_boldo", 2),
            e("gosma", EntityType.NPC_CURANDEIRA, 3, "Emplastro do Brejo", "Preciso de 4 gosmas do brejo. Não pergunte.", "gosma", null, 4, 40, "unguento", 2, "moeda", 6),
            e("lamacentos", EntityType.NPC_CURANDEIRA, 3, "Água Limpa", "Vença 3 Lamacentos, que andam sujando a nascente.", null, "lamacento", 3, 55, "garrafada", 1, "moeda", 6),

            e("milho", EntityType.NPC_LAVRADOR, 1, "Festa do Milho", "Faltam 12 espigas para a festa.", "espiga_milho", null, 12, 25, "moeda", 7),
            e("mandioca", EntityType.NPC_LAVRADOR, 1, "Casa de Farinha", "A casa de farinha espera 12 mandiocas.", "raiz_mandioca", null, 12, 25, "moeda", 4, "farinha", 6),
            e("cafe", EntityType.NPC_LAVRADOR, 2, "Café da Manhã", "Traga 10 grãos de café, que ninguém aqui acorda sem.", "grao_cafe", null, 10, 30, "moeda", 6, "cafe_coado", 2),
            e("tocos", EntityType.NPC_LAVRADOR, 2, "Toco no Roçado", "Vença 4 Tocos-Vivos. Eles pisam na plantação.", null, "toco_vivo", 4, 45, "moeda", 12),

            e("ronda", EntityType.NPC_GUARDA, 1, "Ronda da Noite", "Vença 5 monstros em volta da aldeia.", null, "monstro", 5, 45, "moeda", 12),
            e("vultos", EntityType.NPC_GUARDA, 3, "Sombra na Porta", "Vença 4 Vultos da Mata. Leve uma tocha.", null, "vulto", 4, 60, "moeda", 18),
            e("flechas", EntityType.NPC_GUARDA, 2, "Aljava Vazia", "Preciso de 16 flechas antes de escurecer.", "flecha", null, 16, 30, "moeda", 12),
            e("limpeza", EntityType.NPC_GUARDA, 6, "Noite Longa", "Vença 15 monstros. A aldeia dorme, você não.", null, "monstro", 15, 120, "moeda", 30, "figa_guine", 1),

            e("ossos", EntityType.NPC_CONTADOR, 1, "Causo de Osso", "Todo causo de assombração precisa de 4 ossos na mesa.", "osso", null, 4, 25, "moeda", 8),
            e("mariposas", EntityType.NPC_CONTADOR, 3, "Asas na Luz", "Vença 3 Mariposas-Lume e me conte como foi.", null, "mariposa_lume", 3, 50, "moeda", 14),
            e("presas", EntityType.NPC_CONTADOR, 5, "Dente de Fera", "Mostre 1 presa de felino e eu acredito em você.", "presa", null, 1, 55, "moeda", 16),
            e("breu", EntityType.NPC_CONTADOR, 7, "O Fim do Causo", "O causo do Breu só termina com 1 essência dele.", "essencia_breu", null, 1, 90, "moeda", 26, "doce_cacau", 3));

    public static int find(String key) {
        for (int i = 0; i < ALL.size(); i++) if (ALL.get(i).key.equals(key)) return i;
        return -1;
    }

    /** O que este oficio pede agora: muda a cada dia e a cada encomenda entregue. Indice em ALL, ou -1. */
    public static int offer(long seed, long day, EntityType giver, int level, int done) {
        int n = 0;
        for (Errand e : ALL) if (e.giver == giver && level >= e.level) n++;
        if (n == 0) return -1;
        // soma simples de entregas garante que a proxima nunca repete a anterior
        int pick = Math.floorMod((Hash.of(seed, (int) day, giver.ordinal(), 91) >>> 8) + done, n);
        for (int i = 0; i < ALL.size(); i++) if (ALL.get(i).giver == giver && level >= ALL.get(i).level && pick-- == 0) return i;
        return -1;
    }
}
