package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.world.Block;
import java.util.SplittableRandom;

/** Arvores e grandes plantas. Todo sorteio e feito antes do recorte, para bater entre chunks vizinhos. */
final class Trees {
    private Trees() {}

    static void grow(Placer p, SplittableRandom r, String kind, int x, int y, int z) {
        switch (kind) {
            case "samauma" -> samauma(p, r, x, y, z);
            case "mata" -> broad(p, r, x, y, z, 8 + r.nextInt(6), 3 + r.nextInt(2), 3, TRONCO_SAMAUMA, FOLHA_MATA, r.nextInt(4) == 0 ? FR_CACAU : null);
            case "mangueira" -> broad(p, r, x, y, z, 5 + r.nextInt(2), 4, 3, TRONCO_BRASIL, FOLHA_MATA, FR_MANGA);
            case "laranjeira" -> broad(p, r, x, y, z, 4 + r.nextInt(2), 2, 2, TRONCO_BRASIL, FOLHA_MATA, FR_LARANJA);
            case "macieira" -> broad(p, r, x, y, z, 4 + r.nextInt(2), 3, 2, TRONCO_IPE, FOLHA_MATA, FR_MACA);
            case "pereira" -> broad(p, r, x, y, z, 5 + r.nextInt(2), 2, 3, TRONCO_IPE, FOLHA_CERRADO, FR_PERA);
            case "acai" -> palm(p, r, x, y, z, 8 + r.nextInt(5), 3, 0, FR_ACAI);
            case "buriti" -> palm(p, r, x, y, z, 9 + r.nextInt(5), 4, 0, r.nextInt(3) == 0 ? FR_ACAI : null);
            case "coqueiro" -> palm(p, r, x, y, z, 7 + r.nextInt(4), 4, 1 + r.nextInt(2), FR_COCO);
            case "bananeira" -> palm(p, r, x, y, z, 3 + r.nextInt(2), 3, 0, FR_BANANA);
            case "ipe" -> ipe(p, r, x, y, z);
            case "cerrado" -> twisted(p, r, x, y, z, false);
            case "cajueiro" -> twisted(p, r, x, y, z, true);
            case "juazeiro" -> broad(p, r, x, y, z, 4 + r.nextInt(2), 3, 2, TRONCO_IPE, FOLHA_CERRADO, null);
            case "mandacaru" -> cactus(p, r, x, y, z);
            case "mangue" -> mangrove(p, r, x, y, z);
            case "araucaria" -> araucaria(p, r, x, y, z);
            case "pau_brasil" -> broad(p, r, x, y, z, 7 + r.nextInt(3), 3, 2, TRONCO_BRASIL, FOLHA_MATA, null);
            case "carvoeira" -> charred(p, r, x, y, z);
            default -> throw new IllegalArgumentException(kind);
        }
    }

    private static void blob(Placer p, SplittableRandom r, double cx, double cy, double cz, double rx, double ry, Block leaf) {
        long s = r.nextLong();
        int low = (int) s, high = (int) (s >>> 32);
        int ix = (int) Math.ceil(rx), iy = (int) Math.ceil(ry), bx = (int) Math.round(cx), by = (int) Math.round(cy), bz = (int) Math.round(cz);
        for (int dy = -iy; dy <= iy; dy++)
            for (int dz = -ix; dz <= ix; dz++)
                for (int dx = -ix; dx <= ix; dx++) {
                    double d = (dx * dx + dz * dz) / (rx * rx) + dy * dy / (ry * ry);
                    if (d > 1.12) continue;
                    // tres bits de s, sem conta de 64 bits
                    int k = dx * 7 + dy * 13 + dz * 29 & 31;
                    double j = ((k == 0 ? low : low >>> k | high << 32 - k) & 7) / 7.0 * .35;
                    if (d + j <= 1.12) p.soft(bx + dx, by + dy, bz + dz, leaf);
                }
    }

    private static void hang(Placer p, SplittableRandom r, int x, int y, int z, int rad, int span, Block fruit, int n) {
        for (int i = 0; i < n; i++) {
            int fx = x + r.nextInt(rad * 2 + 1) - rad, fz = z + r.nextInt(rad * 2 + 1) - rad;
            for (int fy = y - span; fy <= y + span; fy++)
                if (p.get(fx, fy, fz) == 0 && of(p.get(fx, fy + 1, fz)).key.startsWith("folha")) {
                    p.fruit(fx, fy, fz, fruit);
                    break;
                }
        }
    }

