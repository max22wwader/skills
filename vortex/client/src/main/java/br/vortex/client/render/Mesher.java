package br.vortex.client.render;

import br.vortex.client.engine.IntList;
import br.vortex.client.engine.Mat4;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import br.vortex.world.World;

/**
 * Transforma uma secao 16x16x16 em quadrilateros. Cada thread usa a sua instancia.
 * Material: camada 10 | normal 3 | oclusao 2 | movimento 2 | u 6 | v 6 | emissivo 1.
 * Normal 7 e a das frutas: u e v guardam a normal de cada vertice em octaedro e a cor vem na tinta.
 */
public final class Mesher {
    static final int N = 18;
    private static final int WAVE_PLANT = 1, WAVE_LEAF = 2, WAVE_FLUID = 3;
    /** Cantos por face (-X,+X,-Y,+Y,-Z,+Z), anti-horario visto de fora. */
    static final int[][][] CORNER = {
            {{0, 0, 0}, {0, 0, 1}, {0, 1, 1}, {0, 1, 0}}, {{1, 0, 1}, {1, 0, 0}, {1, 1, 0}, {1, 1, 1}},
            {{0, 0, 0}, {1, 0, 0}, {1, 0, 1}, {0, 0, 1}}, {{0, 1, 1}, {1, 1, 1}, {1, 1, 0}, {0, 1, 0}},
            {{1, 0, 0}, {0, 0, 0}, {0, 1, 0}, {1, 1, 0}}, {{0, 0, 1}, {1, 0, 1}, {1, 1, 1}, {0, 1, 1}}};
    static final int[][] DIR = {{-1, 0, 0}, {1, 0, 0}, {0, -1, 0}, {0, 1, 0}, {0, 0, -1}, {0, 0, 1}};
    private static final int[] STEP = {-1, 1, -N * N, N * N, -N, N};
    /** Passo na grade para a direita e para cima de quem olha cada face. */
    private static final int[] RIGHT = new int[6], UP = new int[6];
    private static final Joins.Mode[] JOIN = new Joins.Mode[Blocks.count()];
    private static final boolean[] TINT = new boolean[Blocks.count()], GRASS = new boolean[Blocks.count()], SPIN = new boolean[Blocks.count()], OPAQUE = new boolean[Blocks.count()];

    static {
        for (Block b : new Block[]{Blocks.GRAMA, Blocks.GRAMA_MATA, Blocks.GRAMA_SECA}) TINT[b.id] = GRASS[b.id] = SPIN[b.id] = true;
        for (Block b : new Block[]{Blocks.FOLHA_MATA, Blocks.CAPIM, Blocks.SAMAMBAIA}) TINT[b.id] = true;
        for (Block b : new Block[]{Blocks.TERRA, Blocks.TERRA_ROXA, Blocks.CASCALHO, Blocks.LAMA, Blocks.SOLO_CINZA, Blocks.CINZA, Blocks.PEDRA, Blocks.TERRA_RACHADA, Blocks.ROCHA_BRASA}) SPIN[b.id] = true;
        for (Block b : Blocks.all()) {
            OPAQUE[b.id] = b.opaque;
            JOIN[b.id] = Joins.mode(b);
        }
        for (int d = 0; d < 6; d++) {
            RIGHT[d] = step(CORNER[d][0], CORNER[d][1]);
            UP[d] = step(CORNER[d][0], CORNER[d][3]);
        }
    }

    private static int step(int[] a, int[] b) { return b[0] - a[0] + (b[1] - a[1]) * N * N + (b[2] - a[2]) * N; }

    /** Frutas em duas versoes: fina para perto, simples para secoes distantes e para a sombra. */
    public final IntList near = new IntList(1 << 8), far = new IntList(1 << 8);
    public final IntList solid = new IntList(1 << 14), cut = new IntList(1 << 13), water = new IntList(1 << 12);
    private final Textures tex;
    private final short[] bl = new short[N * N * N], li = new short[N * N * N];
    private final int[] grass = new int[17 * 17], fluid = new int[17 * 17];
    private final int[] vl = new int[4], va = new int[4];
    private final int fringe, pulp;
    /** Copas com quadros extras: mais bonito, mais vertices. */
    public boolean lush;
    /** Guarda tambem as pecas finas. Fora das colunas vizinhas ninguem as ve, e elas pesam mais que o terreno. */
    public boolean fine = true;

