package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.gen.Generator;
import br.vortex.gen.OverworldGen;
import br.vortex.item.ItemStack;
import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Layer;
import br.vortex.world.World;
import br.vortex.world.coords.ChunkPos;
import br.vortex.world.coords.WorldCoords;
import br.vortex.world.gen.CaveGenerator;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Mundo sem fim em X e Z: contas de coordenadas, geracao repetivel, gravacao, cavernas e camadas. */
class InfiniteWorldTest {
    // ---- 43: coordenadas

    @ParameterizedTest
    @CsvSource({"0,0,0", "15,0,15", "16,1,0", "31,1,15", "-1,-1,15", "-16,-1,0", "-17,-2,15", "-32,-2,0", "5000,312,8", "-5000,-313,8",
        "29999999,1874999,15", "-30000000,-1875000,0", "4294967296,268435456,0", "-4294967297,-268435457,15", "9223372036854775807,576460752303423487,15", "-9223372036854775808,-576460752303423488,0"})
    void t43_blocoParaChunk(long block, long chunk, int local) {
        assertEquals(chunk, WorldCoords.worldToChunk(block));
        assertEquals(local, WorldCoords.worldToLocal(block));
        assertEquals(block, WorldCoords.chunkToWorld(chunk, local));
    }

    @Test
    void t43_posicaoDeChunkNaoColide() {
        Set<Integer> hashes = new HashSet<>();
        for (int x = -40; x < 40; x++) for (int z = -40; z < 40; z++) {
            ChunkPos p = new ChunkPos(x, z);
            assertEquals(p, ChunkPos.ofBlock(x * 16L + 3, z * 16L + 15));
            hashes.add(p.hashCode() & 0xffff);
        }
        assertTrue(hashes.size() > 5500, "espalhamento ruim: " + hashes.size());
        assertThrows(ArithmeticException.class, () -> ChunkPos.ofBlock(Long.MAX_VALUE, 0));
    }

    @ParameterizedTest
    @CsvSource({"0,S", "45,SO", "90,O", "135,NO", "180,N", "225,NE", "270,L", "315,SE", "-90,L", "-180,N", "359,S", "720,S", "-22,S", "100,O"})
    void t43_pontoCardeal(double yaw, String want) { assertEquals(want, WorldCoords.cardinal(yaw)); }

    // ---- 44: determinismo e gravacao

