package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.LanHost;
import br.vortex.server.ServerConfig;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.io.DataOutputStream;
import java.net.Socket;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 28 a 32: rede local de verdade, por TCP, com servidor e clientes no mesmo processo. */
class NetTest {
    /** Mundo do cliente: aplica os pacotes como o jogo faz. */
    private static final class View extends World {
        View() { super(0); }

        @Override
        protected void changed(int x, int y, int z, int a, int b) {}
    }

    private static final class Client {
        final Bot b;
        final View w = new View();
        int read;

        Client(GameServer s, int port, String name, String token) throws Exception {
            b = new Bot(s, name, TcpConnection.connect("127.0.0.1", port));
            b.hello(token);
        }

        void pump() {
            b.pump();
            for (; read < b.got.size(); read++) {
                var p = b.got.get(read);
                if (p instanceof Packets.ChunkData c) try {
                    w.addChunk(ChunkCodec.decode(c.cx(), c.cz(), c.data()));
                } catch (java.io.IOException e) {
                    throw new AssertionError(e);
                }
                if (p instanceof Packets.BlockSet q && w.loaded(q.x(), q.z())) w.set(q.x(), q.y(), q.z(), q.state());
            }
        }
    }

    private static void wait(String what, BooleanSupplier c, Client... l) throws InterruptedException {
        long end = System.nanoTime() + 15_000_000_000L;
        while (System.nanoTime() < end) {
            for (Client k : l) k.pump();
            if (c.getAsBoolean()) return;
            Thread.sleep(10);
        }
        // sem isto a falha rara nao diz se foi o servidor que parou, a rede ou a maquina
        StringBuilder why = new StringBuilder("esgotou o tempo: " + what);
        for (Client k : l) {
            long t = k.b.s.ticks();
            Thread.sleep(300);
            why.append("\n").append(k.b.name).append(" motivo ").append(k.b.c.reason()).append(", ").append(k.b.got.size()).append(" pacotes, ticks ").append(t).append(" -> ").append(k.b.s.ticks()).append(", ").append(k.b.last(Packets.Kick.class));
        }
        for (var e : Thread.getAllStackTraces().entrySet()) if (e.getKey().getName().matches("(vortex|ForkJoin).*")) why.append("\n").append(e.getKey().getName()).append(" ").append(Arrays.stream(e.getValue()).limit(8).toList());
        fail(why.toString());
    }

    private static Client enter(GameServer s, int port, String name) throws Exception {
        Client c = new Client(s, port, name, "chave-" + name);
        wait(name + " entrar", () -> c.b.last(Packets.Welcome.class) != null && s.player(name) != null, c);
        c.b.p = s.player(name);
        return c;
    }

    /** Executa na thread do servidor e espera. */
    private static void on(GameServer s, Runnable r) throws Exception {
        var f = new java.util.concurrent.CompletableFuture<Void>();
        s.run(() -> {
            try {
                r.run();
                f.complete(null);
            } catch (Throwable t) {
                f.completeExceptionally(t);
            }
        });
        f.get(20, java.util.concurrent.TimeUnit.SECONDS);
    }