    public Mesher(Textures t) {
        tex = t;
        fringe = t.get("franja");
        pulp = t.get("polpa");
    }

    /** Tudo em um vetor: frutas simples, solidos, frutas finas e recortados. De longe se desenha do comeco; de perto, a partir dos solidos. */
    public int[] join() {
        int[] g = new int[far.n + solid.n + near.n + cut.n];
        int at = 0;
        for (IntList l : new IntList[]{far, solid, near, cut}) {
            System.arraycopy(l.a, 0, g, at, l.n);
            at += l.n;
        }
        return g;
    }

    /** Onde comecam os recortados, em faces. */
    public int split() { return (far.n + solid.n + near.n) / 24; }

    private static int p(int x, int y, int z) { return (y + 1) * N * N + (z + 1) * N + x + 1; }

    static int waterColor(Biome b) {
        return switch (b) {
            case MANGUE -> 0x5a6a3a;
            case ALAGADOS -> 0x3f7a62;
            case MATA_YBYRA -> 0x3a5f4a;
            case COSTA, MAR -> 0x1f86a8;
            case VALE -> 0x2f93a0;
            default -> 0x2a7596;
        };
    }

    /** Devolve false se a secao nao tem nada a desenhar. */
    public boolean build(World w, int cx, int sy, int cz) {
        solid.clear();
        near.clear();
        far.clear();
        cut.clear();
        water.clear();
        Chunk[] nb = new Chunk[9];
        for (int i = 0; i < 9; i++) if ((nb[i] = w.chunk(cx - 1 + i % 3, cz - 1 + i / 3)) == null) return false;
        int by = sy << 4, any = 0;
        short[][] blocks = new short[9][], light = new short[9][];
        for (int i = 0; i < 9; i++) {
            light[i] = nb[i].light;
            blocks[i] = nb[i].blocks;
        }
        short[] mid = blocks[4];
        if (mid.length <= by << 8) return false;
        for (int i = by << 8; i < by + 16 << 8; i++) any |= mid[i];
        if (any == 0) return false;
        for (int y = -1; y <= 16; y++)
            for (int z = -1; z <= 16; z++)
                for (int x = -1; x <= 16; x++) {
                    int i = p(x, y, z), wy = by + y;
                    if (wy < 0) {
                        bl[i] = (short) Blocks.ROCHA_RAIZ.id;
                        li[i] = 0;
                    } else if (wy >= Chunk.H) {
                        bl[i] = 0;
                        li[i] = (short) 0xf000;
                    } else {
                        int n = (z + 16 >> 4) * 3 + (x + 16 >> 4), k = Chunk.idx(x, wy, z);
                        bl[i] = k < blocks[n].length ? blocks[n][k] : 0;
                        li[i] = k < light[n].length ? light[n][k] : (short) 0xf000;
                    }
                }
        tints(nb);
        for (int y = 0; y < 16; y++)
            for (int z = 0; z < 16; z++)
                for (int x = 0; x < 16; x++) {
                    int i = p(x, y, z), s = bl[i] & 0xffff;
                    if (s == 0) continue;
                    Block b = Blocks.of(s);
                    switch (b.shape) {
                        case CUBE -> cube(b, x, y, z, i, (cx << 4) + x, by + y, (cz << 4) + z);
                        case FLUID -> fluid(b, x, y, z, i);
                        case CROSS -> cross(b, s, x, y, z, i, (cx << 4) + x, (cz << 4) + z);
                        case BOXES -> {
                            if (Fruit.is(b)) fruit(b, s, x, y, z, i, (cx << 4) + x, by + y, (cz << 4) + z);
                            else if (Solids.camp(b)) camp(b, x, y, z, i, hash((cx << 4) + x, by + y, (cz << 4) + z));
                            else boxes(b, s, x, y, z, i);
                        }
                        default -> { }
                    }
                }
        return solid.n + near.n + cut.n + water.n > 0;
    }