    @ParameterizedTest
    @CsvSource({"1,0,0", "42,-1,-1", "42,312,0", "42,-313,77", "7,1000,-1000", "-9,62500,62500", "99,-250000,125000", "5,1874000,-1874000", "31337,-1874000,1874000", "123456789012345,3,-3"})
    void t44_mesmoChunkEmQualquerOrdem(long seed, int cx, int cz) {
        for (int dim = 0; dim < 2; dim++) {
            Generator a = Generator.of(dim, seed), b = Generator.of(dim, seed);
            Chunk p = a.generate(cx, cz).chunk();
            for (int i = 8; i >= 0; i--) b.generate(cx - 1 + i % 3, cz - 1 + i / 3);
            Chunk q = b.generate(cx, cz).chunk();
            assertArrayEquals(p.blocks, q.blocks);
            assertArrayEquals(p.biomes, q.biomes);
            assertFalse(Arrays.equals(p.blocks, a.generate(cx + 1, cz).chunk().blocks), "terreno repetido longe da origem");
        }
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t44_viajaEVoltaComAsMudancas(RepetitionInfo r, @TempDir Path d) throws Exception {
        int n = r.getCurrentRepetition();
        GameServer s = new GameServer(Bot.config(500 + n), d);
        ServerWorld w = s.world(0);
        Bot b = Bot.join(s, "Ana");
        int x = (n % 2 == 0 ? 1 : -1) * n * 37 - 3, z = (n % 3 - 1) * 900 + 5, cx = x >> 4, cz = z >> 4;
        w.requireAround(x, z, 1);
        b.p.teleport(w, x + .5, 120, z + .5);
        b.tick(2);
        int[][] at = {{x, 10, z}, {x, 70, z}, {x + 1, 180, z}, {x, 254, z}};
        Block[] put = {Blocks.TIJOLO, Blocks.TABUA_IPE, Blocks.LANTERNA, Blocks.PEDRA_LAVRADA};
        for (int i = 0; i < 4; i++) w.set(at[i][0], at[i][1], at[i][2], put[i]);
        w.set(x + 2, 71, z, Blocks.BAU);
        w.container(x + 2, 71, z).slots[n] = ItemStack.of("turmalina", n);
        Chunk before = w.chunk(cx, cz);
        assertTrue(before.modified);
        // so os chunks vizinhos intactos servem de prova de que o terreno renasce igual
        Chunk far = w.require(cx + 3, cz + 3);
        short[] wild = far.blocks.clone();

        b.p.teleport(w, x + 5000.5, 120, z + .5);
        for (int i = 0; i < 900 && (w.chunk(cx, cz) != null || w.chunk(cx + 3, cz + 3) != null); i++) b.tick(1);
        assertNull(w.chunk(cx, cz), "chunk distante continua na memoria");
        // ja fora da memoria, espera a gravacao conjunta; quem voltar antes dela encontra tudo
        if (n % 2 == 0) {
            w.require(cx, cz);
            assertEquals(put[0], w.block(x, 10, z));
            for (int i = 0; i < 900 && w.chunk(cx, cz) != null; i++) b.tick(1);
        }
        s.saveAll();
        s.store.flush();
        Path file = d.resolve(SaveStore.chunkName(0, cx, cz));
        assertTrue(Files.exists(file));
        assertFalse(Files.exists(file.resolveSibling(file.getFileName() + ".tmp")), "sobrou temporario");
        byte[] raw = Files.readAllBytes(file);
        assertEquals(0x1f, raw[12] & 0xff);
        assertEquals(0x8b, raw[13] & 0xff, "o conteudo precisa ser GZIP");
        // uma planta pode ter crescido la; sem isso, nada a gravar
        if (Arrays.equals(wild, far.blocks)) assertFalse(Files.exists(d.resolve(SaveStore.chunkName(0, cx + 3, cz + 3))), "chunk intacto nao precisa de arquivo");

        w.requireAround(x, z, 1);
        for (int i = 0; i < 4; i++) assertEquals(put[i], w.block(at[i][0], at[i][1], at[i][2]), "sumiu em y=" + at[i][1]);
        assertEquals(n, w.container(x + 2, 71, z).slots[n].count());
        Chunk c = w.chunk(cx, cz);
        assertNotSame(before, c);
        Generator.Result fresh = w.gen.generate(cx, cz);
        for (int y = 0; y < 9; y++) for (int i = 0; i < 256; i++) assertEquals(fresh.chunk().at(y << 8 | i), c.at(y << 8 | i));
        assertArrayEquals(wild, w.gen.generate(cx + 3, cz + 3).chunk().blocks);
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(ints = {5_000_000, -5_000_000, 16_777_217, -16_777_217, 29_000_000, -29_000_000, 1_000_003, -999_999, 25_000_000, -25_000_000})
    void t44_mundoVivoMuitoLonge(int far, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        ServerWorld w = s.world(0);
        Bot b = Bot.join(s, "Ana");
        int z = -far + 11;
        w.requireAround(far, z, 1);
        int y = w.ground(far, z);
        if (y < 0) y = World.SEA + 2;
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) {
            w.set(far + dx, 219, z + dz, Blocks.PEDRA);
            for (int h = 220; h < 224; h++) w.set(far + dx, h, z + dz, Blocks.AR);
        }
        b.p.teleport(w, far + .5, 220, z + .5);
        b.tick(10);
        assertEquals(far + .5, b.p.x, 1e-6);
        assertEquals(220, b.p.y, .01, "deveria estar de pe no piso");
        assertEquals(15, w.skyLight(far, 220, z));
        w.set(far + 1, 220, z, Blocks.TOCHA);
        assertTrue(w.blockLight(far, 220, z) >= 10, "luz nao funciona longe da origem");

        for (int i = 0; i < 400 && w.chunk((far >> 4) + 3, z >> 4) == null; i++) {
            b.tick(1);
            Thread.sleep(2);
        }
        assertNotNull(w.chunk((far >> 4) + 3, z >> 4), "o terreno em volta nao chegou");
        s.stop();
    }

    @Test
    void t44_colunaGuardaSoOQueUsa() {
        Chunk c = new Chunk(-3, 9);
        assertEquals(16, c.height());
        assertEquals(0, c.get(4, 200, 4));
        assertEquals(0xf000, c.lightAt(Chunk.idx(4, 200, 4)));
        c.set(4, 200, 4, 0);
        assertEquals(16, c.height(), "gravar ar nao ocupa memoria");
        c.set(4, 200, 4, Blocks.PEDRA.id);
        assertEquals(208, c.height());
        assertEquals(200, c.top(4, 4));
        c.set(4, 200, 4, 0);
        assertEquals(16, c.trim().height());
        c.set(0, 255, 0, Blocks.PEDRA.id);
        assertEquals(256, c.height());
    }

    // ---- 45: cavernas e camadas

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 42, 777, -5, 99, 1234, 5555, 31337})
    void t45_cavernaContinuaNaDivisaDosChunks(long seed) {
        OverworldGen g = new OverworldGen(seed);
        int cross = 0;
        for (int i = 0; i < 24; i++) {
            int cx = i * 5 - 60, cz = 40 - i * 7;
            byte[] a = g.caves(cx, cz), b = g.caves(cx + 1, cz), c = g.caves(cx, cz + 1);
            int side = CaveGenerator.SIDE * CaveGenerator.SIDE, top = Math.min(a.length, Math.min(b.length, c.length)) / side;
            for (int y = 0; y < top; y++)
                for (int k = 0; k < 16; k++) {
                    // o que um chunk ve no vizinho e exatamente o que o vizinho gera
                    byte here = a[CaveGenerator.index(15, y, k)], there = b[CaveGenerator.index(0, y, k)];
                    assertEquals(there, a[CaveGenerator.index(16, y, k)]);
                    assertEquals(here, b[CaveGenerator.index(-1, y, k)]);
                    assertEquals(c[CaveGenerator.index(k, y, 0)], a[CaveGenerator.index(k, y, 16)]);
                    if (here == CaveGenerator.AR && there == CaveGenerator.AR) cross++;
                }
        }
        assertTrue(cross > 300, "poucos tuneis atravessam a divisa: " + cross);
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 42, 777, -5, 99, 1234, 5555, 31337})
    void t45_camadas(long seed) {
        OverworldGen g = new OverworldGen(seed);
        long[] lava = new long[256], coal = new long[256], rare = new long[256], air = new long[256], water = new long[256];
        long open = 0, moss = 0;
        for (int i = 0; i < 100; i++) {
            Chunk c = g.generate(i % 10 * 13 - 60, i / 10 * 13 - 60).chunk();
            for (int k = 0; k < c.blocks.length; k++) {
                int y = k >> 8;
                Block b = Blocks.of(c.at(k));
                if (y <= Layer.BASE.max) assertEquals(Blocks.ROCHA_RAIZ, b, "furo na base em y=" + y);
                else assertNotEquals(Blocks.ROCHA_RAIZ, b, "rocha-raiz fora da base em y=" + y);
                if (b == Blocks.LAVA) lava[y]++;
                else if (b == Blocks.MIN_TURFA || b == Blocks.MIN_COBRE) coal[y]++;
                else if (b == Blocks.MIN_OURO || b == Blocks.MIN_TURMALINA) rare[y]++;
                else if (b == Blocks.AR) air[y]++;
                else if (b == Blocks.AGUA) water[y]++;
                else if (b == Blocks.ROCHA_MUSGO) moss++;
            }
            int bx = c.cx * 16, bz = c.cz * 16;
            byte[] v = g.caves(c.cx, c.cz);
            for (int q = 0; q < 256; q++) if (v[CaveGenerator.index(q & 15, g.height(bx + (q & 15), bz + (q >> 4)), q >> 4)] == CaveGenerator.AR) open++;
        }
        assertTrue(sum(lava, 5, 18) > 5000, "sem lagos de lava no fundo");
        assertEquals(0, sum(lava, 19, 63), "lava natural acima de y=18");
        assertTrue(sum(rare, 5, 39) > 40 * Math.max(1, sum(rare, 48, 140)), "raros devem morar no fundo");
        assertTrue(sum(coal, 40, 140) > 10 * sum(coal, 5, 30), "comuns devem morar em cima");
        assertTrue(sum(air, 19, 39) > 10000 && sum(air, 40, 56) > 3000, "subsolo sem cavernas");
        assertTrue(sum(water, 40, 56) > 0 && moss > 100, "sem agua subterranea ou rocha umida");
        assertTrue(open > 0, "nenhuma entrada natural de caverna");
    }

    private static long sum(long[] a, int lo, int hi) {
        long s = 0;
        for (int y = lo; y <= hi; y++) s += a[y];
        return s;
    }

    @ParameterizedTest
    @CsvSource({"0,BASE", "4,BASE", "5,PROFUNDO", "39,PROFUNDO", "40,INTERMEDIARIO", "63,INTERMEDIARIO", "64,SUPERFICIE", "140,SUPERFICIE", "141,PICOS", "200,PICOS", "201,CEU", "255,CEU"})
    void t45_faixaDeAltura(int y, Layer want) { assertEquals(want, Layer.of(y)); }

    /** Fundo do mar e praia baixa nao sao subsolo; a gruta embaixo deles e. */
    @ParameterizedTest
    @CsvSource(delimiter = ';', value = {"10;Subsolo Profundo", "45;Subsolo Intermediário", "51;Debaixo d'Água", "62;Debaixo d'Água", "63;Superfície", "64;Superfície", "150;Picos e Montanhas"})
    void t45_nomeDoLugarNoMar(int y, String want) {
        World w = new World(0);
        w.addChunk(new Chunk(0, 0));
        for (int h = 0; h < 63; h++) if (h != 10 && h != 45) w.set(5, h, 5, h <= 50 ? Blocks.PEDRA : Blocks.AGUA);
        assertEquals(want, Layer.name(w, 5, y, 5));
    }

    @ParameterizedTest
    @CsvSource({"0,engenho,no Braseiro", "0,aldeia, em ", "1,aldeia,fora do Braseiro", "0,castelo,conheço"})
    void t45_localizarDizOndeProcurar(int dim, String kind, String want, @org.junit.jupiter.api.io.TempDir java.nio.file.Path d) throws Exception {
        var s = Bot.server(d);
        Bot b = Bot.join(s, "Bia");
        if (dim == 1) b.tp(s.world(1), 0, 100, 0);
        b.got.clear();
        b.send(new br.vortex.net.Packets.Say("/localizar " + kind));
        b.tick(2);
        assertTrue(b.got.toString().contains(want), b.got.toString());
        s.stop();
    }

    @Test
    void t45_relevoVaiDoMarAosPicos() {
        OverworldGen g = new OverworldGen(42);
        int lo = 999, hi = 0;
        for (int x = -6000; x < 6000; x += 60) for (int z = -6000; z < 6000; z += 60) {
            int h = g.height(x, z);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
        }
        assertTrue(lo < World.SEA - 8, "mar raso demais: " + lo);
        assertTrue(hi > Layer.PICOS.min + 15 && hi <= Layer.PICOS.max, "pico mais alto: " + hi);
    }

    // ---- 46: mundos antigos

    /** Coluna no formato 1: 128 de altura, rocha-raiz em 0-2, pedra ate 49. */
    private static Tag old(int cx, int cz) {
        byte[] data = new byte[65536];
        for (int i = 0; i < 32768; i++) data[i] = (byte) (i >> 8 < 3 ? 1 : i >> 8 < 50 ? 2 : i == Chunk.idx(3, 127, 5) ? 3 : 0);
        Tag box = new Tag().put("p", Chunk.idx(4, 50, 4)).put("n", 27).put("itens", List.of());
        return new Tag().put("v", 1).put("x", cx).put("z", cz).put("pal", "ar,rocha_raiz,pedra,tijolo").put("blocos", data).put("biomas", new byte[256]).put("baus", List.of(box));
    }

    @ParameterizedTest
    @CsvSource({"0,0,0", "0,-1,5", "0,300,-300", "1,0,0", "1,-7,9"})
    void t46_chunkAntigoSobe(int dim, int cx, int cz) {
        Chunk c = SaveStore.decode(old(cx, cz), dim, cx, cz);
        int up = dim == 0 ? 14 : 0;
        assertEquals(Blocks.TIJOLO.id, c.get(3, 127 + up, 5));
        assertEquals(Blocks.PEDRA.id, c.get(8, 49 + up, 8));
        assertEquals(0, c.get(8, 50 + up, 8));
        assertTrue(c.containers.containsKey(Chunk.idx(4, 50 + up, 4)));
        for (int y = 0; y < 50 + up; y++) assertNotEquals(0, c.get(8, y, 8), "buraco em y=" + y);
        for (int y = 0; y < 3; y++) assertEquals(Blocks.ROCHA_RAIZ.id, c.get(8, y, 8));
        if (dim == 0) for (int y = 5; y < 64; y++) assertNotEquals(Blocks.ROCHA_RAIZ.id, c.get(8, y, 8), "piso antigo inquebravel em y=" + y);
        // gravado de novo, ja nao sobe outra vez
        Chunk again = SaveStore.decode(SaveStore.encode(c), dim, cx, cz);
        assertEquals(Blocks.TIJOLO.id, again.get(3, 127 + up, 5));
    }

    @RepeatedTest(value = 6, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t46_mundoAntigoAbreComCopia(RepetitionInfo r, @TempDir Path d) throws Exception {
        int n = r.getCurrentRepetition();
        double y = 50 + n;
        Tag ana = new Tag().put("x", 3.5).put("y", y).put("z", 5.5).put("dim", n % 2).put("modo", 1).put("cama", new int[]{0, 3, 50, 5});
        assertEquals(y + (n % 2 == 0 ? 14 : 0), Migration.player(ana).d("y", 0));
        assertEquals(64, ana.ints("cama")[2]);
        assertEquals(y + (n % 2 == 0 ? 14 : 0), Migration.player(ana).d("y", 0), "subiu duas vezes");
        try (SaveStore s = new SaveStore(d)) {
            s.write("mundo.dat", new Tag().put("versao", 1).put("semente", 42L).put("hora", 5000L).put("sx", 3.5).put("sy", 50.0).put("sz", 5.5));
            s.write(SaveStore.chunkName(0, 0, 0), old(0, 0));
            s.write("dim0/estado.dat", new Tag().put("povoados", new int[0]).put("seres", List.of(new Tag().put("t", "capivara").put("x", 8.5).put("y", 50.0).put("z", 8.5).put("hx", 8.5).put("hy", 50.0).put("hz", 8.5).put("dono", "ana").put("hp", 5f))));
        }
        for (int open = 0; open < 2; open++) {
            GameServer s = new GameServer(new br.vortex.server.ServerConfig(), d);
            assertEquals(64, s.spawnPoint()[2], 1e-9);
            assertTrue(Files.exists(d.resolve(Migration.BACKUP)));
            ServerWorld w = s.world(0);
            w.require(0, 0);
            assertEquals(Blocks.PEDRA, w.block(8, 63, 8));
            Bot b = Bot.join(s, "Bia");
            b.tick(2);
            var pet = w.entities().stream().filter(e -> e.type.key.equals("capivara") && e.dist2(8.5, 64, 8.5) < 9).findFirst();
            assertTrue(pet.isPresent(), "o bicho ficou para tras");
            s.stop();
        }
    }

    /** O mundo guarda as regras com que nasceu; quem veio antes delas continua com as antigas. */
    @ParameterizedTest
    @CsvSource({"novo,5", "de antes,1", "da 0.22.0,2", "da 0.25.49,3", "da 0.25.50,4", "sem mundo.dat,1"})
    void t45_cadaMundoGuardaSuasRegras(String what, int want, @org.junit.jupiter.api.io.TempDir java.nio.file.Path d) throws Exception {
        var s = Bot.server(d);
        assertEquals(br.vortex.gen.Generator.RULES, s.rules);
        s.stop();
        var f = new br.vortex.save.SaveStore(d);
        var t = f.read("mundo.dat");
        assertEquals(br.vortex.gen.Generator.RULES, t.i("geracao", 0));
        if (what.equals("de antes")) f.write("mundo.dat", new br.vortex.save.Tag().put("versao", t.i("versao", 0)).put("semente", t.l("semente", 0)).put("hora", 1L));
        if (what.equals("da 0.22.0")) f.write("mundo.dat", t.put("geracao", 2));
        if (what.equals("da 0.25.49")) f.write("mundo.dat", t.put("geracao", 3));
        if (what.equals("da 0.25.50")) f.write("mundo.dat", t.put("geracao", 4));
        f.close();
        if (what.startsWith("sem")) try (var l = java.nio.file.Files.list(d)) {
            for (var q : l.filter(q -> q.getFileName().toString().startsWith("mundo.dat")).toList()) java.nio.file.Files.delete(q);
        }
        for (int i = 0; i < 2; i++) {
            s = Bot.server(d);
            assertEquals(want, s.rules);
            s.stop();
        }
    }

    /** Casa, praca e acampamento nao cortam arvore ao meio: todo tronco se apoia em algo. */
    @ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({"1,aldeia", "2,aldeia", "3,aldeia", "29,aldeia", "30,aldeia", "28,acampamento", "30,acampamento", "17,palafita", "29,palafita", "25,farol"})
    void t45_nenhumTroncoNoAr(long seed, String kind) {
        OverworldGen g = new OverworldGen(seed);
        var s = g.sites().nearest(kind, 0, 0, 4);
        World w = new World(0);
        for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) w.addChunk(g.generate((s.x() >> 4) + i, (s.z() >> 4) + j).chunk());
        Set<Long> seen = new HashSet<>();
        int trunks = 0;
        for (int x = s.x() - 30; x <= s.x() + 30; x++) for (int z = s.z() - 30; z <= s.z() + 30; z++) for (int y = 50; y < 200; y++) {
            if (!log(w, x, y, z) || !seen.add(at(s, x, y, z))) continue;
            var q = new java.util.ArrayDeque<int[]>(List.of(new int[]{x, y, z}));
            boolean held = false;
            trunks++;
            while (!q.isEmpty()) {
                int[] p = q.poll();
                for (int i = 0; i < 27; i++) {
                    int a = p[0] + i % 3 - 1, b = p[1] + i / 9 - 1, c = p[2] + i / 3 % 3 - 1;
                    held |= !w.loaded(a, c);
                    Block k = Blocks.of(w.get(a, b, c));
                    if (log(w, a, b, c)) {
                        if (seen.add(at(s, a, b, c))) q.add(new int[]{a, b, c});
                    } else held |= k.solid && k.mat != br.vortex.world.Mat.FOLHA;
                }
            }
            assertTrue(held, "tronco no ar em " + x + " " + y + " " + z);
        }
        assertTrue(trunks > 0);
    }

    /** Verga de ruina, parede de engenho e arvore perto do forte: nada do que foi construido flutua. As ilhas de rocha do Braseiro sao de proposito. */
    @ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({"2,ruina", "11,ruina", "12,ruina", "13,ruina", "1,engenho", "2,engenho", "3,engenho", "5,engenho", "6,engenho", "7,engenho", "8,engenho", "9,engenho", "2,forte", "3,forte", "5,forte", "7,forte"})
    void t45_nadaConstruidoFlutua(long seed, String kind) {
        boolean over = kind.equals("ruina");
        br.vortex.gen.Generator g = br.vortex.gen.Generator.of(over ? 0 : 1, seed);
        var s = (over ? ((OverworldGen) g).sites() : ((br.vortex.gen.BraseiroGen) g).sites()).nearest(kind, 0, 0, 4);
        World w = new World(over ? 0 : 1);
        for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) w.addChunk(g.generate((s.x() >> 4) + i, (s.z() >> 4) + j).chunk());
        Set<Long> seen = new HashSet<>();
        int made = 0;
        for (int x = s.x() - 22; x <= s.x() + 22; x++) for (int z = s.z() - 22; z <= s.z() + 22; z++) for (int y = s.y() - 2; y < s.y() + 20; y++) {
            if (!built(w, x, y, z)) continue;
            made++;
            if (!seen.add(at(s, x, y, z))) continue;
            var q = new java.util.ArrayDeque<int[]>(List.of(new int[]{x, y, z}));
            boolean held = false;
            while (!q.isEmpty()) {
                int[] p = q.poll();
                for (int i = 0; i < 27; i++) {
                    int a = p[0] + i % 3 - 1, b = p[1] + i / 9 - 1, c = p[2] + i / 3 % 3 - 1;
                    Block k = Blocks.of(w.get(a, b, c));
                    // o chao e as ilhas seguram; folha nao
                    if (!built(w, a, b, c)) held |= !w.loaded(a, c) || k.solid && k.mat != br.vortex.world.Mat.FOLHA;
                    else if (b < s.y()) held = true;
                    else if (seen.add(at(s, a, b, c))) q.add(new int[]{a, b, c});
                }
            }
            assertTrue(held, "solto em " + x + " " + y + " " + z + ": " + Blocks.of(w.get(x, y, z)).key);
        }
        assertTrue(made > 40, "" + made);
    }

    private static boolean built(World w, int x, int y, int z) {
        String k = Blocks.of(w.get(x, y, z)).key;
        return k.startsWith("tronco") || k.equals("pedra_lavrada") || k.equals("pedra_musgo") || k.equals("tijolo_brasa");
    }

    private static boolean log(World w, int x, int y, int z) { return Blocks.of(w.get(x, y, z)).key.startsWith("tronco"); }

    private static long at(br.vortex.gen.Sites.Site s, int x, int y, int z) { return ((long) (x - s.x() + 512) << 32) | (long) (z - s.z() + 512) << 16 | y; }
}
