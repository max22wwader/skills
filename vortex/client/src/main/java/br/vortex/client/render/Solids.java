package br.vortex.client.render;

import static br.vortex.client.render.Clay.*;

import br.vortex.client.engine.Mat4;
import br.vortex.item.Item;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.HashMap;
import java.util.Map;

/** Modelos 3D de frutas, caca, minerios e comida: um so desenho para galho, chao, mao e icone. Medidas em blocos. */
public final class Solids {
    private Solids() {}

    private static final int MARROM = 0x5a3c22, FOLHA = 0x4f8a34, GALHO = 0x7a5230;
    private static final Map<String, Solid[]> CACHE = new HashMap<>();
    private static final Map<String, Solid[]> TREE = new HashMap<>();

    /** Itens com modelo proprio. */
    public static final String[] KEYS = {"maca", "laranja", "pera", "banana", "coco", "manga", "caju", "cacau", "acai", "guarana_fruta", "pinhao", "espiga_milho", "raiz_mandioca", "batata", "batata_assada", "grao_cafe", "cana_colmo",
            "ovo", "la", "pena", "couro", "osso", "carne_porco", "carne_porco_assada", "carne_boi", "carne_boi_assada", "carne_caca", "carne_caca_assada", "carne_galinha", "galinha_assada", "carne_ovelha", "ovelha_assada", "peixe_cru", "peixe_assado",
            "escama", "presa", "gosma", "glandula", "essencia_breu", "seiva_guardia", "coracao_brasa", "galho", "fibra", "corda", "silex", "bola_argila", "turfa", "cobre_bruto", "ferro_bruto", "ouro_bruto", "barra_cobre", "barra_ferro", "barra_ouro",
            "barra_vortexita", "po_lume", "turmalina", "rubi_brasa", "vortexita", "moeda", "acucar", "farinha", "milho_assado", "tapioca", "rapadura", "doce_cacau", "ovo_frito", "moqueca", "feijoada_brasa", "cabaca", "cabaca_agua", "cabaca_lava",
            "cafe_coado", "caldo_cana", "cha_boldo", "atadura", "unguento", "unguento_jenipapo", "garrafada", "saco_dormir", "fogueira", "fogueira_apagada"};
    private static final java.util.Set<String> KNOWN = new java.util.HashSet<>(java.util.Arrays.asList(KEYS));

    /** Fruta no pe, por nome sem o prefixo. */
    public static final String[] FRUITS = {"maca", "laranja", "pera", "banana", "coco", "manga", "caju", "cacau", "acai"};

    public static boolean has(String key) { return KNOWN.contains(name(key)); }
    public static boolean has(Item i) { return has(i.key); }

    static String name(String key) { return key.startsWith("fruto_") ? key.substring(6) : key; }

    /** Modelo do item; fine 1 de perto, 0 de longe. */
    static synchronized Solid of(String key, int fine) {
        String k = name(key);
        Solid[] s = CACHE.computeIfAbsent(k, q -> new Solid[2]);
        if (s[fine] == null) s[fine] = make(k, fine);
        return s[fine];
    }

    /** Fruta pendurada na fase dada (ver Fruit); banana, coco e acai vem em penca. Origem no ponto de onde pende. */
    static synchronized Solid hung(String fruit, int stage) {
        Solid[] s = TREE.computeIfAbsent(fruit, q -> new Solid[4]);
        if (s[stage] == null) {
            Clay c = new Clay(0);
            if (stage == br.vortex.world.Fruit.FLOR) flower(c, fruit);
            else {
                double ripe = stage == br.vortex.world.Fruit.VERDE ? 0 : stage == br.vortex.world.Fruit.DE_VEZ ? .55 : 1;
                switch (fruit) {
                    case "banana" -> bananas(c, ripe);
                    case "coco" -> coconuts(c, ripe);
                    case "acai" -> palmBerries(c, ripe);
                    default -> fruit(c, fruit, ripe);
                }
            }
            s[stage] = c.done();
        }
        return s[stage];
    }

    private static final Map<String, Solid[]> FAR = new HashMap<>();

    /** A mesma fruta com poucas faces, ainda em volume: secoes distantes e mapa de sombras. */
    static synchronized Solid distant(String fruit, int stage) {
        Solid[] s = FAR.computeIfAbsent(fruit, q -> new Solid[4]);
        if (s[stage] == null) {
            Solid near = hung(fruit, stage);
            Clay c = new Clay(0);
            simple(c, fruit, stage, near);
            s[stage] = c.done().top(near.top);
        }
        return s[stage];
    }

    /** Cor media do modelo de perto na faixa de altura dada, de 0 a 1. */
    private static int average(Solid q, double from, double to) {
        double[] t = new double[4];
        double y0 = q.y0 + (q.y1 - q.y0) * from, y1 = q.y0 + (q.y1 - q.y0) * to;
        for (int i = 0; i < q.color.length; i++) {
            if (q.pos[i * 3 + 1] < y0 || q.pos[i * 3 + 1] > y1) continue;
            for (int k = 0; k < 3; k++) t[k] += q.color[i] >> 16 - k * 8 & 255;
            t[3]++;
        }
        // faixa sem nenhum vertice: olha um pouco em volta
        if (t[3] == 0) return average(q, from - .1, to + .1);
        int r = 0;
        for (int k = 0; k < 3; k++) r |= (int) (t[2 - k] / Math.max(1, t[3])) << 16 - k * 8;
        return r;
    }