    private void tints(Chunk[] nb) {
        int[] g = new int[21 * 21], f = new int[21 * 21];
        for (int z = 0; z < 21; z++)
            for (int x = 0; x < 21; x++) {
                Biome b = nb[(z + 14 >> 4) * 3 + (x + 14 >> 4)].biome(x + 14, z + 14);
                g[z * 21 + x] = b.grass;
                f[z * 21 + x] = waterColor(b);
            }
        for (int z = 0; z < 17; z++)
            for (int x = 0; x < 17; x++) {
                grass[z * 17 + x] = mean(g, x, z);
                fluid[z * 17 + x] = mean(f, x, z);
            }
    }

    /** Media 4x4 em volta do vertice, ja no formato ABGR do vertice. */
    private static int mean(int[] c, int x, int z) {
        int r = 0, g = 0, b = 0;
        for (int j = 0; j < 4; j++)
            for (int i = 0; i < 4; i++) {
                int v = c[(z + j) * 21 + x + i];
                r += v >> 16;
                g += v >> 8 & 255;
                b += v & 255;
            }
        return 255 << 24 | b / 16 << 16 | g / 16 << 8 | r / 16;
    }

    private static int wide(int l) { return (l & 15) * 17 | (l >> 4 & 15) * 17 << 8 | (l >> 8 & 15) * 17 << 16 | (l >> 12 & 15) * 17 << 24; }

    private static int mat(int layer, int normal, int ao, int wave, int u, int v, boolean glow) {
        return layer | normal << 10 | ao << 13 | wave << 15 | u << 17 | v << 23 | (glow ? 1 << 29 : 0);
    }

    /** Arestas vivas da face atual (-a,+a,-b,+b nos eixos livres), para o chanfro no shader. */
    private int edges;

    private void put(IntList o, float x, float y, float z, int m, int light, int tint) {
        o.f(x);
        o.f(y);
        o.f(z);
        o.i(m);
        o.i(light);
        o.i(tint & 0xffffff | edges << 28);
    }

    /** Luz media e oclusao dos quatro cantos da face d da celula i. */
    private void shade(int i, int d) {
        int f = i + STEP[d], ax = d >> 1;
        for (int c = 0; c < 4; c++) {
            int[] k = CORNER[d][c];
            int a, b;
            if (ax == 0) {
                a = STEP[2 + k[1]];
                b = STEP[4 + k[2]];
            } else if (ax == 1) {
                a = STEP[k[0]];
                b = STEP[4 + k[2]];
            } else {
                a = STEP[k[0]];
                b = STEP[2 + k[1]];
            }
            boolean oa = OPAQUE[bl[f + a] & 1023], ob = OPAQUE[bl[f + b] & 1023], oc = OPAQUE[bl[f + a + b] & 1023];
            va[c] = oa && ob ? 0 : 3 - (oa ? 1 : 0) - (ob ? 1 : 0) - (oc ? 1 : 0);
            int n = 0, r = 0, g = 0, e = 0, s = 0;
            for (int q = 0; q < 4; q++) {
                int j = q == 0 ? f : q == 1 ? f + a : q == 2 ? f + b : f + a + b;
                if (q == 1 && oa || q == 2 && ob || q == 3 && (oc || oa && ob)) continue;
                int l = li[j];
                r += l & 15;
                g += l >> 4 & 15;
                e += l >> 8 & 15;
                s += l >> 12 & 15;
                n++;
            }
            vl[c] = r * 17 / n | g * 17 / n << 8 | e * 17 / n << 16 | s * 17 / n << 24;
        }
    }

    private static int hash(int x, int y, int z) {
        int h = x * 374761393 + y * 668265263 + z * 1274126177;
        h = (h ^ h >>> 13) * 1103515245;
        return h ^ h >>> 16;
    }

