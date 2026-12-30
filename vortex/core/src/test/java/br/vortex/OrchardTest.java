package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Projectile;
import br.vortex.gen.OverworldGen;
import br.vortex.gen.Saplings;
import br.vortex.net.Packets;
import br.vortex.rpg.Stat;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.SplittableRandom;
import java.util.TreeMap;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Frutas do botao ao chao, e mudas ate virarem arvore. */
class OrchardTest {
    @TempDir
    Path dir;
    private GameServer s;
    private Bot b;
    private ServerWorld w;
    /** Fruta do cenario: pendurada numa folha, com tronco ao lado. */
    private int x, y, z;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir.resolve("m"));
        b = Bot.join(s, "Lia");
        b.fresh();
        w = b.p.world;
        x = b.bx() + 2;
        y = b.by() + 3;
        z = b.bz();
    }

    @AfterEach
    void close() { s.stop(); }

    private void hang(Block f, int stage) {
        w.set(x + 1, y + 1, z, Blocks.TRONCO_BRASIL);
        w.set(x, y + 1, z, Blocks.FOLHA_MATA);
        w.set(x, y, z, Blocks.state(f, stage));
        b.tick(3);
        assertEquals(f, w.block(x, y, z));
    }

    private List<ItemDrop> drops() { return b.near().filter(e -> e instanceof ItemDrop).map(e -> (ItemDrop) e).toList(); }

    static List<Block> fruits() { return Blocks.all().stream().filter(Fruit::is).toList(); }
    static List<Block> saplings() { return Blocks.all().stream().filter(Saplings::is).toList(); }

    @ParameterizedTest
    @MethodSource("fruits")
    void t59_usarSoltaDoPontoEVoltaAFlor(Block f) {
        hang(f, Fruit.MADURA);
        b.hold("manga", 1);
        b.use(x, y, z, 0, -1, 0);
        b.tick(1);
        assertEquals(Blocks.state(f, Fruit.FLOR), w.get(x, y, z));
        ItemDrop d = drops().get(0);
        Fruit.Pose at = Fruit.pose(x, y, z);
        assertEquals(x + at.x(), d.x, 1e-6);
        assertEquals(z + at.z(), d.z, 1e-6);
        assertEquals(0, d.vx + d.vz, 1e-9, "cai a prumo");
        assertTrue(d.y > y + .4 && d.y < y + 1, "nao saiu do teto: " + (d.y - y));
        assertEquals(f.drop, d.stack.item().key);
        // cai na frente do jogador antes de poder ser pega
        double top = d.y;
        b.tick(10);
        assertFalse(d.removed);
        assertTrue(d.y < top - 1);
        b.tick(15);
        if (!d.removed) assertEquals(b.by(), d.y, .01, "nao pousou no chao");
        b.p.inv.slots[0] = null;
        d.pos(b.p.x, b.p.y, b.p.z);
        b.until(30, () -> b.has(f.drop) > 0, "pegar");
        assertEquals(1, b.p.counts[Stat.FRUTAS.ordinal()]);
    }

    @Test
    void t59_baterColheMaduraETiraVerde() {
        hang(Blocks.FR_LARANJA, Fruit.MADURA);
        b.dig(x, y, z, 2);
        assertEquals(Blocks.state(Blocks.FR_LARANJA, Fruit.FLOR), w.get(x, y, z));
        assertFalse(drops().isEmpty());
        b.clear();
        for (int f : new int[]{Fruit.FLOR, Fruit.VERDE, Fruit.DE_VEZ}) {
            hang(Blocks.FR_LARANJA, f);
            b.dig(x, y, z, 6);
            assertEquals(Blocks.AR, w.block(x, y, z));
            assertTrue(drops().isEmpty(), "fruta verde nao rende");
        }
        assertEquals(1, b.p.counts[Stat.FRUTAS.ordinal()]);
    }

    @Test
    void t59_usarFrutaVerdeNaoMexeNela() {
        hang(Blocks.FR_MACA, Fruit.VERDE);
        b.use(x, y, z, 0, -1, 0);
        b.tick(1);
        assertEquals(Blocks.state(Blocks.FR_MACA, Fruit.VERDE), w.get(x, y, z));
    }

    @Test
    void t59_foiceColheEmVolta() {
        hang(Blocks.FR_PERA, Fruit.MADURA);
        for (int dz = -1; dz <= 1; dz += 2) {
            w.set(x, y + 1, z + dz, Blocks.FOLHA_MATA);
            w.set(x, y, z + dz, Blocks.state(Blocks.FR_PERA, dz < 0 ? Fruit.MADURA : Fruit.VERDE));
        }
        b.hold("foice_pedra", 1);
        b.use(x, y, z, 0, -1, 0);
        b.tick(1);
        assertEquals(2, b.p.counts[Stat.FRUTAS.ordinal()]);
        assertEquals(Fruit.FLOR, Fruit.stage(w.get(x, y, z - 1)));
        assertEquals(Fruit.VERDE, Fruit.stage(w.get(x, y, z + 1)));
        assertTrue(b.p.inv.slots[0].wear() > 0);
    }

    @Test
    void t59_flechaDerruba() {
        hang(Blocks.FR_MANGA, Fruit.MADURA);
        Projectile a = new Projectile(w, EntityType.FLECHA, b.p, 1);
        Fruit.Pose at = Fruit.pose(x, y, z);
        a.pos(x + at.x() - 2, y + .7, z + at.z());
        a.vx = 1.6;
        w.spawn(a);
        b.tick(4);
        assertEquals(Fruit.FLOR, Fruit.stage(w.get(x, y, z)));
        assertEquals(1, b.p.counts[Stat.FRUTAS.ordinal()]);
    }

    @Test
    void t59_semFolhaAMaduraCaiEAVerdeSome() {
        for (int f : new int[]{Fruit.MADURA, Fruit.VERDE}) {
            hang(Blocks.FR_CAJU, f);
            w.set(x, y + 1, z, Blocks.AR);
            b.tick(6);
            assertEquals(Blocks.AR, w.block(x, y, z));
            assertEquals(f == Fruit.MADURA, !drops().isEmpty());
            b.clear();
        }
        // palmeira: quem segura e o tronco ao lado
        w.set(x + 1, y, z, Blocks.TRONCO_BRASIL);
        w.set(x, y, z, Blocks.state(Blocks.FR_COCO, Fruit.MADURA));
        b.tick(6);
        assertEquals(Blocks.FR_COCO, w.block(x, y, z));
        w.set(x + 1, y, z, Blocks.AR);
        b.tick(6);
        assertEquals(Blocks.AR, w.block(x, y, z));
        assertFalse(drops().isEmpty());
    }

    @Test
    void t59_derrubarAArvoreSoltaTudo() {
        w.set(x, b.by() - 1, z, Blocks.TERRA);
        int[] t = null;
        for (int seed = 0; seed < 40 && t == null; seed++) {
            for (int dx = -9; dx <= 9; dx++) for (int dz = -9; dz <= 9; dz++) for (int h = 0; h < 11; h++) w.set(x + dx, b.by() + h, z + dz, Blocks.AR);
            assertTrue(Saplings.grow(w, new SplittableRandom(seed), Blocks.MUDA_LARANJEIRA, x, b.by(), z, a -> false));
            if (count(Fruit.FLOR) > 2) t = new int[]{seed};
        }
        assertNotNull(t);
        each((a, st) -> { if (Fruit.is(Blocks.of(st))) w.set(a[0], a[1], a[2], Blocks.state(Blocks.of(st), Fruit.MADURA)); });
        b.clear();
        each((a, st) -> {
            if (!ServerWorld.isLog(Blocks.of(st))) return;
            b.p.world.set(a[0], a[1], a[2], Blocks.AR);
            w.logRemoved(a[0], a[1], a[2]);
        });
        b.tick(260);
        each((a, st) -> assertFalse(Fruit.is(Blocks.of(st)), "fruta no ar"));
        assertTrue(b.p.inv.count(br.vortex.item.Items.get("laranja")) + drops().stream().filter(d -> d.stack.item().key.equals("laranja")).mapToInt(d -> d.stack.count()).sum() >= 3);
    }

    private interface Cell { void at(int[] a, int st); }

    private void each(Cell c) {
        for (int dx = -10; dx <= 10; dx++) for (int dz = -10; dz <= 10; dz++) for (int h = 0; h < 14; h++) c.at(new int[]{x + dx, b.by() + h, z + dz}, w.get(x + dx, b.by() + h, z + dz));
    }

    private int count(int stage) {
        int[] n = {0};
        each((a, st) -> { if (Fruit.is(Blocks.of(st)) && Fruit.stage(st) == stage) n[0]++; });
        return n[0];
    }

    /** Media de visitas do sorteio do mundo ate amadurecer, na conta dos ticks reais. */
    @Test
    void t59_regeneraEmCercaDeDoisDias() {
        hang(Blocks.FR_MANGA, Fruit.FLOR);
        long visits = 0;
        int runs = 400;
        for (int i = 0; i < runs; i++) {
            w.set(x, y, z, Blocks.state(Blocks.FR_MANGA, Fruit.FLOR));
            while (!Fruit.ripe(w.get(x, y, z))) {
                w.grow(x, y, z, Blocks.FR_MANGA);
                visits++;
            }
        }
        // cada chunk sorteia height*12/128 de height*256 blocos por tick
        double days = visits / (double) runs * (128 * 256 / 12.0) / 24000;
        assertTrue(days > 1.6 && days < 2.5, "dias: " + days);
        w.grow(x, y, z, Blocks.FR_MANGA);
        assertTrue(Fruit.ripe(w.get(x, y, z)), "madura espera no pe");
    }

    /** Sem atalho: so o relogio do servidor. */
    @Test
    void t59_oSorteioDoMundoAlcancaAsFrutas() {
        int n = 0;
        for (int dx = -10; dx <= 10; dx += 2) for (int dz = -10; dz <= 10; dz += 2) {
            int fx = b.bx() + dx, fz = b.bz() + dz;
            w.set(fx + 1, y + 1, fz, Blocks.TRONCO_BRASIL);
            w.set(fx, y + 1, fz, Blocks.FOLHA_MATA);
            w.set(fx, y, fz, Blocks.state(Blocks.FR_MANGA, Fruit.FLOR));
            n++;
        }
        s.config.difficulty = 0;
        for (int i = 0; i < 3000; i++) {
            s.time = 6000;
            b.tick(1);
        }
        int moved = 0;
        for (int dx = -10; dx <= 10; dx += 2) for (int dz = -10; dz <= 10; dz += 2) {
            int st = w.get(b.bx() + dx, y, b.bz() + dz);
            assertEquals(Blocks.FR_MANGA, Blocks.of(st));
            if (Fruit.stage(st) != Fruit.FLOR) moved++;
        }
        // esperado perto de 21 das 121
        assertTrue(moved >= 8 && moved <= 40, moved + " de " + n);
    }

    @Test
    void t59_semTroncoNaoAmadurece() {
        hang(Blocks.FR_MANGA, Fruit.FLOR);
        w.set(x + 1, y + 1, z, Blocks.AR);
        for (int i = 0; i < 300; i++) w.grow(x, y, z, Blocks.FR_MANGA);
        assertFalse(Fruit.ripe(w.get(x, y, z)));
    }

    @Test
    void t59_faseSobreviveAoReabrir() throws Exception {
        hang(Blocks.FR_PERA, Fruit.DE_VEZ);
        int d = b.p.world.dim;
        s.stop();
        s = new GameServer(ServerConfig.load(dir.resolve("m")), dir.resolve("m"));
        b = Bot.join(s, "Lia");
        w = s.world(d);
        w.requireAround(x, z, 1);
        assertEquals(Blocks.state(Blocks.FR_PERA, Fruit.DE_VEZ), w.get(x, y, z));
        for (int i = 0; i < 300 && !Fruit.ripe(w.get(x, y, z)); i++) w.grow(x, y, z, Blocks.FR_PERA);
        assertTrue(Fruit.ripe(w.get(x, y, z)));
    }

    @ParameterizedTest
    @MethodSource("saplings")
    void t59_mudaViraArvoreInteira(Block m) {
        w.set(x, b.by() - 1, z, Blocks.TERRA);
        b.hold(m.key, 1);
        b.use(x, b.by() - 1, z, 0, 1, 0);
        b.tick(1);
        assertEquals(m, w.block(x, b.by(), z));
        assertEquals(1, b.p.counts[Stat.MUDAS.ordinal()]);
        for (int i = 0; i < 400 && w.block(x, b.by(), z) == m; i++) w.grow(x, b.by(), z, m);
        int[] n = new int[3];
        each((a, st) -> {
            Block k = Blocks.of(st);
            if (ServerWorld.isLog(k)) n[0]++;
            if (k.key.startsWith("folha")) n[1]++;
            if (Fruit.is(k)) {
                n[2]++;
                assertTrue(Fruit.held(w, a[0], a[1], a[2]));
                assertEquals(m, Saplings.from(k));
                assertEquals(Fruit.FLOR, Fruit.stage(st), "arvore nova comeca em flor");
            }
        });
        assertTrue(ServerWorld.isLog(w.block(x, b.by(), z)));
        assertTrue(n[0] >= 3 && n[1] >= 8, "arvore pela metade: " + n[0] + " troncos, " + n[1] + " folhas");
        b.tick(30);
    }

    @Test
    void t59_mudaRespeitaObraELuz() {
        w.set(x, b.by() - 1, z, Blocks.TERRA);
        w.set(x, b.by(), z, Blocks.MUDA_MACIEIRA);
        w.set(x, b.by() + 2, z, Blocks.TIJOLO);
        for (int i = 0; i < 200; i++) w.grow(x, b.by(), z, Blocks.MUDA_MACIEIRA);
        assertEquals(Blocks.MUDA_MACIEIRA, w.block(x, b.by(), z), "cresceu com teto baixo");
        w.set(x, b.by() + 2, z, Blocks.AR);
        // caixa escura
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) for (int h = 0; h <= 9; h++) if (dx != 0 || dz != 0 || h == 9) w.set(x + dx, b.by() + h, z + dz, Blocks.PEDRA);
        b.tick(5);
        for (int i = 0; i < 200; i++) w.grow(x, b.by(), z, Blocks.MUDA_MACIEIRA);
        assertEquals(Blocks.MUDA_MACIEIRA, w.block(x, b.by(), z), "cresceu no escuro");
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) for (int h = 0; h <= 9; h++) if (dx != 0 || dz != 0 || h == 9) w.set(x + dx, b.by() + h, z + dz, h == 4 && dx == 1 ? Blocks.TIJOLO : Blocks.AR);
        b.tick(5);
        for (int i = 0; i < 200 && w.block(x, b.by(), z) == Blocks.MUDA_MACIEIRA; i++) w.grow(x, b.by(), z, Blocks.MUDA_MACIEIRA);
        assertTrue(ServerWorld.isLog(w.block(x, b.by(), z)));
        for (int dz = -1; dz <= 1; dz++) assertEquals(Blocks.TIJOLO, w.block(x + 1, b.by() + 4, z + dz), "a copa engoliu a parede");
    }

    @Test
    void t59_mudaAtravessaChunks() {
        int cx = (x >> 4 << 4) + 15;
        w.requireAround(cx, z, 2);
        for (int dx = -9; dx <= 9; dx++) for (int dz = -9; dz <= 9; dz++) for (int h = 0; h < 14; h++) w.set(cx + dx, b.by() + h, z + dz, Blocks.AR);
        w.set(cx, b.by() - 1, z, Blocks.TERRA);
        assertTrue(Saplings.grow(w, new SplittableRandom(3), Blocks.MUDA_MANGUEIRA, cx, b.by(), z, a -> false));
        int here = 0, there = 0;
        for (int dx = -9; dx <= 9; dx++) for (int dz = -9; dz <= 9; dz++) for (int h = 0; h < 14; h++) if (w.block(cx + dx, b.by() + h, z + dz).key.startsWith("folha")) {
            if (dx <= 0) here++;
            else there++;
        }
        assertTrue(here > 10 && there > 10, here + " / " + there);
        // sem os vizinhos carregados, espera
        assertFalse(Saplings.grow(w, new SplittableRandom(3), Blocks.MUDA_MANGUEIRA, cx + 100000, b.by(), z, a -> false));
    }

    @Test
    void t59_folhaSoltaMudaDaArvoreCerta() {
        int got = 0;
        for (int i = 0; i < 400; i++) {
            w.set(x + 1, y + 1, z, Blocks.TRONCO_BRASIL);
            w.set(x, y + 1, z, Blocks.FOLHA_MATA);
            w.set(x + 1, y + 2, z, Blocks.FOLHA_MATA);
            w.set(x, y, z, Blocks.state(Blocks.FR_PERA, Fruit.VERDE));
            w.breakNaturally(x + 1, y + 2, z);
        }
        b.tick(1);
        for (ItemDrop d : drops()) if (d.stack.item().key.startsWith("muda_")) {
            assertEquals("muda_pereira", d.stack.item().key);
            got += d.stack.count();
        }
        assertTrue(got > 5 && got < 45, "mudas: " + got);
    }

    @ParameterizedTest
    @ValueSource(longs = {42, 7, 2024})
    void t59_todaFrutaGeradaEstaPresa(long seed) {
        OverworldGen g = new OverworldGen(seed);
        Map<Long, Chunk> at = new java.util.HashMap<>();
        int n = 0, ripe = 0, grows = 0;
        Map<String, Integer> kinds = new TreeMap<>();
        for (int ox = 0; ox < 6; ox++) for (int oz = 0; oz < 6; oz++) {
            int bx = ox * 60 - 150, bz = oz * 60 - 150;
            for (int cx = 0; cx < 4; cx++) for (int cz = 0; cz < 4; cz++) at.put(br.vortex.util.MathX.key(bx + cx, bz + cz), g.generate(bx + cx, bz + cz).chunk());
            for (int cx = 1; cx < 3; cx++) for (int cz = 1; cz < 3; cz++) {
                Chunk c = at.get(br.vortex.util.MathX.key(bx + cx, bz + cz));
                for (int fy = 1; fy < c.height(); fy++) for (int i = 0; i < 256; i++) {
                    int st = c.get(i & 15, fy, i >> 4);
                    if (!Fruit.is(Blocks.of(st))) continue;
                    int fx = (bx + cx << 4) + (i & 15), fz = (bz + cz << 4) + (i >> 4);
                    assertTrue(held(at, st, fx, fy, fz), Blocks.of(st).key + " solta em " + fx + " " + fy + " " + fz);
                    n++;
                    if (Fruit.ripe(st)) ripe++;
                    if (near(at, fx, fy, fz)) grows++;
                    kinds.merge(Blocks.of(st).key, 1, Integer::sum);
                }
            }
            at.clear();
        }
        System.out.println("frutas " + seed + ": " + n + " maduras " + ripe + " com tronco perto " + grows + " " + kinds);
        assertTrue(n > 100);
        assertTrue(ripe > n * .5 && ripe < n * .75);
        assertTrue(grows > n * .95, "fruta que nunca renasceria: " + (n - grows) + " de " + n);
    }

    private static Block get(Map<Long, Chunk> at, int x, int y, int z) {
        Chunk c = at.get(br.vortex.util.MathX.key(x >> 4, z >> 4));
        return y >= c.height() ? Blocks.AR : Blocks.of(c.get(x & 15, y, z & 15));
    }

    private static boolean held(Map<Long, Chunk> at, int st, int x, int y, int z) {
        if (get(at, x, y + 1, z).key.startsWith("folha") || ServerWorld.isLog(get(at, x, y + 1, z))) return true;
        for (int[] d : new int[][]{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) if (Fruit.palm(Blocks.of(st)) && ServerWorld.isLog(get(at, x + d[0], y, z + d[1]))) return true;
        return false;
    }

    private static boolean near(Map<Long, Chunk> at, int x, int y, int z) {
        for (int dy = -4; dy <= 4; dy++) for (int dz = -4; dz <= 4; dz++) for (int dx = -4; dx <= 4; dx++) if (ServerWorld.isLog(get(at, x + dx, y + dy, z + dz))) return true;
        return false;
    }

    @Test
    void t59_pomaresNascemNoLugarCerto() {
        OverworldGen g = new OverworldGen(42);
        Map<Block, java.util.Set<String>> where = new java.util.HashMap<>();
        for (int i = 0; i < 9000; i++) {
            int cx = i % 95 * 23 - 1000, cz = i / 95 * 23 - 1000;
            String k = g.biome(cx * 16 + 8, cz * 16 + 8).name();
            if (!List.of("COXILHAS", "SERRA", "MATA_NEBLINA", "CHAPADA", "VALE").contains(k) || i % 4 != 0 && !k.equals("COXILHAS")) continue;
            Chunk c = g.generate(cx, cz).chunk();
            for (int fy = 40; fy < c.height(); fy++) for (int j = 0; j < 256; j++) {
                Block f = Blocks.of(c.get(j & 15, fy, j >> 4));
                if (f == Blocks.FR_LARANJA || f == Blocks.FR_MACA || f == Blocks.FR_PERA) where.computeIfAbsent(f, q -> new java.util.TreeSet<>()).add(br.vortex.world.Biome.values()[c.biomes[j]].name());
            }
        }
        System.out.println("pomares " + where);
        assertEquals(3, where.size());
    }

    @Test
    void t59_clienteRecebeAFase() {
        hang(Blocks.FR_MANGA, Fruit.MADURA);
        b.got.clear();
        b.use(x, y, z, 0, -1, 0);
        b.tick(2);
        assertTrue(b.got.stream().anyMatch(k -> k instanceof Packets.BlockSet q && q.x() == x && q.y() == y && q.z() == z && q.state() == Blocks.state(Blocks.FR_MANGA, Fruit.FLOR)));
    }
}
