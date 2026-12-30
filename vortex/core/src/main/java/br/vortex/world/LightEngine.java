package br.vortex.world;

/**
 * Luz por inundacao em quatro canais independentes (vermelho, verde, azul e ceu).
 * Como a luz so aumenta na propagacao, o resultado nao depende da ordem de carga dos chunks.
 */
final class LightEngine {
    private static final int[] DX = {1, -1, 0, 0, 0, 0}, DY = {0, 0, 1, -1, 0, 0}, DZ = {0, 0, 0, 0, 1, -1};
    private static final int DOWN = 3, SKY = 3;

    private static final class Queue {
        long[] a = new long[4096];
        int head, tail;

        void push(int x, int y, int z, int v) {
            if (tail == a.length) {
                if (head > a.length / 2) {
                    System.arraycopy(a, head, a, 0, tail - head);
                    tail -= head;
                    head = 0;
                } else a = java.util.Arrays.copyOf(a, a.length * 2);
            }
            a[tail++] = (long) (x + (1 << 25)) << 38 | (long) (z + (1 << 25)) << 12 | (long) y << 4 | v;
        }

        boolean empty() {
            if (head < tail) return false;
            head = tail = 0;
            return true;
        }

        long pop() { return a[head++]; }
    }

    private static int qx(long v) { return (int) (v >>> 38) - (1 << 25); }
    private static int qz(long v) { return (int) (v >>> 12 & 0x3ffffff) - (1 << 25); }
    private static int qy(long v) { return (int) (v >>> 4 & 0xff); }
    private static int qv(long v) { return (int) (v & 15); }

    private final World w;
    private final Queue add = new Queue(), rem = new Queue();
    private int[] lamps = new int[64];
    private Chunk cur;

    LightEngine(World w) {
        this.w = w;
    }

    private Chunk at(int x, int z) {
        int cx = x >> 4, cz = z >> 4;
        if (cur == null || cur.cx != cx || cur.cz != cz) cur = w.chunk(cx, cz);
        return cur;
    }

    private static int lvl(Chunk c, int i, int ch) {
        return c.lightAt(i) >> (ch << 2) & 15;
    }

    private void put(Chunk c, int i, int ch, int v, int x, int y, int z) {
        int s = ch << 2;
        c.setLight(i, c.lightAt(i) & ~(15 << s) | v << s);
        w.lightChanged(x, y, z);
    }

    private static int emit(Block b, int ch) {
        return ch == 0 ? b.lr : ch == 1 ? b.lg : ch == 2 ? b.lb : 0;
    }