    private void cube(Block b, int x, int y, int z, int i, int wx, int wy, int wz) {
        IntList o = b.opaque ? solid : cut;
        boolean leaf = b.sway;
        int open = 0;
        for (int d = 0; d < 6; d++) {
            int n = bl[i + STEP[d]] & 1023;
            if (OPAQUE[n] || n == b.id && (!leaf || !lush || (d & 1) == 0)) continue;
            if (n != b.id) open++;
            shade(i, d);
            edges = b.opaque ? ridge(i, d) : 0;
            int layer = tex.block[b.id * 3 + (d == 3 ? 0 : d == 2 ? 1 : 2)], spin = SPIN[b.id] && (d == 3 || d == 2 || !GRASS[b.id]) ? hash(wx, wy, wz) & 3 : 0;
            if (JOIN[b.id] != Joins.Mode.NENHUM) layer = joined(b, i, d, layer, wx, wy, wz);
            boolean tint = TINT[b.id] && (!GRASS[b.id] || d == 3);
            quad(o, x, y, z, d, layer, spin, tint, leaf ? WAVE_LEAF : 0, b.isLight(), 0);
            if (GRASS[b.id] && d != 3 && d != 2 && !OPAQUE[bl[i + STEP[3]] & 1023]) quad(cut, x, y, z, d, fringe, 0, true, 0, false, .0015f);
        }
        edges = 0;
        if (leaf && lush && open > 0) tuft(b, x, y, z, i, hash(wx, wy, wz));
    }

    /** O vizinho continua o desenho se for igual e mostrar a mesma face. */
    private boolean same(int id, int i, int d) {
        int f = bl[i + STEP[d]] & 1023;
        return (bl[i] & 1023) == id && !OPAQUE[f] && f != id;
    }

    /** Camada do bloco que emenda com os vizinhos, conforme quem esta em volta. */
    private int joined(Block b, int i, int d, int layer, int wx, int wy, int wz) {
        int r = RIGHT[d], u = UP[d], first = tex.join[b.id];
        switch (JOIN[b.id]) {
            case MOLDURA -> {
                int m = 0;
                if (same(b.id, i - r, d)) m |= Joins.L;
                if (same(b.id, i + r, d)) m |= Joins.R;
                if (same(b.id, i + u, d)) m |= Joins.T;
                if (same(b.id, i - u, d)) m |= Joins.B;
                if ((m & (Joins.T | Joins.L)) == (Joins.T | Joins.L) && same(b.id, i + u - r, d)) m |= Joins.TL;
                if ((m & (Joins.T | Joins.R)) == (Joins.T | Joins.R) && same(b.id, i + u + r, d)) m |= Joins.TR;
                if ((m & (Joins.B | Joins.L)) == (Joins.B | Joins.L) && same(b.id, i - u - r, d)) m |= Joins.BL;
                if ((m & (Joins.B | Joins.R)) == (Joins.B | Joins.R) && same(b.id, i - u + r, d)) m |= Joins.BR;
                return first + Joins.TILE[m];
            }
            case ESTANTE -> {
                if (d == 2 || d == 3) return layer;
                int m = (same(b.id, i - r, d) ? 1 : 0) | (same(b.id, i + r, d) ? 2 : 0);
                return first + m + 4 * (hash(wx, wy, wz) >>> 4 & 3);
            }
            case MOSAICO -> {
                // coordenadas da parede vistas de frente: para a direita e para baixo
                int[] a = CORNER[d][0], e = CORNER[d][1], g = CORNER[d][3];
                int h = (e[0] - a[0]) * wx + (e[1] - a[1]) * wy + (e[2] - a[2]) * wz, v = (a[0] - g[0]) * wx + (a[1] - g[1]) * wy + (a[2] - g[2]) * wz;
                return first + (h & 3) + (v & 3) * Joins.MOSAIC;
            }
            default -> {
                return layer;
            }
        }
    }

    /** Um bit por lado da face onde o bloco vizinho falta: ali a quina e viva. */
    private int ridge(int i, int d) {
        int f = i + STEP[d], e = 0, n = 0;
        for (int ax = 0; ax < 3; ax++) {
            if (ax == d >> 1) continue;
            for (int s = 0; s < 2; s++, n++) {
                int q = STEP[ax * 2 + s];
                if (!OPAQUE[bl[i + q] & 1023] && !OPAQUE[bl[f + q] & 1023]) e |= 1 << n;
            }
        }
        return e;
    }

    private void quad(IntList o, int x, int y, int z, int d, int layer, int spin, boolean tint, int wave, boolean glow, float push) {
        o.need(24);
        int start = va[0] + va[2] + (vl[0] >>> 28) * .1f + (vl[2] >>> 28) * .1f < va[1] + va[3] + (vl[1] >>> 28) * .1f + (vl[3] >>> 28) * .1f ? 1 : 0;
        for (int q = 0; q < 4; q++) {
            int c = q + start & 3, uv = c + spin & 3;
            int[] k = CORNER[d][c];
            int u = uv == 1 || uv == 2 ? 32 : 0, v = uv < 2 ? 32 : 0;
            put(o, x + k[0] + DIR[d][0] * push, y + k[1], z + k[2] + DIR[d][2] * push, mat(layer, d, va[c], wave, u, v, glow), vl[c], tint ? grass[(z + k[2]) * 17 + x + k[0]] : -1);
        }
    }

