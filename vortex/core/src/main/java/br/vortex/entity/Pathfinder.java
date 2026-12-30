package br.vortex.entity;

import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.PriorityQueue;

/** A* curto para criaturas de chao: anda, sobe 1 bloco e desce ate 3. */
public final class Pathfinder {
    private Pathfinder() {}

    private record Node(long key, double f) {}

    private static long key(int x, int y, int z) {
        return (long) (x & 0x3ffffff) << 34 | (long) (z & 0x3ffffff) << 8 | y & 0xff;
    }

    public static boolean walkable(World w, int x, int y, int z, int tall) {
        Block f = w.block(x, y - 1, z);
        if (!f.solid || f.contact > 0 || f == Blocks.CERCA) return false;
        for (int i = 0; i < tall; i++) {
            Block b = w.block(x, y + i, z);
            if (b.solid && b != Blocks.PORTA || b == Blocks.LAVA || b.contact > 0) return false;
        }
        return true;
    }

    /** Lista de celulas {x,y,z} ate perto do destino, ou null. */
    public static Deque<int[]> find(World w, Entity e, double tx, double ty, double tz, int budget) {
        int sx = MathX.floor(e.x), sy = MathX.floor(e.y + .2), sz = MathX.floor(e.z), gx = MathX.floor(tx), gy = MathX.floor(ty + .2), gz = MathX.floor(tz);
        int tall = (int) Math.ceil(e.h);
        Map<Long, Double> cost = new HashMap<>();
        Map<Long, int[]> pos = new HashMap<>();
        Map<Long, Long> from = new HashMap<>();
        PriorityQueue<Node> open = new PriorityQueue<>((a, b) -> Double.compare(a.f, b.f));
        long s = key(sx, sy, sz);
        cost.put(s, 0.0);
        pos.put(s, new int[]{sx, sy, sz});
        open.add(new Node(s, 0));
        long best = s;
        double bh = 1e9;
        while (!open.isEmpty() && budget-- > 0) {
            Node n = open.poll();
            int[] p = pos.get(n.key);
            double g = cost.get(n.key), h = Math.abs(p[0] - gx) + Math.abs(p[2] - gz) + Math.abs(p[1] - gy) * .5;
            if (h < bh) {
                bh = h;
                best = n.key;
            }
            if (h <= 1) break;
            for (int d = 0; d < 4; d++) {
                int nx = p[0] + (d == 0 ? 1 : d == 1 ? -1 : 0), nz = p[2] + (d == 2 ? 1 : d == 3 ? -1 : 0);
                for (int dy = 1; dy >= -3; dy--) {
                    int ny = p[1] + dy;
                    if (ny < 1 || !walkable(w, nx, ny, nz, tall)) continue;
                    if (dy == 1 && w.block(p[0], p[1] + tall, p[2]).solid) break;
                    long k = key(nx, ny, nz);
                    double c = g + 1 + (dy != 0 ? .4 : 0);
                    if (c < cost.getOrDefault(k, 1e9)) {
                        cost.put(k, c);
                        pos.put(k, new int[]{nx, ny, nz});
                        from.put(k, n.key);
                        open.add(new Node(k, c + Math.abs(nx - gx) + Math.abs(nz - gz) + Math.abs(ny - gy) * .5));
                    }
                    break;
                }
            }
        }
        if (best == s) return null;
        Deque<int[]> path = new ArrayDeque<>();
        for (Long k = best; k != null && k != s; k = from.get(k)) path.addFirst(pos.get(k));
        return path;
    }
}