    void chunkAdded(Chunk c) {
        cur = null;
        java.util.Arrays.fill(c.light, (short) 0);
        boolean back = false;
        for (int k = 0; k < 4; k++) {
            Chunk n = w.chunk(c.cx + SX[k], c.cz + SZ[k]);
            if (n == null || (n.stale & 1 << k) == 0) continue;
            forget(n, k);
            back = true;
        }
        if (back) java.util.Arrays.fill(c.light, (short) 0);
        // so agora: a luz de cor dos vizinhos pode ter aumentado a altura do chunk
        int H = c.height(), bx = c.cx << 4, bz = c.cz << 4;
        int[] h = new int[256];
        int maxH = 0;
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int y = H - 1;
                while (y >= 0 && Blocks.of(c.get(x, y, z)).opacity == 0) {
                    c.light[Chunk.idx(x, y, z)] = (short) 0xf000;
                    y--;
                }
                h[z << 4 | x] = y + 1;
                maxH = Math.max(maxH, y + 1);
            }
        Chunk[] nb = {w.chunk(c.cx + 1, c.cz), w.chunk(c.cx - 1, c.cz), w.chunk(c.cx, c.cz + 1), w.chunk(c.cx, c.cz - 1)};
        int[] nh = new int[4];
        for (int i = 0; i < 4; i++) if (nb[i] != null) nh[i] = Math.max(H, nb[i].height());
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int lo = h[z << 4 | x], hi = lo + 1;
                hi = Math.max(hi, x < 15 ? h[z << 4 | x + 1] : nh[0]);
                hi = Math.max(hi, x > 0 ? h[z << 4 | x - 1] : nh[1]);
                hi = Math.max(hi, z < 15 ? h[z + 1 << 4 | x] : nh[2]);
                hi = Math.max(hi, z > 0 ? h[z - 1 << 4 | x] : nh[3]);
                for (int y = lo; y < Math.min(hi, Chunk.H); y++) add.push(bx + x, y, bz + z, 0);
            }
        pull(nb, bx, bz, SKY);
        spread(SKY);
        // uma so passada acha quem brilha; quase todo chunk nao tem nenhum
        int n = 0;
        short[] bs = c.blocks;
        for (int i = 0; i < bs.length; i++) {
            if (bs[i] == 0) continue;
            Block b = Blocks.of(bs[i] & 0xffff);
            if ((b.lr | b.lg | b.lb) == 0) continue;
            if (n == lamps.length) lamps = java.util.Arrays.copyOf(lamps, n * 2);
            lamps[n++] = i;
        }
        if (n == 0 && !tinted(nb)) return;
        for (int ch = 0; ch < 3; ch++) {
            for (int j = 0; j < n; j++) {
                int i = lamps[j], e = emit(Blocks.of(c.at(i)), ch);
                if (e > 0) {
                    c.light[i] |= (short) (e << (ch << 2));
                    add.push(bx + (i & 15), i >> 8, bz + (i >> 4 & 15), 0);
                }
            }
            pull(nb, bx, bz, ch);
            spread(ch);
        }
    }

    /** Alguma luz de cor na borda dos vizinhos? */
    private static boolean tinted(Chunk[] nb) {
        for (int k = 0; k < 4; k++) {
            if (nb[k] == null) continue;
            short[] l = nb[k].light;
            for (int y = 0; y < l.length; y += 256)
                for (int i = 0; i < 16; i++) if ((l[y | (k == 0 ? i << 4 : k == 1 ? i << 4 | 15 : k == 2 ? i : 240 | i)] & 0xfff) != 0) return true;
        }
        return false;
    }

    /** Lados: leste, oeste, sul, norte, na ordem de {@code chunkAdded}. */
    static final int[] SX = {1, -1, 0, 0}, SZ = {0, 0, 1, -1};

    /**
     * O chunk do lado saiu e agora volta: a luz que entrou por ali pode nao existir mais.
     * Apaga a que so pode ter vindo dele e refaz a partir do que sobra, antes de o que volta ceder a sua.
     */
    private void forget(Chunk n, int k) {
        n.stale &= ~(1 << k);
        int bx = n.cx << 4, bz = n.cz << 4;
        int any = 0;
        for (int y = 0; y < n.height(); y++)
            for (int j = 0; j < 16; j++) {
                int l = n.lightAt(y << 8 | (k < 2 ? j << 4 | (k == 0 ? 0 : 15) : k == 2 ? j : 240 | j)) & 0xffff;
                any |= l >> 12 == 15 ? l & 0xfff : l;
            }
        for (int ch = 0; ch < 4; ch++) {
            if ((any >> (ch << 2) & 15) == 0) continue;
            for (int y = 0; y < n.height(); y++)
                for (int j = 0; j < 16; j++) {
                    int x = k == 0 ? 0 : k == 1 ? 15 : j, z = k < 2 ? j : k == 2 ? 0 : 15, i = Chunk.idx(x, y, z), v = lvl(n, i, ch);
                    if (v == 0 || ch == SKY && v == 15) continue;
                    int e = emit(Blocks.of(n.at(i)), ch);
                    if (v == e || fed(bx + x, y, bz + z, ch, v, Math.max(1, Blocks.of(n.at(i)).opacity), n.cx - SX[k], n.cz - SZ[k])) continue;
                    put(n, i, ch, e, bx + x, y, bz + z);
                    rem.push(bx + x, y, bz + z, v);
                    if (e > 0) add.push(bx + x, y, bz + z, 0);
                }
            erase(ch);
            spread(ch);
        }
    }

    /**
     * Outro vizinho, fora do chunk que volta, sustenta este nivel? Quem sustenta e sempre mais claro: a corrente
     * acaba numa fonte de verdade ou numa celula que sera apagada, e ai esta se apaga junto.
     */
    private boolean fed(int x, int y, int z, int ch, int v, int loss, int cx, int cz) {
        for (int d = 0; d < 6; d++) {
            int nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d];
            if (ny < 0 || ny >= Chunk.H || nx >> 4 == cx && nz >> 4 == cz) continue;
            Chunk n = at(nx, nz);
            if (n != null && lvl(n, Chunk.idx(nx, ny, nz), ch) - loss >= v) return true;
        }
        return false;
    }

    /** Semeia a fila com as bordas iluminadas dos vizinhos ja carregados. */
    private void pull(Chunk[] nb, int bx, int bz, int ch) {
        // acima do topo de um vizinho o ceu e aberto e tambem entra de lado: vai ate a altura do proprio chunk
        int top = ch == SKY ? w.chunk(bx >> 4, bz >> 4).height() : 0;
        for (Chunk n : nb) if (n != null) top = Math.max(top, n.height());
        for (int y = 0; y < top; y++)
            for (int i = 0; i < 16; i++) {
                if (nb[0] != null && lvl(nb[0], Chunk.idx(0, y, i), ch) > 1) add.push(bx + 16, y, bz + i, 0);
                if (nb[1] != null && lvl(nb[1], Chunk.idx(15, y, i), ch) > 1) add.push(bx - 1, y, bz + i, 0);
                if (nb[2] != null && lvl(nb[2], Chunk.idx(i, y, 0), ch) > 1) add.push(bx + i, y, bz + 16, 0);
                if (nb[3] != null && lvl(nb[3], Chunk.idx(i, y, 15), ch) > 1) add.push(bx + i, y, bz - 1, 0);
            }
    }

    private void spread(int ch) {
        while (!add.empty()) {
            long q = add.pop();
            int x = qx(q), y = qy(q), z = qz(q);
            Chunk c = at(x, z);
            if (c == null) continue;
            int v = lvl(c, Chunk.idx(x, y, z), ch);
            if (v <= 1) continue;
            for (int d = 0; d < 6; d++) {
                int nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d];
                if (ny < 0 || ny >= Chunk.H) continue;
                Chunk n = at(nx, nz);
                if (n == null) continue;
                int i = Chunk.idx(nx, ny, nz), op = Blocks.of(n.at(i)).opacity;
                int nv = ch == SKY && d == DOWN && v == 15 && op == 0 ? 15 : v - Math.max(1, op);
                if (nv > lvl(n, i, ch)) {
                    put(n, i, ch, nv, nx, ny, nz);
                    add.push(nx, ny, nz, 0);
                }
            }
        }
    }

    private void erase(int ch) {
        while (!rem.empty()) {
            long q = rem.pop();
            int x = qx(q), y = qy(q), z = qz(q), v = qv(q);
            for (int d = 0; d < 6; d++) {
                int nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d];
                if (ny < 0 || ny >= Chunk.H) continue;
                Chunk n = at(nx, nz);
                if (n == null) continue;
                int i = Chunk.idx(nx, ny, nz), nl = lvl(n, i, ch);
                if (nl == 0) continue;
                if (nl < v || ch == SKY && d == DOWN && v == 15 && nl == 15) {
                    int e = emit(Blocks.of(n.at(i)), ch);
                    put(n, i, ch, e, nx, ny, nz);
                    rem.push(nx, ny, nz, nl);
                    if (e > 0) add.push(nx, ny, nz, 0);
                } else add.push(nx, ny, nz, 0);
            }
        }
    }

    void blockChanged(int x, int y, int z, Block o, Block n) {
        cur = null;
        for (int ch = 0; ch < 4; ch++) {
            int e = emit(n, ch);
            if (o.opacity == n.opacity && emit(o, ch) == e) continue;
            Chunk c = at(x, z);
            int i = Chunk.idx(x, y, z), v = lvl(c, i, ch);
            if (v > 0) {
                put(c, i, ch, 0, x, y, z);
                rem.push(x, y, z, v);
                erase(ch);
            }
            c = at(x, z);
            if (ch == SKY && y == Chunk.H - 1 && n.opacity < 15) e = 15 - n.opacity;
            if (e > 0) {
                put(c, i, ch, e, x, y, z);
                add.push(x, y, z, 0);
            }
            for (int d = 0; d < 6; d++) {
                int ny = y + DY[d];
                if (ny >= 0 && ny < Chunk.H) add.push(x + DX[d], ny, z + DZ[d], 0);
            }
            spread(ch);
        }
    }
}
