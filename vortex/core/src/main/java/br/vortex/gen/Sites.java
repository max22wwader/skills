package br.vortex.gen;

import br.vortex.util.Hash;
import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;
import java.util.concurrent.ConcurrentHashMap;

/** Decide onde ficam as estruturas. Cada celula de uma grade tem no maximo um local, longe das bordas. */
public final class Sites {
    /** Resultado; y = altura do piso; kind null = celula vazia. */
    public record Site(String kind, int x, int y, int z, long seed) {}

    interface Rule {
        /** Altura do piso, ou -1 se o lugar nao serve. */
        int floor(int x, int z);
    }

    record Grid(String kind, int cell, int margin, int salt, double chance, Rule rule) {}

    private final long seed;
    private final List<Grid> grids;
    private final ConcurrentHashMap<Long, Site> cache = new ConcurrentHashMap<>();

    Sites(long seed, List<Grid> grids) {
        this.seed = seed;
        this.grids = grids;
    }

    private Site at(int g, int cx, int cz) {
        long k = ((long) g << 58) ^ ((long) (cx & 0x1fffffff) << 29) ^ (cz & 0x1fffffff);
        Site s = cache.get(k);
        if (s != null) return s;
        Grid q = grids.get(g);
        SplittableRandom r = Hash.rng(seed, cx, cz, q.salt);
        s = new Site(null, 0, 0, 0, 0);
        if (r.nextDouble() < q.chance)
            for (int t = 0; t < 6; t++) {
                int x = cx * q.cell + q.margin + r.nextInt(q.cell - 2 * q.margin), z = cz * q.cell + q.margin + r.nextInt(q.cell - 2 * q.margin);
                int y = q.rule.floor(x, z);
                if (y > 0) {
                    s = new Site(q.kind, x, y, z, r.nextLong());
                    break;
                }
            }
        // viagens longas nao podem acumular celulas para sempre
        if (cache.size() > 20000) cache.clear();
        cache.put(k, s);
        return s;
    }

    /** Local da grade cuja celula contem (x,z), ou null. */
    Site cellSite(String kind, int x, int z) {
        for (int g = 0; g < grids.size(); g++) {
            Grid q = grids.get(g);
            if (!q.kind.equals(kind)) continue;
            Site s = at(g, Math.floorDiv(x, q.cell), Math.floorDiv(z, q.cell));
            if (s.kind != null) return s;
        }
        return null;
    }

    /** Locais que podem tocar o chunk. */
    public List<Site> near(int cx, int cz, int reach) {
        List<Site> l = new ArrayList<>();
        int x = cx * 16 + 8, z = cz * 16 + 8;
        for (int g = 0; g < grids.size(); g++) {
            Grid q = grids.get(g);
            for (int a = Math.floorDiv(x - reach, q.cell); a <= Math.floorDiv(x + reach, q.cell); a++)
                for (int b = Math.floorDiv(z - reach, q.cell); b <= Math.floorDiv(z + reach, q.cell); b++) {
                    Site s = at(g, a, b);
                    if (s.kind != null && Math.abs(s.x - x) <= reach && Math.abs(s.z - z) <= reach) l.add(s);
                }
        }
        return l;
    }

    public boolean has(String kind) { return grids.stream().anyMatch(g -> g.kind.equals(kind)); }

    /** Local mais proximo do tipo, procurando em celulas ao redor. */
    public Site nearest(String kind, int x, int z, int rings) {
        Site best = null;
        double bd = 1e18;
        for (int g = 0; g < grids.size(); g++) {
            Grid q = grids.get(g);
            if (!q.kind.equals(kind)) continue;
            int a = Math.floorDiv(x, q.cell), b = Math.floorDiv(z, q.cell);
            for (int i = -rings; i <= rings; i++)
                for (int j = -rings; j <= rings; j++) {
                    Site s = at(g, a + i, b + j);
                    double d = Math.hypot(s.x - x, s.z - z);
                    if (s.kind != null && d < bd) {
                        bd = d;
                        best = s;
                    }
                }
        }
        return best;
    }
}
