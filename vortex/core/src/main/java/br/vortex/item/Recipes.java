package br.vortex.item;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class Recipes {
    private Recipes() {}

    public static final List<String> CATEGORIES = List.of("Ferramentas", "Armas", "Armaduras", "Construção", "Luz", "Cozinha", "Cura", "Metais", "Rituais");
    private static final List<Recipe> LIST = new ArrayList<>();
    /** Desenho de cada peca na grade: a, b, c, d sao os ingredientes na ordem da receita; ponto e casa vazia. */
    private static final Map<String, String> SHAPES = new HashMap<>();
    private static final Block B = Blocks.BANCADA, F = Blocks.FORNALHA, A = Blocks.ALTAR;

    static {
        String[] s = {
            "tabua_ a", "bancada aa/aa", "galho a/a", "bau aaa/aaa/a.a", "porta aa/a./a.", "canoa b.b/aaa", "embornal bab/a.a/aaa", "marco .c./bab/aaa", "corda a/a/a", "laje_ aa", "degrau_ a../aaa", "estante aaa/cbc/aaa",
            "cerca aaa/aaa", "escada_mao a.a/aaa/a.a", "palha a.a/a.a", "rede b.b/aaa/.a.", "saco_dormir aaa/aaa/b.b", "fornalha aaa/aba/aaa", "pedra_lavrada aa/aa", "pedra_musgo .a./aba/.a.", "taipa aa/ab", "caiado .a./aba/.a.",
            "calcada ab/ba", "tijolo_brasa aa/aa", "forja bab/aaa/a.a", "altar bcb/aaa/aaa",
            "machado_ aab/ab.", "picareta_ .aa/.ba/b..", "pa_ ..a/.b./b..", "enxada_ .aa/.b./b..", "foice_ aaa/b../b..", "espada_ .a./.a./bac", "lanca_ ..a/cba/bb.",
            "machado_madeira aab/aa./a.a", "picareta_madeira aaa/aba/.a.", "pa_madeira .aa/.aa/b..", "enxada_madeira aab/.a./.aa", "foice_madeira aaa/b.a/.aa", "espada_madeira ..a/aa./baa", "lanca_madeira ..a/bab/a..",
            "marreta aaa/.b./.b.", "cabaca .b./a.a/.a.", "berrante a.b/aa.", "arco ab./aab/ab.", "flecha c../.a./.ba", "cajado_lume bcb/.a./bab", "arco_vortice .b./bac/.b.", "escudo aba/aba", "escudo_ferro aba/aba/.a.",
            "elmo_ a.a/aba", "peitoral_ aba/aaa/a.a", "calca_ aba/a.a/a.a", "bota_ a../aba",
            "tocha b/a", "fogueira aaa/aaa/bbb", "lamparina .b./aca", "lanterna .a./aca/.b.", "lume_ .b./ac./.b.", "farinha a", "acucar aa", "caldo_cana aa/aa", "atadura aa/aa",
            "figa_guine .b./bab/.c.", "tocha_ritual bcb/bab", "escudo_sentinela bcb/cac", "lanterna_almas bcb/.a./bcb", "lamparina_vo .b./bab/ccc", "totem_batata aba/cdc/aba", "chama_redemoinho bcb/.a./bcb", "pedra_vortice aba/.c./aba"};
        for (String l : s) SHAPES.put(l.substring(0, l.indexOf(' ')), l.substring(l.indexOf(' ') + 1));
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
        r(c, null, 1, "corda", 1, "la", 3);
        r(c, B, 1, "laje_madeira", 4, "tabua_ipe", 2);
        r(c, B, 1, "degrau_madeira", 4, "tabua_ipe", 4);
        r(c, B, 1, "estante", 2, "tabua_ipe", 6, "corda", 1, "fibra", 4);
        r(c, B, 1, "cerca", 4, "galho", 6);
        r(c, B, 1, "escada_mao", 4, "galho", 7);
        r(c, B, 1, "palha", 2, "fibra", 4);
        r(c, B, 1, "rede", 1, "corda", 4, "galho", 2);
        r(c, B, 1, "rede", 1, "la", 8, "galho", 2);
        r(c, null, 1, "saco_dormir", 1, "la", 6, "couro", 2);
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
        r(c, B, 3, "marco", 1, "pedra_lavrada", 4, "po_lume", 2, "barra_cobre", 1);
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
        r("Ferramentas", B, 1, "embornal", 1, "couro", 6, "corda", 2);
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
        r(c, F, 1, "ovo_frito", 1, "ovo", 1);
        r(c, F, 1, "galinha_assada", 1, "carne_galinha", 1);
        r(c, F, 1, "ovelha_assada", 1, "carne_ovelha", 1);
        r(c, B, 1, "farinha", 1, "raiz_mandioca", 1);
        r(c, F, 1, "tapioca", 1, "farinha", 2);
        r(c, F, 1, "tapioca", 2, "farinha", 2, "ovo", 1);
        r(c, B, 1, "acucar", 1, "cana_colmo", 2);
        r(c, F, 1, "rapadura", 1, "acucar", 3);
        r(c, F, 1, "rapadura", 2, "acucar", 3, "pera", 2);
        r(c, F, 2, "doce_cacau", 3, "cacau", 2, "acucar", 2);
        r(c, F, 2, "doce_cacau", 5, "cacau", 2, "acucar", 2, "ovo", 2);
        r(c, F, 3, "moqueca", 1, "peixe_cru", 2, "coco", 1, "farinha", 1);
        r(c, F, 8, "feijoada_brasa", 1, "carne_porco", 2, "farinha", 1, "flor_brasa", 1);
        r(c, F, 1, "cafe_coado", 2, "grao_cafe", 3, "acucar", 1);
        r(c, B, 1, "caldo_cana", 1, "cana_colmo", 4);
        r(c, B, 1, "caldo_cana", 2, "cana_colmo", 4, "laranja", 2);

        c = "Cura";
        r(c, null, 1, "atadura", 2, "fibra", 4);
        r(c, null, 1, "atadura", 4, "la", 4);
        r(c, F, 1, "cha_boldo", 1, "boldo", 2);
        r(c, F, 1, "cha_boldo", 2, "boldo", 2, "maca", 1);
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

        // receitas mais novas ficam no fim: o numero de cada uma viaja na rede entre versoes diferentes
        r("Armas", B, 1, "flecha", 6, "galho", 2, "pena", 1, "escama", 1);
        for (String w : new String[]{"palma", "mangue", "araucaria", "samauma", "brasil"}) {
            r("Construção", B, 1, "laje_madeira", 4, "tabua_" + w, 2);
            r("Construção", B, 1, "degrau_madeira", 4, "tabua_" + w, 4);
            r("Construção", B, 1, "estante", 2, "tabua_" + w, 6, "corda", 1, "fibra", 4);
            r("Armas", B, 1, "escudo", 1, "tabua_" + w, 4, "couro", 2);
        }
    }

    private static void r(String cat, Block station, int level, String out, int n, Object... in) {
        ItemStack[] a = new ItemStack[in.length / 2];
        for (int i = 0; i < a.length; i++) a[i] = ItemStack.of((String) in[i * 2], (Integer) in[i * 2 + 1]);
        LIST.add(new Recipe(LIST.size(), cat, station, level, ItemStack.of(out, n), a, station == F ? null : cells(shape(out, a))));
    }

    /** Desenho da peca: pelo nome inteiro ou pela familia (machado_, lume_). null = mistura. */
    private static String shape(String out, ItemStack[] in) {
        if (out.equals("galho") && in[0].count() == 1) return "a";
        if (out.equals("caldo_cana") && in.length == 2) return "ab/ba";
        if (out.equals("tocha") && in[1].count() == 3) return ".b./bab";
        String s = SHAPES.get(out);
        return s != null || out.indexOf('_') < 0 ? s : SHAPES.get(out.substring(0, out.indexOf('_') + 1));
    }

    private static int[] cells(String s) {
        if (s == null) return null;
        int[] g = new int[9];
        Arrays.fill(g, -1);
        String[] rows = s.split("/");
        for (int y = 0; y < rows.length; y++) for (int x = 0; x < rows[y].length(); x++) if (rows[y].charAt(x) != '.') g[y * 3 + x] = rows[y].charAt(x) - 'a';
        return g;
    }

    /** O que a grade forma: receita e o gasto de cada casa. short = desenho certo, mas falta quantidade. */
    public record Match(Recipe recipe, int[] cost, boolean enough) {
        /** Quantas vezes seguidas da para fabricar. */
        public int times(Container g) {
            int n = 64;
            for (int i = 0; i < 9; i++) if (cost[i] > 0) n = Math.min(n, g.slots[i].count() / cost[i]);
            return n;
        }
    }

    /** Procura a receita desenhada na grade 3x3, em qualquer canto e tambem espelhada. null = nada combina. */
    public static Match match(Container g) {
        int x0 = 3, y0 = 3, x1 = -1, y1 = -1;
        for (int i = 0; i < 9; i++)
            if (g.slots[i] != null) {
                x0 = Math.min(x0, i % 3);
                x1 = Math.max(x1, i % 3);
                y0 = Math.min(y0, i / 3);
                y1 = Math.max(y1, i / 3);
            }
        if (x1 < 0) return null;
        Match poor = null;
        for (Recipe r : LIST) {
            if (!r.grid()) continue;
            Match m = r.cells() == null ? mix(r, g) : draw(r, g, x0, y0, x1, y1, false);
            if (m == null && r.cells() != null) m = draw(r, g, x0, y0, x1, y1, true);
            if (m != null && m.enough) return m;
            if (m != null) poor = m;
        }
        return poor;
    }

    private static Match draw(Recipe r, Container g, int x0, int y0, int x1, int y1, boolean flip) {
        int[] p = r.cells(), need = r.need(), cost = new int[9];
        int w = 0, h = 0;
        for (int i = 0; i < 9; i++)
            if (p[i] >= 0) {
                w = Math.max(w, i % 3);
                h = Math.max(h, i / 3);
            }
        if (w != x1 - x0 || h != y1 - y0) return null;
        boolean ok = true;
        for (int y = 0; y <= h; y++)
            for (int x = 0; x <= w; x++) {
                int k = y * 3 + (flip ? w - x : x), at = (y0 + y) * 3 + x0 + x;
                ItemStack s = g.slots[at];
                if ((p[k] < 0) != (s == null) || s != null && s.item() != r.in()[p[k]].item()) return null;
                if (s == null) continue;
                cost[at] = need[k];
                ok &= s.count() >= need[k];
            }
        return new Match(r, cost, ok);
    }

    private static Match mix(Recipe r, Container g) {
        int[] left = new int[r.in().length], cost = new int[9];
        for (int k = 0; k < left.length; k++) left[k] = r.in()[k].count();
        boolean[] seen = new boolean[left.length];
        for (int i = 0; i < 9; i++) {
            if (g.slots[i] == null) continue;
            int k = 0;
            while (k < left.length && r.in()[k].item() != g.slots[i].item()) k++;
            if (k == left.length) return null;
            seen[k] = true;
            cost[i] = Math.min(left[k], g.slots[i].count());
            left[k] -= cost[i];
        }
        boolean ok = true;
        for (int k = 0; k < left.length; k++) {
            if (!seen[k]) return null;
            ok &= left[k] == 0;
        }
        return new Match(r, cost, ok);
    }

    public static List<Recipe> all() { return LIST; }
    public static Recipe of(int id) { return id >= 0 && id < LIST.size() ? LIST.get(id) : null; }

    public static Recipe find(String out) {
        for (Recipe r : LIST) if (r.out().item().key.equals(out)) return r;
        return null;
    }
}
