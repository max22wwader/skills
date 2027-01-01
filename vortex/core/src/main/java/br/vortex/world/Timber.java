package br.vortex.world;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * O que cai quando um tronco e cortado: os toros ligados dali para cima e as folhas da copa deles.
 * Servidor e cliente fazem a mesma conta sobre o mesmo mundo, entao basta avisar o corte.
 */
public final class Timber {
    public static final int MAX = 70, HOLD = 4;
    /** {x, y, z, estado}. Os toros vem do corte para fora. */
    public final List<int[]> logs = new ArrayList<>(), leaves = new ArrayList<>();

    /** O proprio corte (x, y, z) ja pode ter virado ar: conta como ponto de partida, nao como toro. */
    public static Timber of(BlockView v, int x, int y, int z, Block log) {
        Timber t = new Timber();
        Deque<int[]> q = new ArrayDeque<>();
        Set<Long> cut = new HashSet<>();
        cut.add(at(x, y, z));
        q.add(new int[]{x, y, z});
        while (!q.isEmpty() && t.logs.size() < MAX) {
            int[] c = q.poll();
            for (int dy = 0; dy <= 1; dy++) for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) {
                int nx = c[0] + dx, ny = c[1] + dy, nz = c[2] + dz;
                if (t.logs.size() >= MAX || Math.abs(nx - x) > 7 || Math.abs(nz - z) > 7 || cut.contains(at(nx, ny, nz)) || v.block(nx, ny, nz) != log) continue;
                int[] n = {nx, ny, nz, v.get(nx, ny, nz)};
                cut.add(at(nx, ny, nz));
                t.logs.add(n);
                q.add(n);
            }
        }
        t.crown(v, cut, x, y, z);
        return t;
    }

    private void crown(BlockView v, Set<Long> cut, int x, int y, int z) {
        int x0 = x, x1 = x, y0 = y, y1 = y, z0 = z, z1 = z;
        for (int[] l : logs) {
            x0 = Math.min(x0, l[0]);
            x1 = Math.max(x1, l[0]);
            y1 = Math.max(y1, l[1]);
            z0 = Math.min(z0, l[2]);
            z1 = Math.max(z1, l[2]);
        }
        List<int[]> near = new ArrayList<>(), other = new ArrayList<>();
        for (int by = Math.max(0, y0 - 2 * HOLD); by <= Math.min(Chunk.H - 1, y1 + 2 * HOLD); by++)
            for (int bz = z0 - 2 * HOLD; bz <= z1 + 2 * HOLD; bz++) for (int bx = x0 - 2 * HOLD; bx <= x1 + 2 * HOLD; bx++) {
                int s = v.get(bx, by, bz);
                if (s == 0) continue;
                String k = Blocks.of(s).key;
                if (k.startsWith("tronco")) {
                    if (!cut.contains(at(bx, by, bz))) other.add(new int[]{bx, by, bz});
                } else if (k.startsWith("folha") && !Blocks.placed(s)) near.add(new int[]{bx, by, bz, s});
            }
        for (int[] f : near) {
            int mine = far(f, logs);
            // em mata fechada as copas se misturam: cada folha acompanha o tronco mais perto
            if (mine < Integer.MAX_VALUE && mine < far(f, other)) leaves.add(f);
        }
    }

    /** Distancia ao quadrado do toro mais perto que ainda segura a folha. */
    private static int far(int[] f, List<int[]> l) {
        int best = Integer.MAX_VALUE;
        for (int[] c : l) {
            int a = Math.abs(c[0] - f[0]), b = Math.abs(c[1] - f[1]), d = Math.abs(c[2] - f[2]);
            if (a <= HOLD && b <= HOLD && d <= HOLD) best = Math.min(best, a * a + b * b + d * d);
        }
        return best;
    }

    public static long at(int x, int y, int z) { return ((long) x & 0x3ffffff) << 38 | ((long) z & 0x3ffffff) << 12 | y & 0xfff; }

    /** Direcao da queda (graus, como a de quem olha) e madeira, num inteiro so. */
    public static int pack(float yaw, Block log) { return Math.floorMod(Math.round(yaw), 360) | log.id << 9; }
    public static int yaw(int arg) { return arg & 511; }
    public static Block log(int arg) { return Blocks.of(arg >> 9 & 1023); }
}