    /** Ramos cruzados que quebram a silhueta cubica das copas. */
    private void tuft(Block b, int x, int y, int z, int i, int h) {
        int l = wide(li[i] & 0xffff);
        // a luz da propria folha e menor que a do ar em volta: usa a mais clara
        for (int s : STEP) if (!OPAQUE[bl[i + s] & 1023]) l = brighter(l, wide(li[i + s] & 0xffff));
        int layer = tex.block[b.id * 3 + 2], t = TINT[b.id] ? grass[z * 17 + x] : -1;
        float cx = x + .5f, cz = z + .5f, r = .78f, lean = ((h >> 4 & 7) - 3.5f) * .05f, y0 = y - .22f, y1 = y + 1.22f;
        for (int q = 0; q < 2; q++) {
            double a = Math.PI * (.25 + q * .5) + ((h & 7) - 3.5) * .08;
            float dx = (float) Math.cos(a) * r, dz = (float) Math.sin(a) * r;
            cut.need(24);
            put(cut, cx - dx, y0, cz - dz, mat(layer, 6, 2, WAVE_LEAF, 0, 32, b.isLight()), l, t);
            put(cut, cx + dx, y0, cz + dz, mat(layer, 6, 2, WAVE_LEAF, 32, 32, b.isLight()), l, t);
            put(cut, cx + dx + lean, y1, cz + dz + lean, mat(layer, 6, 3, WAVE_LEAF, 32, 0, b.isLight()), l, t);
            put(cut, cx - dx + lean, y1, cz - dz + lean, mat(layer, 6, 3, WAVE_LEAF, 0, 0, b.isLight()), l, t);
        }
    }

    private static int brighter(int a, int b) {
        int o = 0;
        for (int s = 0; s < 32; s += 8) o |= Math.max(a >>> s & 255, b >>> s & 255) << s;
        return o;
    }

    private void cross(Block b, int s, int x, int y, int z, int i, int wx, int wz) {
        int h = hash(wx, 7, wz), l = wide(li[i] & 0xffff), t = TINT[b.id] ? grass[z * 17 + x] : -1;
        int layer = b.stages > 0 ? tex.stages[b.id] + Math.min(b.stages - 1, Blocks.meta(s)) : tex.block[b.id * 3];
        boolean tidy = b.stages > 0 || b == Blocks.CANA;
        float ox = tidy ? .5f : .5f + ((h & 15) - 7.5f) * .022f, oz = tidy ? .5f : .5f + ((h >> 4 & 15) - 7.5f) * .022f, hh = tidy ? 1 : .82f + (h >> 8 & 15) * .024f;
        double turn = tidy ? 0 : ((h >> 12 & 15) - 7.5) * .05;
        // cana empilhada: a base do segmento de cima acompanha o topo do de baixo
        boolean stacked = (bl[i - N * N] & 1023) == b.id;
        for (int q = 0; q < 2; q++) {
            double a = Math.PI * (.25 + q * .5) + turn;
            float dx = (float) Math.cos(a) * .66f, dz = (float) Math.sin(a) * .66f;
            cut.need(24);
            int w0 = stacked ? WAVE_PLANT : 0;
            boolean g = b.isLight();
            put(cut, x + ox - dx, y, z + oz - dz, mat(layer, 6, 2, w0, 0, 32, g), l, t);
            put(cut, x + ox + dx, y, z + oz + dz, mat(layer, 6, 2, w0, 32, 32, g), l, t);
            put(cut, x + ox + dx, y + hh, z + oz + dz, mat(layer, 6, 3, WAVE_PLANT, 32, 0, g), l, t);
            put(cut, x + ox - dx, y + hh, z + oz - dz, mat(layer, 6, 3, WAVE_PLANT, 0, 0, g), l, t);
        }
    }

