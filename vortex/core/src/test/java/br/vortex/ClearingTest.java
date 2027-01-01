package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.gen.BraseiroGen;
import br.vortex.gen.Generator;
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
    private static World around(Generator g, Sites.Site s, int r) {
        World w = new World(0);
        for (int i = -r; i <= r; i++) for (int j = -r; j <= r; j++) w.addChunk(g.generate((s.x() >> 4) + i, (s.z() >> 4) + j).chunk());
        return w;
    }

    private static List<Sites.Site> some(Generator g, String kind) {
        Sites sites = g instanceof OverworldGen o ? o.sites() : ((BraseiroGen) g).sites();
        List<Sites.Site> l = new ArrayList<>();
        for (int q = 0; q < 9; q++) {
            Sites.Site s = sites.nearest(kind, q % 3 * 2500 - 2500, q / 3 * 2500 - 2500, 4);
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

    private static boolean free(Block b) { return !b.solid || b == Blocks.PORTA; }

    private static boolean climb(Block b) { return b == Blocks.ESCADA_MAO || b.fluid() && b != Blocks.LAVA; }

    /** Por onde um jogador passa a pe vindo de fora: sobe 1, desce ate 3, usa escada de mao, nada; sem quebrar nada. */
    private static boolean[] walk(World w, int x0, int z0, int n) {
        boolean[] seen = new boolean[n * n * World.H];
        ArrayDeque<int[]> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) for (int[] e : new int[][]{{i, 0}, {i, n - 1}, {0, i}, {n - 1, i}}) {
            int y = World.H - 3;
            while (y > 2 && free(w.block(x0 + e[0], y - 1, z0 + e[1])) && !w.block(x0 + e[0], y - 1, z0 + e[1]).fluid()) y--;
            Block f = w.block(x0 + e[0], y - 1, z0 + e[1]);
            if (!leaf(f) && f != Blocks.LAVA) q.add(new int[]{e[0], y, e[1]});
        }
        while (!q.isEmpty()) {
            int[] e = q.poll();
            int a = e[0], y = e[1], b = e[2], x = x0 + a, z = z0 + b;
            if (a < 0 || b < 0 || a >= n || b >= n || y < 2 || y > World.H - 4 || seen[(a * n + b) * World.H + y]) continue;
            seen[(a * n + b) * World.H + y] = true;
            boolean hold = climb(w.block(x, y, z));
            if (hold && free(w.block(x, y + 2, z))) q.add(new int[]{a, y + 1, b});
            if ((hold || climb(w.block(x, y - 1, z))) && free(w.block(x, y - 1, z))) q.add(new int[]{a, y - 1, b});
            for (int[] v : new int[][]{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) {
                int c = x + v[0], d = z + v[1], h = y;
                if (!free(w.block(c, y + 1, d))) continue;
                if (!free(w.block(c, y, d))) {
                    if (!free(w.block(c, y + 2, d)) || !free(w.block(x, y + 2, z))) continue;
                    h++;
                } else while (y - h < 4 && free(w.block(c, h - 1, d)) && !climb(w.block(c, h, d))) h--;
                if (y - h < 4 && w.block(c, h, d) != Blocks.LAVA && w.block(c, h - 1, d) != Blocks.LAVA) q.add(new int[]{a + v[0], h, b + v[1]});
            }
        }
        return seen;
    }

    @ParameterizedTest
    @CsvSource({"1300,templo", "1301,templo", "1307,templo", "1310,templo", "1301,ruina", "1303,ruina", "1307,ruina", "1310,ruina", "1301,forte", "1307,forte", "1308,forte", "1310,engenho", "1302,mina", "1305,poco_breu", "1304,farol"})
    void t105_chegaSeAPe(long seed, String kind) {
        Generator g = Generator.of(kind.equals("forte") || kind.equals("engenho") ? 1 : 0, seed);
        int n = 84, r = kind.equals("farol") ? 24 : 13;
        for (Sites.Site s : some(g, kind)) {
            World w = around(g, s, 3);
            int x0 = s.x() - n / 2, z0 = s.z() - n / 2, goals = 0;
            boolean[] seen = walk(w, x0, z0, n);
            for (int x = s.x() - r; x <= s.x() + r; x++) for (int z = s.z() - r; z <= s.z() + r; z++) for (int y = Math.max(5, s.y() - 30); y < s.y() + 30; y++) {
                Block o = w.block(x, y, z);
                if (o != Blocks.BAU && !o.key.startsWith("altar")) continue;
                boolean ok = false;
                for (int[] v : new int[][]{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) for (int h = -1; h <= 1; h++) ok |= seen[((x + v[0] - x0) * n + z + v[1] - z0) * World.H + y + h];
                assertTrue(ok, "sem caminho ate " + o.key + " em " + x + "," + y + "," + z + " de " + s);
                goals++;
            }
            assertTrue(goals > 0 || kind.equals("mina"), "nada para achar em " + s);
        }
    }
}
