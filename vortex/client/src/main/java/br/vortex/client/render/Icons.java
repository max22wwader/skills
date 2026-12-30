package br.vortex.client.render;

import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.world.Blocks;
import br.vortex.world.Shape;
import br.vortex.world.ToolType;

/** Icones de itens, tambem usados como modelo extrudado na mao. null = desenhar como bloco. */
final class Icons {
    private Icons() {}

    private static final int OUT = 0x1d1512;
    /** {escuro, medio, claro} por nivel de material. */
    private static final int[][] TIER = {null, {0x6b4427, 0x8c6239, 0xb08450}, {0x5d6165, 0x82878a, 0xadb1b0}, {0x9a4f28, 0xcf7a45, 0xf3b080}, {0x7f868c, 0xb4bbc0, 0xe8edef}, {0x1f7a45, 0xe8488a, 0xffc4de}, {0x4a2fa0, 0x8a62ee, 0xe0d0ff}};
    private static final int[][] ARMOR = {{0x5a3620, 0x82532f, 0xab7748}, TIER[3], TIER[4], TIER[5], TIER[6]};

    static int[] particle(String k) {
        Px t = new Px(k);
        switch (k) {
            case "ponto" -> t.fill(0xffffff);
            case "brilho" -> t.fill((x, y) -> {
                double d = Math.hypot(x - 15.5, y - 15.5) / 16;
                return (int) (255 * Math.pow(Math.max(0, 1 - d), 2)) << 24 | 0xffffff;
            });
            case "fumaca" -> t.fill((x, y) -> {
                double d = Math.hypot(x - 15.5, y - 15.5) / 15 + (t.fbm(x, y, 4, 0) - .5) * .9;
                return d < 1 ? (int) (210 * (1 - d * .6)) << 24 | 0xffffff : 0;
            });
            case "chama" -> t.fill((x, y) -> {
                double w = (y + 1) / 32.0, d = Math.abs(x - 15.5) / (13 * Math.sin(Math.min(1, w * 1.05) * Math.PI * .82) + .01);
                return d < 1 ? Px.ramp(1 - d, 0xffffff, 0xffffff) : 0;
            });
            case "coracao" -> t.ball(10.5, 12, 6.5, 0xb01e4a, 0xf0466e, 0xffa0b8).ball(21.5, 12, 6.5, 0xb01e4a, 0xf0466e, 0xffa0b8).poly(0xf0466e, 4.5, 14, 27.5, 14, 16, 28);
            case "estrela" -> {
                for (int a = 0; a < 4; a++) t.line(16 - Math.cos(a * .785) * (a % 2 == 0 ? 14 : 7), 16 - Math.sin(a * .785) * (a % 2 == 0 ? 14 : 7), 16 + Math.cos(a * .785) * (a % 2 == 0 ? 14 : 7), 16 + Math.sin(a * .785) * (a % 2 == 0 ? 14 : 7), 2, 0xffffff);
            }
            case "gota" -> t.disc(16, 19, 7, 0xffffff).poly(0xffffff, 16, 3, 10, 16, 22, 16);
            default -> throw new IllegalArgumentException(k);
        }
        return t.p;
    }

    private static void handle(Px t, double x0, double y0, double x1, double y1) {
        t.line(x0, y0, x1, y1, 2.6, 0x6b4427).line(x0 - .5, y0 - .5, x1 - .5, y1 - .5, 1, 0x9b6e42);
    }

