package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.gen.Generator;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerWorld;
import br.vortex.world.Biome;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 1 a 4, 37, 38 e 39: mundo, chunks e salvamento. */
class WorldTest {
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 42, 777, -5, 20260101, 987654321L, Long.MAX_VALUE, Long.MIN_VALUE})
    void t01_criaMundoComPontoInicialSeguro(long seed, @TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(seed), d);
        double[] q = s.spawnPoint();
        int x = (int) Math.floor(q[1]), y = (int) q[2], z = (int) Math.floor(q[3]);
        ServerWorld w = s.world(0);
        assertTrue(w.block(x, y - 1, z).solid, "sem chao");
        assertFalse(w.block(x, y, z).solid || w.block(x, y + 1, z).solid, "preso em bloco");
        assertFalse(w.block(x, y, z).fluid(), "dentro d'agua");
        assertTrue(Files.exists(d.resolve("regras.properties")));
        Bot b = Bot.join(s, "Ana");
        assertTrue(b.p.alive());
        assertFalse(b.p.collides(w));
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 42, 777, -5, 99, 1234, 5555, 31337})
    void t02_chunkEIgualParaAMesmaSemente(long seed) {
        for (int dim = 0; dim < 2; dim++) {
            Generator a = Generator.of(dim, seed), b = Generator.of(dim, seed), o = Generator.of(dim, seed + 1);
            boolean differs = false;
            for (int i = 0; i < 6; i++) {
                int cx = i * 7 - 20, cz = 13 - i * 5;
                Chunk p = a.generate(cx, cz).chunk(), q = b.generate(cx, cz).chunk();
                assertArrayEquals(p.blocks, q.blocks);
                assertArrayEquals(p.biomes, q.biomes);
                for (int k = 0; k < 5 * 256; k++) assertEquals(Blocks.ROCHA_RAIZ.id, Blocks.id(p.blocks[k]), "base sem rocha-raiz");
                differs |= !Arrays.equals(p.blocks, o.generate(cx, cz).chunk().blocks);
            }
            assertTrue(differs, "sementes diferentes deram o mesmo mundo");
        }
    }

    @Test
    void t02_vizinhosNaoTemArvoresCortadas() {
        // todo bloco de folha perto da borda existe tambem quando o vizinho e gerado em outra ordem
        Generator a = Generator.of(0, 42), b = Generator.of(0, 42);
        Chunk[] x = new Chunk[9], y = new Chunk[9];
        for (int i = 0; i < 9; i++) x[i] = a.generate(i % 3, i / 3).chunk();
        for (int i = 8; i >= 0; i--) y[i] = b.generate(i % 3, i / 3).chunk();
        for (int i = 0; i < 9; i++) assertArrayEquals(x[i].blocks, y[i].blocks);
    }

    @Test
    void t02_todosOsBiomasExistem() {
        for (int dim = 0; dim < 2; dim++) {
            Set<Biome> seen = EnumSet.noneOf(Biome.class);
            for (long seed : new long[]{42, 7}) {
                Generator g = Generator.of(dim, seed);
                if (g instanceof br.vortex.gen.OverworldGen o) for (int x = -4000; x <= 4000; x += 50) for (int z = -4000; z <= 4000; z += 50) seen.add(o.biome(x, z));
                else for (int i = 0; i < 120; i++) for (byte k : g.generate(i % 12 * 14 - 80, i / 12 * 14 - 70).chunk().biomes) seen.add(Biome.of(k));
            }
            for (Biome b : Biome.values()) if (b.braseiro() == (dim == 1)) assertTrue(seen.contains(b), "bioma nunca aparece: " + b);
        }
    }

    static java.util.stream.Stream<org.junit.jupiter.params.provider.Arguments> newSites() {
        return java.util.stream.Stream.of("farol", "acampamento", "palafita", "mina").flatMap(k -> java.util.stream.LongStream.of(7, 42, 99, -5, 1234).mapToObj(s -> org.junit.jupiter.params.provider.Arguments.of(k, s)));
    }

    /** Baus com saque, moradores com lugar para pe e, onde ha escada, caminho inteiro de cima a baixo. */
    @ParameterizedTest
    @org.junit.jupiter.params.provider.MethodSource("newSites")
    void t11_construcaoInteiraEUtil(String kind, long seed) {
        var g = (br.vortex.gen.OverworldGen) Generator.of(0, seed);
        var s = g.sites().nearest(kind, 0, 0, 14);
        assertNotNull(s, "nenhuma por perto");
        java.util.Map<Long, Generator.Result> m = new java.util.HashMap<>();
        for (int x = s.x() - 18 >> 4; x <= s.x() + 18 >> 4; x++) for (int z = s.z() - 18 >> 4; z <= s.z() + 18 >> 4; z++) m.put((long) x << 32 | z & 0xffffffffL, g.generate(x, z));
        int chests = 0, full = 0, people = 0, ladder = 0;
        for (var r : m.values()) {
            for (var c : r.chunk().containers.values()) {
                chests++;
                if (c.total() > 0) full++;
            }
            for (var p : r.spawns()) {
                int x = (int) Math.floor(p.x()), y = (int) p.y(), z = (int) Math.floor(p.z());
                assertFalse(at(m, x, y, z).solid, p.kind() + " preso");
                assertFalse(at(m, x, y + 1, z).solid, p.kind() + " preso");
                assertTrue(at(m, x, y - 1, z).solid, p + " sem chao, local " + s + " bloco " + at(m, x, y - 1, z).key);
                people++;
            }
        }
        assertTrue(chests >= 1 && full == chests, "baus " + chests + ", com saque " + full);
        assertTrue(people >= 1);
        int lx = s.x() + (kind.equals("farol") ? 2 : kind.equals("mina") ? 1 : 0), lz = s.z() + (kind.equals("mina") ? 1 : kind.equals("palafita") ? -6 : 0);
        int from = switch (kind) { case "farol" -> s.y() + 21; case "mina", "palafita" -> s.y() - 1; default -> 0; };
        for (int y = from; y > 0 && at(m, lx, y, lz) == Blocks.ESCADA_MAO; y--) ladder++;
        assertTrue(ladder >= switch (kind) { case "farol" -> 22; case "mina" -> 18; case "palafita" -> 1; default -> 0; }, "escada " + ladder);
        if (from > 0) for (int h = 1; h <= 2; h++) assertFalse(at(m, lx, from + h, lz).solid, "saida da escada tampada");
    }

    private static br.vortex.world.Block at(java.util.Map<Long, Generator.Result> m, int x, int y, int z) {
        return Blocks.of(m.get((long) (x >> 4) << 32 | (z >> 4) & 0xffffffffL).chunk().get(x & 15, y, z & 15));
    }

    @Test
    void t02_minerioDeTodosOsTiposEmAlgumLugar() {
        for (int dim = 0; dim < 2; dim++) {
            Generator g = Generator.of(dim, 42);
            int[] n = new int[1024];
            for (int i = 0; i < 160; i++) for (short s : g.generate(i % 16 * 9 - 60, i / 16 * 9 - 40).chunk().blocks) n[Blocks.id(s)]++;
            for (var b : Blocks.all()) if (b.key.startsWith("minerio_")) {
                boolean hell = b.key.contains("rubi") || b.key.contains("vortex") || b.key.contains("brasa");
                if (hell == (dim == 1)) assertTrue(n[b.id] > 0, "sem " + b.key);
            }
        }
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t03_t04_salvaECarregaTudo(RepetitionInfo k, @TempDir Path d) throws Exception {
        int n = k.getCurrentRepetition();
        GameServer s = new GameServer(Bot.config(100 + n), d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        w.set(x + 2, y, z, Blocks.BAU);
        w.container(x + 2, y, z).slots[n] = new ItemStack(br.vortex.item.Items.get("espada_ferro"), 1, 17, n % 5);
        for (int i = 0; i < n * 3; i++) w.set(x - 4 + i % 9, y + 1 + i / 9, z + 4, Blocks.TABUA_IPE);
        b.p.inv.slots[5] = ItemStack.of("turmalina", n);
        b.p.level = n;
        b.p.xp = 3;
        b.p.food = 11;
        b.p.skills[1] = n % 4;
        b.p.bed = new double[]{0, x + .5, y + .5, z + .5};
        var cow = b.mob(EntityType.VACA, 3, 3);
        cow.persistent = true;
        b.tick(3);
        s.time = 5000 + n;
        double px = b.p.x, py = b.p.y;
        s.stop();
        GameServer r = new GameServer(ServerConfig.load(d), d);
        assertEquals(5000 + n, r.time, 1);
        Bot c = Bot.join(r, "Ana");
        assertEquals(px, c.p.x, .01);
        assertEquals(py, c.p.y, .2);
        assertEquals(n, c.has("turmalina"));
        assertEquals(n, c.p.level);
        assertEquals(3, c.p.xp);
        assertEquals(11, c.p.food, .5);
        assertEquals(n % 4, c.p.skills[1]);
        assertNotNull(c.p.bed);
        ItemStack i = c.p.world.container(x + 2, y, z).slots[n];
        assertEquals("espada_ferro", i.item().key);
        assertEquals(17, i.wear());
        assertEquals(n % 5, i.plus());
        for (int q = 0; q < n * 3; q++) assertEquals(Blocks.TABUA_IPE, c.p.world.block(x - 4 + q % 9, y + 1 + q / 9, z + 4));
        c.tick(2);
        assertEquals(1, c.p.world.entities().stream().filter(e -> e.type == EntityType.VACA && e.dist2(x + 3.5, y, z + 3.5) < 16).count(), "a vaca precisa voltar uma unica vez");
        r.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t37_mundoGrandeCarrega(RepetitionInfo k, @TempDir Path d) throws Exception {
        ServerConfig cfg = Bot.config(k.getCurrentRepetition());
        GameServer s = new GameServer(cfg, d);
        ServerWorld w = s.world(0);
        for (int i = 0; i < 300; i++) {
            Chunk c = w.require(i % 20 - 10, i / 20 - 7);
            w.set((c.cx << 4) + 3, 110, (c.cz << 4) + 5, Blocks.TIJOLO);
        }
        s.stop();
        long t = System.nanoTime();
        GameServer r = new GameServer(ServerConfig.load(d), d);
        for (int i = 0; i < 300; i++) assertEquals(Blocks.TIJOLO, r.world(0).require(i % 20 - 10, i / 20 - 7) == null ? null : r.world(0).block((i % 20 - 10 << 4) + 3, 110, (i / 20 - 7 << 4) + 5));
        long ms = (System.nanoTime() - t) / 1_000_000;
        assertTrue(ms < 15_000, "300 chunks em " + ms + " ms");
        r.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t38_fechamentoInesperadoNaoPerdeOQueFoiSalvo(RepetitionInfo k, @TempDir Path d, @TempDir Path copia) throws Exception {
        GameServer s = new GameServer(Bot.config(42), d);
        Bot b = Bot.join(s, "Ana").arena();
        int x = b.bx(), y = b.by(), z = b.bz();
        b.p.world.set(x + 1, y, z, Blocks.TIJOLO);
        b.hold("turmalina", 7);
        s.saveAll();
        s.store.flush();
        // trabalho ainda nao salvo, e o processo "morre": copiamos a pasta como esta no disco
        b.p.world.set(x + 2, y, z, Blocks.TIJOLO);
        try (var f = Files.walk(d)) {
            for (Path p : (Iterable<Path>) f::iterator) {
                Path t = copia.resolve(d.relativize(p).toString());
                if (Files.isDirectory(p)) Files.createDirectories(t);
                else Files.copy(p, t);
            }
        }
        // gravacao interrompida no meio deixa um .tmp pela metade
        Files.write(copia.resolve("mundo.dat.tmp"), new byte[k.getCurrentRepetition() * 3]);
        Files.write(copia.resolve(SaveStore.chunkName(0, x >> 4, z >> 4) + ".tmp"), new byte[40]);
        GameServer r = new GameServer(ServerConfig.load(copia), copia);
        Bot c = Bot.join(r, "Ana");
        assertEquals(Blocks.TIJOLO, c.p.world.block(x + 1, y, z));
        assertEquals(Blocks.AR, c.p.world.block(x + 2, y, z));
        assertEquals(7, c.has("turmalina"));
        r.stop();
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(strings = {"zerado", "truncado", "bit", "cabecalho", "vazio", "lixo", "tamanho", "ausente", "meio", "fim"})
    void t39_corrompidoVoltaDaCopia(String how, @TempDir Path d) throws Exception {
        try (SaveStore s = new SaveStore(d)) {
            s.write("a.dat", new Tag().put("v", 1).put("texto", "primeira"));
            s.write("a.dat", new Tag().put("v", 2).put("texto", "segunda"));
            Path f = d.resolve("a.dat");
            byte[] b = Files.readAllBytes(f);
            switch (how) {
                case "zerado" -> Arrays.fill(b, (byte) 0);
                case "truncado" -> b = Arrays.copyOf(b, b.length - 5);
                case "bit" -> b[b.length / 2] ^= 4;
                case "cabecalho" -> b[0]++;
                case "vazio" -> b = new byte[0];
                case "lixo" -> new java.util.Random(1).nextBytes(b);
                case "tamanho" -> b[9] ^= 0x55;
                case "meio" -> Arrays.fill(b, 12, 20, (byte) 7);
                case "fim" -> b = Arrays.copyOf(b, b.length + 9);
                default -> { }
            }
            if (how.equals("ausente")) Files.delete(f);
            else Files.write(f, b);
            Tag t = s.read("a.dat");
            assertNotNull(t);
            assertEquals(1, t.i("v", 0));
            assertEquals("primeira", t.s("texto", ""));
            assertEquals(1, s.recovered());
            // depois de recuperado, volta a gravar normalmente
            s.write("a.dat", new Tag().put("v", 3));
            assertEquals(3, s.read("a.dat").i("v", 0));
        }
    }

    @Test
    void t39_mundoAbreMesmoComTudoEstragado(@TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(42), d);
        Bot b = Bot.join(s, "Ana").arena();
        b.tick(2);
        s.stop();
        try (var f = Files.walk(d)) {
            for (Path p : (Iterable<Path>) f.filter(q -> q.toString().endsWith(".dat") || q.toString().endsWith(".vxc") || q.toString().endsWith(".bak"))::iterator) Files.write(p, new byte[]{1, 2, 3});
        }
        GameServer r = new GameServer(ServerConfig.load(d), d);
        Bot c = Bot.join(r, "Ana");
        assertTrue(c.p.alive());
        assertEquals(42, r.config.seed, "a semente vem das regras mesmo sem mundo.dat");
        assertTrue(((br.vortex.save.SaveStore) r.store).lost() > 0);
        r.stop();
    }

    @Test
    void t03_mesmoMundoNaoAbreDuasVezes(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        assertThrows(IOException.class, () -> Bot.server(d));
        s.stop();
        Bot.server(d).stop();
    }

    @Test
    void t03_modosERegrasSobrevivem(@TempDir Path d) throws Exception {
        for (GameMode m : GameMode.values()) {
            ServerConfig c = Bot.config(9);
            c.name = "Várzea #" + m + " = teste";
            c.mode = m;
            c.reviveItems = new java.util.ArrayList<>(List.of("totem_batata"));
            c.ops.add("ana");
            c.save(d);
            ServerConfig r = ServerConfig.load(d);
            assertEquals(c.name, r.name);
            assertEquals(m, r.mode);
            assertEquals(List.of("totem_batata"), r.reviveItems);
            assertTrue(r.ops.contains("ana"));
        }
        Files.writeString(d.resolve("regras.properties"), "dificuldade=abc\nmax_jogadores=-3\ndistancia_visao=999\nrenascimento.itens=nada,totem_batata\n");
        ServerConfig r = ServerConfig.load(d);
        assertEquals(2, r.difficulty);
        assertEquals(1, r.maxPlayers);
        assertEquals(24, r.viewDistance);
        assertEquals(List.of("totem_batata"), r.reviveItems);
    }

    @Test
    void t04_chunkDescarregadoVoltaComBauEBicho(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        w.set(x, y, z + 3, Blocks.BAU);
        w.container(x, y, z + 3).slots[0] = ItemStack.of("moeda", 33);
        var pig = b.mob(EntityType.PORCO, 2, 2);
        pig.persistent = true;
        b.tick(1);
        b.p.mode = GameMode.CRIATIVO;
        b.tp(w, x + 600, 110, z);
        b.until(900, () -> w.chunkAt(x, z) == null, "descarregar");
        assertEquals(0, w.entities().stream().filter(e -> !e.removed && e.type == EntityType.PORCO && e.dist2(x, y, z) < 400).count());
        w.requireAround(x, z, 1);
        b.tp(w, x + .5, y, z + .5);
        b.tick(2);
        assertEquals(33, w.container(x, y, z + 3).slots[0].count());
        assertEquals(1, w.entities().stream().filter(e -> e.type == EntityType.PORCO && e.dist2(x, y, z) < 900).count());
        s.stop();
    }

    @Test
    void t02_luzCoerente() {
        World w = new World(0) {
            @Override
            protected void changed(int x, int y, int z, int a, int b) {}
        };
        Generator g = Generator.of(0, 42);
        for (int x = 0; x < 3; x++) for (int z = 0; z < 3; z++) w.addChunk(g.generate(x, z).chunk());
        int x = 24, z = 24, y = 118;
        assertEquals(15, w.skyLight(x, y, z));
        w.set(x, y, z, Blocks.LANTERNA);
        int near = w.blockLight(x + 1, y, z), far = w.blockLight(x + 6, y, z);
        assertTrue(near > far && far > 0, near + " " + far);
        w.set(x, y, z, Blocks.AR);
        assertEquals(0, w.blockLight(x + 1, y, z));
        // caixa fechada fica escura e volta a clarear quando abre
        for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++) for (int dz = -1; dz <= 1; dz++) if (dx != 0 || dy != 0 || dz != 0) w.set(x + dx, y + dy, z + dz, Blocks.PEDRA);
        assertEquals(0, w.skyLight(x, y, z));
        w.set(x, y + 1, z, Blocks.AR);
        assertEquals(15, w.skyLight(x, y, z));
    }
}
