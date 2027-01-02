package br.vortex.client.render;

import br.vortex.world.Block;
import br.vortex.world.Blocks;

/**
 * Blocos cujo desenho continua no vizinho. Vidro perde a moldura entre placas iguais, a estante emenda as prateleiras
 * e o arenito usa uma pintura de 4x4 blocos, sem repeticao visivel.
 */
final class Joins {
    private Joins() {}

    /** Lados iguais, do ponto de vista de quem olha a face. */
    static final int L = 1, R = 2, T = 4, B = 8, TL = 16, TR = 32, BL = 64, BR = 128;
    /** 256 combinacoes de vizinhos caem em 47 desenhos: a quina so importa quando os dois lados dela estao ligados. */
    static final int[] TILE = new int[256], MASKS = new int[47];
    static final int SHELVES = 4, MOSAIC = 4;

    static {
        java.util.Arrays.fill(TILE, -1);
        int n = 0;
        for (int m = 0; m < 256; m++) {
            int k = reduce(m);
            if (TILE[k] < 0) {
                MASKS[n] = k;
                TILE[k] = n++;
            }
            TILE[m] = TILE[k];
        }
    }

    static int reduce(int m) {
        if ((m & (T | L)) != (T | L)) m &= ~TL;
        if ((m & (T | R)) != (T | R)) m &= ~TR;
        if ((m & (B | L)) != (B | L)) m &= ~BL;
        if ((m & (B | R)) != (B | R)) m &= ~BR;
        return m;
    }

    enum Mode { NENHUM, MOLDURA, ESTANTE, MOSAICO }

    static Mode mode(Block b) { return b == Blocks.VIDRO ? Mode.MOLDURA : b == Blocks.ESTANTE ? Mode.ESTANTE : b == Blocks.ARENITO ? Mode.MOSAICO : Mode.NENHUM; }

    static int count(Mode m) {
        return switch (m) {
            case MOLDURA -> MASKS.length;
            case ESTANTE -> 4 * SHELVES;
            case MOSAICO -> MOSAIC * MOSAIC;
            default -> 0;
        };
    }

    static int[] paint(Mode m, int i) {
        return switch (m) {
            case MOLDURA -> glass(MASKS[i]);
            case ESTANTE -> shelf(i & 3, i >> 2);
            default -> sandstone(i % MOSAIC, i / MOSAIC);
        };
    }

