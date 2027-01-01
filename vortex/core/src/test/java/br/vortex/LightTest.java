package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** A luz mantida aos poucos tem de ser a mesma de um mundo refeito do zero. */
class LightTest {
    /** Mundo de N por N chunks. */
    private static final int N = 4;
    private static final List<Block> LAMPS = Blocks.all().stream().filter(b -> b.lr + b.lg + b.lb > 0).toList();

    /** As primeiras sementes de cada linha ja falharam: saliencia sobre o vizinho e chunk que sai e volta. */
    @ParameterizedTest
    @CsvSource({"blocos, 3 10 12 15 22 39 57 64 66 95 98 114", "vai e volta, 68 165 166 299", "muda fora, 49 68 105 110 165 166 192 239 253 299"})
    void t65_luzIgualAoMundoRefeito(String how, String seeds) {
        for (String s : seeds.split(" ")) draw(Long.parseLong(s), how);
        for (int s = 1; s <= 20; s++) draw(s, how);
    }

    /**
     * Confere a regra em cada celula, sem usar o motor: ela vale o proprio brilho ou o vizinho mais claro menos a perda.
     * Toda passagem perde ao menos 1, entao so existe uma luz que obedece em todo lugar.
     */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t65_cadaCelulaObedeceARegra(long seed) {
        Random r = new Random(seed);
        int dim = (int) (seed % 2), n = 3;
        World w = new World(dim);
        br.vortex.gen.Generator g = br.vortex.gen.Generator.of(dim, seed * 7919, 1);
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < n * n; i++) order.add(i);
        Collections.shuffle(order, r);
        List<Block> all = List.copyOf(Blocks.all());
        for (int i : order) {
            Chunk c = seed % 3 == 0 ? born(r, i % n, i / n) : g.generate(i % n, i / n).chunk();
            for (int k = 0; k < 12; k++) c.set(r.nextInt(16), r.nextInt(90), r.nextInt(16), LAMPS.get(r.nextInt(LAMPS.size())).id);
            w.addChunk(c);
        }
        rule(w, n, "ao chegar");
        for (int k = 0; k < 300; k++) w.set(r.nextInt(n * 16), r.nextInt(100), r.nextInt(n * 16), r.nextInt(3) == 0 ? 0 : (r.nextInt(3) == 0 ? LAMPS.get(r.nextInt(LAMPS.size())) : all.get(r.nextInt(all.size()))).id);
        rule(w, n, "depois de mexer");
    }

    private static void rule(World w, int n, String when) {
        for (int x = 0; x < n * 16; x++) for (int z = 0; z < n * 16; z++) for (int y = Chunk.H - 1; y >= 0; y--) {
            Block b = Blocks.of(w.block(x, y, z) == null ? 0 : w.block(x, y, z).id);
            int loss = Math.max(1, b.opacity), want = 0;
            int[] near = {x + 1 < n * 16 ? w.light(x + 1, y, z) : 0, x > 0 ? w.light(x - 1, y, z) : 0, z + 1 < n * 16 ? w.light(x, y, z + 1) : 0, z > 0 ? w.light(x, y, z - 1) : 0, w.light(x, y + 1, z), y > 0 ? w.light(x, y - 1, z) : 0};
            int[] own = {b.lr, b.lg, b.lb, b.opacity == 0 && near[4] >> 12 == 15 ? 15 : 0};
            for (int ch = 0; ch < 4; ch++) {
                int v = own[ch];
                for (int l : near) v = Math.max(v, (l >> (ch << 2) & 15) - loss);
                want |= v << (ch << 2);
            }
            if (want != w.light(x, y, z)) fail(when + " em " + x + "," + y + "," + z + " " + b.key + ": " + Integer.toHexString(w.light(x, y, z)) + ", pela regra " + Integer.toHexString(want));
        }
    }

    private static Chunk copy(Chunk e) {
        Chunk g = new Chunk(e.cx, e.cz);
        for (int j = 0; j < e.height() << 8; j++) if (e.at(j) != 0) g.set(j & 15, j >> 8, j >> 4 & 15, e.at(j));
        return g;
    }

    /** Chao com vao por baixo; um em tres e alto e tem saliencias na borda. */
    private static Chunk born(Random r, int cx, int cz) {
        Chunk g = new Chunk(cx, cz);
        int big = r.nextInt(3) == 0 ? 14 : 0;
        for (int x = 0; x < 16; x++)
            for (int z = 0; z < 16; z++) {
                int h = 12 + r.nextInt(3) + (r.nextInt(9) == 0 ? 6 : 0) + big;
                if (big > 0 && (x == 0 || x == 15) && r.nextInt(3) > 0) g.set(x, h + 5, z, Blocks.PEDRA.id);
                for (int y = 0; y < h; y++) if (y < 2 || y > 7 || r.nextInt(6) == 0) g.set(x, y, z, Blocks.PEDRA.id);
            }
        return g;
    }

    private static void draw(long seed, String how) {
        boolean drops = !how.equals("blocos"), edits = how.equals("muda fora");
        Random r = new Random(seed);
        World w = new World(0);
        Map<Integer, Chunk> away = new HashMap<>();
        for (int i = 0; i < N * N; i++) away.put(i, born(r, i % N, i / N));
        List<Integer> order = new ArrayList<>(away.keySet());
        Collections.shuffle(order, r);
        for (int i : order) w.addChunk(copy(away.get(i)));
        away.clear();
        for (int t = 0; t < 300; t++) {
            int k = r.nextInt(12), i = r.nextInt(N * N);
            if (drops && k == 0 && away.size() < 5 && !away.containsKey(i)) away.put(i, w.removeChunk(i % N, i / N));
            else if (drops && k == 1 && !away.isEmpty()) w.addChunk(copy(away.remove(new ArrayList<>(away.keySet()).get(r.nextInt(away.size())))));
            else {
                int x = r.nextInt(N * 16), y = r.nextInt(40), z = r.nextInt(N * 16);
                int b = r.nextInt(3) == 0 ? 0 : r.nextInt(3) == 0 ? LAMPS.get(r.nextInt(LAMPS.size())).id : r.nextInt(4) == 0 ? Blocks.AGUA.id : Blocks.PEDRA.id;
                Chunk a = away.get((z >> 4) * N + (x >> 4));
                if (a == null) w.set(x, y, z, b);
                else if (edits) a.set(x & 15, y, z & 15, b);
            }
        }
        for (Chunk c : away.values()) w.addChunk(copy(c));
        World f = new World(0);
        for (Chunk e : w.chunks()) f.addChunk(copy(e));
        for (Chunk e : w.chunks()) {
            Chunk g = f.chunk(e.cx, e.cz);
            for (int j = 0; j < 64 << 8; j++)
                if (e.lightAt(j) != g.lightAt(j)) fail(how + ", semente " + seed + ": luz " + Integer.toHexString(e.lightAt(j) & 0xffff) + " em vez de " + Integer.toHexString(g.lightAt(j) & 0xffff)
                    + " em " + ((e.cx << 4) + (j & 15)) + " " + (j >> 8) + " " + ((e.cz << 4) + (j >> 4 & 15)));
        }
    }

    /** As linhas que montam malha leem o mundo enquanto chunks entram e saem: ou acham o certo, inteiro, ou nenhum. */
    @Test
    void t65_outraLinhaLeOMundoEnquantoEleMuda() throws Exception {
        World w = new World(0);
        AtomicBoolean end = new AtomicBoolean();
        AtomicReference<Throwable> bad = new AtomicReference<>();
        List<Thread> l = new ArrayList<>();
        for (int t = 0; t < 2; t++) {
            Thread h = new Thread(() -> {
                try {
                    while (!end.get())
                        for (int i = 0; i < 128; i++) {
                            // 64 de distancia cai na mesma casa da grade
                            int cx = i % 2 * 64, cz = i / 2;
                            Chunk c = w.chunk(cx, cz);
                            if (c == null) continue;
                            assertEquals(cx, c.cx);
                            assertEquals(cz, c.cz);
                            assertEquals(Blocks.PEDRA.id, c.blocks[0]);
                            assertNotNull(c.light);
                        }
                } catch (Throwable e) {
                    bad.set(e);
                }
            });
            l.add(h);
            h.start();
        }
        for (int k = 0; k < 6000; k++) {
            int cx = k * 7 % 128 % 2 * 64, cz = k * 7 % 128 / 2;
            if (w.removeChunk(cx, cz) != null) continue;
            Chunk c = new Chunk(cx, cz);
            c.set(0, 0, 0, Blocks.PEDRA.id);
            w.addChunk(c);
        }
        end.set(true);
        for (Thread h : l) h.join();
        assertNull(bad.get(), () -> "" + bad.get());
    }
}
