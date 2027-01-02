package br.vortex.entity;

import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.PriorityQueue;

/** A* curto para criaturas de chao: anda, sobe 1 bloco e desce ate 3. */
public final class Pathfinder {
    private Pathfinder() {}

    private record Node(int at, double f) {}

    /** Celulas ja vistas: chave, posicao, custo e de onde se veio, por numero de chegada. Sem caixas. */
    private static final class Cells {
        long[] key = new long[128];
        int[] x = new int[128], y = new int[128], z = new int[128], from = new int[128], slot = new int[512];
        double[] cost = new double[128];
        int n;

        /** Numero da celula, criada com custo infinito se for nova. */
        int of(int cx, int cy, int cz) {
            long k = key(cx, cy, cz);
            int h = (int) (k ^ k >>> 21 ^ k >>> 40) * 0x9E3779B1 >>> 8 & slot.length - 1;
            for (; slot[h] != 0; h = h + 1 & slot.length - 1) if (key[slot[h] - 1] == k) return slot[h] - 1;
            if (n == key.length) {
                grow();
                return of(cx, cy, cz);
            }
            slot[h] = n + 1;
            key[n] = k;
            x[n] = cx;
            y[n] = cy;
            z[n] = cz;
            cost[n] = 1e9;
            from[n] = -1;
            return n++;
        }

        private void grow() {
            int m = n * 2;
            key = Arrays.copyOf(key, m);
            x = Arrays.copyOf(x, m);
            y = Arrays.copyOf(y, m);
            z = Arrays.copyOf(z, m);
            from = Arrays.copyOf(from, m);
            cost = Arrays.copyOf(cost, m);
            slot = new int[m * 4];
            for (int i = 0; i < n; i++) {
                long k = key[i];
                int h = (int) (k ^ k >>> 21 ^ k >>> 40) * 0x9E3779B1 >>> 8 & slot.length - 1;
                while (slot[h] != 0) h = h + 1 & slot.length - 1;
                slot[h] = i + 1;
            }
        }
    }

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

    private static boolean clear(World w, int x, int from, int to, int z, int wide) {
        for (int i = 0; i < wide * wide; i++)
            for (int y = from; y < to; y++) {
                Block b = w.block(x - i % wide, y, z - i / wide);
                if (b.solid && b != Blocks.PORTA) return false;
            }
        return true;
    }

    /** Quem passa de um bloco de largura ocupa quatro colunas, com o centro na quina delas: todas livres, e chao em alguma. */
    private static boolean fits(World w, int x, int y, int z, int tall, int wide) {
        if (wide == 1) return walkable(w, x, y, z, tall);
        boolean floor = false;
        for (int i = 0; i < 4; i++) {
            int cx = x - i % 2, cz = z - i / 2;
            Block f = w.block(cx, y - 1, cz);
            if (f.contact > 0 || f == Blocks.LAVA || f == Blocks.CERCA) return false;
            floor |= f.solid;
            for (int k = 0; k < tall; k++) {
                Block b = w.block(cx, y + k, cz);
                if (b.solid || b == Blocks.LAVA || b.contact > 0) return false;
            }
        }
        return floor;
    }

    /** Distancia do canto da celula ao centro do corpo que a percorre. */
    static double middle(Entity e) { return e.w > 1 ? 0 : .5; }

    /** Lista de celulas {x,y,z} ate perto do destino, ou null. */
    public static Deque<int[]> find(World w, Entity e, double tx, double ty, double tz, int budget) {
        int wide = e.w > 1 ? 2 : 1;
        double in = .5 - middle(e);
        int sx = MathX.floor(e.x + in), sy = MathX.floor(e.y + .2), sz = MathX.floor(e.z + in), gx = MathX.floor(tx + in), gy = MathX.floor(ty + .2), gz = MathX.floor(tz + in);
        // no meio do pulo, parte do chao debaixo dele: contada do alto, a volta comecaria num degrau que ele nao alcanca
        if (!e.onGround && !e.inWater) for (int i = 0; i < 2 && clear(w, sx, sy - 1, sy, sz, wide); i++) sy--;
        int tall = (int) Math.ceil(e.h);
        Cells c = new Cells();
        PriorityQueue<Node> open = new PriorityQueue<>((a, b) -> Double.compare(a.f, b.f));
        int s = c.of(sx, sy, sz), best = s;
        c.cost[s] = 0;
        open.add(new Node(s, 0));
        double bh = 1e9;
        while (!open.isEmpty() && budget-- > 0) {
            Node n = open.poll();
            int px = c.x[n.at], py = c.y[n.at], pz = c.z[n.at];
            double g = c.cost[n.at], h = Math.abs(px - gx) + Math.abs(pz - gz) + Math.abs(py - gy) * .5;
            if (h < bh) {
                bh = h;
                best = n.at;
            }
            if (h <= 1) break;
            for (int d = 0; d < 4; d++) {
                int nx = px + (d == 0 ? 1 : d == 1 ? -1 : 0), nz = pz + (d == 2 ? 1 : d == 3 ? -1 : 0);
                for (int dy = 1; dy >= -3; dy--) {
                    int ny = py + dy;
                    if (ny < 1 || !fits(w, nx, ny, nz, tall, wide)) continue;
                    if (dy == 1 && !clear(w, px, py + tall, py + tall + 1, pz, wide)) break;
                    // desce so por onde caiba na altura de onde sai: copa baixa sobre o degrau barra a cabeca
                    if (dy < 0 && !clear(w, nx, ny + tall, py + tall, nz, wide)) break;
                    int k = c.of(nx, ny, nz);
                    double t = g + 1 + (dy != 0 ? .4 : 0);
                    if (t < c.cost[k]) {
                        c.cost[k] = t;
                        c.from[k] = n.at;
                        open.add(new Node(k, t + Math.abs(nx - gx) + Math.abs(nz - gz) + Math.abs(ny - gy) * .5));
                    }
                    break;
                }
            }
        }
        if (best == s) return null;
        Deque<int[]> path = new ArrayDeque<>();
        for (int k = best; k >= 0 && k != s; k = c.from[k]) path.addFirst(new int[]{c.x[k], c.y[k], c.z[k]});
        return path;
    }
}
