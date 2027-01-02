package br.vortex.client.render;

import br.vortex.world.Chunk;

/**
 * Quais secoes a camera ou o sol podem alcancar por espaco aberto. Uma reta nunca volta atras em nenhum eixo, entao
 * cada secao so depende das tres mais proximas da origem: uma passada, de dentro para fora. Mesma conta de visao.js.
 */
final class Sight {
    /** Pares de lados abertos das 16 secoes da coluna (ver Hollow); null se ela ainda nao foi montada: conta como aberta. */
    interface Column { short[] at(int cx, int cz); }

    interface Mark { void see(int cx, int s, int cz); }

    private static final int H = Chunk.SECTIONS, EAST = 0, UP = 2, SOUTH = 4;
    /** [lado de entrada << 15 | pares] = lados por onde se sai. */
    private static final byte[] EXIT = new byte[6 << 15];
    private byte[] out = new byte[0];

    static {
        for (int v = 0; v <= Hollow.ALL; v++) for (int p = 1; p < 6; p++) for (int q = 0; q < p; q++) if ((v & Hollow.pair(p, q)) != 0) {
            EXIT[p << 15 | v] |= (byte) (1 << q);
            EXIT[q << 15 | v] |= (byte) (1 << p);
        }
    }

    private static byte exits(int pairs, int in) {
        int o = 0;
        for (int f = 0; f < 6; f++) if ((in >> f & 1) != 0) o |= EXIT[f << 15 | pairs];
        return (byte) o;
    }

    private static int pairs(short[] h, int s) { return h == null ? Hollow.ALL : h[s]; }

    /** Da camera na secao (cx, cs, cz), ate r colunas. */
    void eye(int cx, int cs, int cz, int r, Column col, Mark mark) {
        int w = 2 * r + 1, n = w * w * H;
        if (out.length < n) out = new byte[n];
        java.util.Arrays.fill(out, 0, n, (byte) 0);
        for (int ax = 0; ax <= r; ax++) for (int sx = 1; sx >= (ax == 0 ? 1 : -1); sx -= 2)
            for (int az = 0; az <= r; az++) for (int sz = 1; sz >= (az == 0 ? 1 : -1); sz -= 2) {
                int dx = ax * sx, dz = az * sz, at = ((dx + r) * w + dz + r) * H, px = at - sx * w * H, pz = at - sz * H;
                int fx = sx > 0 ? EAST : EAST + 1, fz = sz > 0 ? SOUTH : SOUTH + 1;
                short[] h = col.at(cx + dx, cz + dz);
                for (int ay = 0; ay < H; ay++) for (int sy = 1; sy >= (ay == 0 ? 1 : -1); sy -= 2) {
                    int s = cs + ay * sy, e = 0;
                    if (s < 0 || s >= H) continue;
                    // entra pelo lado oposto ao que a vizinha usou para sair
                    if (ax > 0 && (out[px + s] >> fx & 1) != 0) e |= 1 << (fx ^ 1);
                    if (az > 0 && (out[pz + s] >> fz & 1) != 0) e |= 1 << (fz ^ 1);
                    int fy = sy > 0 ? UP : UP + 1;
                    if (ay > 0 && (out[at + s - sy] >> fy & 1) != 0) e |= 1 << (fy ^ 1);
                    boolean start = ax + ay + az == 0;
                    if (!start && e == 0) continue;
                    out[at + s] = start ? 63 : exits(pairs(h, s), e);
                    mark.see(cx + dx, s, cz + dz);
                }
            }
    }

    /** Da luz, que chega de fora na direcao (lx, ly, lz): quem ela nunca atinge nao faz sombra em nada visivel. */
    void light(int cx, int cz, int r, double lx, double ly, double lz, Column col, Mark mark) {
        int w = 2 * r + 1, n = w * w * H, sx = lx < 0 ? -1 : 1, sy = ly < 0 ? -1 : 1, sz = lz < 0 ? -1 : 1;
        int fx = sx > 0 ? EAST : EAST + 1, fy = sy > 0 ? UP : UP + 1, fz = sz > 0 ? SOUTH : SOUTH + 1;
        if (out.length < n) out = new byte[n];
        for (int i = 0; i < w; i++) for (int j = 0; j < w; j++) {
            int x = sx > 0 ? i : w - 1 - i, z = sz > 0 ? j : w - 1 - j, at = (x * w + z) * H, px = at - sx * w * H, pz = at - sz * H;
            short[] h = col.at(cx + x - r, cz + z - r);
            for (int k = 0; k < H; k++) {
                int s = sy > 0 ? k : H - 1 - k, e = 0;
                if (i == 0 || (out[px + s] >> fx & 1) != 0) e |= 1 << (fx ^ 1);
                if (j == 0 || (out[pz + s] >> fz & 1) != 0) e |= 1 << (fz ^ 1);
                if (k == 0 || (out[at + s - sy] >> fy & 1) != 0) e |= 1 << (fy ^ 1);
                out[at + s] = e == 0 ? 0 : exits(pairs(h, s), e);
                if (e != 0) mark.see(cx + x - r, s, cz + z - r);
            }
        }
    }
}
