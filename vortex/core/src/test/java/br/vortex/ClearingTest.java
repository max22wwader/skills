package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;

import br.vortex.gen.OverworldGen;
import br.vortex.gen.Sites;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Arvore nao nasce dentro de templo, poco do breu, ruina ou mina: nem copa solta, nem altar engolido. */
class ClearingTest {
    private static World around(OverworldGen g, Sites.Site s, int r) {
        World w = new World(0);
        for (int i = -r; i <= r; i++) for (int j = -r; j <= r; j++) w.addChunk(g.generate((s.x() >> 4) + i, (s.z() >> 4) + j).chunk());
        return w;
    }

    private static List<Sites.Site> some(OverworldGen g, String kind) {
        List<Sites.Site> l = new ArrayList<>();
        for (int q = 0; q < 9; q++) {
            Sites.Site s = g.sites().nearest(kind, q % 3 * 2500 - 2500, q / 3 * 2500 - 2500, 4);
            if (s != null && !l.contains(s)) l.add(s);
        }
        return l;
    }

    private static void treasures(World w, Sites.Site s) {
        int x = s.x(), y = s.y(), z = s.z();
        switch (s.kind()) {
            case "templo" -> {
                assertEquals(Blocks.ALTAR_BURITI, w.block(x, y + 12, z), "altar " + s);
                assertEquals(Blocks.BAU, w.block(x - 2, y, z - 5), "bau " + s);
                assertEquals(Blocks.BAU, w.block(x + 2, y, z - 5), "bau " + s);
            }
            case "poco_breu" -> {
                assertEquals(Blocks.ALTAR_BREU, w.block(x, y, z), "altar " + s);
                assertEquals(Blocks.BAU, w.block(x, y, z - 2), "bau " + s);
            }
            case "ruina" -> {
                assertEquals(Blocks.BAU, w.block(x, y, z), "bau " + s);
                assertEquals(Blocks.BAU, w.block(x - 2, y - 7, z - 2), "bau do porao " + s);
            }
            default -> { }
        }
    }

    /** Folhas ligadas entre si que nao encostam em tronco nenhum. */
    private static int loose(World w, Sites.Site s) {
        int r = 24, n = 2 * r + 1, bad = 0;
        boolean[] seen = new boolean[n * n * World.H];
        for (int a = 4; a < n - 4; a++) for (int b = 4; b < n - 4; b++) for (int y = 50; y < World.H - 1; y++) {
            int at = (a * n + b) * World.H + y;
            if (seen[at] || !leaf(w.block(s.x() - r + a, y, s.z() - r + b))) continue;
            seen[at] = true;
            ArrayDeque<int[]> q = new ArrayDeque<>(List.of(new int[]{a, y, b}));
            boolean held = false;
            int size = 0;
            while (!q.isEmpty()) {
                int[] e = q.poll();
                size++;
                for (int i = 0; i < 27; i++) {
                    int c = e[0] + i % 3 - 1, h = e[1] + i / 3 % 3 - 1, d = e[2] + i / 9 - 1;
                    if (c < 0 || d < 0 || c >= n || d >= n || h >= World.H) { held = true; continue; }
                    Block o = w.block(s.x() - r + c, h, s.z() - r + d);
                    if (o.key.startsWith("tronco")) held = true;
                    int k = (c * n + d) * World.H + h;
                    if (!leaf(o) || seen[k]) continue;
                    seen[k] = true;
                    q.add(new int[]{c, h, d});
                }
            }
            if (!held && size > 4) bad += size;
        }
        return bad;
    }

    private static boolean leaf(Block b) { return b.key.startsWith("folha"); }

    @ParameterizedTest
    @CsvSource({"1201,templo", "1203,templo", "1210,templo", "1211,templo", "1201,poco_breu", "1205,poco_breu", "1207,poco_breu", "1210,poco_breu", "1204,mina", "1208,mina", "1209,mina", "1200,ruina", "1206,ruina"})
    void t104_construcaoNasceLimpa(long seed, String kind) {
        OverworldGen g = new OverworldGen(seed);
        for (Sites.Site s : some(g, kind)) {
            World w = around(g, s, 2);
            treasures(w, s);
            assertEquals(0, loose(w, s), "copa solta em " + s);
        }
    }

    /** Mundo antigo guarda o terreno dele, mas nao fica sem altar nem bau. */
    @ParameterizedTest
    @CsvSource({"1,templo", "2,templo", "3,templo", "1,poco_breu", "2,poco_breu", "3,poco_breu", "1,ruina", "2,ruina", "3,ruina"})
    void t104_mundoAntigoTemAltarEBau(int rules, String kind) {
        for (int k = 0; k < 12; k++) {
            OverworldGen g = new OverworldGen(1200 + k, rules);
            for (Sites.Site s : some(g, kind)) treasures(around(g, s, 1), s);
        }
    }
}