    private void boxes(Block b, int s, int x, int y, int z, int i) {
        int conn = 0;
        if (b.connects) for (int k = 0; k < 4; k++) {
            int d = k == 0 ? 4 : k == 1 ? 5 : k == 2 ? 0 : 1;
            Block n = Blocks.of(bl[i + STEP[d]]);
            if (n.connects || n.opaque) conn |= 1 << k;
        }
        boolean trans = b.translucent, wallTorch = b.model != null && (b == Blocks.TOCHA || b == Blocks.TOCHA_RITUAL) && Blocks.meta(s) > 0;
        IntList o = trans ? water : cut;
        int own = wide(li[i] & 0xffff);
        for (float[] bx : b.model.boxes(Blocks.meta(s), conn))
            for (int d = 0; d < 6; d++) {
                boolean edge = (d & 1) == 0 ? bx[d >> 1] <= 0 : bx[3 + (d >> 1)] >= 1;
                int n = bl[i + STEP[d]] & 1023;
                if (edge && (OPAQUE[n] || trans && n == b.id)) continue;
                int layer = tex.block[b.id * 3 + (d == 3 ? 0 : d == 2 ? 1 : 2)];
                if (b == Blocks.VITORIA_REGIA && d != 3) continue;
                if (edge) shade(i, d);
                o.need(24);
                for (int c = 0; c < 4; c++) {
                    int[] k = CORNER[d][c];
                    float px = bx[k[0] * 3], py = bx[1 + k[1] * 3], pz = bx[2 + k[2] * 3];
                    float u = d < 2 ? (d == 0 ? pz : 1 - pz) : d < 4 ? px : d == 4 ? 1 - px : px, v = d == 3 ? pz : d == 2 ? 1 - pz : 1 - py + (wallTorch ? .2f : 0);
                    put(o, x + px, y + py, z + pz, mat(layer, d, edge ? va[c] : 3, 0, Math.round(u * 32), Math.round(v * 32), b.isLight()), edge ? brighter(vl[c], own) : own, -1);
                }
            }
    }

    private final Mat4 pose = new Mat4();
    /** Abaixo do teto, onde a fruta comeca, e quanto o cabo entra na folha. */
    static final float DROP = 1 - br.vortex.client.world.ClientWorld.HANG, INTO = .045f;

    /** Fruta no pe: modelo 3D preso a folha por um cabo ou, nas palmeiras, ao tronco pelo engaco. */
    private void fruit(Block b, int s, int x, int y, int z, int i, int wx, int wy, int wz) {
        String k = b.key.substring(6);
        int stage = Fruit.stage(s), light = wide(li[i] & 0xffff), side = -1;
        Fruit.Pose p = Fruit.pose(wx, wy, wz);
        float size = p.scale() * (stage == Fruit.FLOR ? 1 : Fruit.SIZE[stage]);
        if (Solids.palm(k)) for (int d = 0; d < 6 && side < 0; d++) if (d != 2 && d != 3 && (bl[i + STEP[d]] & 1023) == Blocks.TRONCO_PALMA.id) side = d;
        Clay.Solid f = Solids.hung(k, stage), d = Solids.distant(k, stage);
        if (side >= 0) {
            float cx = x + .5f + DIR[side][0] * (.5f - Solids.REACH), cz = z + .5f + DIR[side][2] * (.5f - Solids.REACH), cy = y + .93f;
            // o engaco nasce em -Z do cacho
            pose.identity().translate(cx, cy, cz).rotY(side == 4 ? 0 : side == 5 ? 180 : side == 0 ? 90 : -90);
            if (fine) solid(near, Solids.stalk(1), pose, WAVE_PLANT, light);
            solid(far, Solids.stalk(0), pose, WAVE_PLANT, light);
            pose.identity().translate(cx, cy, cz).rotY(p.yaw()).scale(size, size, size);
            if (fine) solid(near, f, pose, WAVE_PLANT, light);
            solid(far, d, pose, WAVE_PLANT, light);
            return;
        }
        float hang = 1 - DROP;
        solid(solid, Solids.twig(), pose.identity().translate(x + p.x(), y + hang - .02f, z + p.z()).scale(1, DROP + INTO + .02f, 1), WAVE_LEAF, light);
        pose.identity().translate(x + p.x(), y + hang, z + p.z()).rotY(p.yaw()).scale(size, size, size).translate(0, stage == Fruit.FLOR || Solids.palm(k) ? 0 : -f.top, 0);
        if (fine) solid(near, f, pose, WAVE_LEAF, light);
        solid(far, d, pose, WAVE_LEAF, light);
    }

