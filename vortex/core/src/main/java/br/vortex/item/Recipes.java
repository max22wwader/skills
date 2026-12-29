package br.vortex.item;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.ArrayList;
import java.util.List;

public final class Recipes {
    private Recipes() {}

    public static final List<String> CATEGORIES = List.of("Ferramentas", "Armas", "Armaduras", "Construção", "Luz", "Cozinha", "Cura", "Metais", "Rituais");
    private static final List<Recipe> LIST = new ArrayList<>();
    private static final Block B = Blocks.BANCADA, F = Blocks.FORNALHA, A = Blocks.ALTAR;

    static {
        String c = "Construção";
        for (String w : new String[]{"ipe", "palma", "mangue", "araucaria", "samauma", "brasil"}) {
            r(c, null, 1, "tabua_" + w, 4, "tronco_" + w, 1);
            r(c, null, 1, "bancada", 1, "tabua_" + w, 4);
            r(c, null, 1, "galho", 4, "tabua_" + w, 2);
            r(c, B, 1, "bau", 1, "tabua_" + w, 8);
            r(c, B, 1, "porta", 1, "tabua_" + w, 4);
            r(c, B, 1, "canoa", 1, "tronco_" + w, 3, "corda", 2);
        }
        r(c, null, 1, "galho", 4, "tronco_carvao", 1);
        r(c, null, 1, "corda", 1, "fibra", 3);
        r(c, B, 1, "laje_madeira", 4, "tabua_ipe", 2);
        r(c, B, 1, "degrau_madeira", 4, "tabua_ipe", 4);
        r(c, B, 1, "estante", 2, "tabua_ipe", 6, "corda", 1, "fibra", 4);
        r(c, B, 1, "cerca", 4, "galho", 6);
        r(c, B, 1, "escada_mao", 4, "galho", 7);
        r(c, B, 1, "palha", 2, "fibra", 4);
        r(c, B, 1, "rede", 1, "corda", 4, "galho", 2);
        r(c, B, 1, "fornalha", 1, "pedra_solta", 8, "bola_argila", 2);
        r(c, B, 1, "pedra_lavrada", 4, "pedra_solta", 4);
        r(c, B, 1, "pedra_musgo", 4, "pedra_lavrada", 4, "samambaia", 1);
        r(c, B, 1, "laje_pedra", 4, "pedra_lavrada", 2);
        r(c, B, 1, "degrau_pedra", 4, "pedra_lavrada", 4);
        r(c, B, 1, "degrau_telha", 4, "telha", 4);
        r(c, B, 1, "taipa", 4, "terra", 3, "fibra", 1);
        r(c, B, 1, "caiado", 4, "taipa", 4, "calcario", 1);
        r(c, B, 1, "calcada", 4, "calcario", 2, "basalto", 2);
        r(c, F, 1, "vidro", 1, "areia", 1);
        r(c, F, 1, "tijolo", 1, "bola_argila", 2);
        r(c, F, 1, "telha", 2, "bola_argila", 3);
        r(c, F, 2, "azulejo", 4, "bola_argila", 2, "calcario", 1, "po_lume", 1);
        r(c, B, 1, "tijolo_brasa", 4, "rocha_brasa", 4);
        r(c, B, 3, "forja", 1, "basalto", 6, "barra_ferro", 4);
        r(c, B, 4, "altar", 1, "pedra_lavrada", 6, "po_lume", 4, "barra_ouro", 1);

        c = "Metais";
        r(c, F, 1, "barra_cobre", 1, "cobre_bruto", 1);
        r(c, F, 1, "barra_ferro", 1, "ferro_bruto", 1);
        r(c, F, 1, "barra_ouro", 1, "ouro_bruto", 1);
        r(c, F, 10, "barra_vortexita", 1, "vortexita", 2, "barra_ouro", 1);

        String[] mat = {"", "", "pedra_solta", "barra_cobre", "barra_ferro", "turmalina", "barra_vortexita"};
        int[] lvl = {0, 1, 1, 2, 4, 8, 12};
        for (int t = 1; t <= 6; t++) {
            String k = Items.TIER_KEY[t];
            String[] tool = {"machado", "picareta", "pa", "enxada", "foice"};
            int[] cost = {3, 3, 1, 2, 3};
            Block st = t == 1 ? null : B;
            if (t == 1) {
                for (int i = 0; i < 5; i++) r("Ferramentas", st, 1, tool[i] + "_madeira", 1, "galho", cost[i] + 3, "fibra", 1);
                r("Armas", st, 1, "espada_madeira", 1, "galho", 5, "fibra", 1);
                r("Armas", st, 1, "lanca_madeira", 1, "galho", 6, "fibra", 2);
                continue;
            }
            for (int i = 0; i < 5; i++) r("Ferramentas", st, lvl[t], tool[i] + "_" + k, 1, mat[t], cost[i], "galho", 2);
            r("Armas", st, lvl[t], "espada_" + k, 1, mat[t], 3, "galho", 1, "corda", 1);
            r("Armas", st, lvl[t], "lanca_" + k, 1, mat[t], 2, "galho", 3, "corda", 1);
        }
        r("Ferramentas", B, 6, "marreta", 1, "barra_ferro", 9, "tronco_brasil", 2);
        r("Ferramentas", B, 1, "cabaca", 1, "bola_argila", 3, "corda", 1);
        r("Ferramentas", B, 2, "berrante", 1, "osso", 3, "corda", 1);
        r("Armas", B, 1, "arco", 1, "galho", 4, "corda", 3);
        r("Armas", B, 1, "flecha", 8, "galho", 2, "pena", 1, "silex", 1);
        r("Armas", B, 1, "flecha", 4, "galho", 2, "pena", 1, "pedra_solta", 1);
        r("Armas", A, 6, "cajado_lume", 1, "tronco_brasil", 2, "po_lume", 8, "turmalina", 1);
        r("Armas", A, 12, "arco_vortice", 1, "arco", 1, "barra_vortexita", 3, "coracao_brasa", 1);
        r("Armas", B, 1, "escudo", 1, "tabua_ipe", 4, "couro", 2);
        r("Armas", B, 4, "escudo_ferro", 1, "barra_ferro", 5, "couro", 2);

        String[] am = {"couro", "barra_cobre", "barra_ferro", "turmalina", "barra_vortexita"};
        int[] al = {1, 2, 4, 9, 13}, ac = {4, 7, 6, 3};
        for (int m = 0; m < 5; m++)
            for (int p = 0; p < 4; p++) r("Armaduras", B, al[m], Items.PIECE_KEY[p] + "_" + Items.ARMOR_KEY[m], 1, am[m], ac[p], "corda", 1);

        c = "Luz";
        r(c, null, 1, "tocha", 4, "galho", 1, "turfa", 1);
        r(c, null, 1, "tocha", 1, "galho", 1, "fibra", 3);
        r(c, null, 1, "fogueira", 1, "galho", 6, "pedra_solta", 3);
        r(c, B, 1, "lamparina", 1, "bola_argila", 2, "fibra", 1, "turfa", 1);
        r(c, B, 2, "lanterna", 1, "barra_cobre", 3, "vidro", 1, "tocha", 1);
        r(c, B, 3, "lume_azul", 1, "vidro", 1, "po_lume", 2, "orquidea", 1);
        r(c, B, 3, "lume_verde", 1, "vidro", 1, "po_lume", 2, "samambaia", 1);
        r(c, B, 3, "lume_rosa", 1, "vidro", 1, "po_lume", 2, "bromelia", 1);

        c = "Cozinha";
        r(c, F, 1, "batata_assada", 1, "batata", 1);
        r(c, F, 1, "milho_assado", 1, "espiga_milho", 1);
        r(c, F, 1, "carne_porco_assada", 1, "carne_porco", 1);
        r(c, F, 1, "carne_boi_assada", 1, "carne_boi", 1);
        r(c, F, 1, "carne_caca_assada", 1, "carne_caca", 1);
        r(c, F, 1, "peixe_assado", 1, "peixe_cru", 1);
        r(c, B, 1, "farinha", 1, "raiz_mandioca", 1);
        r(c, F, 1, "tapioca", 1, "farinha", 2);
        r(c, B, 1, "acucar", 1, "cana_colmo", 2);
        r(c, F, 1, "rapadura", 1, "acucar", 3);
        r(c, F, 2, "doce_cacau", 3, "cacau", 2, "acucar", 2);
        r(c, F, 3, "moqueca", 1, "peixe_cru", 2, "coco", 1, "farinha", 1);
        r(c, F, 8, "feijoada_brasa", 1, "carne_porco", 2, "farinha", 1, "flor_brasa", 1);
        r(c, F, 1, "cafe_coado", 2, "grao_cafe", 3, "acucar", 1);
        r(c, B, 1, "caldo_cana", 1, "cana_colmo", 4);

        c = "Cura";
        r(c, null, 1, "atadura", 2, "fibra", 4);
        r(c, F, 1, "cha_boldo", 1, "boldo", 2);
        r(c, B, 2, "unguento", 1, "arruda", 2, "gosma", 1);
        r(c, F, 5, "garrafada", 1, "arruda", 2, "boldo", 2, "guarana_fruta", 2, "po_lume", 1);
        r(c, B, 5, "unguento_jenipapo", 2, "acai", 3, "arruda", 1, "bola_argila", 1);

        c = "Rituais";
        r(c, A, 3, "figa_guine", 1, "tronco_brasil", 1, "arruda", 3, "barra_ouro", 1);
        r(c, A, 4, "tocha_ritual", 1, "tocha", 1, "po_lume", 4, "essencia_breu", 1);
        r(c, A, 6, "escudo_sentinela", 1, "escudo_ferro", 1, "turmalina", 2, "essencia_breu", 3);
        r(c, A, 7, "lanterna_almas", 1, "lanterna", 1, "essencia_breu", 4, "po_lume", 6);
        r(c, A, 7, "lamparina_vo", 1, "lamparina", 1, "barra_ouro", 3, "doce_cacau", 3);
        r(c, A, 5, "totem_batata", 1, "batata", 16, "barra_ouro", 4, "po_lume", 8, "turmalina", 1);
        r(c, A, 5, "chama_redemoinho", 1, "seiva_guardia", 1, "po_lume", 4, "barra_ferro", 2);
        r(c, A, 5, "pedra_vortice", 4, "basalto", 4, "po_lume", 2, "essencia_breu", 1);
    }

    private static void r(String cat, Block station, int level, String out, int n, Object... in) {
        ItemStack[] a = new ItemStack[in.length / 2];
        for (int i = 0; i < a.length; i++) a[i] = ItemStack.of((String) in[i * 2], (Integer) in[i * 2 + 1]);
        LIST.add(new Recipe(LIST.size(), cat, station, level, ItemStack.of(out, n), a));
    }

    public static List<Recipe> all() { return LIST; }
    public static Recipe of(int id) { return id >= 0 && id < LIST.size() ? LIST.get(id) : null; }

    public static Recipe find(String out) {
        for (Recipe r : LIST) if (r.out().item().key.equals(out)) return r;
        return null;
    }
}