    static int[] paint(Item i) {
        Px t = new Px(i.key);
        if (Solids.has(i)) {
            // o icone e a foto do proprio modelo 3D
            System.arraycopy(Solids.icon(i.key), 0, t.p, 0, t.p.length);
            return t.outline(OUT).p;
        }
        if (i.block != null) {
            switch (i.key) {
                case "tocha", "tocha_ritual" -> {
                    boolean r = i.key.equals("tocha_ritual");
                    t.line(16, 30, 16, 13, 4, 0x6b4427).line(15, 30, 15, 13, 1, 0x9b6e42).rect(13, 14, 18, 16, r ? 0x3a2a5a : 0x4a2f1c);
                    t.ball(16, 8, 5, r ? 0x6d3ad0 : 0xe8590c, r ? 0xb079ff : 0xffa726, r ? 0xf0e0ff : 0xfff0a0).poly(r ? 0xb079ff : 0xffa726, 11.5, 7, 16, 0, 20.5, 7).disc(16, 9, 2, 0xffffff);
                    return t.outline(OUT).p;
                }
                case "lanterna" -> {
                    t.line(10, 8, 16, 2, 1.4, 0x5d626b).line(16, 2, 22, 8, 1.4, 0x5d626b);
                    t.rect(8, 8, 23, 11, 0x5d626b).rect(8, 8, 23, 8, 0x8b9199).rect(9, 12, 22, 25, 0xffe3a0).rect(12, 14, 19, 24, 0xfff8dc).rect(9, 12, 10, 25, 0x4a4e57).rect(21, 12, 22, 25, 0x4a4e57).rect(7, 26, 24, 29, 0x4a4e57);
                    return t.outline(OUT).p;
                }
                case "lamparina" -> {
                    lampIcon(t, 0xa8652e, 0xdb9a5c);
                    return t.outline(OUT).p;
                }
                case "porta" -> {
                    t.rect(8, 1, 23, 30, 0x9f3a24).rect(9, 2, 22, 29, 0xb3482f);
                    for (int x = 12; x < 22; x += 4) t.rect(x, 2, x, 29, 0x6d2a1a);
                    t.rect(9, 14, 22, 16, 0x6d2a1a).rect(19, 18, 21, 20, 0xe3c169);
                    return t.outline(OUT).p;
                }
                case "escada_mao" -> { return Textures.paint("escada_mao"); }
                default -> { }
            }
            if (i.block.shape == Shape.CROSS) return Textures.paint(i.block.stages > 0 ? i.block.key + "_3" : i.block.key);
            if (i.block == Blocks.AGUA || i.block == Blocks.LAVA || i.block == Blocks.PORTAL) return Textures.paint(i.block.key);
            return null;
        }
        if (i.tool != ToolType.NENHUMA) {
            if (i.key.equals("marreta")) {
                handle(t, 6, 29, 19, 12);
                t.poly(0x7f868c, 10, 6, 17, 0, 30, 13, 23, 20).poly(0xb4bbc0, 11, 6, 17, 1, 22, 6, 16, 11);
            } else tool(t, i.tool, TIER[i.tier]);
            return t.relief().outline(OUT).p;
        }
        if (i.kind == Item.Kind.ARMADURA) {
            int m = 0;
            for (int j = 0; j < 5; j++) if (i.key.endsWith("_" + Items.ARMOR_KEY[j])) m = j;
            armor(t, i.slot, ARMOR[m], m == 0);
            return t.relief().outline(OUT).p;
        }
        draw(t, i);
        return t.outline(OUT).p;
    }

    private static void tool(Px t, ToolType k, int[] c) {
        switch (k) {
            case MACHADO -> {
                handle(t, 6, 29, 21, 6);
                t.poly(c[1], 16, 6, 21, 1, 31, 9, 27, 19, 21, 15, 19, 11).line(30, 9, 26, 18, 1.6, c[2]);
            }
            case PICARETA -> {
                handle(t, 6, 29, 21, 9);
                t.poly(c[1], 5, 5, 14, 3, 22, 6, 27, 13, 28, 24, 23, 15, 17, 9, 11, 7).line(6, 5, 15, 4, 1.2, c[2]).line(24, 9, 27, 21, 1, c[0]);
            }
            case PA -> {
                handle(t, 5, 30, 20, 12);
                t.poly(c[1], 17, 10, 23, 3, 29, 2, 30, 8, 23, 16).line(21, 8, 27, 4, 1.4, c[2]);
            }
            case ENXADA -> {
                handle(t, 6, 29, 21, 7);
                t.poly(c[1], 9, 5, 21, 2, 25, 7, 21, 10, 12, 10).line(10, 6, 21, 3, 1.2, c[2]);
            }
            case FOICE -> {
                handle(t, 7, 30, 13, 20);
                double px = 13, py = 20;
                for (int a = 0; a <= 18; a++) {
                    double g = Math.PI * (.95 - a * .066), x = 17 + Math.cos(g) * 11, y = 13 - Math.sin(g) * 10.5;
                    t.line(px, py, x, y, Math.max(1, 4 - a * .17), a % 5 == 0 ? c[2] : c[1]);
                    px = x;
                    py = y;
                }
            }
            case ESPADA -> {
                handle(t, 4, 28, 10, 22);
                t.line(6, 18, 14, 26, 2.4, 0xb98a2a).poly(c[1], 9, 20, 24, 2, 30, 1, 30, 8, 13, 24).line(12, 20, 28, 3, 1.2, c[2]).line(14, 23, 30, 7, 1, c[0]);
            }
            case LANCA -> {
                handle(t, 2, 30, 22, 10);
                t.poly(c[1], 18, 10, 24, 3, 31, 0, 28, 8, 22, 14).line(21, 10, 30, 1, 1, c[2]).line(15, 14, 19, 18, 1.4, 0xd9572f);
            }
            default -> { }
        }
    }

