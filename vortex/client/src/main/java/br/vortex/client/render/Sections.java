package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.client.engine.Mesh;
import br.vortex.client.engine.Shader;
import br.vortex.client.world.ClientWorld;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Dirty;
import br.vortex.world.Shape;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Malhas das secoes do mundo: refaz as sujas em segundo plano e desenha as visiveis. */
public final class Sections {
    private static final class Col {
        final int cx, cz;
        final Mesh[] mesh = new Mesh[Chunk.SECTIONS], water = new Mesh[Chunk.SECTIONS];
        /** Onde comecam os recortados, e quantas faces tem as frutas simples e as finas. */
        final int[][] split = new int[Chunk.SECTIONS][3];
        final int[] version = new int[Chunk.SECTIONS];
        int building;
        /** Secoes montadas ao menos uma vez, ou que ja nasceram vazias. */
        int built;
        /** Guarda as frutas finas, e as secoes que tem frutas. */
        boolean fine;
        int hung;
        /** Por onde se ve atraves de cada secao (ver Hollow); quem nunca foi montada conta como aberta. */
        final short[] hollow = new short[Chunk.SECTIONS];
        /** Secoes que a camera e a luz podem alcancar, em bits. */
        int seen, lit;

        Col(int cx, int cz, int built) {
            java.util.Arrays.fill(hollow, (short) Hollow.ALL);
            this.built = built;
            this.cx = cx;
            this.cz = cz;
        }

        void free() {
            for (int i = 0; i < Chunk.SECTIONS; i++) drop(i);
        }

        void drop(int i) {
            if (mesh[i] != null) mesh[i].delete();
            if (water[i] != null) water[i].delete();
            mesh[i] = water[i] = null;
        }
    }

    private record Built(ClientWorld w, Col col, int s, int version, int[] geo, int[] split, int[] water, int hollow, Throwable error) {}
    private record Job(Col c, int s, double d) {}

    /** Uma secao visivel no quadro atual. */
    private record Vis(Col c, int s, double d) {}

    /**
     * Ate esta distancia do meio da secao a fruta usa o modelo fino; dali em diante ocupa poucos pixels.
     * Com 24, so as colunas a RING chunks do jogador chegam a usa-lo, e so elas o guardam.
     */
    private static final double FINE = 24;
    private static final int RING = 1;

    private final Textures tex;
    private final Map<Long, Col> cols = new HashMap<>();
    private final ConcurrentLinkedQueue<Built> done = new ConcurrentLinkedQueue<>();
    private final ExecutorService pool;
    private final int threads;
    private final ThreadLocal<Mesher> mesher;
    private final Mesher now;
    private volatile boolean lush;
    private int inFlight;
    private ClientWorld world;
    private final ThreadLocal<Hollow> hollow = ThreadLocal.withInitial(Hollow::new);
    private final Sight sight = new Sight();
    /** Muda quando uma malha ou coluna muda: so entao se refaz a conta do que se alcanca. */
    private int rev;
    private String eyeAt = "", sunAt = "";
    /** Desligado, desenha tudo o que esta no quadro; serve para provar que a imagem e a mesma. */
    boolean sift = true;
    private boolean deep;
    private final List<Vis> visible = new ArrayList<>();

    public Sections(Textures t) {
        tex = t;
        threads = Math.clamp(Runtime.getRuntime().availableProcessors() - 1, 1, 6);
        pool = Executors.newFixedThreadPool(threads, r -> {
            Thread h = new Thread(r, "vortex-malha");
            h.setDaemon(true);
            h.setPriority(Thread.NORM_PRIORITY - 1);
            return h;
        });
        mesher = ThreadLocal.withInitial(() -> new Mesher(tex));
        now = new Mesher(t);
    }

    public void setLush(boolean v) {
        if (v == lush) return;
        lush = v;
        if (world != null) for (long k : cols.keySet()) world.dirty.put(k, Chunk.ALL);
    }

    public void reset(ClientWorld w) {
        for (Col c : cols.values()) c.free();
        cols.clear();
        rev++;
        world = w;
        if (w != null) w.chunks().forEach(c -> w.dirty.put(MathX.key(c.cx, c.cz), Dirty.sections(c)));
    }

