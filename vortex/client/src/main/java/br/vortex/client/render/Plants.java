package br.vortex.client.render;

/** Plantas em cruz: fundo transparente. As cinzas sao tingidas pela cor do bioma. */
final class Plants {
    private Plants() {}

    static int[] paint(Px t, String k) {
        switch (k) {
            case "capim" -> blades(t, 20, 12, 26, 0x8a8a8a, 0xb4b4b4, 0xdcdcdc);
            case "capim_dourado" -> {
                blades(t, 14, 14, 28, 0xb98a2a, 0xdcb04a, 0xf5d98a);
                for (int i = 0; i < 6; i++) t.ball(4 + t.r.nextInt(24), 3 + t.r.nextInt(8), 1.7, 0xb98a2a, 0xf0c95a, 0xfff2c0);
            }
            case "taboa" -> {
                blades(t, 12, 22, 31, 0x4a7a30, 0x5f9340, 0x7bb055);
                for (int x : new int[]{7, 16, 24}) t.line(x, 10, x, 2, 1, 0x7bb055).rect(x - 1, 4, x + 1, 11, 0x6b4427).rect(x - 1, 4, x - 1, 11, 0x8c6239);
            }
            case "samambaia" -> {
                for (int a = 0; a < 7; a++) {
                    double g = Math.PI * (.1 + a * .133), x = 16, y = 31;
                    for (int i = 0; i < 17; i++) {
                        x += Math.cos(g) * 1.05;
                        y -= Math.sin(g) * 1.35 - i * .055;
                        double w = Math.max(.6, 3.4 - i * .18);
                        int c = i % 2 == 0 ? 0xc2c2c2 : 0x9a9a9a;
                        t.line(x, y, x - Math.sin(g) * w, y - w * .5, .9, c).line(x, y, x + Math.sin(g) * w, y + w * .3, .9, c);
                    }
                }
            }
            case "bromelia" -> {
                for (int a = 0; a < 9; a++) {
                    double g = Math.PI * (.06 + a * .11);
                    t.line(16, 30, 16 + Math.cos(g) * 14, 30 - Math.sin(g) * 14, 2, a % 2 == 0 ? 0x3f8a4a : 0x57a55c);
                }
                for (int a = 0; a < 7; a++) {
                    double g = Math.PI * (.2 + a * .1);
                    t.line(16, 24, 16 + Math.cos(g) * 8, 24 - Math.sin(g) * 13, 2, a % 2 == 0 ? 0xd9264e : 0xff6a5a);
                }
                t.ball(16, 13, 2.5, 0xe3b52c, 0xffe06a, 0xffffff);
            }
            case "heliconia" -> {
                t.line(16, 31, 16, 6, 1.6, 0x4f8a3a);
                t.poly(0x3f8a3a, 15, 30, 3, 20, 2, 9, 11, 18).poly(0x57a549, 17, 30, 29, 22, 30, 11, 21, 19);
                for (int i = 0; i < 5; i++) {
                    int y = 6 + i * 4, s = i % 2 == 0 ? 1 : -1;
                    t.poly(0xe03a24, 16, y, 16 + s * 9, y - 3, 16 + s * 2, y + 4).line(16 + s * 5, y - 1, 16 + s * 9, y - 3, 1.2, 0xffc93a);
                }
            }
            case "orquidea" -> {
                t.line(16, 31, 13, 9, 1.2, 0x4f8a3a).poly(0x3f8a3a, 15, 31, 4, 25, 3, 20, 12, 26).poly(0x57a549, 16, 31, 27, 26, 28, 21, 19, 26);
                for (double[] f : new double[][]{{13, 8}, {19, 13}, {10, 16}}) {
                    for (int a = 0; a < 5; a++) t.ball(f[0] + Math.cos(a * 1.257 - 1.57) * 3, f[1] + Math.sin(a * 1.257 - 1.57) * 3, 2.1, 0x8d3fa8, 0xc77be0, 0xf0c8ff);
                    t.disc(f[0], f[1], 1.3, 0xffe06a);
                }
            }
            case "margarida" -> {
                blades(t, 6, 6, 12, 0x4f8a3a, 0x5f9d48, 0x74b45a);
                for (double[] f : new double[][]{{9, 12}, {21, 9}, {16, 19}}) {
                    t.line(f[0], f[1], f[0] + 1, 31, 1, 0x4f8a3a);
                    for (int a = 0; a < 7; a++) t.disc(f[0] + Math.cos(a * .9) * 3, f[1] + Math.sin(a * .9) * 3, 1.4, a % 2 == 0 ? 0xffffff : 0xe6ecef);
                    t.disc(f[0], f[1], 1.7, 0xf0b52a);
                }
            }
            case "boldo" -> bush(t, 0x5f8f6a, 0x7bab84, 0x9cc9a2, 0);
            case "arruda" -> bush(t, 0x5a7f6a, 0x7ea08a, 0xa6c4ae, 0xf0d84a);
            case "guarana" -> bush(t, 0x2f6b2c, 0x43863a, 0x5fa550, 0xd8322a);
            case "cogumelo_lume" -> {
                for (double[] m : new double[][]{{10, 17, 6}, {21, 12, 7}, {17, 24, 4}}) {
                    t.line(m[0], m[1], m[0], 31, 2, 0xcfe8dc);
                    t.poly(0x2f9f8a, m[0] - m[2], m[1] + 1, m[0] - m[2] * .5, m[1] - m[2] * .8, m[0] + m[2] * .5, m[1] - m[2] * .8, m[0] + m[2], m[1] + 1);
                    t.disc(m[0] - 1, m[1] - 2, 1.4, 0xb8fff0).line(m[0] - m[2] + 1, m[1] + 1, m[0] + m[2] - 1, m[1] + 1, 1, 0x7af0d8);
                }
            }
            case "arbusto_seco" -> {
                for (int i = 0; i < 9; i++) {
                    double x = 16 + (t.r.nextDouble() - .5) * 22, y = 6 + t.r.nextDouble() * 12, mx = (x + 16) / 2 + t.r.nextInt(5) - 2, my = 20;
                    t.line(16, 31, mx, my, 1.3, 0x7a5c3c).line(mx, my, x, y, 1, 0x967550).line(mx, my, x + 5, y + 5, .8, 0x967550);
                }
            }
            case "xique_xique" -> {
                for (double[] c : new double[][]{{9, 14}, {16, 5}, {23, 11}}) {
                    t.line(16, 30, c[0], c[1] + 6, 4, 0x4d8c50).line(c[0], c[1] + 8, c[0], c[1], 4.4, 0x5d9c5b);
                    for (int y = (int) c[1]; y < 28; y += 3) t.put((int) c[0] - 2, y, Px.rgb(0xf3ead0));
                    t.disc(c[0], c[1] - 1, 1.6, 0xe985ab);
                }
            }
            case "vitoria_regia" -> t.fill((x, y) -> {
                double dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
                if (d > 15.5 || Math.abs(a - .6) < .16 && d > 3) return 0;
                return d > 13.8 ? Px.rgb(0x8a5a4a) : Px.shade(Px.rgb(Math.abs(Math.sin(a * 8)) < .14 ? 0x7fc06a : 0x4f9a4a), .9 + t.noise(x, y, 8, 8, 0) * .2);
            });
            case "cana" -> {
                for (int x : new int[]{6, 14, 22, 27}) {
                    t.rect(x, 0, x + 2, 31, 0x8fae3a).rect(x, 0, x, 31, 0xb5d05a).rect(x + 2, 0, x + 2, 31, 0x6a8a2a);
                    for (int y = x % 7; y < 32; y += 8) t.rect(x, y, x + 2, y, 0x7a5a2a);
                    t.line(x + 1, 10 + x % 9, x - 5, 4 + x % 9, 1.2, 0x74a83a).line(x + 1, 22, x + 7, 15, 1.2, 0x86bd48);
                }
            }
            case "flor_brasa" -> {
                t.line(16, 31, 16, 14, 1.4, 0x3a2426).line(16, 24, 9, 19, 1, 0x3a2426).line(16, 22, 23, 18, 1, 0x3a2426);
                for (int a = 0; a < 8; a++) t.line(16, 11, 16 + Math.cos(a * .785) * 7, 11 + Math.sin(a * .785) * 7, 2.4, a % 2 == 0 ? 0xff6a1a : 0xffa63a);
                t.ball(16, 11, 2.8, 0xffa63a, 0xffe082, 0xffffff);
            }
            case "muda_ipe" -> sapling(t, 0x4f8038, 0x6a9f48, 0x8cc060, 0xf4d020, 2.6);
            case "muda_mangueira" -> sapling(t, 0x2f5f2a, 0x3f7a34, 0x9a5a3a, 0, 3.4);
            case "muda_laranjeira" -> sapling(t, 0x2f6a2c, 0x468a38, 0x6ab04c, 0xfdfaf0, 2.2);
            case "muda_macieira" -> sapling(t, 0x4a7a34, 0x669a46, 0x8cbc62, 0xf8c8d4, 2.2);
            case "muda_pereira" -> sapling(t, 0x5a8a34, 0x7aaa48, 0xa4cc6a, 0xffffff, 1.9);
            case "muda_cajueiro" -> sapling(t, 0x4a7a3a, 0x6a9a4c, 0x90b85c, 0xe8788c, 2.9);
            case "muda_coqueiro" -> {
                t.ball(16, 28, 4, 0x5f4224, 0x8a6236, 0xb0844c).line(16, 26, 16, 20, 2, 0x8aa84c);
                for (int a = 0; a < 6; a++) {
                    double g = Math.PI * (.08 + a * .168), x = 16, y = 21;
                    for (int i = 0; i < 13; i++) {
                        x += Math.cos(g) * 1.15;
                        y -= Math.sin(g) * 1.4 - i * .075;
                        double w = Math.max(.8, 3.6 - i * .22);
                        t.line(x, y, x - Math.sin(g) * w, y + w * .7, 1, i % 2 == 0 ? 0x5f9a3c : 0x477f30).line(x, y, x + Math.sin(g) * w, y + w * .7, 1, i % 2 == 0 ? 0x74b048 : 0x548c36);
                    }
                }
            }
            default -> { return null; }
        }
        return t.p;
    }