    /** Moldura so onde o vidro acaba; na quina de dentro sobra o cantoneiro. */
    static int[] glass(int m) {
        Px t = new Px("vidro");
        for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) {
            boolean l = x < 2, r = x > 29, u = y < 2, d = y > 29;
            boolean e = l && (m & L) == 0 || r && (m & R) == 0 || u && (m & T) == 0 || d && (m & B) == 0
                    || l && u && (m & TL) == 0 || r && u && (m & TR) == 0 || l && d && (m & BL) == 0 || r && d && (m & BR) == 0;
            if (e) t.put(x, y, Px.rgb(x == 0 && (m & L) == 0 || y == 0 && (m & T) == 0 ? 0xe6f5f2 : 0xa9cfcb));
        }
        // um so reflexo por vidraca, no alto a esquerda
        if ((m & (L | T)) == 0) t.line(8, 14, 14, 8, 1, 0xd9f2ee).line(8, 19, 19, 8, 1, 0xd9f2ee);
        return t.p;
    }

    /** Duas prateleiras de livros, folhetos pendurados e potes de barro. m: ligada a esquerda (1) e a direita (2). */
    static int[] shelf(int m, int kind) {
        Px t = new Px("estante" + kind);
        int[] wood = {0x4a2d1b, 0x6b4427, 0x7d5233, 0x8f6240};
        int[] spine = {0xa83a2c, 0x2f6b54, 0xd49a34, 0x2d5f8a, 0x7a3f7a, 0xc9b48a, 0x8c4a26, 0x3d7a78, 0xb86a8a};
        t.fill((x, y) -> Px.shade(Px.rgb(0x2a1a11), .8 + t.noise(x, y, 8, 8, 1) * .4));
        for (int s = 0; s < 2; s++) {
            int top = 3 + s * 15, floor = top + 11;
            if (kind == 1 && s == 0) {
                // barbante com folhetos de cordel
                for (int x = 0; x < 32; x++) t.put(x, top + 1, Px.rgb(0xcbb58a));
                for (int k = 0; k < 4; k++) {
                    int x = 2 + k * 8, c = spine[t.r.nextInt(spine.length)];
                    t.rect(x, top + 1, x + 4, top + 8, 0xeadfc2).rect(x + 1, top + 3, x + 3, top + 5, c).rect(x + 1, top + 7, x + 3, top + 7, 0x5a4a3a).rect(x + 2, top, x + 2, top + 1, 0x8a5d38);
                }
            } else for (int x = 0; x < 32; ) {
                int w = 2 + t.r.nextInt(3);
                if (x + w > 32 || 32 - x - w == 1) w = 32 - x;
                if (kind == 2 && t.r.nextInt(4) == 0 && w > 2 && x < 26) {
                    // pote de barro
                    t.rect(x, floor - 5, x + 4, floor - 1, 0xb5603a).rect(x + 1, floor - 7, x + 3, floor - 6, 0x8f4426).rect(x, floor - 3, x + 4, floor - 3, 0xe8d2a4);
                    x += 6;
                    continue;
                }
                int c = spine[t.r.nextInt(spine.length)], h = 6 + t.r.nextInt(5);
                for (int k = 0; k < w; k++) for (int y = floor - h; y < floor; y++) t.put(x + k, y, Px.shade(Px.rgb(c), k == 0 ? 1.15 : k == w - 1 ? .7 : .95));
                if (w > 2) for (int k = 0; k < w - 1; k++) t.put(x + k, floor - h + 2, Px.rgb(0xe8cf8a));
                x += w;
            }
        }
        // tampo, meio e base: a madeira segue de um bloco ao outro
        for (int y : new int[]{0, 1, 2, 14, 15, 16, 17, 29, 30, 31}) for (int x = 0; x < 32; x++) {
            boolean lit = y == 0 || y == 15 || y == 30, dark = y == 2 || y == 17 || y == 14 || y == 29;
            t.put(x, y, y == 14 || y == 29 ? Px.shade(t.get(x, y), .75) : Px.shade(Px.ramp(t.noise(x, y, 4, 16, 5), wood), lit ? 1.15 : dark ? .72 : 1));
        }
        for (int y = 0; y < 32; y++) for (int k = 0; k < 3; k++) {
            int c = Px.shade(Px.ramp(t.noise(k, y, 8, 4, 6), wood), k == 0 ? 1.1 : k == 2 ? .7 : 1);
            if ((m & 1) == 0) t.put(k, y, c);
            if ((m & 2) == 0) t.put(31 - k, y, c);
        }
        return t.p;
    }

    /** Pedaco (i,j) de uma parede de 128x128 pontos com camadas de areia que ondulam. */
    static int[] sandstone(int i, int j) {
        Px t = new Px("arenito");
        return t.fill((a, b) -> {
            double x = a + i * 32, y = b + j * 32, wave = t.noise(x / 4, y / 4, 8, 8, 1) * 9;
            double n = t.noise(x / 4, (y + wave) / 4, 4, 36, 0) * .62 + t.noise(x / 4, (y + wave) / 4, 2, 9, 2) * .22 + t.noise(x / 4, y / 4, 64, 64, 3) * .16;
            int c = Px.steps(n * 1.25 - .12, 0x99542f, 0xa65f3c, 0xb56d46, 0xc27b51, 0xd08c60, 0xdc9c70);
            // graos soltos
            return t.noise(x / 4, y / 4, 64, 64, 9) > .93 ? Px.shade(c, .82) : c;
        }).p;
    }
}