    /** Distancia ate onde o terreno em volta ja aparece sem buracos. */
    public double open(double px, double pz, int view) {
        int cx = MathX.floor(px) >> 4, cz = MathX.floor(pz) >> 4;
        double best = view * 16.0;
        for (int z = -view; z <= view; z++)
            for (int x = -view; x <= view; x++) {
                Col c = cols.get(MathX.key(cx + x, cz + z));
                if (c != null && c.built == Chunk.ALL) continue;
                best = Math.min(best, Math.hypot((cx + x) * 16 + 8 - px, (cz + z) * 16 + 8 - pz) - 8);
            }
        return best;
    }

    public int pending() { return inFlight + (world == null ? 0 : world.dirty.size()); }
    public int drawn() { return visible.size(); }
    /** Secoes desenhadas no ultimo mapa de sombra. */
    int shadowed;
    private double reach;
    public int loaded() { return cols.size(); }

    /** Secoes da coluna com frutas, e quantas delas guardam as finas. */
    public int[] fruits(int cx, int cz) {
        Col c = cols.get(MathX.key(cx, cz));
        int[] n = new int[2];
        if (c != null) for (int[] k : c.split) {
            if (k[1] > 0) n[0]++;
            if (k[2] > 0) n[1]++;
        }
        return n;
    }

    /** Recebe malhas prontas e agenda as sujas mais proximas. */
    public void update(double px, double py, double pz, double budgetMs) {
        if (world == null) return;
        long end = System.nanoTime() + (long) (budgetMs * 1e6);
        for (Built b; (b = done.poll()) != null; ) {
            inFlight--;
            b.col.building &= ~(1 << b.s);
            if (b.error != null) throw new IllegalStateException("falha ao montar a malha", b.error);
            if (b.w == world && cols.get(MathX.key(b.col.cx, b.col.cz)) == b.col && b.version == b.col.version[b.s]) store(b.col, b.s, b.geo, b.split, b.water, b.hollow);
            if (System.nanoTime() > end) break;
        }
        for (Iterator<Map.Entry<Long, Col>> it = cols.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<Long, Col> e = it.next();
            if (world.chunk(e.getValue().cx, e.getValue().cz) == null) {
                e.getValue().free();
                rev++;
                world.dirty.remove(e.getKey());
                it.remove();
            }
        }
        refine(MathX.floor(px) >> 4, MathX.floor(pz) >> 4);
        List<Job> jobs = new ArrayList<>();
        for (Iterator<Map.Entry<Long, Integer>> it = world.dirty.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<Long, Integer> e = it.next();
            int cx = MathX.keyX(e.getKey()), cz = MathX.keyZ(e.getKey());
            if (world.chunk(cx, cz) == null) {
                it.remove();
                continue;
            }
            if (!world.ready(cx, cz)) continue;
            Col c = cols.computeIfAbsent(e.getKey(), k -> new Col(cx, cz, Chunk.ALL & ~Dirty.sections(world.chunk(cx, cz))));
            boolean rush = world.urgent.contains(e.getKey());
            for (int s = 0; s < Chunk.SECTIONS; s++) {
                if ((e.getValue() >> s & 1) == 0) continue;
                double dx = cx * 16 + 8 - px, dy = s * 16 + 8 - py, dz = cz * 16 + 8 - pz;
                jobs.add(new Job(c, s, rush ? -1 : dx * dx + dy * dy * .5 + dz * dz));
            }
        }
        world.urgent.clear();
        jobs.sort((a, b) -> Double.compare(a.d, b.d));
        int sync = 0;
        for (Job j : jobs) {
            long k = MathX.key(j.c.cx, j.c.cz);
            if (j.d < 0 && sync < 6) {
                sync++;
                now.lush = lush;
                now.fine = j.c.fine;
                now.build(world, j.c.cx, j.s, j.c.cz);
                j.c.version[j.s]++;
                store(j.c, j.s, now.join(), new int[]{now.split(), now.far.n / 24, now.near.n / 24}, now.water.copy(), hollow.get().of(world.chunk(j.c.cx, j.c.cz), j.s));
            } else {
                if (inFlight >= threads * 6) break;
                if ((j.c.building >> j.s & 1) != 0) continue;
                submit(j.c, j.s);
            }
            int left = world.dirty.get(k) & ~(1 << j.s);
            if (left == 0) world.dirty.remove(k);
            else world.dirty.put(k, left);
        }
    }

