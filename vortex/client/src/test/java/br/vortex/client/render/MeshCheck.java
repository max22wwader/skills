package br.vortex.client.render;

import br.vortex.client.world.ClientWorld;
import br.vortex.util.MathX;
import br.vortex.world.Chunk;
import java.util.Map;

/** Compara o terreno desenhado com o que se montaria agora, a partir dos mesmos blocos. */
public final class MeshCheck {
    private MeshCheck() {}

    @SuppressWarnings("unchecked")
    private static <T> T get(Object o, String n) throws Exception {
        var f = o.getClass().getDeclaredField(n);
        f.setAccessible(true);
        return (T) f.get(o);
    }

    private static int quads(br.vortex.client.engine.Mesh m) { return m == null ? 0 : m.quads(); }

    /** Nulo se tudo confere; senao, a primeira secao errada. seen recebe quantas colunas havia. */
    public static String wrong(Sections s, int[] seen) throws Exception {
        ClientWorld w = get(s, "world");
        Map<Long, Object> cols = get(s, "cols");
        Mesher m = new Mesher(get(s, "tex"));
        m.lush = get(s, "lush");
        for (Chunk c : w.chunks()) {
            long k = MathX.key(c.cx, c.cz);
            if (!w.ready(c.cx, c.cz)) continue;
            Object o = cols.get(k);
            int dirty = w.dirty.getOrDefault(k, 0);
            if (o == null) {
                if (dirty == 0) return "falta a coluna " + c.cx + "," + c.cz;
                continue;
            }
            seen[0]++;
            br.vortex.client.engine.Mesh[] mesh = get(o, "mesh"), water = get(o, "water");
            int[][] split = get(o, "split");
            int building = get(o, "building");
            for (int i = 0; i < Chunk.SECTIONS; i++) {
                if (((dirty | building) >> i & 1) != 0) continue;
                m.fine = split[i][2] > 0;
                m.build(w, c.cx, i, c.cz);
                int[] g = m.join(), a = m.water.copy();
                int had = quads(mesh[i]) * 24, wet = quads(water[i]) * 24;
                if (had != g.length || wet != a.length) return "coluna " + c.cx + "," + c.cz + " secao " + i + ": tem " + had + "/" + wet + ", devia ter " + g.length + "/" + a.length;
            }
        }
        return null;
    }
}