    private static void blades(Px t, int n, int min, int max, int... c) {
        for (int i = 0; i < n; i++) {
            double x = 2 + t.r.nextDouble() * 28, h = min + t.r.nextInt(max - min), lean = (t.r.nextDouble() - .5) * 9;
            int col = c[i % c.length];
            t.line(x, 31, x + lean * .35, 31 - h * .6, 1.5, col).line(x + lean * .35, 31 - h * .6, x + lean, 31 - h, .9, col);
        }
    }

    /** Muda: torrao, haste com galhinhos e folhas pontudas de tamanho big, com um botao ou outro na cor dot. */
    private static void sapling(Px t, int a, int b, int c, int dot, double big) {
        t.rect(12, 30, 20, 31, 0x5f4028).rect(13, 29, 18, 29, 0x7a5638).line(16, 30, 16, 6, 1.9, 0x6b4a30).line(15.4, 29, 15.4, 8, .8, 0x94704a);
        for (int i = 0; i < 11; i++) {
            double y = 25 - i * 2.05, d = i % 2 == 0 ? 1 : -1, l = (i == 10 ? 2 : 7.5 - Math.abs(i - 4) * .75) + t.r.nextDouble() * 2, x = 16 + d * l, up = y - 2 - t.r.nextDouble() * 2;
            t.line(16, y, x, up, 1, 0x7a5638);
            for (int j = 0; j < 3; j++) {
                double at = .45 + j * .3, fx = 16 + d * l * at, fy = y + (up - y) * at, tip = big + 1.2;
                t.line(fx, fy, fx + d * tip * .7, fy - tip, big * .72, j == 1 ? b : a).line(fx, fy, fx + d * tip, fy + tip * .45, big * .66, j == 2 ? c : b);
            }
        }
        t.line(16, 7, 14, 2, big * .7, b).line(16, 7, 19, 3, big * .7, c);
        if (dot != 0) for (int i = 0; i < 4; i++) t.ball(9 + i * 4.6, 8 + (i * 7 % 11), 1.5, Px.shade(dot, .82), dot, 0xffffff);
    }

    private static void bush(Px t, int a, int b, int c, int dot) {
        for (int i = 0; i < 5; i++) t.line(16, 31, 5 + i * 5.5, 13 + Math.abs(i - 2) * 3, 1, 0x5a4a34);
        for (int i = 0; i < 40; i++) {
            double g = t.r.nextDouble() * 6.28, d = Math.sqrt(t.r.nextDouble()) * 11;
            t.ball(16 + Math.cos(g) * d * 1.15, 17 + Math.sin(g) * d * .85, 2.2, a, b, c);
        }
        if (dot != 0) for (int i = 0; i < 9; i++) t.ball(7 + t.r.nextInt(19), 9 + t.r.nextInt(16), 1.6, Px.shade(dot, .8), dot, 0xffffff);
    }
}