    private static GameServer host(Path d) throws Exception {
        GameServer s = Bot.server(d);
        s.config.difficulty = 0;
        s.start();
        return s;
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t28_t29_doisJogadoresPorTcpVeemOMesmoMundo(RepetitionInfo r, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        Client a = enter(s, port, "Ana"), b = enter(s, port, "Beto");
        wait("os dois se verem", () -> a.b.got.stream().anyMatch(p -> p instanceof Packets.Spawn q && q.name().equals("Beto")) && b.b.got.stream().anyMatch(p -> p instanceof Packets.Spawn q && q.name().equals("Ana")), a, b);
        int[] at = new int[3];
        on(s, () -> {
            a.b.p.mode = GameMode.CRIATIVO;
            at[0] = a.b.bx() + 2;
            at[1] = Math.min(120, a.b.by() + 1);
            at[2] = a.b.bz();
            a.b.p.world.set(at[0], at[1] - 1, at[2], Blocks.PEDRA);
            a.b.p.world.set(at[0], at[1], at[2], Blocks.AR);
            a.b.p.inv.slots[0] = ItemStack.of("tijolo", 5);
        });
        int bricks = r.getCurrentRepetition() % 2;
        wait("chunk", () -> a.w.loaded(at[0], at[2]) && b.w.loaded(at[0], at[2]), a, b);
        a.b.use(at[0], at[1] - 1, at[2], 0, 1, 0);
        wait("bloco de Ana chegar a Beto", () -> b.w.block(at[0], at[1], at[2]) == Blocks.TIJOLO && a.w.block(at[0], at[1], at[2]) == Blocks.TIJOLO, a, b);
        if (bricks == 1) {
            a.b.send(new Packets.BreakEnd(at[0], at[1], at[2]));
            wait("quebra", () -> b.w.block(at[0], at[1], at[2]) == Blocks.AR, a, b);
        }
        // conversa
        a.b.send(new Packets.Say("Ô de casa! çãé"));
        wait("conversa", () -> b.b.got.stream().anyMatch(p -> p instanceof Packets.Chat c && c.text().equals("<Ana> Ô de casa! çãé")), a, b);
        // cada chunk igual ao do servidor, bloco a bloco
        on(s, () -> {
            for (int cx = (at[0] >> 4) - 1; cx <= (at[0] >> 4) + 1; cx++) {
                Chunk q = s.world(0).chunk(cx, at[2] >> 4), v = a.w.chunk(cx, at[2] >> 4);
                if (q != null && v != null) assertTrue(diff(q.blocks, v.blocks) < 12, "chunk diferente: " + diff(q.blocks, v.blocks));
            }
        });
        s.stop();
        wait("aviso de fim", () -> !a.b.c.open() && !b.b.c.open(), a, b);
        assertNotNull(a.b.last(Packets.Kick.class), "o fim precisa ser explicado");
    }

    /** O mundo continua vivo durante a comparacao: tolera poucos blocos em transito. */
    private static int diff(short[] a, short[] b) {
        int n = 0;
        for (int i = 0; i < Math.max(a.length, b.length); i++) if ((i < a.length ? a[i] : 0) != (i < b.length ? b[i] : 0)) n++;
        return n;
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t30_inventarioSincroniza(RepetitionInfo r, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        Client a = enter(s, s.openLan(0), "Ana");
        int n = r.getCurrentRepetition();
        on(s, () -> {
            Arrays.fill(a.b.p.inv.slots, null);
            a.b.p.inv.slots[0] = new ItemStack(Items.get("espada_ferro"), 1, 12, n % 6);
            a.b.p.inv.slots[9 + n] = ItemStack.of("moeda", n * 9);
            a.b.p.invDirty = true;
        });
        wait("inventario", () -> {
            var i = a.b.last(Packets.Inv.class);
            return i != null && i.slots()[9 + n] != null && i.slots()[9 + n].count() == n * 9 && i.slots()[0] != null && i.slots()[0].plus() == n % 6 && i.slots()[0].wear() == 12;
        }, a);
        a.b.send(new Packets.Click(0, 9 + n, 1, false));
        a.b.send(new Packets.Click(0, 30, 0, false));
        int half = (n * 9 + 1) / 2;
        wait("metade movida", () -> {
            var i = a.b.last(Packets.Inv.class);
            return i.slots()[30] != null && i.slots()[30].count() == half && i.cursor() == null;
        }, a);
        s.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t31_reconectaSemPerderNemDuplicar(RepetitionInfo r, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        Client a = enter(s, port, "Ana");
        on(s, () -> {
            Arrays.fill(a.b.p.inv.slots, null);
            a.b.p.inv.slots[4] = ItemStack.of("turmalina", 6);
            a.b.p.cursor = ItemStack.of("rubi_brasa", 2);
        });
        double x = a.b.p.x;
        // metade das vezes a conexao cai; na outra, volta antes de o servidor perceber
        if (r.getCurrentRepetition() % 2 == 0) {
            a.b.c.close("cabo solto");
            wait("servidor notar", () -> s.player("Ana") == null, a);
        }
        Client q = new Client(s, port, "Ana", "chave-Ana");
        wait("voltar", () -> q.b.last(Packets.Inv.class) != null, q);
        var i = q.b.last(Packets.Inv.class);
        assertEquals(6, Arrays.stream(i.slots()).filter(k -> k != null && k.item().key.equals("turmalina")).mapToInt(ItemStack::count).sum());
        assertEquals(2, Arrays.stream(i.slots()).filter(k -> k != null && k.item().key.equals("rubi_brasa")).mapToInt(ItemStack::count).sum());
        assertEquals(1, s.players().size());
        assertEquals(x, s.player("Ana").x, .5);
        s.stop();
    }

    @ParameterizedTest
    @CsvSource({"Ana,outra", "ana,outra", "ANA,x", "A,k", "nome com espaco,k", "../../etc,k", "abcdefghijklmnopqrstuvwxyz,k", "<b>,k", "Zé|1,k", "banido,k"})
    void t32_nomesInvalidosOuAlheiosSaoRecusados(String name, String token, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        s.config.banned.add("banido");
        int port = s.openLan(0);
        Client a = enter(s, port, "Ana");
        Client q = new Client(s, port, name, token);
        wait("recusa", () -> q.b.last(Packets.Kick.class) != null, a, q);
        assertFalse(q.b.last(Packets.Kick.class).reason().isBlank());
        assertTrue(a.b.c.open());
        assertEquals(1, s.players().size());
        s.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t32_doisDisputamOMesmoBau(@TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(42), d);
        Bot a = Bot.join(s, "Ana").arena(), b = Bot.join(s, "Beto");
        b.p.pos(a.p.x + 1, a.p.y, a.p.z + 1);
        b.p.age = 1000;
        int x = a.bx() - 1, y = a.by(), z = a.bz();
        a.p.world.set(x, y, z, Blocks.BAU);
        var c = a.p.world.container(x, y, z);
        c.slots[0] = ItemStack.of("turmalina", 10);
        a.use(x, y, z, 0, 1, 0);
        b.use(x, y, z, 0, 1, 0);
        a.tick(1);
        b.pump();
        var r = new java.util.Random();
        for (int i = 0; i < 200; i++) {
            (r.nextBoolean() ? a : b).send(new Packets.Click(1, r.nextInt(3), r.nextInt(2), r.nextInt(3) == 0));
            (r.nextBoolean() ? a : b).send(new Packets.Click(0, 10 + r.nextInt(3), r.nextInt(2), r.nextInt(3) == 0));
            if (i % 9 == 0) a.tick(1);
        }
        a.send(new Packets.CloseScreen());
        b.send(new Packets.CloseScreen());
        a.tick(2);
        assertEquals(10, c.count(Items.get("turmalina")) + a.has("turmalina") + b.has("turmalina"));
        s.stop();
    }

    @Test
    void t32_doisQuebramOMesmoBlocoEUmDropa(@TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(42), d);
        Bot a = Bot.join(s, "Ana").arena(), b = Bot.join(s, "Beto");
        b.p.pos(a.p.x + 1, a.p.y, a.p.z);
        a.p.inv.slots[0] = b.p.inv.slots[0] = null;
        a.p.world.set(a.bx(), a.by(), a.bz() + 2, Blocks.TERRA);
        for (Bot q : new Bot[]{a, b}) q.send(new Packets.BreakStart(a.bx(), a.by(), a.bz() + 2));
        a.tick(40);
        for (Bot q : new Bot[]{a, b}) q.send(new Packets.BreakEnd(a.bx(), a.by(), a.bz() + 2));
        a.tick(2);
        assertEquals(1, a.near().filter(e -> e instanceof br.vortex.entity.ItemDrop).count());
        // e ninguem coleta duas vezes
        a.p.pos(a.p.x, a.p.y, a.p.z + 1.5);
        b.p.pos(a.p.x, a.p.y, a.p.z);
        a.tick(60);
        assertEquals(1, a.has("terra") + b.has("terra"));
        s.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t28_servidorResisteALixo(RepetitionInfo r, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        Client a = enter(s, port, "Ana");
        var rnd = new java.util.Random(r.getCurrentRepetition());
        for (int k = 0; k < 6; k++) try (Socket q = new Socket("127.0.0.1", port)) {
            DataOutputStream o = new DataOutputStream(q.getOutputStream());
            byte[] junk = new byte[rnd.nextInt(400) + 1];
            rnd.nextBytes(junk);
            if (k % 2 == 0) o.writeInt(k == 2 ? Integer.MAX_VALUE : junk.length);
            o.write(junk);
            o.flush();
        }
        // jogador autenticado mandando absurdos
        for (Object p : new Object[]{new Packets.Select(-1), new Packets.Select(99), new Packets.Click(1, 5, 0, false), new Packets.Click(0, -1, 7, true), new Packets.Craft(-1, -1), new Packets.Upgrade(-9), new Packets.Trade(1, -1), new Packets.UseBlock(1 << 30, -5, 7, 0, 1, 0, 9),
            new Packets.BreakEnd(0, 999, 0), new Packets.BreakEnd(5, -3, 5), new Packets.CreativeTake(5), new Packets.View(9999), new Packets.Release(Float.NaN), new Packets.SkillUp(77), new Packets.Interact(-1), new Packets.Attack(0), new Packets.Say("/xp 999"), new Packets.Say("/modo 1"), new Packets.TpAck(-4), new Packets.Throw(true), new Packets.Pong(0)}) a.b.send((br.vortex.net.Packet) p);
        a.b.send(new Packets.Say("fim"));
        wait("ainda vivo", () -> a.b.got.stream().anyMatch(p -> p instanceof Packets.Chat c && c.text().endsWith("fim")), a);
        assertTrue(s.running());
        assertEquals(GameMode.SOBREVIVENCIA, a.b.p.mode, "comando sem permissao funcionou");
        assertNull(a.b.p.cursor, "criativo sem permissao");
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(doubles = {.6, 1.5, 4, 9, 30, 200, 1e6, 1e9})
    void t28_naoTeletransportaNemVoa(double jump, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        double x = b.p.x, y = b.p.y;
        for (int i = 0; i < 10; i++) {
            b.send(new Packets.Move(b.p.x + jump, b.p.y, b.p.z, 0, 0, 1));
            b.tick(1);
        }
        assertTrue(b.p.x - x < 15, "andou " + (b.p.x - x) + " em meio segundo");
        b.fresh();
        for (int i = 0; i < 100; i++) {
            b.send(new Packets.Move(b.p.x, b.p.y + Math.min(jump, .3), b.p.z, 0, 0, 0));
            b.tick(1);
        }
        assertTrue(b.p.y < y + 24, "voou ate " + (b.p.y - y));
        s.stop();
    }

    @Test
    void t28_anuncioNaRede(@TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        assertEquals(port, s.openLan(0), "abrir duas vezes usa a mesma porta");
        try (var u = new java.net.DatagramSocket(null)) {
            u.setReuseAddress(true);
            u.bind(new java.net.InetSocketAddress(Packets.DISCOVERY_PORT));
            u.setSoTimeout(5000);
            var p = new java.net.DatagramPacket(new byte[512], 512);
            String t;
            do {
                u.receive(p);
                t = new String(p.getData(), 0, p.getLength(), java.nio.charset.StandardCharsets.UTF_8);
            } while (!t.startsWith(LanHost.PREFIX + port + "|"));
            assertTrue(t.endsWith("|0|8"), t);
        }
        s.stop();
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t40_mundoDedicadoAceitaVariosJogadores(RepetitionInfo r, @TempDir Path d) throws Exception {
        ServerConfig c = Bot.config(r.getCurrentRepetition());
        c.maxPlayers = 4;
        GameServer s = new GameServer(c, d);
        s.start();
        int port = s.openLan(0);
        Client[] l = new Client[4];
        for (int i = 0; i < 4; i++) l[i] = enter(s, port, "Pessoa" + i);
        Client over = new Client(s, port, "Quinta", "k");
        wait("cheio", () -> over.b.last(Packets.Kick.class) != null, over);
        assertEquals(4, s.players().size());
        assertFalse(l[0].b.p.op, "ninguem de fora comeca operador");
        s.stop();
        GameServer q = new GameServer(ServerConfig.load(d), d);
        assertEquals(c.seed, q.config.seed);
        q.stop();
    }

    @Test
    void t29_todosOsPacotesIdaEVolta() throws Exception {
        // protocolo: um exemplar de cada, com valores de borda
        java.util.Random r = new java.util.Random(5);
        int n = 0;
        for (Class<?> k : Packets.class.getDeclaredClasses()) {
            if (!k.isRecord()) continue;
            for (int i = 0; i < 10; i++) {
                var rc = k.getRecordComponents();
                Object[] v = new Object[rc.length];
                for (int j = 0; j < v.length; j++) v[j] = sample(rc[j].getType(), r);
                var p = (br.vortex.net.Packet) k.getDeclaredConstructor(Arrays.stream(rc).map(java.lang.reflect.RecordComponent::getType).toArray(Class[]::new)).newInstance(v);
                var o = new java.io.ByteArrayOutputStream();
                br.vortex.net.Codec.write(new DataOutputStream(o), p);
                var q = br.vortex.net.Codec.read(new java.io.DataInputStream(new java.io.ByteArrayInputStream(o.toByteArray())));
                assertEquals(k, q.getClass());
                for (int j = 0; j < v.length; j++) assertTrue(java.util.Objects.deepEquals(v[j], rc[j].getAccessor().invoke(q)), k.getSimpleName() + "." + rc[j].getName());
                n++;
            }
        }
        assertTrue(n > 400);
    }

    private static Object sample(Class<?> t, java.util.Random r) {
        if (t == int.class) return r.nextInt();
        if (t == long.class) return r.nextLong();
        if (t == float.class) return r.nextFloat() * 100;
        if (t == double.class) return r.nextGaussian() * 1e6;
        if (t == boolean.class) return r.nextBoolean();
        if (t == String.class) return "çã" + r.nextInt();
        if (t == ItemStack.class) return r.nextBoolean() ? null : new ItemStack(Items.get("espada_ferro"), 1, r.nextInt(400), r.nextInt(6));
        Object a = java.lang.reflect.Array.newInstance(t.getComponentType(), r.nextInt(5));
        for (int i = 0; i < java.lang.reflect.Array.getLength(a); i++) {
            Object v = t == byte[].class ? (Object) (byte) r.nextInt() : sample(t.getComponentType(), r);
            java.lang.reflect.Array.set(a, i, v);
        }
        return a;
    }

    @Test
    void t29_jogadoresVeemQuemEntraEQuemSai(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").arena(), b = Bot.join(s, "Beto");
        b.p.pos(a.p.x + 3, a.p.y, a.p.z);
        a.tick(4);
        int id = b.p.id;
        assertTrue(a.got.stream().anyMatch(p -> p instanceof Packets.Spawn q && q.id() == id && q.type() == EntityType.JOGADOR.ordinal()));
        b.hold("lanterna", 1);
        b.p.invDirty = true;
        a.tick(6);
        assertTrue(a.got.stream().anyMatch(p -> p instanceof Packets.State q && q.id() == id && q.held() == Items.get("lanterna").id), "a luz na mao do outro precisa chegar");
        b.c.close("tchau");
        a.tick(4);
        assertTrue(a.got.stream().anyMatch(p -> p instanceof Packets.Despawn q && q.id() == id));
        s.stop();
    }

    /** Quem conhece o nome e a chave publica de Ana, mas nao o segredo, nao entra como ela. */
    @ParameterizedTest
    @ValueSource(strings = {"sem_segredo", "vazia", "repetida", "embaralhada", "chave_torta"})
    void t31_t32_naoSePassaPorOutro(String trick, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        Client ana = enter(s, port, "Ana");
        byte[] seen = ana.b.id.sign(ana.b.last(Packets.Challenge.class).nonce());
        var other = br.vortex.net.Identity.create();
        try (var pool = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
            String why = pool.submit(() -> {
                TcpConnection c = TcpConnection.connect("127.0.0.1", port);
                byte[] key = ana.b.id.open();
                if (trick.equals("chave_torta")) key = new byte[]{1, 2, 3};
                c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", key, 3));
                for (long end = System.nanoTime() + 10_000_000_000L; System.nanoTime() < end; Thread.sleep(5)) {
                    var p = c.poll();
                    if (p instanceof Packets.Welcome) return "ENTROU";
                    if (p instanceof Packets.Kick q) return q.reason();
                    if (p instanceof Packets.Challenge q) {
                        byte[] sig = other.sign(q.nonce());
                        if (trick.equals("vazia")) sig = new byte[0];
                        if (trick.equals("repetida")) sig = seen;
                        if (trick.equals("embaralhada")) new java.util.Random(1).nextBytes(sig);
                        c.send(new Packets.Proof(sig));
                    }
                }
                return "SILENCIO";
            }).get();
            assertTrue(why.contains("identidade"), why);
        }
        ana.pump();
        assertTrue(ana.b.c.open(), "a verdadeira Ana continua jogando");
        s.stop();
    }

    @Test
    void t31_identidadeGuardadaVoltaIgual() {
        var a = br.vortex.net.Identity.create();
        var b = br.vortex.net.Identity.parse(a.save());
        assertArrayEquals(a.open(), b.open());
        byte[] n = {4, 5, 6};
        assertTrue(br.vortex.net.Identity.verify(a.open(), n, b.sign(n)));
        assertFalse(br.vortex.net.Identity.verify(a.open(), new byte[]{4, 5, 7}, b.sign(n)));
        String x = br.vortex.net.Identity.create().save();
        for (String bad : new String[]{"", ".", "abc", "a.b", a.save().substring(9), a.save().split("\\.")[0] + "." + x.split("\\.")[1]}) assertNull(br.vortex.net.Identity.parse(bad), bad);
    }
}
