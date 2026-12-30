package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Crowd;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.entity.Pathfinder;
import br.vortex.gen.Generator;
import br.vortex.item.ItemStack;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Trabalho e memoria do nucleo, medidos por contagem: nada aqui depende da velocidade da maquina. */
class LoadTest {
    private static Object peek(Object o, Class<?> k, String field) throws Exception {
        var f = k.getDeclaredField(field);
        f.setAccessible(true);
        return f.get(o);
    }

    /**
     * Blocos tirados antes das otimizacoes: o mundo gerado tem de ser o mesmo, bit a bit. A luz da superficie tambem e a de antes;
     * a do Braseiro (duas ultimas linhas) ja conta com o ceu que entra de lado por baixo de saliencias.
     */
    @ParameterizedTest
    @CsvSource({"0, 42, b8652834560e36b1, 23d2a0a4f08838", "0, 7, 94ad0ad347f1e7d, 14bb6c14451a13", "0, 990011, 8039ea7bcba9b68b, 1223286133bc6d",
        "1, 42, 7b29f2165d8b143b, ff6e0c0f53150c3e", "1, 7, a8bd6e4acb7ff0d1, ffeaf3d74280799f", "1, 990011, 79e5af05ecb47a15, ffec844ad748549d"})
    void t65_mundoIdenticoAoDeAntes(int dim, long seed, String blocks, String light) {
        assertEquals(blocks, Long.toHexString(Medidor.world(dim, seed, 81, false)));
        assertEquals(light, Long.toHexString(Medidor.world(dim, seed, 81, true)));
    }

    @Test
    void t65_gradeDeChunksAchaMesmoComDoisNaMesmaCasa() {
        World w = new World(0);
        int[][] at = {{3, 5}, {67, 5}, {3, 69}, {-61, -59}, {4, 5}};
        List<Chunk> l = new ArrayList<>();
        for (int[] a : at) {
            Chunk c = new Chunk(a[0], a[1]);
            l.add(c);
            assertNull(w.chunk(a[0], a[1]));
            w.addChunk(c);
        }
        for (Chunk c : l) assertSame(c, w.chunk(c.cx, c.cz));
        for (int i : new int[]{3, 0, 1}) {
            Chunk c = l.get(i);
            assertSame(c, w.removeChunk(c.cx, c.cz));
            assertNull(w.chunk(c.cx, c.cz));
            assertNull(w.removeChunk(c.cx, c.cz));
        }
        assertSame(l.get(2), w.chunk(3, 69));
        assertSame(l.get(4), w.chunk(4, 5));
        assertEquals(2, w.chunks().size());
        Chunk again = new Chunk(3, 69);
        w.addChunk(again);
        assertSame(again, w.chunk(3, 69));
    }

