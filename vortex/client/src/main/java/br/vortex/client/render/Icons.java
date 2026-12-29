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

    private static void ingot(Px t, int a, int b, int c) {
        t.poly(b, 3, 22, 9, 12, 28, 12, 29, 22, 24, 26, 5, 26).poly(c, 9, 12, 28, 12, 24, 18, 5, 18).line(5, 26, 24, 26, 1.6, a);
    }

    private static void chunk(Px t, int a, int b, int c) {
        t.ball(12, 19, 8, a, b, c).ball(21, 14, 7, a, b, c).ball(20, 22, 6, a, b, c);
        for (int i = 0; i < 14; i++) t.put(6 + t.r.nextInt(20), 9 + t.r.nextInt(17), Px.rgb(c));
    }

    private static void gem(Px t, int a, int b, int c) {
        t.poly(b, 16, 2, 27, 11, 22, 27, 10, 27, 5, 11).poly(c, 16, 2, 5, 11, 13, 12).poly(a, 27, 11, 19, 12, 22, 27).line(13, 12, 10, 27, 1, c).line(19, 12, 16, 27, 1, a);
    }

    private static void meat(Px t, int a, int b, int c) {
        t.ball(14, 14, 10.5, a, b, c).line(20, 21, 27, 28, 3, 0xf2ecd9).disc(28, 27, 2, 0xffffff).disc(26, 29, 2, 0xffffff);
    }

    private static void pot(Px t, int body, int liquid) {
        t.poly(body, 6, 13, 26, 13, 24, 26, 20, 29, 12, 29, 8, 26).rect(4, 12, 27, 14, Px.shade(body, 1.25)).rect(7, 10, 24, 12, liquid).line(8, 16, 10, 25, 1.6, Px.shade(body, 1.35));
    }

    private static void bottle(Px t, int liquid) {
        t.rect(13, 2, 18, 5, 0x8c6239).rect(14, 6, 17, 10, 0xcfe8dc).ball(16, 20, 9.5, Px.shade(liquid, .7), liquid, Px.shade(liquid, 1.4)).disc(12, 17, 1.6, 0xffffff);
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
            case "galho" -> t.line(6, 28, 26, 5, 2.6, 0x7a5230).line(5, 27, 25, 4, 1, 0xa27345).line(16, 16, 23, 17, 1.6, 0x7a5230);
            case "fibra" -> { for (int k = 0; k < 7; k++) t.line(8 + k * 2.6, 29, 5 + k * 3.6, 3 + k % 3 * 3, 1.4, k % 2 == 0 ? 0x8fae5a : 0xb5cf7e); }
            case "corda" -> { for (int a = 0; a < 70; a++) t.disc(16 + Math.cos(a * .27) * (11 - a * .1), 16 + Math.sin(a * .27) * (11 - a * .1), 1.6, a % 3 == 0 ? 0x9b7b4e : 0xcfb07e); }
            case "silex" -> t.poly(0x3a3d44, 6, 22, 11, 6, 20, 3, 27, 14, 22, 27, 11, 28).poly(0x6f747d, 11, 6, 20, 3, 17, 14, 9, 17);
            case "bola_argila" -> t.ball(16, 17, 10, 0x8a7068, 0xb0968b, 0xd2bcb1);
            case "turfa" -> chunk(t, 0x141216, 0x2a272e, 0x4a4650);
            case "cobre_bruto" -> chunk(t, 0x8f4a24, 0xc86f3a, 0xf0a06a);
            case "ferro_bruto" -> chunk(t, 0x8a6a58, 0xb8927a, 0xe0c0a8);
            case "ouro_bruto" -> chunk(t, 0xa87a12, 0xe3b52c, 0xffe57a);
            case "barra_cobre" -> ingot(t, 0x8f4a24, 0xcf7a45, 0xf6b88a);
            case "barra_ferro" -> ingot(t, 0x7f868c, 0xb4bbc0, 0xeef2f4);
            case "barra_ouro" -> ingot(t, 0xa87a12, 0xe3b52c, 0xffec9a);
            case "barra_vortexita" -> ingot(t, 0x4a2fa0, 0x8a62ee, 0xe0d0ff);
            case "po_lume" -> { t.poly(0x3fa8b0, 4, 27, 11, 17, 16, 13, 22, 18, 28, 27); for (int k = 0; k < 40; k++) t.put(5 + t.r.nextInt(22), 6 + t.r.nextInt(21), Px.rgb(k % 2 == 0 ? 0xd8ffff : 0x8df3f2)); }
            case "turmalina" -> gem(t, 0x1f7a45, 0xe8488a, 0xffc4de);
            case "rubi_brasa" -> gem(t, 0x8a1408, 0xe8431c, 0xffbe6a);
            case "vortexita" -> gem(t, 0x4a2fa0, 0x8a62ee, 0xe0d0ff);
            case "couro" -> t.poly(0x9b6236, 5, 6, 12, 8, 16, 4, 21, 8, 28, 5, 25, 14, 28, 27, 20, 24, 16, 28, 11, 24, 4, 27, 8, 15).line(10, 11, 21, 12, 1.4, 0xbf8450);
            case "pena" -> t.poly(0x2f7fd0, 8, 26, 9, 14, 20, 4, 28, 3, 26, 12, 15, 22).poly(0xf0c830, 8, 26, 9, 18, 14, 13, 17, 20).line(5, 30, 27, 4, 1.2, 0xf4ead2);
            case "osso" -> t.line(8, 24, 24, 8, 4, 0xe2d9c0).disc(6, 23, 3, 0xf2ecd9).disc(9, 27, 3, 0xf2ecd9).disc(23, 5, 3, 0xf2ecd9).disc(27, 9, 3, 0xf2ecd9);
            case "escama" -> t.poly(0x4d8a6a, 16, 3, 27, 12, 16, 30, 5, 12).poly(0x86c9a0, 16, 3, 5, 12, 16, 14).line(16, 14, 16, 29, 1, 0x2f6048);
            case "presa" -> t.poly(0xf2ecd9, 7, 4, 17, 4, 23, 14, 26, 29, 15, 20, 9, 12).line(9, 6, 21, 21, 1.4, 0xffffff);
            case "gosma" -> t.ball(16, 18, 11, 0x4a6a2a, 0x7fa83f, 0xbfe07a).disc(11, 12, 2, 0xeaffc0).disc(21, 27, 3, 0x7fa83f);
            case "glandula" -> t.ball(13, 18, 8, 0x5a2a6a, 0x9a4aa8, 0xd58ae0).ball(21, 13, 6, 0x4a7a2a, 0x7ac74f, 0xc0f090).line(24, 8, 28, 3, 1.6, 0x9a4aa8);
            case "essencia_breu" -> { for (int a = 0; a < 90; a++) t.disc(16 + Math.cos(a * .2) * (13 - a * .13), 16 + Math.sin(a * .2) * (13 - a * .13), 1.9, a > 60 ? 0xb07af0 : a % 4 == 0 ? 0x5a3a9a : 0x231a3a); }
            case "seiva_guardia" -> t.ball(16, 19, 10, 0x2f7a2a, 0x6ad04a, 0xd8ffb0).poly(0x6ad04a, 9, 14, 16, 1, 23, 14).line(16, 13, 16, 26, 1.4, 0xf0ffd8).line(16, 20, 21, 16, 1, 0xf0ffd8);
            case "coracao_brasa" -> t.ball(11, 12, 7.5, 0x7a1a0a, 0xe04a14, 0xffc050).ball(21, 12, 7.5, 0x7a1a0a, 0xe04a14, 0xffc050).poly(0xe04a14, 4, 14, 28, 14, 16, 30).line(16, 9, 13, 16, 1.4, 0xffe9a0).line(13, 16, 18, 20, 1.4, 0xffe9a0).line(18, 20, 16, 26, 1.4, 0xffe9a0);
            case "moeda" -> t.disc(16, 16, 12, 0x9a5a2a).disc(15.5, 15.5, 10.5, 0xd98f50).disc(16, 16, 7.5, 0xb8703a).line(16, 11, 16, 21, 2, 0xf6c892).line(12, 16, 20, 16, 2, 0xf6c892);

            case "acai" -> { for (int k = 0; k < 12; k++) t.ball(8 + k % 4 * 5.2, 12 + k / 4 * 6, 3.3, 0x1f0f28, 0x45204f, 0x7a4a88); t.line(15, 9, 18, 1, 1.4, 0x6a8a3a); }
            case "coco" -> t.ball(16, 17, 12, 0x3f6a1f, 0x6a9b34, 0xa6d068).poly(0xf8f4e4, 9, 8, 16, 5, 23, 8, 16, 12);
            case "cacau" -> { t.poly(0xc06018, 4, 25, 7, 13, 17, 5, 28, 4, 27, 16, 17, 26); t.line(7, 24, 26, 6, 1, 0x8a3a12).line(7, 18, 21, 6, 1, 0xeb9a35).line(13, 26, 27, 12, 1, 0x8a3a12); }
            case "caju" -> t.poly(0xe8542a, 9, 12, 14, 6, 21, 6, 24, 12, 22, 23, 11, 23).line(12, 11, 12, 20, 2, 0xffa552).ball(14, 26, 4, 0x4a4a3a, 0x7a7a5a, 0xa8a880).line(17, 5, 20, 1, 1.4, 0x5f9340);
            case "manga" -> t.ball(16, 18, 11.5, 0xb8842a, 0xf0a52a, 0xffd86a).ball(20, 14, 6.5, 0xc0402a, 0xe8603a, 0xff9a6a).line(17, 6, 18, 2, 1.6, 0x5a4a34).poly(0x5f9340, 18, 4, 28, 1, 25, 8);
            case "banana" -> { for (int k = 0; k < 3; k++) { double o = k * 4; double px = 7 + o, py = 5; for (int a = 0; a <= 14; a++) { double g = 2.9 - a * .16, x = 20 + o * .5 + Math.cos(g) * (14 - o), y = 7 - Math.sin(-g) * (18 - o); t.line(px, py, x, y, 3.4, a > 12 ? 0x5a4a2a : k == 1 ? 0xf0c830 : 0xffe06a); px = x; py = y; } } }
            case "pinhao" -> { for (int k = 0; k < 3; k++) t.poly(k == 1 ? 0xb8602a : 0x8a3f1c, 5 + k * 8, 10, 11 + k * 8, 10, 9 + k * 7, 27, 7 + k * 7, 27).disc(8 + k * 8, 9, 2.4, 0xe8c285); }
            case "guarana_fruta" -> { for (double[] f : new double[][]{{10, 12}, {21, 10}, {16, 21}}) t.ball(f[0], f[1], 6, 0x9a1a1a, 0xd8322a, 0xff8a70).disc(f[0], f[1], 2.6, 0xffffff).disc(f[0], f[1], 1.4, 0x1d1512); }
            case "espiga_milho" -> { t.poly(0x5f9340, 5, 28, 6, 14, 14, 22, 20, 28).line(9, 24, 24, 7, 8, 0xf0c830); for (int k = 0; k < 26; k++) t.put(8 + t.r.nextInt(17), 6 + t.r.nextInt(18), t.get(8, 8) == 0 ? Px.rgb(0xf0c830) : Px.rgb(0xfff08a)); t.poly(0x7bb055, 5, 29, 4, 19, 15, 26); }
            case "raiz_mandioca" -> t.poly(0x7a5236, 4, 8, 11, 4, 22, 14, 29, 28, 17, 23, 7, 15).line(8, 8, 20, 18, 1.8, 0xa67c58).disc(7, 7, 2.6, 0xf4ead2);
            case "batata" -> t.ball(13, 18, 9.5, 0x9a6e3a, 0xcf9f5a, 0xf0cb90).ball(20, 14, 7.5, 0x9a6e3a, 0xcf9f5a, 0xf0cb90).disc(12, 16, 1, 0x7a5236).disc(19, 19, 1, 0x7a5236).disc(21, 11, 1, 0x7a5236);
            case "batata_assada" -> t.ball(16, 17, 11, 0x6a3f1c, 0xa9692f, 0xd8964a).poly(0xffe9a0, 9, 14, 16, 10, 23, 14, 16, 20).disc(16, 14, 2, 0xfff8dc);
            case "grao_cafe" -> { for (double[] f : new double[][]{{11, 12}, {21, 16}, {12, 23}}) t.ball(f[0], f[1], 5.6, 0x3a1f10, 0x5f361c, 0x8a5a34).line(f[0] - 2, f[1] - 4, f[0] + 2, f[1] + 4, 1, 0x24120a); }
            case "cana_colmo" -> { t.line(7, 29, 24, 3, 5, 0x9dbb46).line(6, 27, 22, 3, 1.4, 0xcbe07a); for (int k = 0; k < 3; k++) t.line(8 + k * 6, 23 - k * 8, 13 + k * 6, 26 - k * 8, 1.2, 0x7a5a2a); }
            case "acucar" -> { t.poly(0xd0a060, 4, 27, 12, 14, 18, 11, 28, 27).poly(0xf0cf98, 10, 20, 15, 13, 21, 18, 16, 21); }
            case "farinha" -> { t.poly(0xc8b088, 6, 12, 26, 12, 28, 28, 4, 28).poly(0xfff6de, 7, 12, 12, 6, 20, 6, 25, 12).line(8, 15, 7, 26, 1.4, 0xe2cda8); }
            case "milho_assado" -> { t.line(8, 25, 24, 7, 9, 0xe0a02a); for (int k = 0; k < 34; k++) { int x = 6 + t.r.nextInt(20), y = 5 + t.r.nextInt(22); if (t.get(x, y) != 0) t.put(x, y, Px.rgb(k % 3 == 0 ? 0x6a3f1c : 0xffd86a)); } }
            case "tapioca" -> t.poly(0xfffaf0, 2, 20, 6, 10, 16, 6, 26, 10, 30, 20, 16, 25).line(3, 20, 29, 20, 1.6, 0xe2d9c0).line(9, 19, 23, 19, 2.4, 0xf0c830);
            case "rapadura" -> t.poly(0x9a5a24, 4, 14, 16, 8, 28, 14, 28, 23, 16, 29, 4, 23).poly(0xc98542, 4, 14, 16, 8, 28, 14, 16, 20).line(16, 20, 16, 28, 1, 0x6a3a14);
            case "doce_cacau" -> { t.ball(16, 15, 9.5, 0x3a1c10, 0x5f3018, 0x8a4a28); for (int k = 0; k < 26; k++) { int x = 7 + t.r.nextInt(18), y = 6 + t.r.nextInt(17); if (t.get(x, y) != 0) t.put(x, y, Px.rgb(k % 2 == 0 ? 0x24100a : 0xb8733f)); } t.poly(0xd9572f, 6, 21, 26, 21, 23, 29, 9, 29); }
            case "carne_porco" -> meat(t, 0xc05a5a, 0xf09a92, 0xffd0c6);
            case "carne_porco_assada" -> meat(t, 0x7a3a1a, 0xb8642f, 0xe8a058);
            case "carne_boi" -> meat(t, 0x8a1f24, 0xc8383a, 0xf08a80);
            case "carne_boi_assada" -> meat(t, 0x4a2414, 0x7a4024, 0xb0683a);
            case "carne_caca" -> meat(t, 0x6a2430, 0x9a3a46, 0xc87a80);
            case "carne_caca_assada" -> meat(t, 0x5a3418, 0x8f5a2c, 0xc08a50);
            case "peixe_cru", "peixe_assado" -> { boolean a = i.key.endsWith("assado"); int c = a ? 0xb8722f : 0x7f9aa8; if (a) t.poly(0x3f7a33, 1, 16, 12, 5, 31, 12, 28, 26, 10, 29); t.poly(c, 3, 16, 12, 8, 22, 10, 30, 5, 28, 16, 30, 26, 22, 21, 12, 24).line(8, 13, 20, 12, 1.6, Px.shade(c, 1.35)).disc(9, 14, 1.4, 0x1d1512); }
            case "moqueca" -> { pot(t, 0x4a2f24, 0xf0942a); t.disc(12, 10, 2, 0xfff0d0).disc(19, 10, 1.6, 0xd8322a).disc(16, 11, 1.4, 0x5f9340); }
            case "feijoada_brasa" -> { pot(t, 0x2d2a30, 0x3a1c14); t.disc(12, 10, 2, 0xf0604a).disc(19, 10, 2, 0xffa63a); }
            case "cabaca" -> t.ball(16, 21, 9, 0x8a5a2a, 0xc08a4a, 0xe8bd80).ball(16, 9, 5.5, 0x8a5a2a, 0xc08a4a, 0xe8bd80).rect(14, 1, 17, 4, 0x5a3a20).line(10, 14, 22, 14, 1.4, 0xcfb07e);
            case "cabaca_agua" -> t.ball(16, 21, 9, 0x8a5a2a, 0xc08a4a, 0xe8bd80).ball(16, 9, 5.5, 0x8a5a2a, 0xc08a4a, 0xe8bd80).ball(16, 21, 5, 0x2a6a9a, 0x4aa3d8, 0xc0ecff);
            case "cabaca_lava" -> t.ball(16, 21, 9, 0x5a3a20, 0x8a5a2a, 0xb88048).ball(16, 9, 5.5, 0x5a3a20, 0x8a5a2a, 0xb88048).ball(16, 21, 5, 0xc03a0a, 0xff8f2e, 0xffe082);
            case "cafe_coado" -> { pot(t, 0xe8e2d4, 0x3a1f10); t.line(26, 16, 30, 19, 2, 0xe8e2d4).line(30, 19, 25, 24, 2, 0xe8e2d4).line(12, 8, 14, 3, 1.2, 0xffffff).line(18, 7, 20, 2, 1.2, 0xffffff); }
            case "caldo_cana" -> { t.poly(0xcfe8dc, 8, 4, 24, 4, 22, 29, 10, 29).poly(0xa8c84a, 9, 9, 23, 9, 21, 28, 11, 28).line(11, 10, 12, 26, 1.4, 0xe0f0a0); }
            case "cha_boldo" -> { pot(t, 0x8a9a5a, 0xa8b84a); t.poly(0x5f8f6a, 12, 10, 20, 5, 21, 10); }
            case "atadura" -> t.ball(16, 16, 11, 0xc8bca0, 0xe8dfc8, 0xffffff).disc(16, 16, 4, 0xb8ab8c).disc(16, 16, 2, 0x8a7d60).line(24, 20, 30, 28, 3.4, 0xe8dfc8);
            case "unguento" -> { t.rect(7, 13, 24, 28, 0x9a6a3f).rect(7, 13, 24, 15, 0xc08a5a).rect(8, 9, 23, 13, 0x7ea08a).line(10, 10, 20, 10, 1.4, 0xb6d4be); }
            case "unguento_jenipapo" -> { t.rect(7, 13, 24, 28, 0x9a6a3f).rect(7, 13, 24, 15, 0xc08a5a).rect(8, 9, 23, 13, 0x2a3f7a).line(10, 10, 20, 10, 1.4, 0x6a8ad8); }
            case "garrafada" -> bottle(t, 0xb84a2a);
            case "arco", "arco_vortice" -> { boolean v = i.key.equals("arco_vortice"); double px = 7, py = 3; for (int a = 0; a <= 16; a++) { double g = -1.9 + a * .145 + .785, x = 9 + Math.cos(g) * 18, y = 21 + Math.sin(g) * 18; if (a > 0) t.line(px, py, x, y, 3, v ? a % 3 == 0 ? 0xdac6ff : 0x6d55b8 : a % 5 == 0 ? 0xd9572f : 0x8c6239); px = x; py = y; } t.line(17, 5, 26, 26, 1, v ? 0xb79cff : 0xf4ead2); }
            case "flecha" -> t.line(6, 26, 25, 7, 1.6, 0x8c6239).poly(0xadb1b0, 21, 5, 30, 2, 27, 11).poly(0xd9572f, 2, 24, 7, 20, 9, 23, 5, 28).poly(0xf0c830, 6, 29, 9, 24, 12, 26, 8, 31);
            case "cajado_lume" -> t.line(6, 30, 20, 11, 2.8, 0x864535).line(5, 29, 19, 10, 1, 0xb3603f).line(20, 11, 16, 5, 2, 0x864535).line(20, 11, 28, 11, 2, 0x864535).ball(23, 6, 5, 0x2f8f9a, 0x66d6dc, 0xffffff);
            case "canoa" -> t.poly(0x6a4226, 2, 13, 8, 17, 24, 17, 30, 13, 26, 24, 6, 24).poly(0xa87246, 3, 14, 8, 18, 24, 18, 29, 14, 25, 22, 7, 22).line(8, 17, 24, 17, 1.6, 0xd8a468).line(12, 4, 22, 27, 1.6, 0xc89a5c).poly(0xb8452a, 20, 22, 24, 21, 26, 29, 22, 30);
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