    private static void simple(Clay c, String k, int stage, Solid q) {
        c.home();
        boolean flower = stage == br.vortex.world.Fruit.FLOR;
        if (!palm(k)) {
            if (flower) {
                int petal = average(q, 0, .3), heart = average(q, .7, 1);
                c.put(.03, -.108, 0).rotZ(20);
                c.sheet(10, 2, (a, v, p) -> {
                    double r = v == .5 ? .088 + .022 * Math.cos(5 * a) : 0;
                    p[0] = Math.cos(a) * r;
                    p[1] = v == .5 ? -.028 : v < .5 ? -.02 : .012;
                    p[2] = Math.sin(a) * r;
                }, (x, y, z, a, v) -> v == .5 ? petal : heart, false);
                c.home();
                return;
            }
            // corpo por baixo do cabo: as medidas saem do modelo de perto
            double low = q.y0, up = switch (k) { case "maca" -> .118; case "laranja" -> .147; case "pera" -> .168; case "caju" -> .14; default -> .165; };
            int[] tone = new int[4];
            for (int i = 0; i < 4; i++) tone[i] = average(q, (i * .25) * (up - low) / (q.y1 - low), (i * .25 + .25) * (up - low) / (q.y1 - low));
            double h = up - low;
            double[] at = {0, .1, .44, .84};
            // o olho escuro da base nao pode tingir a fruta inteira
            tone[0] = Clay.mix(tone[1], tone[0], .3);
            double[] w = switch (k) {
                case "maca" -> new double[]{0, .112, .152, .105};
                case "laranja" -> new double[]{0, .092, .15, .095};
                case "pera" -> new double[]{0, .102, .13, .06};
                case "manga" -> new double[]{0, .068, .116, .07};
                case "caju" -> new double[]{0, .05, .114, .082};
                default -> new double[]{0, .05, .104, .058};
            };
            c.skin(CERA).turned(6, (x, y, z, a, v) -> tone[Math.min(3, (int) (v * 4))], 0, low, w[1], low + h * at[1], w[2], low + h * at[2], w[3], low + h * at[3], 0, up);
            if (!k.equals("cacau")) {
                c.put(.006, up, 0).rotY(25).rotZ(-14);
                c.sheet(3, 2, (a, v, p) -> {
                    p[0] = .075 + Math.cos(a) * (v == .5 ? .075 : 0);
                    p[1] = (v - .5) * .02;
                    p[2] = Math.sin(a) * (v == .5 ? .04 : 0);
                }, Clay.flat(FOLHA), false);
                c.home();
            }
            return;
        }
        if (flower) {
            c.skin(LISO).turned(6, (x, y, z, a, v) -> v > .8 ? 0x9aa850 : 0xf4ecc4, 0, -.3, .1, -.24, .085, -.14, 0, -.05);
            return;
        }
        int main = average(q, 0, .8);
        switch (k) {
            case "banana" -> {
                shaft(c, 3, 0, -.6, .02, 0x6a8a3a);
                for (int j = 0; j < 3; j++) {
                    int n = 6 - j;
                    double r = .2 - j * .015, top = -.13 - j * .115;
                    // cada gomo da coroa e uma banana
                    int tone = average(q, .5, .8);
                    c.put(0, top, .04).rotY(j * 34);
                    c.skin(CERA).sheet(n * 2, 2, (a, v, p) -> {
                        double t = v == .5 ? r * (.8 + .2 * Math.cos(n * a)) : v < .5 ? .05 : .1;
                        p[0] = Math.cos(a) * t;
                        p[1] = v == .5 ? -.045 : v < .5 ? -.1 : -.01;
                        p[2] = Math.sin(a) * t;
                    }, (x, y, z, a, v) -> Clay.mix(tone, 0x6a5a20, .28 - .28 * Math.cos(n * a)), false);
                }
                c.put(0, -.65, .034);
                c.skin(LISO).turned(4, Clay.flat(0x6a2a48), 0, -.09, .046, -.01, 0, .055);
                c.home();
            }
            case "coco" -> {
                for (int i = 0; i < 3; i++) {
                    double g = i * 120 + 20, r = .13;
                    c.put(0, 0, 0).rotY(g).translate(.135, -.31 - (i == 1 ? .06 : 0), 0).rotZ(13);
                    c.skin(CERA).turned(6, (x, y, z, a, v) -> v > .9 ? 0x7a6a3a : main, 0, -r * 1.2, r * .82, -r * .7, r, 0, r * .72, r * .8, 0, r * 1.25);
                    c.put(0, 0, 0).rotY(g + 90);
                    shaft(c, 3, 0, -.2, .014, 0x8a7a44);
                }
                c.home();
            }
            default -> {
                shaft(c, 3, 0, -.14, .022, 0x8a7a44);
                for (int i = 0; i < 9; i++) {
                    double g = i * 40, far = i % 2 == 0 ? .15 : .085;
                    c.put(0, -.1, 0).rotY(g);
                    c.skin(CERA).tube(3, 2, (t, p) -> {
                        p[0] = far * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2);
                        p[1] = -.5 * t * t - .05 * t;
                        p[2] = 0;
                    }, t -> t < .1 ? .012 : .029, (x, y, z, a, v) -> v < .1 ? 0x9a8a4c : main);
                }
                c.home();
            }
        }
    }

    /** Vara sem tampas, para quando as pontas ficam escondidas. */
    private static void shaft(Clay c, int na, double y0, double y1, double r, int col) {
        double lo = Math.min(y0, y1), up = Math.max(y0, y1);
        c.skin(CASCA).sheet(na, 1, (a, v, p) -> {
            p[0] = Math.cos(a) * r;
            p[1] = lo + (up - lo) * v;
            p[2] = Math.sin(a) * r;
        }, Clay.flat(col), false);
    }

    private static Solid twig;
    private static final Solid[] stalk = new Solid[2];

    /** Cabinho que liga a fruta a folha: de 0 a 1 em Y, engrossando para cima. */
    static synchronized Solid twig() {
        if (twig == null) {
            Clay c = new Clay(0);
            shaft(c, 4, 0, 1, .011, 0x6b4c2c);
            twig = c.done();
        }
        return twig;
    }

    /** Engaco: sai do tronco, em z = -REACH, e termina na origem, onde o cacho pende. */
    static synchronized Solid stalk(int fine) {
        if (stalk[fine] == null) stalk[fine] = new Clay(fine).skin(CASCA).sheet(fine > 0 ? 5 : 3, fine > 0 ? 4 : 2, (a, t, p) -> {
            double r = .034 - .01 * t;
            p[0] = Math.cos(-a) * r;
            p[1] = -.13 * (1 - t) * (1 - t) + .045 * Math.sin(Math.PI * t) + Math.sin(-a) * r;
            p[2] = -(REACH + .03) * (1 - t);
        }, (x, y, z, a, v) -> Clay.mix(0x7a6a3a, 0x8a9a4a, v), false).done();
        return stalk[fine];
    }

    /** Distancia do cacho ao tronco. */
    static final float REACH = br.vortex.client.world.ClientWorld.REACH;

    static boolean palm(String fruit) { return fruit.equals("banana") || fruit.equals("coco") || fruit.equals("acai"); }

    // ---- frutas

    private static void stem(Clay c, double y0, double y1, double r, int col) {
        c.skin(CASCA).tube(5, c.cut(2, 4), (t, p) -> {
            p[0] = .012 * t * t;
            p[1] = y0 + (y1 - y0) * t;
            p[2] = 0;
        }, t -> r * (.85 + .5 * t * t), Clay.flat(col));
    }

    /** Folhinha presa em (x, y, z), apontando para o angulo. */
    private static void leaf(Clay c, double x, double y, double z, double turn, double len, int col) {
        c.put(x, y, z).rotY(turn).rotZ(-14);
        c.skin(LISO).oval(c.cut(6, 16), .012, len * .5, len * .24, .6, (a, v, p) -> {
            p[0] += len * .48;
            p[1] += Math.abs(p[2]) * .35 - (p[0] / len) * (p[0] / len) * len * .22;
        }, (px, py, w, a, v) -> Clay.mix(Clay.mix(col, 0xffffff, .18), col, Math.min(1, Math.abs(w) / len * 9)));
        c.home();
    }

    private static int tint(double ripe, int green, int half, int full) { return ripe < .5 ? Clay.mix(green, half, ripe * 2) : Clay.mix(half, full, ripe * 2 - 1); }

    /** Uma fruta com seu cabo; 1 = madura. */
    private static void fruit(Clay c, String k, double ripe) {
        c.home();
        switch (k) {
            case "maca" -> {
                int main = tint(ripe, 0x86ac3c, 0xd2a640, 0xb8201f), light = tint(ripe, 0xa8c858, 0xd8583a, 0xdc4a30);
                c.skin(CERA).lathe(c.cut(12, 24), c.cut(9, 16), (a, v, p) -> {
                    double q = 1 + .035 * Math.cos(5 * a) * (1 - v);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> {
                    double r = Math.hypot(x, z);
                    if (v < .06) return 0x4a3420;
                    double streak = .5 + .5 * Math.sin(a * 11 + Math.sin(a * 3) * 2) * Math.sin(a * 5 + 1);
                    int q = Clay.mix(main, light, streak * .55 + (y > .09 ? .25 : 0));
                    return v > .7 && r < .075 ? Clay.mix(0xb9b04a, q, r / .075) : q;
                }, 0, -.105, .042, -.132, .098, -.118, .14, -.045, .152, .03, .134, .096, .088, .128, .045, .116, 0, .07);
                stem(c, .07, .19, .009, MARROM);
                leaf(c, .006, .14, 0, 25, .13, FOLHA);
            }
            case "laranja" -> {
                int main = tint(ripe, 0x5f8f2e, 0xc8a02c, 0xf08a14), light = tint(ripe, 0x7aa83c, 0xdcb83c, 0xffa62e);
                c.skin(CERA).sheet(c.cut(12, 24), c.cut(8, 16), (a, v, p) -> {
                    double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), q = .15 * (1 + .022 * Clay.wave(Math.cos(a) * s * 3, y * 3, Math.sin(a) * s * 3));
                    p[0] = Math.cos(a) * s * q;
                    p[1] = y * q * (y > .9 ? .93 : y < -.95 ? .97 : .98);
                    p[2] = Math.sin(a) * s * q;
                }, (x, y, z, a, v) -> v < .04 ? Clay.mix(main, 0x6a5a20, .5) : Clay.mix(main, light, .5 + .5 * Clay.wave(x * 16, y * 16, z * 16)), false);
                c.put(0, .139, 0);
                c.skin(LISO).slab(c.cut(10, 20), .02, a -> .032 + .014 * Math.cos(5 * a), (a, v, p) -> p[1] -= Math.hypot(p[0], p[2]) * .3, Clay.flat(0x5f7f34));
                c.home();
                stem(c, .14, .19, .011, 0x5f7034);
                leaf(c, .006, .165, 0, 200, .15, 0x3f7a30);
            }
            case "pera" -> {
                int main = tint(ripe, 0x7fa53a, 0xa9b440, 0xcfc046), blush = tint(ripe, 0x7fa53a, 0xb4a53e, 0xd88a36);
                c.skin(CERA).lathe(c.cut(12, 24), c.cut(9, 18), (a, v, p) -> {
                    p[0] += v * v * .018;
                    double q = 1 + .03 * Math.cos(3 * a + 1) * (1 - v);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> {
                    if (v < .05) return 0x4a3a20;
                    int q = Clay.mix(main, blush, Math.clamp(.35 + x * 5 - y * 1.2, 0, 1) * .8);
                    return Clay.wave(x * 70, y * 70, z * 70) > .5 ? Clay.mix(q, 0x8a7030, .4) : q;
                }, 0, -.135, .045, -.155, .1, -.135, .132, -.07, .122, .005, .088, .07, .062, .12, .042, .155, 0, .168);
                c.skin(CASCA).tube(5, c.cut(2, 5), (t, p) -> {
                    p[0] = .02 + .03 * t * t;
                    p[1] = .155 + .085 * t;
                    p[2] = 0;
                }, t -> .009 + .004 * t, Clay.flat(MARROM));
                leaf(c, .035, .205, 0, 160, .13, 0x5a9038);
            }
            case "manga" -> {
                int side = tint(ripe, 0x6a9a38, 0xc8b83e, 0xf0b02c), sun = tint(ripe, 0x5f8f34, 0xd07a34, 0xd2382a), low = tint(ripe, 0x7aa844, 0xa8b040, 0xe8a828);
                c.skin(CERA).sheet(c.cut(12, 22), c.cut(8, 16), (a, v, p) -> {
                    double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), w = .118 + .016 * y;
                    p[0] = Math.cos(a) * s * w + .032 * (1 - y) * (1 - y) * .5 - .014;
                    p[1] = y * .165;
                    p[2] = Math.sin(a) * s * w * .84;
                }, (x, y, z, a, v) -> Clay.mix(Clay.mix(low, side, v * 1.3), sun, Math.clamp(-x * 6 + y * 3 + .15 + Clay.wave(x * 14, y * 14, z * 14) * .2, 0, 1)), false);
                stem(c, .16, .225, .011, MARROM);
                leaf(c, .008, .2, 0, 330, .2, 0x3f7a30);
            }
            case "caju" -> {
                int main = tint(ripe, 0x8fae44, 0xe0a33a, 0xe23a22), light = tint(ripe, 0xa8c45a, 0xf0c050, 0xf98a34);
                c.skin(CERA).lathe(c.cut(12, 22), c.cut(8, 15), (a, v, p) -> {
                    double q = 1 + .03 * Math.cos(4 * a + .6);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(main, light, Math.clamp(.5 + .5 * Math.sin(a * 7 + 2 * Math.sin(a * 2)) * .7 - y * 3, 0, 1)), 0, -.1, .055, -.108, .1, -.08, .116, -.02, .104, .05, .082, .105, .05, .138, .02, .14, 0, .132);
                // a castanha, em forma de rim, pende da ponta
                c.put(-.012, -.128, 0).rotZ(8);
                c.skin(LISO).tube(c.cut(7, 14), c.cut(5, 12), (t, p) -> {
                    double g = Math.PI * (1.12 + t * .98);
                    p[0] = Math.cos(g) * .05;
                    p[1] = Math.sin(g) * .046 + .012;
                    p[2] = 0;
                }, t -> .034 * Math.pow(Math.sin(Math.PI * (.14 + t * .74)), .7), (x, y, z, a, v) -> Clay.mix(tint(ripe, 0x6a8a3c, 0x7a8050, 0x6f6a58), 0xb0ab90, Math.clamp(.3 - y * 4, 0, .6)));
                c.home();
                stem(c, .134, .215, .01, 0x7a6a34);
                leaf(c, .008, .19, 0, 20, .15, 0x4a8436);
            }
            case "cacau" -> {
                int rib = tint(ripe, 0x7fa040, 0xc89a34, 0xf0a02c), dip = tint(ripe, 0x4f7a2c, 0x9a6a24, 0xb4541a);
                c.skin(CERA).lathe(c.cut(15, 40), c.cut(8, 16), (a, v, p) -> {
                    double q = 1 + .075 * Math.cos(5 * a) * Math.sin(Math.PI * Math.min(1, v * 1.05)) + (c.fine > 0 ? .02 * Math.cos(10 * a) + .012 * Math.sin(a * 23 + v * 40) : 0);
                    p[0] *= q;
                    p[2] *= q;
                    p[0] += .02 * (1 - v) * (1 - v);
                }, (x, y, z, a, v) -> Clay.mix(dip, rib, .5 + .5 * Math.cos(5 * a) - (v < .12 ? .3 : 0)), 0, -.2, .03, -.178, .078, -.12, .104, -.03, .104, .06, .078, .13, .045, .165, 0, .172);
                stem(c, .165, .22, .017, MARROM);
            }
            default -> throw new IllegalArgumentException("fruta sem modelo: " + k);
        }
    }

    /** Coco: casca oval de tres quinas; com fios quando perto. */
    private static void coconut(Clay c, double r, double ripe) {
        int main = tint(ripe, 0x5f9a34, 0x93a03c, 0xa87c42), dark = tint(ripe, 0x47782a, 0x74802e, 0x76512a);
        c.skin(ripe > .8 ? CASCA : CERA).sheet(c.cut(9, 24), c.cut(7, 14), (a, v, p) -> {
            double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), q = r * (1 + .07 * Math.cos(3 * a) * (1 - y * .3));
            p[0] = Math.cos(a) * s * q;
            p[1] = y * r * 1.2 - (y < -.9 ? r * .06 : 0);
            p[2] = Math.sin(a) * s * q;
        }, (x, y, z, a, v) -> Clay.mix(main, dark, Math.clamp(.42 + .3 * Math.sin(a * 13 + Math.sin(a * 4) * 2) - .35 * Math.cos(3 * a) + (y < -r * .8 ? .3 : 0), 0, 1)), false);
    }

    /** Calice de tres abas no topo do coco. */
    private static void cap(Clay c, double r, int col) {
        c.skin(CASCA).slab(c.cut(9, 18), r * .22, a -> r * (.42 + .16 * Math.cos(3 * a)), (a, v, p) -> p[1] -= (p[0] * p[0] + p[2] * p[2]) / r * .7, Clay.flat(col));
    }

    /** Uma banana curva: sai do ponto, abre para fora e sobe na ponta. */
    private static void finger(Clay c, double len, double r, double ripe, double bend) {
        int main = tint(ripe, 0x6a9a34, 0xb8b83c, 0xf2c62e), tip = tint(ripe, 0x4a6a26, 0x6a6a2c, 0x4a3a1c), neck = tint(ripe, 0x5f8a30, 0x98a838, 0xb8b040);
        c.skin(CERA).tube(c.cut(5, 10), c.cut(6, 16), (t, p) -> {
            double g = bend * (t - .1);
            p[0] = len * Math.sin(g) / bend * 1.0;
            p[1] = -len * (Math.cos(g) - 1) / bend - len * .1 * t * (1 - t);
            p[2] = 0;
        }, t -> r * (t < .16 ? .42 + t / .16 * .4 : t > .88 ? Math.max(.26, 1 - (t - .88) * 6.2) : .82 + .18 * Math.sin((t - .16) / .72 * Math.PI)),
                (x, y, z, a, v) -> v > .93 ? tip : v < .2 ? Clay.mix(neck, main, v / .2) : c.fine > 0 && ripe > .8 && Clay.wave(x * 90, y * 90, z * 60) > .72 ? 0x8a6a24 : Clay.mix(main, neck, .22 + .22 * Math.cos(a * 5)));
    }

    /** Penca caida do no: bananas lado a lado, coladas pela coroa. */
    private static void hand(Clay c, int n, double len, double ripe) {
        for (int i = 0; i < n; i++) {
            double k = n == 1 ? 0 : i / (n - 1.0) - .5;
            c.put(0, 0, k * .05).rotY(-k * 62).rotZ(-52 + Math.abs(k) * 14);
            finger(c, len, .034, ripe, 1.25);
        }
        c.put(-.006, .006, 0);
        c.skin(CASCA).brick(.05, .05, .085, .7, 8, 5, null, Clay.flat(tint(ripe, 0x5a7a2c, 0x7a7a34, 0x6a5228)));
        c.home();
    }

    /** Cacho no pe: engaco curvo, tres pencas viradas para cima e o coracao roxo na ponta. */
    private static void bananas(Clay c, double ripe) {
        c.home();
        c.skin(CASCA).tube(5, 4, (t, p) -> {
            p[0] = 0;
            p[1] = -.6 * t;
            p[2] = .05 * Math.sin(t * 2.4);
        }, t -> .026 - .009 * t, Clay.flat(0x6a8a3a));
        for (int j = 0; j < 3; j++) {
            int n = 6 - j;
            for (int i = 0; i < n; i++) {
                c.put(0, -.17 - j * .115, .04).rotY(i * 360. / n + j * 34).translate(.014, 0, 0).rotZ(-34);
                finger(c, .235 - j * .02, .043, ripe, 2.1);
            }
        }
        c.put(0, -.65, .034);
        c.skin(LISO).lathe(7, 4, null, (x, y, z, a, v) -> Clay.mix(0x5a1f3a, 0x8a3a5a, v), 0, -.09, .035, -.055, .046, -.01, .036, .035, 0, .055);
        c.home();
    }

    private static void coconuts(Clay c, double ripe) {
        c.home();
        for (int i = 0; i < 3; i++) {
            double g = i * 120 + 20, r = .128;
            c.put(0, 0, 0).rotY(g).translate(.135, -.31 - (i == 1 ? .06 : 0), 0).rotZ(13).rotY(i * 50);
            coconut(c, r, ripe);
            c.put(0, 0, 0).rotY(g).translate(.115, -.17 - (i == 1 ? .06 : 0), 0).rotZ(13);
            cap(c, r, tint(ripe, 0x8a9a4a, 0x8a7a3a, 0x6a4a2a));
            c.put(0, 0, 0).rotY(g);
            c.skin(CASCA).rod(4, 0, 0, 0, .112, -.165 - (i == 1 ? .06 : 0), 0, .017, .013, 0x8a7a44);
        }
        c.home();
    }

    /** Cacho de acai: fios pendentes, cada um com contas roxas bem juntas. */
    private static void palmBerries(Clay c, double ripe) {
        int main = tint(ripe, 0x6f9a40, 0x6a4a50, 0x35183f), light = tint(ripe, 0x90b858, 0x8a5a6a, 0x5a3a6c);
        c.home();
        c.skin(CASCA).rod(5, 0, 0, 0, 0, -.12, 0, .024, .02, 0x8a7a44);
        for (int i = 0; i < 9; i++) {
            int q = i;
            double g = i * 40, far = i % 2 == 0 ? .15 : .085;
            c.put(0, -.1, 0).rotY(g);
            c.skin(CERA).tube(4, 24, (t, p) -> {
                p[0] = far * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2);
                p[1] = -.5 * t * t - .05 * t;
                p[2] = 0;
            }, t -> t < .12 ? .009 : .012 + .021 * Math.abs(Math.sin((t - .12) / .88 * Math.PI * 6)), (x, y, z, a, v) -> v < .18 ? 0x9a8a4c : Clay.mix(main, light, .5 + .5 * Math.sin(v * 9 + q)));
        }
        c.home();
    }

    /** Flor: cinco petalas com miolo; nas palmeiras, um cacho claro de botoes. */
    private static void flower(Clay c, String k) {
        c.home();
        if (palm(k)) {
            int col = k.equals("banana") ? 0xf2e2a8 : 0xf4ecc4;
            c.skin(CASCA).rod(5, 0, 0, 0, 0, -.1, 0, .02, .012, 0x8fa050);
            for (int i = 0; i < 6; i++) {
                c.put(0, -.07, 0).rotY(i * 60);
                c.skin(LISO).tube(4, 13, (t, p) -> {
                    p[0] = .1 * Math.sin(t * 1.5);
                    p[1] = -.2 * t * t - .03 * t;
                    p[2] = 0;
                }, t -> t < .2 ? .005 : .005 + .016 * Math.abs(Math.sin((t - .2) / .8 * Math.PI * 3)), (x, y, z, a, v) -> v < .25 ? 0xa8b060 : col);
            }
            c.home();
            return;
        }
        int petal = switch (k) {
            case "maca" -> 0xf8c8d4;
            case "pera", "laranja" -> 0xfdfaf0;
            case "manga" -> 0xf0b890;
            case "caju" -> 0xe8788c;
            default -> 0xf4d8d8;
        }, heart = k.equals("cacau") ? 0xb03a4a : 0xf0c030;
        c.skin(CASCA).tube(4, 2, (t, p) -> {
            p[0] = .03 * t;
            p[1] = -.1 * t;
            p[2] = .012 * Math.sin(t * 3);
        }, t -> .008, Clay.flat(0x6a8a3a));
        // a flor pende aberta para baixo, com as petalas em taca
        for (int i = 0; i < 5; i++) {
            c.put(.03, -.108, 0).rotZ(20).rotY(i * 72).translate(.05, -.008, 0).rotZ(-22);
            c.skin(LISO).ball(.05, .01, .041, 8, 3, (x, y, z, a, v) -> x < -.02 ? Clay.mix(petal, heart, .35) : x > .035 ? Clay.mix(petal, 0xffffff, .4) : petal);
        }
        for (int i = 0; i < 3; i++) {
            c.put(.03, -.112, 0).rotZ(20).rotY(i * 120);
            c.rod(4, 0, 0, 0, .014, -.045, 0, .004, .009, heart);
        }
        c.put(.03, -.1, 0);
        c.ball(.02, .02, .02, 6, 3, Clay.flat(0x7a9a44));
        c.home();
    }

    /** O item solto: a mesma fruta do galho, ou a parte do cacho que cai. */
    private static Solid piece(Clay c, String k) {
        switch (k) {
            case "banana" -> {
                hand(c, 3, .27, 1);
                return c.done();
            }
            case "coco" -> {
                coconut(c, .15, 1);
                c.put(0, .163, 0);
                cap(c, .15, 0x6a4a2a);
                return c.done().lay(90).round();
            }
            case "acai" -> {
                c.skin(CASCA).tube(5, 4, (t, p) -> {
                    p[0] = .02 * Math.sin(t * 3);
                    p[1] = -.02 + .2 * t;
                    p[2] = 0;
                }, t -> .012, Clay.flat(0x8a7a44));
                double[][] at = new double[c.cut(14, 26)][];
                for (int i = 0; i < at.length; i++) {
                    double y = 1 - 2 * (i + .5) / at.length, r = Math.sqrt(1 - y * y), g = i * 2.39996;
                    at[i] = new double[]{Math.cos(g) * r * .1, y * .115, Math.sin(g) * r * .1};
                }
                for (int i = 0; i < at.length; i++) {
                    int q = i;
                    c.put(at[i][0], at[i][1], at[i][2]);
                    double r = at.length > 20 ? .042 : .055;
                    c.skin(CERA).ball(r, r, r, c.cut(6, 10), c.cut(4, 7), (x, y, z, a, v) -> Clay.mix(0x2c1236, 0x5c3a70, (q * 7 % 10) * .06 + v * .3));
                }
                return c.done().lay(70).round();
            }
            default -> {
                fruit(c, k, 1);
                Solid s = c.done();
                return switch (k) {
                    case "maca" -> s.lay(24).round();
                    case "laranja" -> s.lay(12).round();
                    case "pera" -> s.lay(78);
                    case "caju", "manga", "cacau" -> s.lay(90);
                    default -> s;
                };
            }
        }
    }

    // ---- demais itens

    private static Clay lump(Clay c, double r, int seed, int a, int b) { return c.rock(r, c.cut(6, 8), c.cut(4, 5), seed, (x, y, z, g, v) -> Clay.mix(a, b, Clay.rand(seed, (int) (g * 9) * 13 + (int) (v * 20)))); }

    /** Minerio bruto: tres pedras com pepitas a mostra. */
    private static Solid raw(Clay c, int dark, int mid, int light, boolean metal) {
        double[][] at = {{-.07, 0, .02, .115}, {.09, -.015, -.03, .098}, {.02, .07, -.02, .09}};
        for (int i = 0; i < 3; i++) {
            c.put(at[i][0], at[i][1], at[i][2]).rotY(i * 77);
            lump(c.skin(LISO), at[i][3], i + 3, 0x57534f, 0x86807a);
        }
        for (int i = 0; i < c.cut(7, 14); i++) {
            double[] q = at[i % 3];
            double g = Clay.rand(i, 5) * 6.28, y = Clay.rand(i, 6) * 1.5 - .35, s = Math.sqrt(Math.max(0, 1 - y * y));
            c.put(q[0] + Math.cos(g) * s * q[3] * .84, q[1] + y * q[3] * .74, q[2] + Math.sin(g) * s * q[3] * .84).rotY(i * 50).rotX(i * 40);
            int j = i;
            c.skin(metal ? METAL : LISO).rock(.034 + .016 * Clay.rand(i, 7), 5, 3, i, (x, py, z, a, v) -> j % 3 == 0 ? light : j % 3 == 1 ? mid : Clay.mix(mid, dark, .5));
        }
        return c.done();
    }

    /** Barra fundida: trapezio de quinas macias com a marca do cunho. */
    private static Solid bar(Clay c, int dark, int mid, int light) {
        c.skin(METAL).brick(.36, .11, .17, .22, c.cut(8, 16), c.cut(4, 8), (a, v, p) -> {
            double k = 1 - .24 * (p[1] / .11 + .5);
            p[0] *= .5 + .5 * k;
            p[2] *= k;
        }, (x, y, z, a, v) -> Clay.mix(mid, y > .04 ? light : dark, y > .04 ? .5 : .25));
        c.put(0, .054, 0);
        c.brick(.17, .014, .055, .3, 8, 4, null, Clay.flat(Clay.mix(mid, dark, .45)));
        return c.done();
    }

    private static Solid crystal(Clay c, int dark, int mid, int light, int kind) {
        c.skin(GEMA);
        Tone t = (x, y, z, a, v) -> Clay.mix(Clay.mix(dark, mid, Clay.rand(kind, (int) (a * 3)) * .6 + .4), light, Clay.rand(kind + 9, (int) (a * 3) + (int) (v * 7) * 5) * .55);
        switch (kind) {
            case 0 -> {
                // turmalina melancia: prisma comprido, casca verde e miolo rosa
                Tone w = (x, y, z, a, v) -> v > .8 ? light : v > .55 ? mid : v > .3 ? Clay.mix(light, 0xe8fff0, .5) : dark;
                c.put(0, 0, 0).rotZ(-12);
                c.gem(6, w, 0, -.19, .055, -.165, .075, -.09, .075, -.02, .075, .02, .075, .1, .045, .16, 0, .18);
                c.put(.085, -.07, .03).rotZ(-34);
                c.gem(6, w, 0, -.1, .035, -.09, .045, -.04, .045, -.01, .045, .015, .045, .05, .025, .09, 0, .1);
                c.put(-.075, -.08, -.02).rotZ(24);
                c.gem(6, w, 0, -.09, .032, -.08, .04, -.03, .04, -.005, .04, .015, .04, .045, .022, .08, 0, .09);
            }
            case 1 -> c.gem(c.cut(8, 8), t, 0, -.16, .08, -.07, .15, .02, .15, .045, .095, .1, 0, .1);
            default -> {
                double[][] q = {{0, 0, 0, 0, 1}, {.075, -.05, .02, -28, .7}, {-.07, -.06, -.02, 30, .66}, {.01, -.07, .075, 8, .55}};
                for (double[] k : q) {
                    c.put(k[0], k[1], k[2]).rotZ(k[3]).rotX(k[2] * 300).scale((float) k[4], (float) k[4], (float) k[4]);
                    c.gem(5, t, 0, -.16, .05, -.13, .066, 0, .05, .09, 0, .2);
                }
            }
        }
        c.home();
        return c.done();
    }

    private static final int CRU = 0xf4a8a0, OSSO = 0xefe6cf;

    private static Tone seared(int raw, int cooked, boolean done, double k) {
        return (x, y, z, a, v) -> {
            int c = done ? Clay.mix(cooked, 0x4a2412, Math.clamp(.3 + .7 * Clay.wave(x * 22, y * 22, z * 22), 0, .75)) : Clay.mix(raw, 0xffe4dc, Math.clamp(Clay.wave(x * k, y * k, z * k) * 1.6 - .5, 0, .8));
            return c;
        };
    }

    private static void bone(Clay c, double x0, double y0, double z0, double x1, double y1, double z1, double r) {
        c.home();
        c.skin(LISO).rod(c.cut(5, 10), x0, y0, z0, x1, y1, z1, r, r, OSSO);
        double dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) + 1e-9, nx = -dy / l * r, ny = dx / l * r;
        for (int s = -1; s < 2; s += 2) {
            c.put(x1 + nx * s, y1 + ny * s, z1);
            c.ball(r * 1.45, r * 1.45, r * 1.35, c.cut(5, 10), c.cut(4, 8), Clay.flat(0xf8f2e2));
        }
        c.home();
    }

    /** Marcas de grelha em cima do corte. */
    private static void grill(Clay c, double y, double w, double d) {
        for (int i = -1; i < 2; i++) {
            c.put(i * w * .3, y, 0).rotY(24);
            c.skin(LISO).brick(.018, .012, d, .5, 6, 4, null, Clay.flat(0x2c150b));
        }
        c.home();
    }

    private static Solid meat(Clay c, String k, boolean done) {
        c.home();
        switch (k) {
            case "porco" -> {
                // bisteca: olho de lombo, capa de gordura e o osso na borda
                Curve e = a -> .15 + .035 * Math.cos(a) + .02 * Math.cos(2 * a + .8);
                c.skin(done ? LISO : CERA).slab(c.cut(12, 28), .075, a -> e.at(a) + .014, (a, v, p) -> p[2] *= .8, Clay.flat(done ? 0xc88a44 : 0xfbe6da));
                c.put(0, .006, 0);
                c.slab(c.cut(12, 28), .078, a -> e.at(a) - .012, (a, v, p) -> p[2] *= .8, seared(0xec8c86, 0xb06a32, done, 26));
                bone(c, -.12, .02, .05, -.2, .025, -.1, .018);
                if (done) grill(c, .046, .3, .19);
                return c.done();
            }
            case "boi" -> {
                // bife alto com osso em T
                Curve e = a -> .165 + .03 * Math.cos(2 * a) - .028 * Math.cos(3 * a + .4);
                c.skin(done ? LISO : CERA).slab(c.cut(14, 30), .1, a -> e.at(a) + .015, null, Clay.flat(done ? 0x9a6030 : 0xf6dccb));
                c.put(0, .006, 0);
                c.slab(c.cut(14, 30), .104, a -> e.at(a) - .01, null, seared(0xc2302f, 0x6d3a20, done, 34));
                c.put(0, .056, -.02).rotY(30);
                c.skin(LISO).brick(.2, .016, .026, .5, 8, 4, null, Clay.flat(OSSO));
                c.put(.03, .056, .04).rotY(120);
                c.brick(.13, .016, .024, .5, 8, 4, null, Clay.flat(OSSO));
                c.home();
                if (done) grill(c, .062, .3, .2);
                return c.done();
            }
            case "caca" -> {
                // pernil: gordo em cima, canela com osso
                c.put(-.03, .03, 0).rotZ(-58);
                c.skin(done ? CERA : LISO).lathe(c.cut(10, 22), c.cut(8, 16), (a, v, p) -> p[2] *= .82, seared(0x8f2f3c, 0x8a5226, done, 24), 0, -.19, .06, -.185, .11, -.14, .125, -.06, .1, .03, .06, .11, .042, .15, 0, .16);
                bone(c, .08, .1, 0, .2, .175, 0, .021);
                return c.done().lay(0);
            }
            case "galinha" -> {
                if (!done) {
                    // coxa e sobrecoxa
                    c.put(-.05, 0, 0).rotZ(-70);
                    c.skin(CERA).lathe(c.cut(10, 20), c.cut(7, 14), (a, v, p) -> p[2] *= .9, seared(0xf6bca6, 0, false, 20), 0, -.12, .055, -.115, .095, -.07, .092, 0, .058, .08, .034, .13, 0, .14);
                    bone(c, .06, .035, 0, .165, .075, 0, .015);
                    return c.done();
                }
                // frango inteiro assado, de peito para cima
                Tone t = seared(0, 0xc87a2c, true, 0);
                c.skin(CERA).ball(.17, .115, .13, c.cut(10, 20), c.cut(7, 14), t);
                c.put(.03, .045, 0);
                c.ball(.12, .09, .095, c.cut(10, 18), c.cut(6, 12), t);
                for (int s = -1; s < 2; s += 2) {
                    c.put(-.09, .03, s * .1).rotY(s * 18).rotZ(48);
                    c.lathe(c.cut(8, 16), c.cut(6, 12), null, t, 0, -.09, .04, -.085, .062, -.04, .055, .02, .03, .085, 0, .095);
                    bone(c, -.15, .085, s * .115, -.2, .13, s * .13, .012);
                    c.put(.07, .01, s * .125).rotZ(-20);
                    c.skin(CERA).ball(.075, .032, .03, c.cut(7, 12), c.cut(5, 8), t);
                }
                c.home();
                return c.done();
            }
            default -> {
                // carre de ovelha: tres costelas curvas saindo do lombo
                for (int i = 0; i < 3; i++) {
                    double z = (i - 1) * .072;
                    c.home();
                    c.skin(LISO).tube(c.cut(5, 10), c.cut(5, 12), (s, p) -> {
                        p[0] = -.04 + .25 * s;
                        p[1] = -.01 + .16 * s * s + .02 * s;
                        p[2] = z;
                    }, s -> .016 + .005 * s, Clay.flat(done ? 0xd8c09a : OSSO));
                }
                c.put(-.05, 0, 0);
                c.skin(done ? CERA : LISO).brick(.18, .13, .25, .62, c.cut(12, 24), c.cut(7, 14), (a, v, p) -> p[1] += p[0] * .12, seared(0xb84448, 0x7c4524, done, 26));
                c.put(-.075, .02, 0);
                c.brick(.15, .13, .252, .6, c.cut(10, 20), c.cut(6, 12), null, Clay.flat(done ? 0xb8793a : 0xf6e0cc));
                c.home();
                return c.done();
            }
        }
    }

    private static void fish(Clay c, boolean done) {
        int back = done ? 0x7a4420 : 0x4f7488, belly = done ? 0xd89a4a : 0xe2e8e2;
        // o torno sobe em Y; aqui o peixe fica comprido em X, com o dorso em +Y
        c.home();
        c.skin(done ? LISO : METAL).lathe(c.cut(10, 22), c.cut(9, 20), (a, v, p) -> {
            double x = p[1], y = -p[0];
            p[0] = x;
            p[1] = y * (y > 0 ? 1.05 : .95);
            p[2] *= .52;
        }, (x, y, z, a, v) -> {
            int q = Clay.mix(belly, back, Math.clamp(y * 11 + .35, 0, 1));
            if (done) return Math.sin(x * 60) > .82 ? 0x3a1c0c : q;
            return c.fine > 0 && Math.abs(y) < .012 ? Clay.mix(q, 0xc05a5a, .35) : q;
        }, 0, -.2, .022, -.19, .034, -.15, .062, -.08, .09, .02, .088, .09, .066, .15, .03, .19, 0, .2);
        int fin = done ? 0x5a3018 : 0x5f8494;
        c.put(-.2, 0, 0).rotX(90);
        c.skin(LISO).slab(c.cut(12, 24), .016, a -> 1, (a, v, p) -> {
            // cauda em meia lua: larga atras, presa por um pescoco estreito
            double t = .5 - .5 * p[0], w = .03 + .085 * t;
            p[2] *= w;
            p[0] = .045 - .1 * t + 4 * p[2] * p[2] * -t * 2 + .035 * t;
        }, Clay.flat(fin));
        c.put(.0, .085, 0).rotX(90);
        c.oval(c.cut(8, 16), .012, .075, .038, .8, null, Clay.flat(fin));
        c.put(.02, -.085, 0).rotX(90);
        c.oval(c.cut(8, 14), .012, .042, .03, 1, null, Clay.flat(fin));
        for (int s = -1; s < 2; s += 2) {
            c.put(.13, .018, s * .034);
            c.skin(GEMA).ball(.015, .015, .009, 8, 4, Clay.flat(done ? 0xe8dcc0 : 0xf0e8b0));
            c.put(.133, .018, s * .042);
            c.ball(.008, .008, .005, 6, 4, Clay.flat(0x101010));
            c.put(.055, -.02, s * .046).rotX(s * 62).rotY(20);
            c.skin(LISO).oval(c.cut(7, 14), .01, .042, .024, .9, null, Clay.flat(fin));
        }
        c.home();
    }

    /** Cuia, panela ou caneca: parede com borda e o caldo dentro. */
    private static void bowl(Clay c, double r, double h, int body, int liquid, boolean belly) {
        c.home();
        double m = belly ? 1.08 : .92;
        c.skin(LISO).turned(c.cut(10, 26), (x, y, z, a, v) -> v > .9 ? liquid : y > h * .9 ? Clay.mix(body, 0xffffff, .18) : Clay.mix(body, 0, .22 * (1 - y / h)), 0, 0, r * .55, .002, r * .64, .012, r * m * .92, h * .3, r * m, h * .6, r * .98, h * .94, r, h, r * .93, h * 1.01, r * .9, h * .96, r * .89, h * .86, r * .88, h * .855, 0, h * .86);
    }

    private static void sprout(Clay c, double x, double y, double z, double r, int col, int seed) {
        c.put(x, y, z).rotY(seed * 40);
        c.skin(CERA).ball(r, r * .7, r * .85, c.cut(6, 10), c.cut(4, 6), Clay.flat(col));
        c.home();
    }

    private static Solid gourd(Clay c, int body, int plug, int liquid) {
        c.home();
        c.skin(CERA).lathe(c.cut(12, 24), c.cut(12, 24), null, (x, y, z, a, v) -> Clay.mix(body, Px.shade(body, .66), Math.clamp(.35 + Clay.wave(x * 18, y * 18, z * 18) * .5, 0, 1)), 0, -.17, .07, -.165, .13, -.1, .13, -.02, .085, .045, .062, .075, .08, .115, .078, .15, .04, .185, 0, .19);
        c.skin(CASCA).rod(6, 0, .18, 0, 0, .225, 0, .03, .024, plug);
        c.put(0, .068, 0).rotX(90);
        c.skin(LISO).hoop(5, c.cut(9, 18), .068, .012, 0, 360, Clay.flat(0xcdb07a));
        if (liquid != 0) {
            // faixa pintada mostra o que ha dentro
            c.put(0, -.06, 0).rotX(90);
            c.skin(CERA).hoop(6, c.cut(12, 24), .125, .022, 0, 360, (x, y, z, a, v) -> Clay.mix(liquid, 0xffffff, .25 + .25 * Math.sin(v * 38)));
        }
        c.home();
        return c.done();
    }

    private static Solid jar(Clay c, int lid) {
        c.home();
        c.skin(CERA).turned(c.cut(10, 24), (x, y, z, a, v) -> y > .1 ? 0xc89058 : y > .055 && y < .075 ? 0xe2b87c : 0x9a6a3f, 0, -.12, .1, -.12, .115, -.105, .125, -.02, .118, .065, .1, .1, .098, .115, 0, .115);
        c.put(0, .115, 0);
        c.skin(LISO).lathe(c.cut(10, 24), c.cut(5, 9), (a, v, p) -> p[1] += .008 * Math.sin(a * 6) * Math.min(1, Math.hypot(p[0], p[2]) * 9), (x, y, z, a, v) -> Clay.mix(lid, 0xffffff, .1 + .2 * v), 0, -.014, .1, -.012, .112, .008, .08, .032, 0, .04);
        c.put(0, .1, 0).rotX(90);
        c.hoop(5, c.cut(10, 20), .106, .009, 0, 360, Clay.flat(0xe6d3a4));
        c.home();
        return c.done();
    }

    private static Solid corn(Clay c, boolean roast) {
        c.put(0, 0, 0).rotZ(-90);
        int k = c.cut(12, 24), rows = c.cut(10, 26);
        c.skin(CERA).sheet(k, rows, (a, v, p) -> {
            double b = v < .5 ? 1 - Math.pow(1 - v * 2, 3) * .28 : 1 - Math.pow(v * 2 - 1, 2.4) * .72, r = v < 1e-9 || v > 1 - 1e-9 ? 0 : .068 * b * (c.fine > 0 ? 1 + .07 * Math.cos(a * 12) * Math.abs(Math.sin(v * rows * Math.PI / 2 + .8)) : 1);
            p[0] = Math.cos(a) * r;
            p[1] = -.2 + v * .4;
            p[2] = Math.sin(a) * r;
        }, (x, y, z, a, v) -> {
            double n = Clay.rand((int) Math.round(v * rows), (int) Math.round(a * k / 6.2832) % k);
            return roast ? n > .72 ? 0x3a1c0c : n > .5 ? 0x9a5a1c : 0xe8a82e : Clay.mix(0xe8b41e, 0xffe684, n);
        }, false);
        c.home();
        if (roast) {
            c.skin(CASCA).rod(6, -.19, 0, 0, -.31, 0, 0, .017, .013, 0x9a6b3c);
            return c.done();
        }
        for (int i = 0; i < 3; i++) {
            c.put(-.215, 0, 0).rotX(i * 120).rotZ(13);
            c.skin(LISO).oval(c.cut(8, 18), .012, .15, .068, .7, (a, v, p) -> {
                p[0] += .14;
                p[1] += .052 - p[2] * p[2] * 6 + p[0] * p[0] * .5;
            }, (x, y, z, a, v) -> Clay.mix(0x5f9340, 0xa8c878, Math.clamp(x * 3, 0, 1)));
        }
        c.home();
        c.skin(CASCA).rod(5, -.2, 0, 0, -.255, 0, 0, .022, .017, 0x8aa858);
        for (int i = 0; i < 5; i++) {
            int j = i;
            c.skin(PELO).tube(4, 4, (t, p) -> {
                p[0] = .19 + .07 * t;
                p[1] = .012 * Math.cos(j * 1.3) + .03 * t * Math.cos(j * 1.3 + 1);
                p[2] = .012 * Math.sin(j * 1.3) + .03 * t * Math.sin(j * 1.3 + 1);
            }, t -> .005, Clay.flat(0xc89a5c));
        }
        return c.done();
    }

    private static Solid make(String k, int fine) {
        Clay c = new Clay(fine).home();
        if (java.util.Arrays.asList(FRUITS).contains(k)) return piece(c, k);
        switch (k) {
            case "guarana_fruta" -> {
                // casca vermelha aberta, polpa branca e semente preta: um olho
                c.skin(CASCA).tube(5, 5, (t, p) -> {
                    p[0] = .02 * Math.sin(t * 2.5);
                    p[1] = -.09 + .28 * t;
                    p[2] = 0;
                }, t -> .011, Clay.flat(0x7a5a34));
                double[][] at = {{-.085, -.01, .02, -60}, {.085, .015, .01, 50}, {0, -.085, .05, 0}, {.01, .08, .05, 10}, {.02, -.02, -.085, 180}};
                for (double[] q : at) {
                    c.put(q[0], q[1], q[2]).rotY(q[3]).rotX(-12);
                    c.skin(CERA).ball(.07, .072, .07, c.cut(9, 18), c.cut(6, 12), (x, y, z, a, v) -> z > .05 ? 0xf0b49a : Clay.mix(0xa81a18, 0xe8432e, v));
                    c.put(q[0], q[1], q[2]).rotY(q[3]).rotX(-12).translate(0, 0, .03);
                    c.ball(.047, .047, .05, c.cut(8, 16), c.cut(5, 10), Clay.flat(0xfdf6ea));
                    c.put(q[0], q[1], q[2]).rotY(q[3]).rotX(-12).translate(0, 0, .055);
                    c.skin(GEMA).ball(.03, .03, .034, c.cut(7, 14), c.cut(5, 8), Clay.flat(0x17100e));
                }
                c.home();
                return c.done();
            }
            case "pinhao" -> {
                for (int i = 0; i < 3; i++) {
                    c.put((i - 1) * .1, (i & 1) * -.03, i == 1 ? .06 : 0).rotZ((i - 1) * -20).rotY(i * 40);
                    c.skin(CERA).lathe(c.cut(9, 16), c.cut(7, 14), null, (x, y, z, a, v) -> v > .86 ? 0xe2bd82 : Clay.mix(0x6a2c12, 0xb05a28, .5 + .5 * Math.sin(a * 6 + v * 3)), 0, -.13, .016, -.115, .04, -.05, .055, .03, .046, .09, .02, .115, 0, .118);
                }
                c.home();
                return c.done().lay(80);
            }
            case "espiga_milho" -> { return corn(c, false); }
            case "milho_assado" -> { return corn(c, true); }
            case "raiz_mandioca" -> {
                Path w = (t, p) -> {
                    p[0] = -.24 + .48 * t;
                    p[1] = .03 * Math.sin(t * 4);
                    p[2] = .018 * Math.sin(t * 7);
                };
                c.skin(CASCA).tube(c.cut(8, 16), c.cut(8, 18), w, t -> (t < .06 ? .05 : .066 * Math.pow(1 - t, .55) + .008) * (1 + .06 * Math.sin(t * 40)), (x, y, z, a, v) -> Clay.mix(0x6a4228, 0x9a6b46, .5 + .5 * Math.sin(v * 46 + a)));
                c.put(-.243, 0, 0).rotZ(90);
                c.skin(LISO).slab(c.cut(9, 18), .014, a -> .043, null, (x, y, z, a, v) -> Math.hypot(x, z) < .012 ? 0xd8c8a0 : 0xfbf4e2);
                c.home();
                return c.done();
            }
            case "batata", "batata_assada" -> {
                boolean hot = k.endsWith("assada");
                c.skin(LISO).sheet(c.cut(12, 24), c.cut(8, 16), (a, v, p) -> {
                    double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), q = 1 + .11 * Clay.wave(Math.cos(a) * s * 1.6 + 3, y * 1.6, Math.sin(a) * s * 1.6);
                    p[0] = Math.cos(a) * s * q * .185;
                    p[1] = y * q * .115;
                    p[2] = Math.sin(a) * s * q * .125;
                }, (x, y, z, a, v) -> hot ? Clay.mix(0x7a431d, 0xc07a38, .5 + .5 * Clay.wave(x * 22, y * 22, z * 22)) : Clay.mix(0xb98a48, 0xe0b878, .5 + .5 * Clay.wave(x * 26, y * 26, z * 26)), false);
                if (hot) {
                    c.put(0, .098, 0);
                    c.oval(c.cut(10, 20), .05, .13, .045, .8, null, Clay.flat(0xffeaa8));
                    c.put(.01, .13, 0).rotY(24);
                    c.skin(CERA).brick(.055, .03, .045, .4, 8, 4, null, Clay.flat(0xffd84a));
                } else for (int i = 0; i < 6; i++) {
                    double g = i * 1.9, y = Clay.rand(i, 4) * 1.4 - .7, s = Math.sqrt(1 - y * y);
                    c.put(Math.cos(g) * s * .182, y * .115, Math.sin(g) * s * .122);
                    c.ball(.012, .007, .012, 6, 3, Clay.flat(0x7a5228));
                }
                c.home();
                return c.done();
            }
            case "grao_cafe" -> {
                for (int i = 0; i < 5; i++) {
                    double g = i * 72;
                    c.put(i == 4 ? 0 : Math.cos(Math.toRadians(g)) * .085, i == 4 ? .06 : -.02, i == 4 ? 0 : Math.sin(Math.toRadians(g)) * .085).rotY(i * 63 + 20).rotX(i * 17 - 20);
                    c.skin(CERA).sheet(c.cut(10, 20), c.cut(7, 12), (a, v, p) -> {
                        double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v);
                        p[0] = Math.cos(a) * s * .078;
                        p[2] = Math.sin(a) * s * .052;
                        p[1] = y * .044 - (y > 0 ? .02 * Math.exp(-p[2] * p[2] * 9000) : 0);
                    }, (x, y, z, a, v) -> v > .4 && Math.abs(z) < .009 ? 0x24120a : Clay.mix(0x4a2814, 0x7a4a28, v), false);
                }
                c.home();
                return c.done();
            }
            case "cana_colmo" -> {
                for (int i = 0; i < 3; i++) {
                    double z = (i - 1) * .062, y = i == 1 ? .05 : 0, len = .25 - i * .02;
                    c.put(0, y, z).rotY(i * 5 - 5);
                    c.skin(CERA).tube(c.cut(7, 14), c.cut(12, 18), (t, p) -> {
                        p[0] = -len + 2 * len * t;
                        p[1] = p[2] = 0;
                    }, t -> .033 + .006 * Math.pow(Math.abs(Math.cos(t * Math.PI * 3)), 14), (x, q, w, a, v) -> v < .02 || v > .98 ? 0xf0ecc8 : Math.abs(Math.cos((v * 1.1 - .05) * Math.PI * 3)) > .96 ? 0x7a6a34 : Clay.mix(0x8fae3e, 0xc4d870, .5 + .5 * Math.sin(a * 2)));
                }
                c.put(.04, .02, 0).rotY(90).scale(1, .8f, 1);
                c.skin(PELO).hoop(5, c.cut(10, 20), .1, .012, 0, 360, Clay.flat(0xcfb07e));
                c.home();
                return c.done();
            }
            case "ovo" -> {
                return c.skin(CERA).lathe(c.cut(12, 24), c.cut(8, 18), null, (x, y, z, a, v) -> Clay.wave(x * 80, y * 80, z * 80) > .78 ? 0xdcb48a : 0xf3dfc2, 0, -.13, .06, -.115, .1, -.06, .108, .005, .088, .075, .05, .13, 0, .15).done().lay(74).round();
            }
            case "ovo_frito" -> {
                c.skin(CERA).slab(c.cut(14, 32), .035, a -> .17 + .022 * Math.sin(3 * a) + .014 * Math.sin(5 * a + 1), (a, v, p) -> p[1] += Math.hypot(p[0], p[2]) > .12 ? -.004 : .004, (x, y, z, a, v) -> Math.hypot(x, z) > .158 ? 0xd8a864 : 0xfdfaf2);
                c.put(.018, .018, -.01);
                c.skin(GEMA).ball(.068, .048, .068, c.cut(10, 20), c.cut(6, 12), (x, y, z, a, v) -> Clay.mix(0xf09a14, 0xffc83a, v));
                c.home();
                return c.done();
            }
            case "la" -> {
                double[][] at = {{0, 0, 0, .125}, {.11, -.01, .03, .09}, {-.11, 0, .02, .095}, {.03, .08, .03, .09}, {-.05, .06, -.06, .085}, {.05, -.02, -.1, .09}, {-.02, -.03, .1, .09}};
                for (double[] q : at) {
                    c.put(q[0], q[1], q[2]);
                    c.skin(LA).sheet(c.cut(9, 20), c.cut(6, 13), (a, v, p) -> {
                        double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), r = q[3] * (1 + (c.fine > 0 ? .1 : .05) * Clay.wave(Math.cos(a) * s * 7 + q[0] * 90, y * 7, Math.sin(a) * s * 7));
                        p[0] = Math.cos(a) * s * r;
                        p[1] = y * r;
                        p[2] = Math.sin(a) * s * r;
                    }, (x, y, z, a, v) -> Clay.mix(0xd8cfbb, 0xfdf8ec, v), false);
                }
                c.put(0, .01, 0).rotX(8);
                c.skin(PELO).hoop(5, c.cut(12, 24), .155, .011, 0, 360, Clay.flat(0xb8452a));
                c.home();
                return c.done();
            }
            case "pena" -> {
                Path w = (t, p) -> {
                    p[0] = -.24 + .5 * t;
                    p[1] = .07 * Math.sin(t * 2.6);
                    p[2] = 0;
                };
                c.skin(LISO).tube(c.cut(4, 8), c.cut(6, 14), w, t -> .011 * (1 - t * .8), Clay.flat(0xf4ead2));
                for (int s = -1; s < 2; s += 2) {
                    int d = s;
                    // as barbas abrem para os lados do canhao e curvam junto com ele
                    c.home();
                    c.skin(PELO).slab(c.cut(14, 40), .014, a -> 1, (a, v, p) -> {
                        double t = .3 + .345 * (p[0] + 1), wide = .062 * Math.sqrt(Math.max(0, 1 - p[0] * p[0])) * (c.fine > 0 && Math.sin(a * 19) > .8 ? .86 : 1), zz = p[2];
                        p[2] = d * wide * (.5 + .5 * zz * d) + d * .003;
                        p[0] = -.24 + .5 * t - Math.abs(p[2]) * .5;
                        p[1] += .07 * Math.sin(t * 2.6) - Math.abs(p[2]) * .3;
                    }, (x, y, z, a, v) -> x > .15 ? 0xf0c830 : x > .1 ? 0x2f9f6b : Clay.mix(0x1f5fb0, 0x3f8fe0, Math.abs(z) * 14));
                }
                c.home();
                return c.done();
            }
            case "couro" -> {
                // manta de couro enrolada e amarrada
                c.put(0, 0, 0).rotZ(90);
                c.skin(LISO).turned(c.cut(12, 26), (x, y, z, a, v) -> Math.abs(y) > .19 ? Math.sin(Math.hypot(x, z) * 190 + a) > 0 ? 0xd8a878 : 0x6d4222 : Clay.mix(0x8a532c, 0xb0713e, .5 + .5 * Clay.wave(x * 20, y * 20, z * 20)), 0, -.2, .03, -.2, .055, -.2, .084, -.198, .092, -.185, .094, 0, .092, .185, .084, .198, .055, .2, .03, .2, 0, .2);
                c.put(.0, -.062, .1).rotX(-12);
                c.brick(.37, .02, .13, .3, 12, 4, (a, v, p) -> p[1] += Math.max(0, p[2]) * .5, (x, y, z, a, v) -> y > 0 ? 0xcf9a66 : 0x9a5f34);
                for (int s = -1; s < 2; s += 2) {
                    c.put(s * .1, 0, 0).rotY(90);
                    c.skin(PELO).hoop(5, c.cut(12, 24), .096, .011, 0, 360, Clay.flat(0xe2cda0));
                }
                c.put(.1, .1, .01).rotX(90);
                c.hoop(4, 8, .024, .007, 0, 360, Clay.flat(0xe2cda0));
                c.home();
                return c.done();
            }
            case "osso" -> {
                c.skin(LISO).tube(c.cut(7, 14), c.cut(6, 14), (t, p) -> {
                    p[0] = -.17 + .34 * t;
                    p[1] = p[2] = 0;
                }, t -> .03 + .014 * Math.pow(Math.abs(t * 2 - 1), 3), (x, y, z, a, v) -> Clay.mix(0xd8cba8, 0xf4ecd8, .6 + .4 * Clay.wave(x * 30, y * 40, z * 30)));
                for (int i = 0; i < 4; i++) {
                    c.put(i < 2 ? -.18 : .18, (i & 1) == 0 ? .034 : -.034, 0);
                    c.ball(.05, .046, .046, c.cut(8, 16), c.cut(6, 12), Clay.flat(0xf6efdd));
                }
                c.home();
                return c.done().lay(90);
            }
            case "carne_porco", "carne_porco_assada" -> { return meat(c, "porco", k.endsWith("assada")); }
            case "carne_boi", "carne_boi_assada" -> { return meat(c, "boi", k.endsWith("assada")); }
            case "carne_caca", "carne_caca_assada" -> { return meat(c, "caca", k.endsWith("assada")); }
            case "carne_galinha", "galinha_assada" -> { return meat(c, "galinha", k.endsWith("assada")); }
            case "carne_ovelha", "ovelha_assada" -> { return meat(c, "ovelha", k.endsWith("assada")); }
            case "peixe_cru" -> {
                fish(c, false);
                return c.done().lay(90);
            }
            case "peixe_assado" -> {
                fish(c, true);
                // folha de bananeira por baixo, no lado que encosta no chao
                c.put(0, 0, .06).rotX(90);
                c.skin(LISO).oval(c.cut(12, 28), .014, .29, .145, .75, (a, v, p) -> p[1] -= p[2] * p[2] * 1.2, (x, y, z, a, v) -> Math.abs(z) < .012 ? 0xa8c86a : Clay.mix(0x3f7a33, 0x5f9a44, .5 + .5 * Math.sin(x * 70)));
                c.home();
                Solid s = c.done().lay(90);
                s.tilt = 1;
                return s;
            }
            case "escama" -> {
                c.skin(GEMA).slab(c.cut(14, 30), .05, a -> {
                    double s = Math.sin(a), q = Math.cos(a);
                    return .15 * (s > 0 ? Math.sqrt(q * q + s * s * 1.7) : Math.sqrt(q * q + s * s * .7));
                }, (a, v, p) -> p[1] += .045 - (p[0] * p[0] + p[2] * p[2]) * 2.2 + .006 * Math.sin(Math.hypot(p[0], p[2] + .12) * 110), (x, y, z, a, v) -> Clay.mix(Clay.mix(0x2f6a50, 0x9adcb4, .5 + .5 * Math.sin(Math.hypot(x, z + .12) * 110)), 0x3f7f62, Math.abs(x) < .008 ? .8 : 0));
                return c.done();
            }
            case "presa" -> {
                c.skin(CERA).tube(c.cut(8, 18), c.cut(8, 18), (t, p) -> {
                    double g = t * 1.5;
                    p[0] = .26 * Math.sin(g) - .12;
                    p[1] = .2 * (1 - Math.cos(g)) - .08;
                    p[2] = 0;
                }, t -> .058 * Math.pow(1 - t, .7) + .003, (x, y, z, a, v) -> v < .16 ? Clay.mix(0x8a6a44, 0xcdb88e, v * 6) : Clay.mix(0xe2d4b0, 0xfffaf0, v));
                return c.done().lay(90);
            }
            case "gosma" -> {
                c.skin(GEMA).lathe(c.cut(12, 28), c.cut(8, 16), (a, v, p) -> {
                    double q = 1 + .16 * Math.sin(3 * a + 1) * (1 - v) + .07 * Math.sin(5 * a) * (1 - v);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(0x4f7a26, 0xb8e070, Math.clamp(v * 1.1 + .2 * Clay.wave(x * 18, y * 18, z * 18), 0, 1)), 0, -.09, .12, -.09, .165, -.075, .15, -.035, .115, .03, .07, .085, 0, .1);
                double[][] at = {{.06, .06, .07, .022}, {-.07, .04, .06, .016}, {-.02, .085, -.04, .026}, {.1, 0, -.05, .015}};
                for (double[] q : at) {
                    c.put(q[0], q[1], q[2]);
                    c.ball(q[3], q[3], q[3], 8, 5, Clay.flat(0xe4ffb8));
                }
                c.put(.19, -.075, .06);
                c.ball(.034, .018, .034, 8, 5, Clay.flat(0x7fb03c));
                c.home();
                return c.done();
            }
            case "glandula" -> {
                c.skin(GEMA).ball(.12, .1, .1, c.cut(11, 22), c.cut(8, 14), (x, y, z, a, v) -> Clay.mix(0x5a2468, 0xb868c4, Math.clamp(v + .25 * Clay.wave(x * 30, y * 30, z * 30), 0, 1)));
                c.put(.12, .06, .02);
                c.ball(.078, .075, .072, c.cut(10, 18), c.cut(6, 12), (x, y, z, a, v) -> Clay.mix(0x3f7a26, 0xa8e070, v));
                for (int i = 0; i < 3; i++) {
                    c.put(0, 0, 0).rotX(i * 62 - 50);
                    c.skin(CERA).hoop(4, c.cut(8, 16), .105, .009, 60, 250, Clay.flat(0xe07a9a));
                }
                c.home();
                c.tube(5, 6, (t, p) -> {
                    p[0] = .15 + .1 * t;
                    p[1] = .1 + .09 * Math.sin(t * 2);
                    p[2] = .02;
                }, t -> .017 - .006 * t, Clay.flat(0x9a4aa8));
                return c.done();
            }
            case "essencia_breu" -> {
                c.skin(GEMA).ball(.055, .055, .055, c.cut(8, 16), c.cut(6, 10), Clay.flat(0xc890ff));
                for (int i = 0; i < 3; i++) {
                    c.put(0, 0, 0).rotY(i * 60).rotX(i * 60 + 20);
                    c.skin(CERA).tube(c.cut(5, 10), c.cut(14, 34), (t, p) -> {
                        double g = t * 9, r = .17 - .09 * t;
                        p[0] = Math.cos(g) * r;
                        p[1] = Math.sin(g) * r;
                        p[2] = .05 * t;
                    }, t -> .026 * Math.sin(Math.PI * (.05 + .9 * t)) + .002, (x, y, z, a, v) -> Clay.mix(0x171026, 0x5a3a9a, v));
                }
                c.home();
                return c.done().round();
            }
            case "seiva_guardia" -> {
                c.skin(GEMA).lathe(c.cut(12, 24), c.cut(9, 18), null, (x, y, z, a, v) -> Clay.mix(0x2f8a2a, 0xb0f07a, v), 0, -.14, .07, -.13, .115, -.075, .11, 0, .07, .075, .028, .14, 0, .19);
                c.put(0, 0, 0);
                for (int i = 0; i < 2; i++) {
                    int q = i;
                    c.skin(CERA).tube(5, c.cut(9, 18), (t, p) -> {
                        double g = t * 4 + q * Math.PI, w = .107 * Math.sin(Math.PI * (.2 + .5 * t));
                        p[0] = Math.cos(g) * w;
                        p[1] = -.115 + .2 * t;
                        p[2] = Math.sin(g) * w;
                    }, t -> .009 * Math.sin(Math.PI * (.08 + .84 * t)), Clay.flat(0xe8ffc8));
                }
                c.home();
                return c.done().lay(80);
            }
            case "coracao_brasa" -> {
                c.skin(CERA).sheet(c.cut(18, 40), c.cut(8, 14), (a, v, p) -> {
                    double s = Math.sin(Math.PI * v), x = 16 * Math.pow(Math.sin(a), 3) / 17, y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17;
                    double q = Math.pow(s, .8);
                    p[0] = x * q * .17;
                    p[1] = y * q * .17;
                    p[2] = -Math.cos(Math.PI * v) * .085;
                }, (x, y, z, a, v) -> {
                    double n = Math.abs(Clay.wave(x * 26, y * 26, z * 26));
                    return n < .09 ? 0xffe070 : n < .18 ? 0xff9a2a : Clay.mix(0x8a1c0c, 0xd8400f, n);
                }, false);
                for (int s = -1; s < 2; s += 2) c.skin(CASCA).rod(6, s * .03, .1, 0, s * .055, .2, .01, .024, .018, 0x3a1a12);
                return c.done().lay(90);
            }
            case "galho" -> {
                c.skin(CASCA).tube(c.cut(6, 12), c.cut(6, 14), (t, p) -> {
                    p[0] = -.25 + .5 * t;
                    p[1] = .03 * Math.sin(t * 5);
                    p[2] = .02 * Math.sin(t * 8 + 1);
                }, t -> .026 - .012 * t + .004 * Math.sin(t * 21), (x, y, z, a, v) -> v < .02 || v > .98 ? 0xd8b484 : Clay.mix(0x5f3f26, 0x8e643c, .5 + .5 * Math.sin(a * 3 + v * 9)));
                c.tube(c.cut(5, 8), 3, (t, p) -> {
                    p[0] = .03 + .1 * t;
                    p[1] = .02 + .1 * t;
                    p[2] = .01 + .04 * t;
                }, t -> .015 - .007 * t, Clay.flat(GALHO));
                c.tube(c.cut(4, 8), 3, (t, p) -> {
                    p[0] = -.09 + .07 * t;
                    p[1] = .01 - .07 * t;
                    p[2] = -.05 * t;
                }, t -> .012 - .006 * t, Clay.flat(GALHO));
                leaf(c, .13, .12, .05, -20, .1, 0x6a9a44);
                return c.done();
            }
            case "fibra" -> {
                for (int i = 0; i < c.cut(7, 13); i++) {
                    double z = (Clay.rand(i, 1) - .5) * .07, y = (Clay.rand(i, 2) - .5) * .05, f = (Clay.rand(i, 3) - .5) * .16, h = Clay.rand(i, 4) * .06;
                    int q = i;
                    c.skin(PELO).tube(4, c.cut(5, 9), (t, p) -> {
                        double s = t * 2 - 1;
                        p[0] = s * (.21 + h);
                        p[1] = y * (1 + s * s * 1.6) + .05 * s * s * (q % 3 - 1);
                        p[2] = z + f * s * Math.abs(s);
                    }, t -> .011 * Math.sin(Math.PI * (.12 + .76 * t)), Clay.flat(i % 3 == 0 ? 0xc8dc8e : i % 3 == 1 ? 0x9ab860 : 0xb0ca74));
                }
                c.put(0, 0, 0).rotY(90).scale(1, .85f, 1);
                c.skin(PELO).hoop(5, c.cut(9, 18), .047, .013, 0, 360, Clay.flat(0x7a9a48));
                c.home();
                return c.done();
            }
            case "corda" -> {
                for (int i = 0; i < 3; i++) {
                    c.put(0, i * .036 - .036, 0).rotX(90).rotZ(i * 40);
                    double r = .135 - (i == 1 ? 0 : .012);
                    c.skin(PELO).tube(c.cut(6, 10), c.cut(16, 46), (t, p) -> {
                        double g = t * Math.PI * 2;
                        p[0] = Math.cos(g) * r;
                        p[1] = Math.sin(g) * r;
                        p[2] = .008 * Math.sin(g * 2);
                    }, t -> .024, (x, y, z, a, v) -> Math.sin(a * 2 + v * 130) > 0 ? 0xdcbf8c : 0xa5824f);
                }
                c.home();
                c.tube(c.cut(6, 10), 8, (t, p) -> {
                    p[0] = .13 + .1 * t;
                    p[1] = .03 - .07 * t;
                    p[2] = .05 + .06 * Math.sin(t * 3);
                }, t -> .022, (x, y, z, a, v) -> Math.sin(a * 2 + v * 24) > 0 ? 0xdcbf8c : 0xa5824f);
                return c.done();
            }
            case "silex" -> {
                c.put(0, 0, 0).rotX(0).scale(1, .42f, .72f);
                c.skin(GEMA).rock(.2, c.cut(7, 9), c.cut(5, 6), 11, (x, y, z, a, v) -> Clay.mix(0x2c2f36, 0x737985, Clay.rand(5, (int) (a * 4) + (int) (v * 9) * 7)));
                c.home();
                return c.done();
            }
            case "bola_argila" -> {
                return c.skin(LISO).sheet(c.cut(12, 24), c.cut(8, 16), (a, v, p) -> {
                    double s = Math.sin(Math.PI * v), y = -Math.cos(Math.PI * v), r = .14 * (1 + .07 * Clay.wave(Math.cos(a) * s * 3, y * 3, Math.sin(a) * s * 3 + 2));
                    p[0] = Math.cos(a) * s * r;
                    p[1] = y * r;
                    p[2] = Math.sin(a) * s * r;
                }, (x, y, z, a, v) -> Clay.mix(0x967a70, 0xc8a99c, .5 + .5 * Clay.wave(x * 15, y * 15, z * 15)), false).done().round();
            }
            case "turfa" -> {
                double[][] at = {{0, -.03, 0, 0}, {.04, .06, .01, 28}};
                for (double[] q : at) {
                    c.put(q[0], q[1], q[2]).rotY(q[3]);
                    c.skin(LISO).brick(.3 - q[0], .1, .19, .3, c.cut(8, 16), c.cut(4, 8), (a, v, p) -> p[1] += .008 * Clay.wave(p[0] * 40, 0, p[2] * 40), (x, y, z, a, v) -> Clay.rand((int) (x * 90) + 50, (int) (z * 90) + (int) (y * 60) * 9) > .7 ? 0x6a5238 : Clay.mix(0x1d1613, 0x3a2c22, v));
                }
                for (int i = 0; i < 5; i++) {
                    c.put(Clay.rand(i, 1) * .24 - .12, Clay.rand(i, 2) * .1 - .02, .085).rotY(i * 25 - 40);
                    c.skin(PELO).rod(4, 0, 0, 0, .05, .012, .03, .005, .003, 0x9a7a4c);
                }
                c.home();
                return c.done();
            }
            case "cobre_bruto" -> { return raw(c, 0x8f4a24, 0xd0743c, 0xf6a874, true); }
            case "ferro_bruto" -> { return raw(c, 0x8a5a44, 0xc09276, 0xe8cbb4, true); }
            case "ouro_bruto" -> { return raw(c, 0xa87a12, 0xe8b62a, 0xffe57a, true); }
            case "barra_cobre" -> { return bar(c, 0x8f4a24, 0xd0743c, 0xf6b88a); }
            case "barra_ferro" -> { return bar(c, 0x6f767c, 0xb4bbc0, 0xf0f4f6); }
            case "barra_ouro" -> { return bar(c, 0xa87a12, 0xe8b62a, 0xffec9a); }
            case "barra_vortexita" -> { return bar(c, 0x4a2fa0, 0x8a62ee, 0xd8c4ff); }
            case "po_lume" -> {
                c.skin(LISO).lathe(c.cut(10, 24), c.cut(6, 12), (a, v, p) -> {
                    double q = 1 + .1 * Math.sin(3 * a + .5) + .05 * Math.sin(7 * a);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(0x3fa8b0, 0xc8ffff, Clay.rand((int) (a * 9), (int) (v * 30))), 0, -.07, .15, -.07, .17, -.06, .13, -.01, .075, .045, .03, .08, 0, .085);
                for (int i = 0; i < c.cut(5, 10); i++) {
                    double g = i * 2.4, r = .05 + .1 * Clay.rand(i, 1);
                    c.put(Math.cos(g) * r, .055 - r * .55, Math.sin(g) * r).rotY(i * 30).rotZ(i * 50);
                    c.skin(GEMA).gem(4, Clay.flat(i % 2 == 0 ? 0xe8ffff : 0x8df3f2), 0, -.03, .018, 0, 0, .034);
                }
                c.home();
                return c.done();
            }
            case "turmalina" -> { return crystal(c, 0x1f8a4c, 0xe8488a, 0xffc4de, 0).lay(76); }
            case "rubi_brasa" -> { return crystal(c, 0x9a1408, 0xe8331c, 0xffa25a, 1).lay(40); }
            case "vortexita" -> { return crystal(c, 0x4a2fa0, 0x8a62ee, 0xe4d6ff, 2); }
            case "moeda" -> {
                Tone face = (x, y, z, a, v) -> Math.hypot(x, z) > .118 ? 0xe09a5a : 0xb8703a;
                c.skin(METAL).turned(c.cut(16, 36), face, 0, -.012, .115, -.012, .119, -.02, .138, -.02, .146, -.012, .146, .012, .138, .02, .119, .02, .115, .012, 0, .012);
                // redemoinho em relevo nas duas faces
                for (int s = -1; s < 2; s += 2) {
                    c.put(0, s * .013, 0);
                    c.tube(4, c.cut(12, 30), (t, p) -> {
                        double g = t * 11, w = .012 + .078 * t;
                        p[0] = Math.cos(g) * w;
                        p[1] = 0;
                        p[2] = Math.sin(g) * w;
                    }, t -> .012 - .003 * t, Clay.flat(0xf6c892));
                }
                c.home();
                return c.done();
            }
            case "acucar" -> {
                c.skin(LISO).lathe(c.cut(12, 24), c.cut(7, 14), (a, v, p) -> {
                    double q = 1 + .06 * Math.sin(4 * a + 1) + .04 * Math.sin(7 * a);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(0xc89656, 0xf6e0b4, Clay.rand((int) (a * 12), (int) (v * 40))), 0, -.08, .15, -.08, .165, -.068, .12, -.01, .065, .06, .025, .1, 0, .105);
                for (int i = 0; i < 4; i++) {
                    c.put(Math.cos(i * 1.7) * .12, -.05 + (i & 1) * .03, Math.sin(i * 1.7) * .12).rotY(i * 33).rotX(i * 20);
                    c.skin(GEMA).brick(.045, .045, .045, .25, 8, 4, null, Clay.flat(0xfff0d0));
                }
                c.home();
                return c.done();
            }
            case "farinha" -> {
                c.skin(LISO).turned(c.cut(12, 28), (a, v, p) -> {
                    double q = 1 + .05 * Math.sin(6 * a) * v + .03 * Math.sin(3 * a + 1);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> v > .82 ? Clay.mix(0xf4e6c4, 0xfffaec, .5 + .5 * Clay.wave(x * 40, y * 40, z * 40)) : v > .6 ? 0xe0cba0 : Clay.mix(0xb89a6a, 0xd8bf92, .5 + .5 * Math.sin(a * 12)), 0, -.15, .1, -.15, .132, -.13, .142, -.04, .12, .06, .118, .09, .138, .105, .142, .12, .12, .125, .108, .11, .06, .135, 0, .148);
                c.put(0, .07, 0).rotX(90);
                c.skin(PELO).hoop(5, c.cut(12, 24), .124, .009, 0, 360, Clay.flat(0x8a6a3c));
                c.home();
                return c.done();
            }
            case "tapioca" -> {
                // disco dobrado ao meio com o recheio aparecendo
                for (int s = 0; s < 2; s++) {
                    c.put(0, s == 0 ? -.012 : .03, 0).rotX(s == 0 ? 0 : 14);
                    c.skin(LISO).slab(c.cut(14, 30), .034, a -> .19 * (Math.sin(a) < 0 ? Math.min(1, .22 / Math.max(.22, -Math.sin(a))) : 1), null, (x, y, z, a, v) -> Clay.mix(0xf0e8d8, 0xffffff, .5 + .5 * Clay.wave(x * 50, y * 50, z * 50)));
                }
                for (int i = 0; i < 7; i++) {
                    double g = Math.toRadians(20 + i * 23);
                    sprout(c, Math.cos(g) * .165, .022, Math.sin(g) * .165, .03, i % 2 == 0 ? 0xf4c638 : 0xffe07a, i);
                }
                return c.done();
            }
            case "rapadura" -> {
                c.skin(CERA).brick(.33, .12, .21, .2, c.cut(8, 20), c.cut(4, 8), (a, v, p) -> {
                    double q = 1 - .12 * (p[1] / .12 + .5);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(0x8a4a1c, 0xc98542, Math.clamp(.5 + y * 5 + .3 * Clay.wave(x * 30, y * 30, z * 30), 0, 1)));
                c.put(0, .057, 0);
                c.brick(.012, .012, .17, .4, 6, 4, null, Clay.flat(0x5f3010));
                c.put(0, .057, 0).rotY(90);
                c.brick(.012, .012, .27, .4, 6, 4, null, Clay.flat(0x5f3010));
                c.home();
                return c.done();
            }
            case "doce_cacau" -> {
                c.skin(CERA).ball(.115, .11, .115, c.cut(12, 22), c.cut(8, 14), Clay.flat(0x4a2412));
                for (int i = 0; i < c.cut(16, 40); i++) {
                    double y = .95 - 1.5 * (i + .5) / c.cut(16, 40), r = Math.sqrt(1 - y * y), g = i * 2.39996;
                    c.put(Math.cos(g) * r * .115, y * .11, Math.sin(g) * r * .115).rotY(i * 71).rotZ(i * 47);
                    c.brick(.03, .012, .012, .6, 5, 3, null, Clay.flat(i % 4 == 0 ? 0xa8683a : 0x2c140a));
                }
                c.home();
                c.skin(LISO).turned(c.cut(20, 36), (a, v, p) -> {
                    double q = 1 + .06 * Math.cos(a * (c.fine > 0 ? 18 : 10)) * Math.min(1, v * 3) * (v < .95 ? 1 : 0);
                    p[0] *= q;
                    p[2] *= q;
                }, (x, y, z, a, v) -> Clay.mix(0xb8452a, 0xe8704a, .5 + .5 * Math.cos(a * (c.fine > 0 ? 18 : 10))), 0, -.115, .08, -.115, .13, -.02, .122, -.02, .07, -.1, 0, -.1);
                return c.done();
            }
            case "moqueca" -> {
                bowl(c, .17, .15, 0x4a2c20, 0xf0942a, true);
                sprout(c, .05, .135, .03, .045, 0xfff4dc, 1);
                sprout(c, -.06, .135, .02, .04, 0xffeccb, 4);
                sprout(c, 0, .135, -.07, .032, 0xd8322a, 2);
                sprout(c, .08, .135, -.04, .026, 0x5f9340, 3);
                sprout(c, -.02, .137, .075, .024, 0x6aa848, 5);
                return c.done();
            }
            case "feijoada_brasa" -> {
                bowl(c, .175, .16, 0x26242a, 0x32160f, true);
                for (int s = -1; s < 2; s += 2) {
                    c.put(s * .185, .1, 0).rotX(90);
                    c.skin(METAL).hoop(5, 8, .035, .012, s > 0 ? -90 : 90, s > 0 ? 90 : 270, Clay.flat(0x3a3840));
                }
                sprout(c, .05, .148, .04, .042, 0xc85a34, 1);
                sprout(c, -.06, .148, -.01, .04, 0xa83a2a, 4);
                sprout(c, .02, .148, -.07, .03, 0xffa63a, 2);
                for (int i = 0; i < 7; i++) sprout(c, Math.cos(i * 2.2) * .1, .143, Math.sin(i * 2.2) * .1, .018, 0x140a0a, i);
                return c.done();
            }
            case "cafe_coado", "cha_boldo" -> {
                boolean tea = k.equals("cha_boldo");
                bowl(c, .1, .17, tea ? 0x7f9a54 : 0xece4d2, tea ? 0xb0b83e : 0x2e170c, false);
                c.put(.095, .09, 0);
                c.skin(LISO).hoop(6, c.cut(9, 18), .05, .014, -95, 95, Clay.flat(tea ? 0x7f9a54 : 0xece4d2));
                c.home();
                if (tea) leaf(c, -.055, .158, .01, 10, .12, 0x5f8f6a);
                else for (int i = 0; i < 3; i++) sprout(c, -.02 + i * .025, .146, (i - 1) * .03, .014, 0x8a5a34, i);
                return c.done();
            }
            case "caldo_cana" -> {
                c.skin(GEMA).turned(c.cut(10, 24), (x, y, z, a, v) -> v > .87 ? 0xdcea90 : y > .1 ? 0xdceee4 : Clay.mix(0x8fb03a, 0xc8de6a, v), 0, -.16, .07, -.16, .078, -.15, .1, .1, .108, .16, .1, .162, .096, .115, 0, .115);
                c.put(.03, .1, 0).rotZ(-14);
                c.skin(CERA).rod(6, 0, -.05, 0, 0, .15, 0, .015, .015, 0xc0d468);
                c.home();
                return c.done();
            }
            case "cabaca" -> { return gourd(c, 0xc8924e, 0x5a3a20, 0).lay(0); }
            case "cabaca_agua" -> { return gourd(c, 0xc8924e, 0x3a6a8a, 0x3a9ad8); }
            case "cabaca_lava" -> { return gourd(c, 0x7a4a26, 0x2a1a14, 0xff7a1e); }
            case "atadura" -> {
                c.put(0, 0, 0).rotX(90);
                c.skin(PELO).turned(c.cut(14, 28), (x, y, z, a, v) -> Math.abs(y) > .058 ? Math.sin(Math.hypot(x, z) * 260 + a) > 0 ? 0xf8f2e4 : 0xc8bb9c : Math.sin(a * 24) > .3 ? 0xe2d8c0 : 0xf4eddc, 0, -.062, .03, -.062, .065, -.062, .118, -.06, .125, -.05, .125, .05, .118, .06, .065, .062, .03, .062, 0, .062);
                c.put(.1, -.115, 0).rotZ(-4);
                c.brick(.2, .012, .11, .3, 10, 4, (a, v, p) -> p[1] += p[0] * p[0] * .7, Clay.flat(0xeee4ce));
                c.home();
                return c.done();
            }
            case "unguento" -> { return jar(c, 0x7ea08a); }
            case "unguento_jenipapo" -> { return jar(c, 0x2f4a90); }
            case "garrafada" -> {
                c.skin(GEMA).lathe(c.cut(12, 24), c.cut(12, 22), null, (x, y, z, a, v) -> y > .07 ? 0xb8d8c4 : Clay.mix(0x8a2c18, 0xd8603a, v), 0, -.17, .09, -.165, .112, -.1, .112, -.02, .09, .045, .045, .095, .034, .15, .04, .175, 0, .18);
                c.skin(CASCA).rod(8, 0, .165, 0, 0, .215, 0, .028, .033, 0xb08450);
                c.put(0, -.05, 0);
                c.skin(LISO).turned(c.cut(12, 24), Clay.flat(0xf0e2c0), 0, -.045, .1145, -.045, .1165, -.04, .1165, .025, .1145, .03, 0, .03);
                c.home();
                return c.done().lay(0);
            }
            case "saco_dormir" -> { return rolled(c); }
            case "fogueira", "fogueira_apagada" -> {
                boolean lit = k.equals("fogueira");
                fire(c, lit, .44);
                if (lit) embers(c, .44);
                return c.done();
            }
            default -> throw new IllegalArgumentException("sem modelo: " + k);
        }
    }

    // ---- acampamento: o bloco posto, em medidas de bloco e com a origem no meio do chao

    private static final Map<String, Solid[]> CAMP = new HashMap<>();
    private static final int LONA = 0x7d5a36, BARRO = 0xb5482c, CREME = 0xeadfc2, VERDE = 0x3f6f4a;

    static boolean camp(Block b) { return b == Blocks.SACO_DORMIR || b == Blocks.FOGUEIRA || b == Blocks.FOGUEIRA_APAGADA; }

    /** Modelo do bloco; "brasa" e a parte da fogueira que tem luz propria. */
    static synchronized Solid camp(String key, int fine) {
        Solid[] s = CAMP.computeIfAbsent(key, q -> new Solid[2]);
        if (s[fine] == null) {
            Clay c = new Clay(fine);
            switch (key) {
                case "saco_dormir" -> spread(c);
                case "brasa" -> embers(c, 1);
                default -> fire(c, key.equals("fogueira"), 1);
            }
            s[fine] = c.done();
        }
        return s[fine];
    }

    /** Aberto: esteira de lona, manta em gomos de cores, dobra de la e travesseiro em -X, onde fica a cabeca. */
    private static void spread(Clay c) {
        int a = c.cut(12, 24), v = c.cut(4, 7);
        c.put(0, .022, 0);
        c.skin(CASCA).brick(.96, .044, .6, .22, a, v, null, Clay.flat(LONA));
        int[] col = {BARRO, CREME, BARRO, VERDE, BARRO, CREME, BARRO};
        double[] wide = {.13, .045, .13, .07, .13, .045, .1};
        double x = -.18;
        for (int i = 0; i < col.length; i++) {
            c.put(x + wide[i] / 2, .083, 0);
            // cada gomo passa um pouco por baixo do vizinho
            c.skin(PELO).brick(wide[i] + .022, wide[i] > .1 ? .108 : .092, .565 - (i == 6 ? .02 : 0), .42, a, v, null, Clay.flat(col[i]));
            x += wide[i];
        }
        c.put(-.225, .1, 0);
        c.skin(LA).brick(.12, .1, .58, .5, a, v, null, Clay.flat(CREME));
        c.put(-.385, .095, 0).rotZ(-5);
        c.skin(LA).brick(.17, .1, .4, .55, a, v, (g, t, p) -> p[1] -= p[1] > 0 ? .02 * (1 - 14 * p[2] * p[2]) : 0, Clay.flat(0xf6efdc));
        c.home();
    }

    /** Enrolado, como vai na mochila: rolo com as voltas nas pontas e duas correias. */
    private static Solid rolled(Clay c) {
        double e = .19, r = .115;
        c.put(0, 0, 0).rotX(90);
        c.skin(PELO);
        // as voltas da manta aparecem nas pontas
        double[] cut = {-e, -.145, -.12, -.03, .03, .12, .145, e};
        int[] col = {BARRO, CREME, BARRO, VERDE, BARRO, CREME, BARRO};
        for (int i = 0; i < col.length; i++) {
            double lo = cut[i], hi = cut[i + 1], m = Math.min(.012, (hi - lo) * .3);
            c.turned(c.cut(12, 26), Clay.flat(col[i]), 0, lo, r - .01, lo, r, lo + m, r, hi - m, r - .01, hi, 0, hi);
        }
        for (int s = -1; s < 2; s += 2) for (int k = 1; k < 4; k++) {
            c.put(0, 0, s * (e + .004 * k)).rotX(90);
            c.turned(c.cut(10, 22), Clay.flat(k % 2 == 1 ? CREME : BARRO), 0, -.006, r * (.98 - (k - 1) * .3) - .012, -.006, r * (.98 - (k - 1) * .3) - .012, .006, 0, .006);
        }
        // a lona sobra por fora e fecha o rolo
        c.home();
        for (int s = -1; s < 2; s += 2) {
            c.put(0, 0, s * .1);
            c.skin(CASCA).hoop(4, c.cut(10, 24), r + .002, .013, 0, 360, Clay.flat(0x4a2f1c));
            c.put(-r * .72, r * .72, s * .1).rotZ(45);
            c.skin(METAL).brick(.036, .02, .04, .25, 8, 4, null, Clay.flat(0xc8a24a));
        }
        c.home();
        return c.done();
    }

    /** Roda de pedras, cinza e lenha; acesa a lenha ainda e madeira, apagada e carvao com pontas de cinza. */
    private static void fire(Clay c, boolean lit, double k) {
        int n = c.cut(7, 9);
        for (int i = 0; i < n; i++) {
            double g = Math.PI * 2 * i / n + .2, r = (.36 + .02 * Clay.rand(i, 3)) * k;
            c.put(Math.cos(g) * r, .055 * k, Math.sin(g) * r).rotY(i * 63);
            int q = i;
            c.skin(LISO).rock((.098 + .02 * Clay.rand(i, 4)) * k, c.cut(5, 8), c.cut(3, 5), i + 40, (x, y, z, a, v) -> Clay.mix(Clay.mix(0x5e5a56, 0x8c857c, Clay.rand(q, 9)), 0x2a2624, z * z + x * x > 0 && v < .3 ? .4 : 0));
        }
        c.home();
        // monte de cinza, claro no meio e escuro na beira
        c.skin(LISO).lathe(c.cut(9, 20), c.cut(3, 6), (a, v, p) -> p[1] *= 1 + .22 * Math.sin(a * 3 + 1), (x, y, z, a, v) -> Clay.mix(lit ? 0x3a2a24 : 0x5a5552, lit ? 0x5a4038 : 0xb4aea8, v * v), 0, 0, .33 * k, .004 * k, .24 * k, .035 * k, .12 * k, .062 * k, 0, .07 * k);
        int logs = 5;
        for (int i = 0; i < logs; i++) {
            double g = Math.PI * 2 * i / logs + .5, len = (.36 + .05 * Clay.rand(i, 11)) * k, up = lit ? 34 + 6 * Clay.rand(i, 12) : i % 2 == 0 ? 6 : 17;
            c.put(Math.cos(g) * .285 * k, (.06 + (lit ? 0 : i * .008)) * k, -Math.sin(g) * .285 * k).rotY(Math.toDegrees(g) + 180 + (lit ? 0 : (Clay.rand(i, 13) - .5) * 46)).rotZ(up);
            double rad = (.042 + .008 * Clay.rand(i, 14)) * k;
            int q = i;
            c.skin(CASCA).tube(c.cut(5, 9), c.cut(2, 7), (t, p) -> {
                p[0] = len * t;
                p[1] = .012 * k * Math.sin(t * 5 + q);
                p[2] = .01 * k * Math.cos(t * 4 + q);
            }, t -> rad * (1 - (lit ? .12 : .3) * t), (x, y, z, a, v) -> {
                if (v <= .001) return 0xb98a5a;
                int coal = Clay.rand(q * 31 + (int) (v * 7), (int) (a * 1.4)) > .72 ? 0x8d8782 : 0x211c1b;
                double burnt = Math.clamp((v - (lit ? .5 : .12)) * 4, 0, 1);
                return Clay.mix(Clay.rand((int) (a * 2), q) > .5 ? 0x6b4427 : 0x5a3820, coal, burnt);
            });
        }
        c.home();
    }

    /** Carvoes vivos no miolo. */
    private static void embers(Clay c, double k) {
        for (int i = 0; i < c.cut(5, 11); i++) {
            double g = i * 2.4, r = .19 * Math.sqrt((i + .5) / 11) * k;
            c.put(Math.cos(g) * r, .075 * k, Math.sin(g) * r).rotY(i * 71);
            int q = i;
            c.skin(LISO).rock((.04 + .016 * Clay.rand(i, 21)) * k, c.cut(5, 6), c.cut(3, 4), i + 80, (x, y, z, a, v) -> Clay.mix(0xc8380a, 0xffc04a, Clay.rand(q, (int) (a * 3) + (int) (v * 9) * 7)));
        }
        c.home();
    }

    // ---- retrato

    /** Icone de 32: cada peca pelo lado em que se reconhece melhor. */
    static int[] icon(String key) {
        double yaw = 35, pitch = 24;
        switch (name(key)) {
            case "pena", "galho", "fibra", "osso", "cana_colmo" -> pitch = 72;
            case "moeda", "escama", "carne_boi", "carne_boi_assada", "carne_porco", "carne_porco_assada" -> pitch = 56;
            case "banana" -> {
                yaw = 215;
                pitch = 40;
            }
            case "peixe_cru" -> {
                yaw = 165;
                pitch = -14;
            }
            case "espiga_milho", "milho_assado", "raiz_mandioca", "corda" -> pitch = 48;
            case "fogueira", "fogueira_apagada" -> pitch = 32;
            case "saco_dormir" -> yaw = -52;
            default -> { }
        }
        return shoot(of(key, 1), Px.S, yaw, pitch);
    }

    /** Foto do modelo em size x size, ARGB, com luz de cima e da esquerda; serve de icone. */
    static int[] shoot(Solid s, int size, double yaw, double pitch) {
        int k = 4, n = size * k;
        Mat4 m = new Mat4().rotX(pitch).rotY(yaw).rotX(s.lay * s.tilt);
        float[] z = new float[n * n], lo = {9e9f, 9e9f}, hi = {-9e9f, -9e9f};
        java.util.Arrays.fill(z, -9e9f);
        int[] c = new int[n * n];
        int count = s.color.length;
        float[] q = new float[count * 3], w = new float[count * 3];
        for (int i = 0; i < count; i++) {
            float x = s.pos[i * 3], y = s.pos[i * 3 + 1], v = s.pos[i * 3 + 2], a = s.nor[i * 3], b = s.nor[i * 3 + 1], d = s.nor[i * 3 + 2];
            q[i * 3] = m.tx(x, y, v);
            q[i * 3 + 1] = m.ty(x, y, v);
            q[i * 3 + 2] = m.tz(x, y, v);
            w[i * 3] = m.tx(a, b, d);
            w[i * 3 + 1] = m.ty(a, b, d);
            w[i * 3 + 2] = m.tz(a, b, d);
            for (int e = 0; e < 2; e++) {
                lo[e] = Math.min(lo[e], q[i * 3 + e]);
                hi[e] = Math.max(hi[e], q[i * 3 + e]);
            }
        }
        float f = n * .9f / Math.max(hi[0] - lo[0], hi[1] - lo[1]), cx = n / 2f - (lo[0] + hi[0]) / 2 * f, cy = n / 2f + (lo[1] + hi[1]) / 2 * f;
        for (int i = 0; i < count; i += 4) for (int t = 0; t < 2; t++) tri(s, q, w, new int[]{i, i + 1 + t, i + 2 + t}, i / 4, f, cx, cy, n, z, c);
        int[] o = new int[size * size];
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++) {
                int a = 0, r = 0, g = 0, b = 0;
                for (int j = 0; j < k * k; j++) {
                    int p = c[(y * k + j / k) * n + x * k + j % k];
                    if (p == 0) continue;
                    a++;
                    r += p >> 16 & 255;
                    g += p >> 8 & 255;
                    b += p & 255;
                }
                if (a * 2 >= k * k) o[y * size + x] = 0xff000000 | r / a << 16 | g / a << 8 | b / a;
            }
        return o;
    }

    private static void tri(Solid s, float[] q, float[] w, int[] v, int face, float f, float cx, float cy, int n, float[] z, int[] c) {
        int v0 = v[0], v1 = v[1], v2 = v[2], i0 = v0 * 3, i1 = v1 * 3, i2 = v2 * 3;
        double px0 = cx + q[i0] * f, px1 = cx + q[i1] * f, px2 = cx + q[i2] * f, py0 = cy - q[i0 + 1] * f, py1 = cy - q[i1 + 1] * f, py2 = cy - q[i2 + 1] * f;
        double area = (px1 - px0) * (py2 - py0) - (px2 - px0) * (py1 - py0);
        if (area >= -1e-9) return;
        boolean gloss = s.skin[face] == CERA || s.skin[face] == METAL || s.skin[face] == GEMA;
        int x0 = Math.max(0, (int) Math.floor(Math.min(px0, Math.min(px1, px2)))), x1 = Math.min(n - 1, (int) Math.ceil(Math.max(px0, Math.max(px1, px2))));
        int y0 = Math.max(0, (int) Math.floor(Math.min(py0, Math.min(py1, py2)))), y1 = Math.min(n - 1, (int) Math.ceil(Math.max(py0, Math.max(py1, py2))));
        float z0 = q[i0 + 2], z1 = q[i1 + 2], z2 = q[i2 + 2];
        int c0 = s.color[v0], c1 = s.color[v1], c2 = s.color[v2];
        for (int y = y0; y <= y1; y++) {
            double t = y + .5, r0 = py0 - t, r1 = py1 - t, r2 = py2 - t;
            for (int x = x0; x <= x1; x++) {
                double u = x + .5, a = ((px1 - u) * r2 - (px2 - u) * r1) / area;
                if (a < -1e-6) continue;
                double b = ((px2 - u) * r0 - (px0 - u) * r2) / area, d = 1 - a - b;
                if (b < -1e-6 || d < -1e-6) continue;
                float deep = (float) (a * z0 + b * z1 + d * z2);
                int at = y * n + x;
                if (deep <= z[at]) continue;
                z[at] = deep;
                double nx = a * w[i0] + b * w[i1] + d * w[i2], ny = a * w[i0 + 1] + b * w[i1 + 1] + d * w[i2 + 1], nz = a * w[i0 + 2] + b * w[i1 + 2] + d * w[i2 + 2], l = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9;
                double lit = (nx * -.42 + ny * .72 + nz * .55) / l, half = gloss ? (nx * -.23 + ny * .4 + nz * .885) / l : 0, k = .5 + .62 * Math.max(0, lit) + .1 * ny / l, sp = half > 0 ? Math.pow(half, 26) * .55 : 0;
                int o = 0xff000000;
                for (int sh = 0; sh < 24; sh += 8) {
                    double g = (a * (c0 >> sh & 255) + b * (c1 >> sh & 255) + d * (c2 >> sh & 255)) * k + 255 * sp;
                    o |= (int) (g < 0 ? 0 : g > 255 ? 255 : g) << 16 - sh;
                }
                c[at] = o;
            }
        }
    }
}