    private static void armor(Px t, int slot, int[] c, boolean leather) {
        switch (slot) {
            case 0 -> {
                if (leather) t.poly(c[1], 1, 20, 9, 16, 10, 8, 22, 8, 23, 16, 31, 20, 16, 25).rect(10, 14, 21, 16, c[0]).poly(c[2], 11, 9, 15, 9, 14, 13, 11, 13);
                else t.poly(c[1], 6, 24, 6, 12, 11, 5, 21, 5, 26, 12, 26, 24, 20, 24, 20, 17, 12, 17, 12, 24).line(9, 10, 13, 6, 2, c[2]).line(16, 5, 16, 1, 2, 0xd9572f);
            }
            case 1 -> t.poly(c[1], 3, 5, 11, 3, 16, 7, 21, 3, 29, 5, 30, 14, 24, 14, 24, 29, 8, 29, 8, 14, 2, 14).line(16, 8, 16, 28, 1, c[0]).line(6, 6, 11, 5, 2, c[2]).rect(9, 20, 23, 21, c[0]);
            case 2 -> t.poly(c[1], 7, 3, 25, 3, 27, 29, 19, 29, 16, 12, 13, 29, 5, 29).rect(7, 3, 25, 6, c[0]).line(9, 9, 8, 24, 1.6, c[2]);
            default -> t.poly(c[1], 4, 6, 12, 6, 12, 20, 15, 24, 15, 28, 3, 28, 4, 18).poly(c[1], 18, 6, 26, 6, 26, 20, 30, 24, 30, 28, 17, 28, 18, 18).rect(4, 6, 12, 8, c[2]).rect(18, 6, 26, 8, c[2]);
        }
    }

    private static void lampIcon(Px t, int a, int b) {
        t.poly(a, 6, 22, 26, 22, 23, 30, 9, 30).line(8, 23, 24, 23, 1.6, b).poly(0xffe3a0, 11, 21, 9, 13, 13, 6, 19, 6, 23, 13, 21, 21).ball(16, 15, 3.6, 0xffa726, 0xffe082, 0xffffff).line(26, 24, 30, 20, 1.6, a);
    }

    private static void shield(Px t, int a, int b, int c, int mark) {
        t.poly(a, 4, 4, 16, 1, 28, 4, 27, 18, 16, 31, 5, 18).poly(b, 7, 6, 16, 4, 25, 6, 24, 17, 16, 27, 8, 17).line(8, 7, 9, 16, 1.6, c);
        for (int i = 0; i < 60; i++) {
            double g = i * .19, d = 6.5 * (1 - i / 66.0);
            t.put((int) (16 + Math.cos(g) * d), (int) (13 + Math.sin(g) * d), Px.rgb(mark));
        }
    }

    /** O bebe de batata: enrolado num pano, dormindo. */
    private static void potatoBaby(Px t) {
        t.ball(16, 17, 12, 0x9a6e3a, 0xd3a765, 0xefcb90).ball(16, 10, 8.5, 0xb98a4c, 0xdfb576, 0xf6d9a2);
        t.poly(0xf4ead2, 4, 18, 28, 16, 27, 27, 16, 31, 5, 27).line(5, 20, 27, 26, 1.4, 0xd9572f).line(27, 18, 6, 27, 1.4, 0x2f8f6b);
        t.line(11, 11, 14, 11, 1.2, 0x4a2f1c).line(18, 11, 21, 11, 1.2, 0x4a2f1c).put(15, 14, Px.rgb(0x9a4a2a));
        t.put(16, 14, Px.rgb(0x9a4a2a));
        t.disc(10.5, 13.5, 1.4, 0xf0a080).disc(21.5, 13.5, 1.4, 0xf0a080).line(16, 3, 14, 0, 1.2, 0x5f9340).line(16, 3, 19, 0, 1.2, 0x7bb055);
    }

