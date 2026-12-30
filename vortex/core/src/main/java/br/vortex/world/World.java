package br.vortex.world;

import br.vortex.util.MathX;
import br.vortex.world.coords.ChunkPos;
import java.util.Collection;
import java.util.concurrent.ConcurrentHashMap;

/** Conjunto de chunks carregados. Escrita somente pela thread dona; leitura livre para o mesher. */
public class World implements BlockView {
    public static final int H = Chunk.H, SEA = 64;
    public final int dim;
    private final ConcurrentHashMap<ChunkPos, Chunk> chunks = new ConcurrentHashMap<>();
    private static final int GRID = 64;
    /** Atalho sem alocacao para o mapa. Quando dois chunks disputam a mesma casa, um deles so se acha pelo mapa. */
    private final Cell[] grid = new Cell[GRID * GRID];
    private volatile boolean shared;
    private final LightEngine light = new LightEngine(this);

    /** Casa da grade. Volatil: as linhas que montam malha leem enquanto chunks entram e saem. */
    private static final class Cell {
        volatile Chunk c;
    }

    public World(int dim) {
        this.dim = dim;
        for (int i = 0; i < grid.length; i++) grid[i] = new Cell();
    }

    public Chunk chunk(int cx, int cz) {
        Chunk c = grid[slot(cx, cz)].c;
        if (c != null && c.cx == cx && c.cz == cz) return c;
        return shared ? chunks.get(new ChunkPos(cx, cz)) : null;
    }

    private static int slot(int cx, int cz) { return (cx & GRID - 1) * GRID + (cz & GRID - 1); }

    public Chunk chunkAt(int x, int z) {
        return chunk(x >> 4, z >> 4);
    }

    public Collection<Chunk> chunks() {
        return chunks.values();
    }

    public boolean loaded(int x, int z) {
        return chunkAt(x, z) != null;
    }

    /** Instala o chunk e calcula a luz, inclusive a que atravessa as bordas. */
    public void addChunk(Chunk c) {
        chunks.put(new ChunkPos(c.cx, c.cz), c);
        Cell s = grid[slot(c.cx, c.cz)];
        Chunk was = s.c;
        if (was != null && (was.cx != c.cx || was.cz != c.cz)) shared = true;
        s.c = c;
        if (lights()) light.chunkAdded(c);
        c.lit = true;
    }

    public Chunk removeChunk(int cx, int cz) {
        Chunk c = chunks.remove(new ChunkPos(cx, cz));
        if (c == null) return null;
        Cell s = grid[slot(cx, cz)];
        if (s.c == c) s.c = null;
        for (int k = 0; k < 4; k++) {
            Chunk n = chunk(cx + LightEngine.SX[k], cz + LightEngine.SZ[k]);
            if (n != null) n.stale |= 1 << k;
        }
        return c;
    }

    @Override
    public int get(int x, int y, int z) {
        if (y >= H) return 0;
        Chunk c = y < 0 ? null : chunkAt(x, z);
        return c == null ? Blocks.ROCHA_RAIZ.id : c.get(x, y, z);
    }

    /** Troca o bloco e atualiza a luz. Retorna false se nada mudou. */
    public boolean set(int x, int y, int z, int state) {
        if (y < 0 || y >= H) return false;
        Chunk c = chunkAt(x, z);
        if (c == null) return false;
        int old = c.get(x, y, z);
        if (old == state) return false;
        c.set(x, y, z, state);
        if (lights()) light.blockChanged(x, y, z, Blocks.of(old), Blocks.of(state));
        changed(x, y, z, old, state);
        return true;
    }

    public boolean set(int x, int y, int z, Block b) {
        return set(x, y, z, b.id);
    }

    /** Falso numa copia que so serve para fisica e mira. */
    protected boolean lights() { return true; }

    protected void changed(int x, int y, int z, int old, int state) {}

    protected void lightChanged(int x, int y, int z) {}

    /** Luz empacotada: R | G<<4 | B<<8 | ceu<<12. */
    public int light(int x, int y, int z) {
        if (y >= H) return 0xf000;
        Chunk c = y < 0 ? null : chunkAt(x, z);
        return c == null ? 0 : c.lightAt(Chunk.idx(x, y, z));
    }

    public int skyLight(int x, int y, int z) {
        return light(x, y, z) >> 12;
    }

