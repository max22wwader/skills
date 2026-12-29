package br.vortex.client.map;

import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.Arrays;

/** Corte do subsolo em volta do jogador. So mostra o ar ligado ao lugar onde ele esta: nao revela salas fechadas. */
public final class CaveView {
    public static final int R = 48, SIDE = R * 2 + 1, UP = 14, TALL = UP * 2 + 1;
    private static final int N = SIDE / 16 + 2;
    public final int[] px = new int[SIDE * SIDE];
    public int cx, cz;
    private final boolean[] seen = new boolean[SIDE * SIDE * TALL];
    private final int[] queue = new int[SIDE * SIDE * TALL], best = new int[SIDE * SIDE];

    private static boolean open(Block b) { return !b.opaque && (!b.solid || b.shape != br.vortex.world.Shape.CUBE); }

    public void scan(World w, double x, double y, double z, int[] top) {
        cx = MathX.floor(x);
        cz = MathX.floor(z);
        int oy = MathX.floor(y) - UP;
        Arrays.fill(px, 0);
        Arrays.fill(seen, false);
        Arrays.fill(best, Integer.MAX_VALUE);
        br.vortex.world.Chunk[] near = new br.vortex.world.Chunk[N * N];
        int nx = (cx - R) >> 4, nz = (cz - R) >> 4;
        for (int i = 0; i < near.length; i++) near[i] = w.chunk(nx + i % N, nz + i / N);
        int head = 0, tail = 0, start = UP * SIDE * SIDE + R * SIDE + R;
        if (!open(w.block(cx, oy + UP, cz))) start += SIDE * SIDE;
        seen[start] = true;
        queue[tail++] = start;
        while (head < tail) {
            int i = queue[head++], a = i % SIDE, c = i / SIDE % SIDE, b = i / (SIDE * SIDE), bx = cx - R + a, by = oy + b, bz = cz - R + c, col = c * SIDE + a;
            for (int d = 0; d < 6; d++) {
                int na = a + (d == 0 ? -1 : d == 1 ? 1 : 0), nb = b + (d == 2 ? -1 : d == 3 ? 1 : 0), nc = c + (d == 4 ? -1 : d == 5 ? 1 : 0);
                if (na < 0 || nc < 0 || nb < 0 || na >= SIDE || nc >= SIDE || nb >= TALL) continue;
                int n = nb * SIDE * SIDE + nc * SIDE + na;
                if (seen[n]) continue;
                int wx = cx - R + na, wy = oy + nb, wz = cz - R + nc;
                var ch = near[((wz >> 4) - nz) * N + (wx >> 4) - nx];
                if (ch == null || wy < 0 || wy >= br.vortex.world.Chunk.H) continue;
                int id = ch.get(wx, wy, wz) & 1023;
                Block o = Blocks.of(id);
                if (open(o)) {
                    seen[n] = true;
                    queue[tail++] = n;
                    if (o.fluid() && Math.abs(nb - UP) <= best[nc * SIDE + na]) {
                        best[nc * SIDE + na] = Math.abs(nb - UP);
                        px[nc * SIDE + na] = 0xff000000 | WorldMap.scale(o == Blocks.AGUA ? 0x3f86b4 : 0xff7a22, 1);
                    }
                } else if (d == 2 && Math.abs(b - UP) < best[col]) {
                    // piso mais proximo da altura do jogador
                    best[col] = Math.abs(b - UP);
                    px[col] = 0xff000000 | WorldMap.scale(top[id], 1.15 - Math.abs(b - UP) * .05);
                } else if (d != 3 && d != 2 && px[nc * SIDE + na] == 0) px[nc * SIDE + na] = 0xff3a342e;
            }
        }
    }

    /** Cor da coluna do mundo, 0 fora do que foi alcancado. */
    public int at(int x, int z) {
        int a = x - cx + R, c = z - cz + R;
        return a < 0 || c < 0 || a >= SIDE || c >= SIDE ? 0 : px[c * SIDE + a];
    }
}
