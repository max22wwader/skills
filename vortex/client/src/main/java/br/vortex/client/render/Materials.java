package br.vortex.client.render;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Deriva de cada textura o seu material fisico: relevo, normal, aspereza e metal.
 * Pixel ARGB: A altura | R,G normal | B aspereza (0-127), somada de 128 quando e metal.
 */
final class Materials {
    private static final int N = 32;

    private Materials() {}

    /** forca do relevo, aspereza base e quanto o brilho da textura a reduz. */
    private record Kind(double bump, double rough, double shine) {}

    static List<int[]> all(List<int[]> layers, Map<String, Integer> index) {
        String[] name = new String[layers.size()];
        index.forEach((k, i) -> name[i] = k);
        List<int[]> out = new ArrayList<>(layers.size());
        for (int i = 0; i < name.length; i++) out.add(of(name[i], layers.get(i)));
        return out;
    }

    private static Kind kind(String k) {
        // pedacos que emendam seguem o material do bloco
        if (k.indexOf('+') > 0) k = k.substring(0, k.indexOf('+'));
        if (k.startsWith("fx_") || k.equals("agua") || k.equals("lava") || k.equals("portal") || k.startsWith("racha_")) return new Kind(0, .9, 0);
        if (k.startsWith("i_")) return new Kind(.5, .7, .3);
        if (k.startsWith("s_")) return switch (k) {
            case "s_escama" -> new Kind(1.2, .42, .2);
            case "s_cera" -> new Kind(.12, .36, 0);
            case "s_metal", "s_gema" -> new Kind(.1, .16, 0);
            case "s_la" -> new Kind(1.4, .95, 0);
            default -> new Kind(.7, .82, .1);
        };
        if (k.startsWith("tronco_")) return new Kind(2.2, .92, 0);
        if (k.startsWith("tabua_") || k.startsWith("bau") || k.startsWith("bancada") || k.equals("estante") || k.equals("porta")) return new Kind(1.4, .62, .15);
        if (k.startsWith("folha_")) return new Kind(1.2, .58, .1);
        if (k.startsWith("minerio_")) return new Kind(1.6, .8, .1);
        if (k.startsWith("grama") || k.equals("franja")) return new Kind(1.1, .86, 0);
        if (k.startsWith("cristal")) return new Kind(1.6, .12, 0);
        if (k.startsWith("forja") || k.startsWith("lanterna")) return new Kind(1.5, .5, .2);
        return switch (k) {
            case "vidro" -> new Kind(.2, .05, 0);
            case "azulejo" -> new Kind(.7, .12, 0);
            case "calcada" -> new Kind(1.2, .4, .1);
            case "granito" -> new Kind(.9, .5, .15);
            case "basalto" -> new Kind(1.6, .6, .1);
            case "lama" -> new Kind(1.3, .32, 0);
            case "argila" -> new Kind(.8, .55, 0);
            case "telha", "tijolo", "tijolo_brasa", "pedra_lavrada", "pedra_musgo", "rocha_musgo", "pedra_solta" -> new Kind(2.2, .78, .1);
            case "caiado", "taipa" -> new Kind(1, .92, 0);
            case "areia", "cinza", "palha" -> new Kind(1.3, .95, 0);
            default -> new Kind(1.6, .88, .05);
        };
    }

    static int[] of(String key, int[] px) {
        Kind k = kind(key);
        double[] h = new double[N * N];
        double sum = 0;
        int solid = 0;
        for (int i = 0; i < h.length; i++) {
            int c = px[i];
            h[i] = ((c >> 16 & 255) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) / 255;
            if (c >>> 24 > 127) {
                sum += h[i];
                solid++;
            }
        }
        double mean = solid == 0 ? .5 : sum / solid;
        // tijolos e tabuas repetem de um bloco ao outro; figuras recortadas nao
        boolean wrap = solid == h.length;
        int[] out = new int[h.length];
        for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++) {
                int i = y * N + x, c = px[i];
                double dx = at(px, h, x + 1, y, i, wrap) - at(px, h, x - 1, y, i, wrap), dy = at(px, h, x, y + 1, i, wrap) - at(px, h, x, y - 1, i, wrap);
                double nx = -dx * k.bump * 1.6, ny = -dy * k.bump * 1.6, l = Math.sqrt(nx * nx + ny * ny + 1);
                boolean metal = metal(key, c);
                double rough = metal ? .3 + (1 - h[i]) * .25 : k.rough - (h[i] - mean) * k.shine;
                if (gem(key, c)) rough = .16;
                out[i] = b((h[i] - mean) * 1.6 + .6) << 24 | b(nx / l * .5 + .5) << 16 | b(ny / l * .5 + .5) << 8 | (int) (Math.clamp(rough, .04, 1.) * 127) | (metal ? 128 : 0);
            }
        return out;
    }

    private static double at(int[] px, double[] h, int x, int y, int self, boolean wrap) {
        if (!wrap && (x < 0 || y < 0 || x >= N || y >= N)) return h[self];
        int i = (y & N - 1) * N + (x & N - 1);
        return px[i] >>> 24 > 127 ? h[i] : h[self];
    }

    private static int b(double v) { return (int) Math.round(Math.clamp(v, 0., 1.) * 255); }

    private static double sat(int c) {
        int r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, hi = Math.max(r, Math.max(g, b)), lo = Math.min(r, Math.min(g, b));
        return hi == 0 ? 0 : (hi - lo) / (double) hi;
    }

    private static int top(int c) { return Math.max(c >> 16 & 255, Math.max(c >> 8 & 255, c & 255)); }

    private static boolean metal(String k, int c) {
        if (c >>> 24 < 128) return false;
        if (k.startsWith("i_barra_") || k.equals("i_moeda") || k.equals("s_escama") || k.equals("s_metal")) return true;
        boolean grey = sat(c) < .2 && top(c) > 85;
        if (k.startsWith("i_")) return grey && (k.contains("espada") || k.contains("picareta") || k.contains("machado") || k.contains("facao") || k.contains("enxada") || k.contains("_pa_") || k.contains("lanca") || k.contains("escudo"));
        if (k.startsWith("forja") || k.startsWith("lanterna")) return grey;
        if (k.equals("bau")) return sat(c) > .4 && top(c) > 190;
        return (k.equals("minerio_cobre") || k.equals("minerio_ferro") || k.equals("minerio_ouro")) && sat(c) > .28;
    }

    private static boolean gem(String k, int c) { return k.startsWith("minerio_") && !k.contains("carvao") && sat(c) > .3; }
}
