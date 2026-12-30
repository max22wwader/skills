package br.vortex.client.render;

import static br.vortex.client.render.Px.*;

/** Peles das criaturas. As neutras sao claras para receber a cor de cada parte do modelo. */
final class Skins {
    private Skins() {}

    static final String[] ALL = {"s_liso", "s_pelo", "s_onca", "s_pantera", "s_vaca", "s_escama", "s_pena", "s_casca", "s_barro", "s_brasa", "s_pano", "s_breu", "s_osso", "s_listra", "s_casco", "s_batata", "s_trama", "s_cera", "s_metal", "s_gema", "s_la"};

    static int[] paint(String k) {
        Px t = new Px(k);
        switch (k) {
            case "s_liso" -> t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0xe8e8e8, 0xf4f4f4, 0xffffff));
            case "s_pelo" -> t.fill((x, y) -> steps(t.noise(x, y, 16, 6, 0) * .7 + t.r.nextDouble() * .3, 0xcccccc, 0xdedede, 0xeeeeee, 0xffffff));
            case "s_onca", "s_pantera" -> {
                boolean o = k.equals("s_onca");
                t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), o ? 0xd08a2e : 0x17161c, o ? 0xe3a243 : 0x1f1e26, o ? 0xf0b95c : 0x2a2832));
                int c = o ? 0x2a1a10 : 0x0b0a0f;
                for (int gy = 0; gy < 4; gy++)
                    for (int gx = 0; gx < 4; gx++) {
                        double cx = gx * 8 + (gy & 1) * 4 + 3 + t.r.nextDouble() * 2, cy = gy * 8 + 3 + t.r.nextDouble() * 2, skip = t.r.nextDouble() * 6.28;
                        for (int a = 0; a < 16; a++) {
                            double g = a * .3927;
                            if (Math.cos(g - skip) > .75 || Math.cos(g - skip - 2.4) > .9) continue;
                            int px = (int) Math.round(cx + Math.cos(g) * 2.6), py = (int) Math.round(cy + Math.sin(g) * 2.4);
                            t.set(px, py, rgb(c));
                        }
                        if (o) t.set((int) cx, (int) cy, rgb(0xa8641c));
                    }
            }
            case "s_vaca" -> t.fill((x, y) -> t.fbm(x, y, 3, 0) > .5 ? ramp(t.grain(x, y, 16, 4), 0x5a3524, 0x6d432e) : ramp(t.grain(x, y, 16, 4), 0xe8dfd0, 0xf8f2e6));
            case "s_escama" -> t.fill((x, y) -> {
                int row = y / 4, cx = (x + (row & 1) * 2) % 4;
                return ramp(1 - Math.hypot(cx - 1.5, y % 4) / 4.4, 0x8a8a8a, 0xcacaca, 0xffffff);
            });
            case "s_pena" -> t.fill((x, y) -> {
                int row = y / 5, cx = (x + (row & 1) * 3) % 6;
                return shade(rgb(0xffffff), y % 5 == 4 ? .72 : cx == 2 ? .86 : 1 - Math.abs(cx - 2.5) * .04);
            });
            case "s_casca" -> t.fill((x, y) -> {
                double n = t.noise(x, y, 10, 3, 0) * .7 + t.noise(x, y, 20, 8, 1) * .3;
                return n < .32 ? rgb(0x4a4a4a) : steps((n - .32) * 1.5, 0x9a9a9a, 0xbababa, 0xdadada, 0xf4f4f4);
            });
            case "s_barro" -> {
                t.fill((x, y) -> ramp(t.grain(x, y, 4, 0), 0xb8b8b8, 0xdadada, 0xf4f4f4));
                for (int i = 0; i < 5; i++) {
                    int x = t.r.nextInt(32), y = t.r.nextInt(32);
                    for (int j = 0; j < 9; j++) {
                        t.set(x, y, rgb(0x5a5a5a));
                        x += t.r.nextInt(3) - 1;
                        y++;
                    }
                }
            }
            case "s_brasa" -> t.fill((x, y) -> {
                double n = Math.abs(t.fbm(x, y, 4, 0) - .5) * 15;
                return n < 1 ? ramp(1 - n, 0xd0420c, 0xffa726, 0xfff0a0) : ramp(t.grain(x, y, 8, 5), 0x231618, 0x34211f, 0x4a2c26);
            });
            case "s_pano" -> t.fill((x, y) -> shade(rgb(0xffffff), ((x ^ y) & 1) == 0 ? 1 : .88 + t.noise(x, y, 4, 4, 0) * .08));
            case "s_breu" -> t.fill((x, y) -> {
                double n = t.fbm(x, y + t.noise(x, y, 4, 4, 3) * 9, 4, 0);
                return ramp(n, 0x0a0812, 0x171226, 0x2a1f45, 0x4b3480);
            });
            case "s_osso" -> t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0xcfc4a8, 0xe2d9c0, 0xf2ecd9));
            case "s_listra" -> t.fill((x, y) -> shade(rgb(y / 4 % 2 == 0 ? 0xffffff : 0x8f8f8f), .94 + t.noise(x, y, 8, 8, 0) * .06));
            case "s_casco" -> t.fill((x, y) -> {
                int hx = x % 11, hy = y % 11;
                return hx == 0 || hy == 0 ? rgb(0x3a3a2a) : shade(rgb(0xffffff), 1.1 - Math.hypot(hx - 5.5, hy - 5.5) * .07);
            });
            // faixa tecida: losangos e linhas, em cinzas que recebem a cor da peca
            case "s_trama" -> t.fill((x, y) -> {
                int m = y % 16, z = Math.abs(x % 8 - 4) + Math.abs(m % 8 - 4);
                return shade(rgb(m == 0 || m == 8 ? 0x5a5a5a : z < 2 ? 0x6a6a6a : z == 4 ? 0x8a8a8a : 0xffffff), .94 + t.noise(x, y, 8, 8, 0) * .06);
            });
            case "s_batata" -> {
                t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0xc9995a, 0xdaae6e, 0xe8c285));
                for (int i = 0; i < 12; i++) t.set(t.r.nextInt(32), t.r.nextInt(32), rgb(0x9a6e3a));
            }
            // quase lisas: o que muda e o brilho, em Materials
            case "s_cera", "s_metal", "s_gema" -> t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0xf6f6f6, 0xffffff));
            // cachos de la: aneis bem juntos
            case "s_la" -> t.fill((x, y) -> {
                int row = y / 6, cx = (x + (row & 1) * 4) % 8;
                double d = Math.hypot(cx - 3.5, y % 6 - 2.5);
                return shade(rgb(0xffffff), d > 3.6 ? .78 : d > 2 ? 1 : d > 1 ? .86 : .97);
            });
            default -> throw new IllegalArgumentException(k);
        }
        return t.p;
    }
}