    private static void trunk(Placer p, int x, int y, int z, int h, Block log) {
        for (int i = 0; i < h; i++) p.set(x, y + i, z, log);
    }

    private static void broad(Placer p, SplittableRandom r, int x, int y, int z, int h, int rad, int ry, Block log, Block leaf, Block fruit) {
        blob(p, r, x, y + h, z, rad + .4, ry + .2, leaf);
        int side = r.nextInt(4), bx = new int[]{2, -2, 0, 0}[side], bz = new int[]{0, 0, 2, -2}[side];
        blob(p, r, x + bx, y + h - 2, z + bz, rad - .7, ry - .6, leaf);
        trunk(p, x, y, z, h, log);
        p.set(x + bx / 2, y + h - 3, z + bz / 2, log);
        if (fruit != null) hang(p, r, x, y + h - ry - 1, z, rad, 3, fruit, fruit == FR_CACAU || fruit == FR_MANGA ? 5 : 9);
    }

    private static void samauma(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 18 + r.nextInt(8);
        blob(p, r, x, y + h, z, 6.5, 2.6, FOLHA_MATA);
        blob(p, r, x + 3, y + h - 3, z - 2, 4, 1.8, FOLHA_MATA);
        blob(p, r, x - 3, y + h - 2, z + 3, 4, 1.8, FOLHA_MATA);
        for (int i = -3; i < h; i++) for (int a = 0; a < 2; a++) for (int b = 0; b < 2; b++) p.set(x + a, y + i, z + b, TRONCO_SAMAUMA);
        // sapopemas: raizes em lamina
        for (int d = 1; d <= 3; d++)
            for (int i = -3; i < 5 - d; i++) {
                p.set(x + 1 + d, y + i, z, TRONCO_SAMAUMA);
                p.set(x - d, y + i, z + 1, TRONCO_SAMAUMA);
                p.set(x, y + i, z + 1 + d, TRONCO_SAMAUMA);
                p.set(x + 1, y + i, z - d, TRONCO_SAMAUMA);
            }
    }

    private static void palm(Placer p, SplittableRandom r, int x, int y, int z, int h, int len, int lean, Block fruit) {
        int dir = r.nextInt(4), lx = new int[]{1, -1, 0, 0}[dir], lz = new int[]{0, 0, 1, -1}[dir];
        int tx = x, tz = z;
        for (int i = 0; i < h; i++) {
            int o = lean * i * i / (h * h);
            tx = x + lx * o;
            tz = z + lz * o;
            p.set(tx, y + i, tz, TRONCO_PALMA);
        }
        int ty = y + h;
        p.soft(tx, ty, tz, FOLHA_PALMA);
        for (int a = 0; a < 8; a++) {
            int dx = new int[]{1, 1, 0, -1, -1, -1, 0, 1}[a], dz = new int[]{0, 1, 1, 1, 0, -1, -1, -1}[a];
            int n = (a & 1) == 0 ? len : len - 1;
            for (int i = 1; i <= n; i++) p.soft(tx + dx * i, ty + (i == 1 ? 1 : i <= 2 ? 1 : i == 3 ? 0 : -1) - (a & 1), tz + dz * i, FOLHA_PALMA);
        }
        if (fruit != null) for (int a = 0; a < 4; a++) {
            boolean on = r.nextInt(3) > 0;
            if (on) p.fruit(tx + new int[]{1, -1, 0, 0}[a], ty - 1, tz + new int[]{0, 0, 1, -1}[a], fruit);
        }
    }

    private static void ipe(Placer p, SplittableRandom r, int x, int y, int z) {
        Block leaf = new Block[]{FOLHA_IPE_AMARELO, FOLHA_IPE_AMARELO, FOLHA_IPE_ROXO, FOLHA_IPE_ROSA}[r.nextInt(4)];
        int h = 5 + r.nextInt(3);
        trunk(p, x, y, z, h, TRONCO_IPE);
        for (int i = 0; i < 3; i++) {
            double a = r.nextDouble() * 6.28;
            int bx = x + (int) Math.round(Math.cos(a) * 2), bz = z + (int) Math.round(Math.sin(a) * 2), by = y + h + r.nextInt(2);
            p.set((x + bx) / 2, by - 1, (z + bz) / 2, TRONCO_IPE);
            blob(p, r, bx, by + 1, bz, 2.6, 1.9, leaf);
        }
        blob(p, r, x, y + h + 1, z, 3.2, 2.4, leaf);
    }