    /** Quem entra em volta do jogador ganha as frutas finas; quem se afasta mais um chunk as devolve. */
    private void refine(int cx, int cz) {
        for (Col c : cols.values()) {
            int d = Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz));
            if (c.fine ? d <= RING + 1 : d > RING) continue;
            c.fine = !c.fine;
            if (c.hung != 0) world.dirty.merge(MathX.key(c.cx, c.cz), c.hung, (a, b) -> a | b);
        }
    }

    private void submit(Col c, int s) {
        ClientWorld w = world;
        int v = ++c.version[s];
        boolean fine = c.fine;
        c.building |= 1 << s;
        inFlight++;
        pool.execute(() -> {
            try {
                Mesher m = mesher.get();
                m.lush = lush;
                m.fine = fine;
                m.build(w, c.cx, s, c.cz);
                done.add(new Built(w, c, s, v, m.join(), new int[]{m.split(), m.far.n / 24, m.near.n / 24}, m.water.copy(), hollow(w, c.cx, s, c.cz), null));
            } catch (Throwable t) {
                done.add(new Built(w, c, s, v, null, null, null, 0, t));
            }
        });
    }

    private void store(Col c, int s, int[] geo, int[] split, int[] wat, int open) {
        rev++;
        c.hollow[s] = (short) open;
        c.built |= 1 << s;
        c.split[s] = split;
        c.hung = split[1] > 0 ? c.hung | 1 << s : c.hung & ~(1 << s);
        // o jogador chegou ou se foi enquanto ela era montada
        if (split[1] > 0 && split[2] > 0 != c.fine) world.dirty.merge(MathX.key(c.cx, c.cz), 1 << s, (a, b) -> a | b);
        c.mesh[s] = put(c.mesh[s], geo);
        c.water[s] = put(c.water[s], wat);
    }

    private static Mesh put(Mesh m, int[] d) {
        if (d.length == 0) {
            if (m != null) m.delete();
            return null;
        }
        return (m == null ? new Mesh(Mesh.Format.BLOCO, false) : m).upload(d, d.length);
    }

    /** Escolhe o que aparece pela camera; planos em coordenadas relativas a ela. */
    public void cull(Mat4 viewProj, double px, double py, double pz, double maxDist) {
        visible.clear();
        reach = maxDist;
        look(px, py, pz, maxDist);
        gather(visible, viewProj, px, py, pz, maxDist, false);
        visible.sort((a, b) -> Double.compare(a.d, b.d));
    }

    private int hollow(ClientWorld w, int cx, int s, int cz) {
        Chunk c = w.chunk(cx, cz);
        return c == null ? Hollow.ALL : hollow.get().of(c, s);
    }

    private short[] open(int cx, int cz) {
        Col c = cols.get(MathX.key(cx, cz));
        return c == null ? null : c.hollow;
    }

    private static int span(double maxDist) { return (int) Math.ceil(maxDist / 16) + 3; }

    private void look(double px, double py, double pz, double maxDist) {
        int x = MathX.floor(px), y = MathX.floor(py), z = MathX.floor(pz), cs = y >> 4;
        // espectador dentro da rocha enxerga atraves dela
        deep = world != null && y >= 0 && y < Chunk.H && Blocks.of(world.get(x, y, z)).shape == Shape.CUBE;
        boolean all = !sift || deep || cs < 0 || cs >= Chunk.SECTIONS;
        String k = (x >> 4) + "," + cs + "," + (z >> 4) + "," + rev + "," + span(maxDist) + all;
        if (k.equals(eyeAt)) return;
        eyeAt = k;
        for (Col c : cols.values()) c.seen = all ? Chunk.ALL : 0;
        if (!all) sight.eye(x >> 4, cs, z >> 4, span(maxDist), this::open, (a, s, b) -> {
            Col c = cols.get(MathX.key(a, b));
            if (c != null) c.seen |= 1 << s;
        });
    }

    private void shine(double px, double pz, double maxDist, float[] sun) {
        boolean all = !sift || deep;
        int x = MathX.floor(px) >> 4, z = MathX.floor(pz) >> 4;
        String k = x + "," + z + "," + rev + "," + span(maxDist) + all + (sun[0] < 0) + (sun[1] < 0) + (sun[2] < 0);
        if (k.equals(sunAt)) return;
        sunAt = k;
        for (Col c : cols.values()) c.lit = all ? Chunk.ALL : 0;
        if (!all) sight.light(x, z, span(maxDist), -sun[0], -sun[1], -sun[2], this::open, (a, s, b) -> {
            Col c = cols.get(MathX.key(a, b));
            if (c != null) c.lit |= 1 << s;
        });
    }

    private void gather(List<Vis> out, Mat4 vp, double px, double py, double pz, double maxDist, boolean sun) {
        float[][] pl = vp.planes();
        for (Col c : cols.values()) {
            float x = (float) (c.cx * 16 - px), z = (float) (c.cz * 16 - pz);
            if (Math.hypot(x + 8, z + 8) > maxDist + 12 || !Mat4.visible(pl, x - 1, (float) -py - 1, z - 1, x + 17, (float) (Chunk.H + 1 - py), z + 17)) continue;
            for (int s = 0; s < Chunk.SECTIONS; s++) {
                if (c.mesh[s] == null && c.water[s] == null || ((sun ? c.lit : c.seen) >> s & 1) == 0) continue;
                float y = (float) (s * 16 - py);
                if (Mat4.visible(pl, x - 1, y - 1, z - 1, x + 17, y + 17, z + 17)) out.add(new Vis(c, s, (x + 8) * (x + 8) + (y + 8) * (y + 8) + (z + 8) * (z + 8)));
            }
        }
    }

    public void draw(Shader sh, boolean cut, double px, double py, double pz) { draw(visible, sh, cut, FINE * FINE, px, py, pz); }

    private static void draw(List<Vis> l, Shader sh, boolean cut, double near, double px, double py, double pz) {
        for (Vis v : l) {
            Mesh m = v.c.mesh[v.s];
            if (m == null) continue;
            int[] k = v.c.split[v.s];
            boolean fine = v.d < near && k[2] > 0;
            int a = cut ? k[0] : fine ? k[1] : 0, n = cut ? m.quads() - a : fine ? k[0] - k[1] : k[0] - k[2];
            if (n == 0) continue;
            sh.set("origin", v.c.cx * 16 - px, v.s * 16 - py, v.c.cz * 16 - pz);
            m.draw(a, n);
        }
    }

    public void drawWater(Shader sh, double px, double py, double pz) {
        for (int i = visible.size() - 1; i >= 0; i--) {
            Vis v = visible.get(i);
            if (v.c.water[v.s] == null) continue;
            sh.set("origin", v.c.cx * 16 - px, v.s * 16 - py, v.c.cz * 16 - pz);
            v.c.water[v.s].draw();
        }
    }

    public boolean hasWater() {
        for (Vis v : visible) if (v.c.water[v.s] != null) return true;
        return false;
    }

    /** Lista propria para o mapa de sombras, com o volume da luz. */
    public void drawShadow(Shader solid, Shader cut, Mat4 lightVp, float[] sun, double px, double py, double pz, double maxDist) {
        List<Vis> l = new ArrayList<>();
        // a luz comeca fora do mapa de sombra: o alcance da conta e o do que esta montado
        shine(px, pz, Math.max(maxDist, reach), sun);
        gather(l, lightVp, px, py, pz, maxDist, true);
        shadowed = l.size();
        solid.use();
        draw(l, solid, false, 0, px, py, pz);
        cut.use();
        draw(l, cut, true, 0, px, py, pz);
    }

    public void close() {
        pool.shutdownNow();
        for (Col c : cols.values()) c.free();
        cols.clear();
    }
}
