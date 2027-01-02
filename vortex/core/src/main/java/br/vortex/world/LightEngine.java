package br.vortex.world;

/**
 * Luz por inundacao em quatro canais independentes (vermelho, verde, azul e ceu).
 * Como a luz so aumenta na propagacao, o resultado nao depende da ordem de carga dos chunks.
 */
final class LightEngine {
    private static final int[] DX = {1, -1, 0, 0, 0, 0}, DY = {0, 0, 1, -1, 0, 0}, DZ = {0, 0, 0, 0, 1, -1};
    /** Quanto o indice dentro do chunk anda em cada direcao. */
    private static final int[] STEP = {1, -1, 256, -256, 16, -16};
    private static final int DOWN = 3, SKY = 3;

    /** Por tipo de bloco, lado a lado na memoria: quanto de luz ele tira (pelo menos 1) e se brilha. */
    private static final byte[] LOSS = new byte[1024];
    private static final boolean[] GLOW = new boolean[1024];

    static {
        for (int i = 0; i < Blocks.count(); i++) {
            Block b = Blocks.of(i);
            LOSS[i] = (byte) Math.max(1, b.opacity);
            GLOW[i] = (b.lr | b.lg | b.lb) != 0;
        }
    }

    private static final class Queue {
        // tres inteiros por celula, e nao um de 64 bits: no navegador as contas de 64 bits sao simuladas
        int[] a = new int[4096 * 3];
        int head, tail;

        void push(int x, int y, int z, int v) {
            if (tail == a.length) {
                if (head > a.length / 2) {
                    System.arraycopy(a, head, a, 0, tail - head);
                    tail -= head;
                    head = 0;
                } else a = java.util.Arrays.copyOf(a, a.length * 2);
            }
            a[tail++] = x;
            a[tail++] = z;
            a[tail++] = y << 4 | v;
        }

        boolean empty() {
            if (head < tail) return false;
            head = tail = 0;
            return true;
        }

        /** Lugar da celula em a; ler antes de empilhar outra. */
        int pop() {
            head += 3;
            return head - 3;
        }
    }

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
            if (!GLOW[bs[i] & 1023]) continue;
            if (n == lamps.length) lamps = java.util.Arrays.copyOf(lamps, n * 2);
            lamps[n++] = i;
        }
        if (n == 0 && !tinted(nb)) return;
        for (int j = 0; j < n; j++) {
            int i = lamps[j];
            Block b = Blocks.of(c.at(i));
            c.light[i] |= (short) (b.lr | b.lg << 4 | b.lb << 8);
            add.push(bx + (i & 15), i >> 8, bz + (i >> 4 & 15), 0);
        }
        for (int ch = 0; ch < 3; ch++) pull(nb, bx, bz, ch);
        tint();
    }

    /** As tres cores numa passada so: elas quase sempre fazem o mesmo caminho. */
    private void tint() {
        while (!add.empty()) {
            int q = add.pop(), x = add.a[q], y = add.a[q + 2] >> 4, z = add.a[q + 1];
            Chunk c = at(x, z);
            if (c == null) continue;
            int at = Chunk.idx(x, y, z), v = c.lightAt(at), r = v & 15, g = v >> 4 & 15, b = v >> 8 & 15;
            if (r <= 1 && g <= 1 && b <= 1) continue;
            boolean in = (x & 15) > 0 && (x & 15) < 15 && (z & 15) > 0 && (z & 15) < 15;
            for (int d = 0; d < 6; d++) {
                int nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d];
                if (ny < 0 || ny >= Chunk.H) continue;
                Chunk n = in ? c : at(nx, nz);
                if (n == null) continue;
                int i = in ? at + STEP[d] : Chunk.idx(nx, ny, nz), has = n.lightAt(i), hr = has & 15, hg = has >> 4 & 15, hb = has >> 8 & 15;
                if (r - 1 <= hr && g - 1 <= hg && b - 1 <= hb) continue;
                int loss = LOSS[n.at(i) & 1023], to = has & 0xf000 | Math.max(hr, r - loss) | Math.max(hg, g - loss) << 4 | Math.max(hb, b - loss) << 8;
                if (to == has) continue;
                n.setLight(i, to);
                w.lightChanged(nx, ny, nz);
                add.push(nx, ny, nz, 0);
            }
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
        Chunk c = w.chunk(bx >> 4, bz >> 4);
        for (int k = 0; k < 4; k++) {
            Chunk n = nb[k];
            if (n == null) continue;
            for (int y = 0; y < top; y++)
                for (int i = 0; i < 16; i++) {
                    int x = k == 0 ? 0 : k == 1 ? 15 : i, z = k < 2 ? i : k == 2 ? 0 : 15, v = lvl(n, Chunk.idx(x, y, z), ch);
                    // dentro do vizinho a luz ja assentou: so interessa quem clareia a celula encostada deste lado
                    if (v > 1 && raises(c, Chunk.idx(k < 2 ? 15 - x : x, y, k < 2 ? z : 15 - z), ch, v)) add.push((n.cx << 4) + x, y, (n.cz << 4) + z, 0);
                }
        }
    }

    /** Luz v chegando de lado clareia esta celula? Como a luz so aumenta, se agora nao clareia tambem nao clareara depois. */
    private static boolean raises(Chunk c, int i, int ch, int v) {
        int has = lvl(c, i, ch);
        return v - 1 > has && v - LOSS[c.at(i) & 1023] > has;
    }

    private void spread(int ch) {
        while (!add.empty()) {
            int q = add.pop(), x = add.a[q], y = add.a[q + 2] >> 4, z = add.a[q + 1];
            Chunk c = at(x, z);
            if (c == null) continue;
            int at = Chunk.idx(x, y, z), v = lvl(c, at, ch);
            if (v <= 1) continue;
            boolean in = (x & 15) > 0 && (x & 15) < 15 && (z & 15) > 0 && (z & 15) < 15;
            for (int d = 0; d < 6; d++) {
                int nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d];
                if (ny < 0 || ny >= Chunk.H) continue;
                // longe da borda o vizinho esta no mesmo chunk
                Chunk n = in ? c : at(nx, nz);
                if (n == null) continue;
                int i = in ? at + STEP[d] : Chunk.idx(nx, ny, nz);
                if (v - 1 <= lvl(n, i, ch) && !(ch == SKY && d == DOWN && v == 15)) continue;
                int op = Blocks.of(n.at(i)).opacity;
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
            int q = rem.pop(), x = rem.a[q], y = rem.a[q + 2] >> 4, z = rem.a[q + 1], v = rem.a[q + 2] & 15;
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