    private static Medidor.Table table(int view) throws Exception {
        Medidor.Table t = new Medidor.Table(42, view, new Medidor.Memory()).enter(view);
        t.p.mode = GameMode.ESPECTADOR;
        t.s.config.difficulty = 1;
        return t;
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3, 4})
    void t65_vizinhancaIgualAPercorrerALista(int seed) throws Exception {
        ServerWorld w = table(2).p.world;
        Random r = new Random(seed);
        List<Entity> all = new ArrayList<>();
        for (int i = 0; i < 150; i++) {
            Mob m = new Mob(w, EntityType.VACA);
            m.pos(r.nextDouble() * 90 - 45, 90, r.nextDouble() * 90 - 45);
            all.add(m);
        }
        Crowd c = new Crowd();
        c.begin(all);
        for (int k = 0; k < 300; k++) {
            Entity e = all.get(r.nextInt(all.size()));
            // passos curtos e, de vez em quando, um salto para longe
            boolean far = r.nextInt(5) == 0;
            e.pos(far ? r.nextDouble() * 5000 - 2500 : e.x + r.nextDouble() - .5, 90, far ? r.nextDouble() * 90 - 45 : e.z + r.nextDouble() - .5);
            c.moved(e);
            double x = r.nextDouble() * 90 - 45, z = r.nextDouble() * 90 - 45, d = r.nextInt(15);
            List<Entity> got = new ArrayList<>();
            for (int i = 0, n = c.around(x, z, d); i < n; i++) if (Math.hypot(c.found[i].x - x, c.found[i].z - z) <= d) got.add(c.found[i]);
            assertEquals(all.stream().filter(q -> Math.hypot(q.x - x, q.z - z) <= d).toList(), got);
        }
        c.end();
        assertEquals(all.size(), c.around(0, 0, 1), "fora do tick olha todos");
    }

    @Test
    void t65_itensEspalhadosNaoSeProcuramUnsAosOutros() throws Exception {
        Medidor.Table t = table(3);
        ServerWorld w = t.p.world;
        for (int i = 0; i < 400; i++) {
            ItemDrop d = new ItemDrop(w, ItemStack.of("osso", 1));
            d.pos(t.p.x + i % 20 * 3 - 30, 200, t.p.z + i / 20 * 3 - 30);
            d.pickDelay = 30000;
            w.spawn(d);
        }
        t.tick();
        long before = w.crowd.visits;
        for (int i = 0; i < 20; i++) t.tick();
        long n = w.crowd.visits - before;
        // percorrer a lista seriam 160 mil visitas por segundo
        assertTrue(n > 0 && n < 400 * 40, "visitas " + n);
    }

    @Test
    void t65_iguaisLadoALadoAindaSeJuntam() throws Exception {
        Medidor.Table t = table(3);
        ServerWorld w = t.p.world;
        int x = MathX.floor(t.p.x), z = MathX.floor(t.p.z);
        for (int dx = -3; dx <= 3; dx++) for (int dz = -3; dz <= 3; dz++) w.set(x + dx, 180, z + dz, Blocks.PEDRA);
        for (int i = 0; i < 10; i++) {
            ItemDrop d = new ItemDrop(w, ItemStack.of("osso", 1));
            d.pos(x + .1 + i * .05, 181, z + .5);
            w.spawn(d);
        }
        for (int i = 0; i < 45; i++) t.tick();
        var l = w.entities().stream().filter(e -> e instanceof ItemDrop).map(e -> (ItemDrop) e).toList();
        assertEquals(1, l.size());
        assertEquals(10, l.get(0).stack.count());
    }

    @Test
    void t65_chunksMaisPertoSaemPrimeiroEAosPoucos() throws Exception {
        Medidor.Table t = new Medidor.Table(42, 6, new Medidor.Memory()).enter(6);
        t.p.mode = GameMode.ESPECTADOR;
        while (!t.jobs.isEmpty()) t.jobs.poll().run();
        t.go(t.p.world, 9000.5, 150, 9000.5);
        int cx = 9000 >> 4, cz = 9000 >> 4, all = 0, last = 0;
        List<long[]> order = new ArrayList<>();
        while (t.c.poll() != null) { }
        for (int i = 0; i < 400 && all < 137; i++) {
            t.s.tick();
            assertTrue(t.jobs.size() <= 25, "pedidos de uma vez: " + t.jobs.size());
            t.work(3);
            int sent = 0;
            for (Packet m = t.c.poll(); m != null; m = t.c.poll()) {
                if (m instanceof Packets.Teleport k) t.c.send(new Packets.TpAck(k.seq()));
                if (!(m instanceof Packets.ChunkData c)) continue;
                sent++;
                int d = (c.cx() - cx) * (c.cx() - cx) + (c.cz() - cz) * (c.cz() - cz);
                // empates e o que ja estava na fila podem trocar de lugar, mas nunca o longe antes do perto
                assertTrue(d >= last - 8, "chunk a " + d + " depois de um a " + last);
                last = Math.max(last, d);
            }
            assertTrue(sent <= 5, "enviou " + sent + " num tick");
            all += sent;
        }
        assertEquals(137, all, "tudo a vista chega");
    }

    @Test
    void t65_irEVoltarNaoEnche() throws Exception {
        Medidor.Table t = table(3);
        ServerWorld w = t.p.world;
        double x = t.p.x, z = t.p.z;
        int[] peak = new int[2];
        for (int trip = 0; trip < 24; trip++) {
            t.go(w, x + (trip % 2 == 0 ? 600 : 0), 150, z);
            for (int i = 0; i < 420; i++) {
                t.work(4);
                t.tick();
            }
            // depois de sair, o lado de la foi solto: sobra so o que esta em volta
            assertTrue(w.chunks().size() <= 81 + 9, "chunks " + w.chunks().size());
            assertTrue(((Collection<?>) peek(t.p, ServerPlayer.class, "sent")).size() <= 81);
            assertTrue(((Map<?, ?>) peek(t.p, ServerPlayer.class, "known")).size() <= w.entities().size());
            assertTrue(((Collection<?>) peek(w, ServerWorld.class, "requested")).size() <= 24);
            int keep = ((Map<?, ?>) peek(w, ServerWorld.class, "idleChunks")).size() + ((Map<?, ?>) peek(w, ServerWorld.class, "fires")).size() + ((Collection<?>) peek(w, ServerWorld.class, "due")).size();
            int asleep = ((Map<?, ?>) peek(w, ServerWorld.class, "dormant")).values().stream().mapToInt(l -> ((List<?>) l).size()).sum();
            int half = trip < 12 ? 0 : 1;
            peak[half] = Math.max(peak[half], keep + asleep + w.entities().size() + w.chunks().size());
        }
        assertTrue(peak[1] <= peak[0] * 1.3 + 20, "a memoria cresce a cada ida: " + peak[0] + " -> " + peak[1]);
    }

    @Test
    void t65_soGravaOQueMudou() throws Exception {
        Medidor.Memory v = new Medidor.Memory();
        Medidor.Table t = new Medidor.Table(42, 3, v).enter(3);
        ServerWorld w = t.p.world;
        int x = MathX.floor(t.p.x), z = MathX.floor(t.p.z);
        w.requireAround(x + 32, z, 3);
        for (int i = 0; i < 5; i++) w.set(x + i * 16, 200, z, Blocks.PEDRA);
        t.s.saveAll();
        assertEquals(5, chunks(v));
        v.names.clear();
        t.s.saveAll();
        assertEquals(0, chunks(v));
        // outro servidor abre, le os mesmos chunks e so regrava o que alguem mexer
        Medidor.Table o = new Medidor.Table(42, 3, v);
        ServerWorld q = o.s.world(0);
        q.requireAround(x + 32, z, 3);
        assertEquals(Blocks.PEDRA, q.block(x + 16, 200, z));
        o.s.saveAll();
        assertEquals(0, chunks(v));
        q.set(x + 16, 200, z, Blocks.AR);
        o.s.saveAll();
        assertEquals(1, chunks(v));
    }

    private static long chunks(Medidor.Memory v) { return v.names.stream().filter(n -> n.endsWith(".vxc")).count(); }

    @Test
    void t65_situacaoIgualNaoSeRepete() throws Exception {
        Medidor.Table t = table(2);
        for (int i = 0; i < 100; i++) t.tick();
        int n = 0;
        for (int i = 0; i < 80; i++) n += stats(t);
        assertTrue(n >= 1 && n <= 3, "enviou " + n);
        t.p.xp += 1;
        n = 0;
        for (int i = 0; i < 4; i++) n += stats(t);
        assertEquals(1, n, "mudanca sai em ate 4 ticks");
    }

    private static int stats(Medidor.Table t) {
        t.s.tick();
        int n = 0;
        for (Packet m = t.c.poll(); m != null; m = t.c.poll()) if (m instanceof Packets.Stats) n++;
        return n;
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3})
    void t65_caminhoContinuaAndavelEInteiro(int seed) throws Exception {
        World w = new World(0);
        for (int cx = -2; cx <= 1; cx++) for (int cz = -2; cz <= 1; cz++) w.addChunk(new Chunk(cx, cz));
        Random r = new Random(seed);
        for (int x = -30; x < 30; x++) for (int z = -30; z < 30; z++) {
            w.set(x, 10, z, Blocks.PEDRA);
            if (r.nextInt(5) == 0) w.set(x, 11, z, r.nextBoolean() ? Blocks.PEDRA : Blocks.CERCA);
        }
        ServerWorld sw = table(2).p.world;
        Mob m = new Mob(sw, EntityType.VACA);
        w.set(0, 11, 0, Blocks.AR);
        m.pos(.5, 11, .5);
        int found = 0;
        for (int k = 0; k < 40; k++) {
            var p = Pathfinder.find(w, m, r.nextInt(40) - 20 + .5, 11, r.nextInt(40) - 20 + .5, 350);
            if (p == null) continue;
            found++;
            int[] at = {0, 11, 0};
            for (int[] c : p) {
                assertEquals(1, Math.abs(c[0] - at[0]) + Math.abs(c[2] - at[2]));
                assertTrue(c[1] - at[1] <= 1 && at[1] - c[1] <= 3);
                assertTrue(Pathfinder.walkable(w, c[0], c[1], c[2], 2));
                at = c;
            }
        }
        assertTrue(found > 10);
    }

    @Test
    void t65_luzComLampadasNaBordaNaoDependeDaOrdem() {
        Generator g = Generator.of(0, 42);
        long[] h = new long[3];
        for (int k = 0; k < 3; k++) {
            World w = new World(0);
            List<Chunk> l = new ArrayList<>();
            for (int i = 0; i < 9; i++) {
                Chunk c = g.generate(i % 3, i / 3).chunk();
                int top = c.top(15, 15) + 1;
                c.set(15, top, 15, i % 2 == 0 ? Blocks.LUME_AZUL.id : Blocks.LUME_ROSA.id);
                c.set(0, top, 0, Blocks.TOCHA.id);
                l.add(c);
            }
            java.util.Collections.shuffle(l, new Random(k));
            for (Chunk c : l) w.addChunk(c);
            for (Chunk c : l) h[k] += java.util.Arrays.hashCode(c.light) * (c.cx * 31L + c.cz + 1);
        }
        assertEquals(h[0], h[1]);
        assertEquals(h[0], h[2]);
    }

    @Test
    void t65_listaDeJogadoresAcompanhaQuemTrocaDeMundo() throws Exception {
        Medidor.Table t = table(2);
        ServerWorld a = t.s.world(0), b = t.s.world(1);
        assertEquals(List.of(t.p), a.players());
        assertSame(a.players(), a.players(), "sem lista nova a cada pergunta");
        b.requireAround(0, 0, 1);
        t.go(b, .5, 90, .5);
        assertEquals(List.of(), a.players());
        assertEquals(List.of(t.p), b.players());
        t.c.close("tchau");
        t.tick();
        assertEquals(List.of(), b.players());
    }
}