    /** Saco de dormir e fogueira: pecas modeladas; as brasas brilham sozinhas. */
    private void camp(Block b, int x, int y, int z, int i, int h) {
        int light = wide(li[i] & 0xffff);
        pose.identity().translate(x + .5f, y, z + .5f);
        if (b != Blocks.SACO_DORMIR) pose.rotY((h & 7) * 45);
        if (fine) solid(near, Solids.camp(b.key, 1), pose, 0, light);
        solid(far, Solids.camp(b.key, 0), pose, 0, light);
        if (b != Blocks.FOGUEIRA) return;
        if (fine) solid(near, Solids.camp("brasa", 1), pose, 0, light, true);
        solid(far, Solids.camp("brasa", 0), pose, 0, light, true);
    }

    private void solid(IntList solid, Clay.Solid q, Mat4 m, int wave, int light) { solid(solid, q, m, wave, light, false); }

    private void solid(IntList solid, Clay.Solid q, Mat4 m, int wave, int light, boolean glow) {
        edges = 0;
        int n = q.color.length;
        solid.need(n * 6);
        for (int i = 0; i < n; i++) {
            float px = q.pos[i * 3], py = q.pos[i * 3 + 1], pz = q.pos[i * 3 + 2], a = q.nor[i * 3], b = q.nor[i * 3 + 1], c = q.nor[i * 3 + 2];
            float nx = m.tx(a, b, c) - m.m[12], ny = m.ty(a, b, c) - m.m[13], nz = m.tz(a, b, c) - m.m[14], l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) + 1e-9f, u = nx / l, v = nz / l;
            if (ny < 0) {
                float w = (1 - Math.abs(v)) * (u < 0 ? -1 : 1);
                v = (1 - Math.abs(u)) * (v < 0 ? -1 : 1);
                u = w;
            }
            put(solid, m.tx(px, py, pz), m.ty(px, py, pz), m.tz(px, py, pz), mat(pulp, 7, 3, wave, Math.round(u * 31) + 31, Math.round(v * 31) + 31, glow), light, q.color[i]);
        }
    }

    private static float level(int s) {
        int m = Blocks.meta(s);
        return m == 0 ? .89f : m >= 8 ? 1 : (8 - m) / 9f;
    }

    private float height(Block b, int x, int y, int z) {
        float sum = 0;
        int n = 0;
        for (int k = 0; k < 4; k++) {
            int i = p(x - (k & 1), y, z - (k >> 1));
            if ((bl[i + N * N] & 1023) == b.id) return 1;
            int s = bl[i];
            if ((s & 1023) == b.id) {
                float h = level(s);
                if (h >= .85f) {
                    sum += h * 9;
                    n += 9;
                }
                sum += h;
                n++;
            } else if (!OPAQUE[s & 1023]) n++;
        }
        return n == 0 ? .1f : sum / n;
    }

    private void fluid(Block b, int x, int y, int z, int i) {
        boolean lava = b == Blocks.LAVA;
        IntList o = lava ? solid : water;
        int layer = tex.block[b.id * 3];
        boolean above = (bl[i + N * N] & 1023) == b.id;
        for (int d = 0; d < 6; d++) {
            int n = bl[i + STEP[d]] & 1023;
            if (n == b.id || OPAQUE[n] && d != 3 || above && d == 3) continue;
            shade(i, d);
            o.need(24);
            for (int c = 0; c < 4; c++) {
                int[] k = CORNER[d][c];
                float h = k[1] == 0 ? 0 : above ? 1 : height(b, x + k[0], y, z + k[2]);
                int own = wide(li[i] & 0xffff), l = OPAQUE[n] ? own : brighter(vl[c], own);
                put(o, x + k[0], y + h, z + k[2], mat(layer, d, 3, k[1] == 1 && !above ? WAVE_FLUID : 0, k[0] * 32, k[2] * 32, lava), l, lava ? -1 : fluid[(z + k[2]) * 17 + x + k[0]]);
            }
        }
    }

}