    private static void draw(Px t, Item i) {
        switch (i.key) {

            case "arco", "arco_vortice" -> { boolean v = i.key.equals("arco_vortice"); double px = 7, py = 3; for (int a = 0; a <= 16; a++) { double g = -1.9 + a * .145 + .785, x = 9 + Math.cos(g) * 18, y = 21 + Math.sin(g) * 18; if (a > 0) t.line(px, py, x, y, 3, v ? a % 3 == 0 ? 0xdac6ff : 0x6d55b8 : a % 5 == 0 ? 0xd9572f : 0x8c6239); px = x; py = y; } t.line(17, 5, 26, 26, 1, v ? 0xb79cff : 0xf4ead2); }
            case "flecha" -> t.line(6, 26, 25, 7, 1.6, 0x8c6239).poly(0xadb1b0, 21, 5, 30, 2, 27, 11).poly(0xd9572f, 2, 24, 7, 20, 9, 23, 5, 28).poly(0xf0c830, 6, 29, 9, 24, 12, 26, 8, 31);
            case "cajado_lume" -> t.line(6, 30, 20, 11, 2.8, 0x864535).line(5, 29, 19, 10, 1, 0xb3603f).line(20, 11, 16, 5, 2, 0x864535).line(20, 11, 28, 11, 2, 0x864535).ball(23, 6, 5, 0x2f8f9a, 0x66d6dc, 0xffffff);
            case "canoa" -> t.poly(0x6a4226, 2, 13, 8, 17, 24, 17, 30, 13, 26, 24, 6, 24).poly(0xa87246, 3, 14, 8, 18, 24, 18, 29, 14, 25, 22, 7, 22).line(8, 17, 24, 17, 1.6, 0xd8a468).line(12, 4, 22, 27, 1.6, 0xc89a5c).poly(0xb8452a, 20, 22, 24, 21, 26, 29, 22, 30);
            case "embornal" -> t.line(6, 14, 11, 3, 2, 0x6e4628).line(11, 3, 21, 3, 2, 0x8a5c38).line(21, 3, 26, 14, 2, 0x6e4628).poly(0x8a5c38, 5, 12, 27, 12, 29, 27, 26, 30, 6, 30, 3, 27).poly(0xa87246, 7, 21, 25, 21, 27, 27, 25, 28, 7, 28, 5, 27).poly(0x6e4628, 4, 11, 28, 11, 28, 18, 21, 21, 11, 21, 4, 18).line(6, 13, 26, 13, 1, 0xc89a5c).disc(16, 21, 2.4, 0xd8a33a).disc(15.5, 20.5, 1, 0xf2d98a);
            case "berrante" -> { double px = 4, py = 8; for (int a = 0; a <= 16; a++) { double g = 3.3 + a * .13, x = 18 + Math.cos(g) * 14, y = 8 - Math.sin(g) * 16; t.line(px, py, x, y, 1.6 + a * .38, a % 6 == 5 ? 0xe3c169 : a > 11 ? 0xcfc4a8 : 0x8a7a5c); px = x; py = y; } }
            case "chama_redemoinho" -> { t.poly(0x5b6068, 6, 21, 26, 21, 22, 30, 10, 30).line(7, 21, 25, 21, 1.6, 0x9aa0a8).poly(0x6d3ad0, 8, 20, 7, 11, 16, 0, 25, 11, 24, 20).poly(0xb079ff, 11, 20, 11, 13, 16, 6, 21, 13, 21, 20).poly(0xf0e0ff, 14, 20, 14, 15, 16, 12, 18, 15, 18, 20); }
            case "escudo" -> shield(t, 0x5a3620, 0x9b6236, 0xc89058, 0x5a3620);
            case "escudo_ferro" -> shield(t, 0x5d6165, 0xa9b0b5, 0xe8edef, 0x5d6165);
            case "escudo_sentinela" -> shield(t, 0x1f4a6a, 0x3f7fa8, 0xa8e0ff, 0xf0e6a0);
            case "lanterna_almas" -> t.line(10, 8, 16, 2, 1.4, 0x3a5a5a).line(16, 2, 22, 8, 1.4, 0x3a5a5a).rect(8, 8, 23, 11, 0x3a5a5a).rect(9, 12, 22, 25, 0x2a8f88).ball(16, 18, 5.5, 0x4ad0c0, 0xa8fff0, 0xffffff).disc(14, 18, 1, 0x1d3a3a).disc(18, 18, 1, 0x1d3a3a).rect(7, 26, 24, 29, 0x3a5a5a);
            case "lamparina_vo" -> { lampIcon(t, 0xb98a2a, 0xffe57a); t.disc(12, 26, 1.4, 0xd9264e).disc(16, 27, 1.4, 0xd9264e).disc(20, 26, 1.4, 0xd9264e); }
            case "totem_batata" -> potatoBaby(t);
            case "figa_guine" -> t.poly(0x3a2418, 10, 30, 10, 14, 13, 8, 22, 8, 24, 15, 21, 20, 21, 30).ball(15, 11, 4, 0x3a2418, 0x5f3d28, 0x8a6040).ball(20, 11, 4, 0x3a2418, 0x5f3d28, 0x8a6040).line(17, 9, 18, 4, 2.6, 0x6d4830).rect(10, 24, 21, 26, 0xe3b52c).line(16, 4, 16, 0, 1, 0xd9264e);
            default -> throw new IllegalArgumentException("sem icone: " + i.key);
        }
    }
}