    public int blockLight(int x, int y, int z) {
        int l = light(x, y, z);
        return Math.max(l & 15, Math.max(l >> 4 & 15, l >> 8 & 15));
    }

    public Biome biome(int x, int z) {
        Chunk c = chunkAt(x, z);
        return c == null ? (dim == 0 ? Biome.CHAPADA : Biome.CAATINGA_CINZAS) : c.biome(x, z);
    }

    public int top(int x, int z) {
        Chunk c = chunkAt(x, z);
        return c == null ? -1 : c.top(x, z);
    }

    /** Primeiro y livre acima do solo solido, ignorando folhas e plantas; -1 se for liquido. */
    public int ground(int x, int z) {
        Chunk c = chunkAt(x, z);
        if (c == null) return -1;
        for (int y = c.height() - 1; y > 0; y--) {
            Block b = Blocks.of(c.get(x, y, z));
            if (b.fluid()) return -1;
            if (b.solid && b.mat != Mat.FOLHA) return y + 1;
        }
        return -1;
    }

    public record Hit(int x, int y, int z, int nx, int ny, int nz, double dist) {}

    /** Raio contra as caixas de contorno dos blocos. */
    public Hit raycast(double ox, double oy, double oz, double dx, double dy, double dz, double max, boolean onlySolid) {
        double len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-9) return null;
        dx /= len;
        dy /= len;
        dz /= len;
        int x = MathX.floor(ox), y = MathX.floor(oy), z = MathX.floor(oz);
        int sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
        double tx = dx == 0 ? 1e30 : ((dx > 0 ? x + 1 : x) - ox) / dx, ty = dy == 0 ? 1e30 : ((dy > 0 ? y + 1 : y) - oy) / dy,
                tz = dz == 0 ? 1e30 : ((dz > 0 ? z + 1 : z) - oz) / dz;
        double ix = dx == 0 ? 1e30 : Math.abs(1 / dx), iy = dy == 0 ? 1e30 : Math.abs(1 / dy), iz = dz == 0 ? 1e30 : Math.abs(1 / dz);
        double t = 0;
        while (t <= max) {
            int s = get(x, y, z);
            if (s != 0) {
                Block b = Blocks.of(s);
                int conn = b.connects ? connections(x, y, z) : 0;
                Hit best = null;
                for (float[] bx : onlySolid ? b.collision(Blocks.meta(s), conn) : b.outline(Blocks.meta(s), conn)) {
                    Hit h = box(ox, oy, oz, dx, dy, dz, x, y, z, bx);
                    if (h != null && h.dist <= max && (best == null || h.dist < best.dist)) best = h;
                }
                if (best != null) return best;
            }
            if (tx < ty && tx < tz) {
                x += sx;
                t = tx;
                tx += ix;
            } else if (ty < tz) {
                y += sy;
                t = ty;
                ty += iy;
            } else {
                z += sz;
                t = tz;
                tz += iz;
            }
        }
        return null;
    }

    private static Hit box(double ox, double oy, double oz, double dx, double dy, double dz, int x, int y, int z, float[] b) {
        double near = -1e30, far = 1e30;
        int axis = 0;
        for (int i = 0; i < 3; i++) {
            double d = i == 0 ? dx : i == 1 ? dy : dz, o = i == 0 ? ox - x : i == 1 ? oy - y : oz - z;
            if (Math.abs(d) < 1e-12) {
                if (o < b[i] || o > b[i + 3]) return null;
                continue;
            }
            double a = (b[i] - o) / d, c = (b[i + 3] - o) / d;
            double lo = Math.min(a, c), hi = Math.max(a, c);
            if (lo > near) {
                near = lo;
                axis = i;
            }
            far = Math.min(far, hi);
        }
        if (near > far || far < 0) return null;
        int s = (axis == 0 ? dx : axis == 1 ? dy : dz) > 0 ? -1 : 1;
        return new Hit(x, y, z, axis == 0 ? s : 0, axis == 1 ? s : 0, axis == 2 ? s : 0, Math.max(near, 0));
    }

    /** Ha linha de visao livre de blocos solidos? */
    public boolean sees(double ax, double ay, double az, double bx, double by, double bz) {
        double dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        return d < .1 || raycast(ax, ay, az, dx, dy, dz, d - .05, true) == null;
    }
}