    private static void twisted(Placer p, SplittableRandom r, int x, int y, int z, boolean bears) {
        int h = 4 + r.nextInt(3), tx = x, tz = z;
        for (int i = 0; i < h; i++) {
            p.set(tx, y + i, tz, TRONCO_IPE);
            if (i > 0 && r.nextInt(2) == 0) {
                if (r.nextBoolean()) tx += r.nextBoolean() ? 1 : -1;
                else tz += r.nextBoolean() ? 1 : -1;
                p.set(tx, y + i, tz, TRONCO_IPE);
            }
        }
        blob(p, r, tx, y + h, tz, 2.8, 1.5, FOLHA_CERRADO);
        if (r.nextInt(3) == 0 || bears) hang(p, r, tx, y + h - 2, tz, 2, 2, FR_CAJU, 4);
    }

    private static void cactus(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 4 + r.nextInt(3);
        trunk(p, x, y, z, h, CACTO);
        for (int a = 0; a < 4; a++) {
            if (r.nextInt(2) == 0) continue;
            int dx = new int[]{1, -1, 0, 0}[a], dz = new int[]{0, 0, 1, -1}[a], s = 1 + r.nextInt(2), l = 2 + r.nextInt(2);
            for (int i = 0; i < l; i++) p.set(x + dx, y + s + i, z + dz, CACTO);
        }
    }

    private static void mangrove(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 6 + r.nextInt(3);
        for (int i = 2; i < h; i++) p.set(x, y + i, z, TRONCO_MANGUE);
        for (int a = 0; a < 4; a++) {
            int dx = new int[]{1, -1, 0, 0}[a], dz = new int[]{0, 0, 1, -1}[a];
            p.set(x + dx, y + 2, z + dz, TRONCO_MANGUE);
            p.set(x + dx, y + 1, z + dz, TRONCO_MANGUE);
            for (int i = 0; i > -5; i--) p.soft(x + dx * 2, y + i, z + dz * 2, TRONCO_MANGUE);
            p.set(x + dx * 2, y + 1, z + dz * 2, TRONCO_MANGUE);
        }
        blob(p, r, x, y + h, z, 3.4, 1.9, FOLHA_MANGUE);
    }

    private static void araucaria(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 13 + r.nextInt(5);
        trunk(p, x, y, z, h, TRONCO_ARAUCARIA);
        for (int l = 0; l < 3; l++) {
            int ly = y + h - 1 - l * 2, len = 3 + l;
            for (int a = 0; a < 8; a++) {
                int dx = new int[]{1, 1, 0, -1, -1, -1, 0, 1}[a], dz = new int[]{0, 1, 1, 1, 0, -1, -1, -1}[a], n = (a & 1) == 0 ? len : len - 1;
                for (int i = 1; i <= n; i++) {
                    int up = i == n ? 1 : 0;
                    p.soft(x + dx * i, ly + up, z + dz * i, FOLHA_ARAUCARIA);
                    if (i == n) {
                        p.soft(x + dx * i + dz, ly + 1, z + dz * i - dx, FOLHA_ARAUCARIA);
                        p.soft(x + dx * i - dz, ly + 1, z + dz * i + dx, FOLHA_ARAUCARIA);
                        p.soft(x + dx * i, ly + 2, z + dz * i, FOLHA_ARAUCARIA);
                    }
                }
            }
        }
        p.soft(x, y + h, z, FOLHA_ARAUCARIA);
        p.soft(x, y + h + 1, z, FOLHA_ARAUCARIA);
    }

    private static void charred(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 5 + r.nextInt(6);
        trunk(p, x, y, z, h, TRONCO_CARVAO);
        for (int b = 0; b < 3; b++) {
            double a = r.nextDouble() * 6.28;
            int len = 2 + r.nextInt(3), by = y + h - 1 - r.nextInt(3), lx = x, ly = by, lz = z;
            for (int i = 1; i <= len; i++) {
                lx = x + (int) Math.round(Math.cos(a) * i);
                lz = z + (int) Math.round(Math.sin(a) * i);
                ly = by + i / 2;
                p.set(lx, ly, lz, TRONCO_CARVAO);
            }
            if (r.nextInt(3) > 0) blob(p, r, lx, ly + 1, lz, 1.8, 1.1, FOLHA_BRASA);
        }
    }
}
