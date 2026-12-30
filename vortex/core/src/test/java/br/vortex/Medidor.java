package br.vortex;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.entity.Pathfinder;
import br.vortex.gen.BraseiroGen;
import br.vortex.gen.OverworldGen;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Connection;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.save.Vault;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Queue;
import java.util.Random;
import java.util.concurrent.Executor;

/**
 * Medidor do nucleo, fora da suite: rode o main com as classes de teste no classpath.
 * Tudo sai de semente fixa e roda numa so linha, entao as impressoes digitais so mudam se o jogo mudar.
 * Argumentos: partes do nome das medidas; nenhum = todas.
 */
public final class Medidor {
    private static final com.sun.management.ThreadMXBean MEM = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    private static final List<String> only = new ArrayList<>();

    private Medidor() {}

    /** Mundo guardado so na memoria. */
    static final class Memory implements Vault {
        final Map<String, Tag> files = new HashMap<>();
        final List<String> names = new ArrayList<>();
        int writes;

        @Override
        public void writeLater(String name, Tag t) {
            files.put(name, t);
            names.add(name);
            writes++;
        }

        @Override
        public Tag read(String name) { return files.get(name); }
        @Override
        public boolean has(String name) { return files.containsKey(name); }
        @Override
        public void rules(ServerConfig c) {}
        @Override
        public void flush() {}
        @Override
        public IOException takeFailure() { return null; }
        @Override
        public void close() {}
    }

    /** Servidor sem linhas proprias: o trabalho pedido fica na fila ate work(). */
    static final class Table {
        final Queue<Runnable> jobs = new ArrayDeque<>();
        final Memory vault;
        final GameServer s;
        final Executor later = jobs::add;
        Connection c;
        ServerPlayer p;
        long packets;

        Table(long seed, int view, Memory v) throws IOException {
            vault = v;
            ServerConfig k = Bot.config(seed);
            k.viewDistance = view;
            s = new GameServer(k, vault, later, () -> { });
        }

        Table enter(int view) {
            Connection[] k = Connection.pair();
            c = k[1];
            s.enter(k[0], "Medidor", view);
            p = s.player("Medidor");
            pump();
            return this;
        }

        void pump() {
            for (Packet m = c.poll(); m != null; m = c.poll()) {
                packets++;
                if (m instanceof Packets.Teleport t) c.send(new Packets.TpAck(t.seq()));
            }
        }

        void work(int n) { for (Runnable r = jobs.poll(); r != null; r = --n > 0 ? jobs.poll() : null) r.run(); }

        void tick() {
            s.tick();
            pump();
        }

        void go(ServerWorld w, double x, double y, double z) {
            try {
                var m = ServerPlayer.class.getDeclaredMethod("teleport", ServerWorld.class, double.class, double.class, double.class);
                m.setAccessible(true);
                m.invoke(p, w, x, y, z);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    private interface Work { long run() throws Exception; }

    private static boolean skip(String name) { return !only.isEmpty() && only.stream().noneMatch(f -> name.contains(f) || f.contains(name)); }

    /** each = quantas unidades cada amostra faz. */
    private static void measure(String name, int warm, int samples, int each, Work w) throws Exception { measure(name, warm, samples, each, () -> 0, w); }

    /** before prepara cada amostra e fica fora da conta de tempo. */
    private static void measure(String name, int warm, int samples, int each, Work before, Work w) throws Exception {
        if (skip(name)) return;
        long mark = 0;
        for (int i = 0; i < warm; i++) {
            before.run();
            mark = mark * 31 + w.run();
        }
        double[] t = new double[samples];
        long id = Thread.currentThread().threadId(), sum = 0;
        for (int i = 0; i < samples; i++) {
            before.run();
            long b0 = MEM.getThreadAllocatedBytes(id), a = System.nanoTime();
            mark = mark * 31 + w.run();
            t[i] = (System.nanoTime() - a) / 1e3 / each;
            sum += MEM.getThreadAllocatedBytes(id) - b0;
        }
        double kb = sum / 1024.0 / samples / each;
        Arrays.sort(t);
        System.out.println(String.format(Locale.ROOT, "%-34s mediana %9.1f us   95%% %9.1f us   aloca %9.1f KB   marca %016x", name, t[samples / 2], t[(int) (samples * .95)], kb, mark));
    }

    private static long hash(Chunk c) {
        long h = 7;
        for (short b : c.blocks) h = h * 31 + b;
        for (byte b : c.biomes) h = h * 31 + b;
        for (var e : new java.util.TreeMap<>(c.containers).entrySet()) h = h * 31 + e.getKey() + Tag.items(e.getValue()).size();
        return h;
    }

    /** Impressao digital de n chunks de uma dimensao: blocos, biomas e baus, ou so a luz. */
    static long world(int dim, long seed, int n, boolean light) {
        br.vortex.gen.Generator g = br.vortex.gen.Generator.of(dim, seed, 1);
        World w = new World(dim);
        for (int i = 0; i < n; i++) w.addChunk(g.generate(i % 9 - 4 + (int) (seed % 97) * 5, i / 9 - 4 - (int) (seed % 89) * 7).chunk());
        long h = 0;
        for (Chunk c : w.chunks()) h += (light ? Arrays.hashCode(c.light) : hash(c)) * (c.cx * 7919L + c.cz | 1);
        return h;
    }

    static long hash(ServerWorld w) {
        long h = 1;
        for (Entity e : w.entities()) h = (((h * 31 + e.type.ordinal()) * 31 + Double.doubleToLongBits(e.x)) * 31 + Double.doubleToLongBits(e.y)) * 31 + Double.doubleToLongBits(e.z) + e.age;
        return h;
    }

    public static void main(String[] a) throws Exception {
        only.addAll(List.of(a));
        if (only.contains("mundo")) {
            for (long s : new long[]{42, 7, 990011}) System.out.println("mundo " + s + ": " + Long.toHexString(world(0, s, 81, false)) + " " + Long.toHexString(world(1, s, 81, false)) + " luz " + Long.toHexString(world(0, s, 81, true)) + " " + Long.toHexString(world(1, s, 81, true)));
            System.exit(0);
        }
        chunks();
        light();
        codec();
        body();
        forest();
        for (int n : new int[]{60, 200}) mobs(n);
        drops();
        save();
        walk();
        group();
        System.exit(0);
    }

    private static void chunks() throws Exception {
        if (skip("geracao")) return;
        OverworldGen g = new OverworldGen(42);
        int[] at = {0};
        measure("geracao: relevo de 256 colunas", 300, 300, 1, () -> {
            int k = at[0]++, h = 0;
            for (int i = 0; i < 256; i++) h = h * 31 + g.height(k * 16 + (i & 15), k * 7 + (i >> 4));
            return h;
        });
        at[0] = 0;
        measure("geracao: cavernas", 200, 300, 1, () -> Arrays.hashCode(g.caves(at[0] % 20 * 5, at[0]++ / 20 * 3)));
        at[0] = 0;
        measure("geracao: chunk inteiro", 300, 500, 1, () -> hash(g.generate(at[0] % 28 - 14, at[0]++ / 28 - 14).chunk()));
        BraseiroGen b = new BraseiroGen(42);
        at[0] = 0;
        measure("geracao: chunk do Braseiro", 200, 300, 1, () -> hash(b.generate(at[0] % 24, at[0]++ / 24).chunk()));
    }

    private static void light() throws Exception {
        if (skip("luz")) return;
        OverworldGen g = new OverworldGen(42);
        List<Chunk> l = new ArrayList<>();
        for (int i = 0; i < 49; i++) l.add(g.generate(i % 7 + 3, i / 7 - 60).chunk());
        measure("luz: chunk que entra", 40, 60, 49, () -> {
            World w = new World(0);
            long h = 0;
            for (Chunk c : l) {
                Chunk n = new Chunk(c.cx, c.cz, c.blocks.clone(), c.biomes);
                w.addChunk(n);
            }
            for (Chunk c : w.chunks()) h += Arrays.hashCode(c.light) * 31L + c.cx;
            return h;
        });
        World back = new World(0);
        for (Chunk c : l) back.addChunk(new Chunk(c.cx, c.cz, c.blocks.clone(), c.biomes));
        measure("luz: chunk que sai e volta", 40, 60, 49, () -> {
            for (Chunk c : l) {
                back.removeChunk(c.cx, c.cz);
                back.addChunk(new Chunk(c.cx, c.cz, c.blocks, c.biomes));
            }
            long h = 0;
            for (Chunk c : back.chunks()) h += Arrays.hashCode(c.light) * 31L + c.cx;
            return h;
        });
        World row = new World(0);
        for (Chunk c : l) row.addChunk(new Chunk(c.cx, c.cz, c.blocks.clone(), c.biomes));
        // quem anda perde uma fileira inteira de cada vez e a ganha de volta
        measure("luz: fileira que sai e volta", 100, 150, 14, () -> {
            for (int side = 0; side < 7; side += 6) {
                for (Chunk c : l) if (c.cx == l.get(side).cx) row.removeChunk(c.cx, c.cz);
                for (Chunk c : l) if (c.cx == l.get(side).cx) row.addChunk(new Chunk(c.cx, c.cz, c.blocks, c.biomes));
            }
            long h = 0;
            for (Chunk c : row.chunks()) h += Arrays.hashCode(c.light) * 31L + c.cx;
            return h;
        });
        World w = new World(0);
        for (Chunk c : l) w.addChunk(c);
        int x = 6 * 16 + 8, z = -57 * 16 + 8, y = w.top(x, z) + 1;
        measure("luz: por e tirar tocha", 200, 400, 2, () -> {
            w.set(x, y, z, Blocks.TOCHA);
            long h = w.light(x + 3, y, z);
            w.set(x, y, z, Blocks.AR);
            return h;
        });
    }

    private static void codec() throws Exception {
        if (skip("codigo")) return;
        OverworldGen g = new OverworldGen(42);
        Chunk[] c = new Chunk[64];
        byte[][] e = new byte[64][];
        for (int i = 0; i < 64; i++) e[i] = ChunkCodec.encode(c[i] = g.generate(i % 8, i / 8).chunk());
        int[] at = {0};
        measure("codigo: chunk para a rede", 300, 400, 1, () -> Arrays.hashCode(ChunkCodec.encode(c[at[0]++ & 63])));
        measure("codigo: chunk da rede", 300, 400, 1, () -> hash(ChunkCodec.decode(0, 0, e[at[0]++ & 63])));
        measure("codigo: chunk para o disco", 300, 400, 1, () -> Arrays.hashCode(SaveStore.encode(c[at[0]++ & 63]).bytes("blocos")));
    }

    /** Terreno plano com degraus, muros e cercas, longe do que o mundo gera. */
    private static void arena(Table t, int r) {
        ServerWorld w = t.p.world;
        t.s.config.difficulty = 1;
        w.requireAround(0, 0, 5);
        Random q = new Random(5);
        for (int x = -r; x <= r; x++) for (int z = -r; z <= r; z++) {
            for (int y = 120; y < 128; y++) w.set(x, y, z, Blocks.AR);
            w.set(x, 119, z, Blocks.GRAMA);
            int k = q.nextInt(60);
            if (Math.abs(x) == r || Math.abs(z) == r) for (int y = 120; y < 123; y++) w.set(x, y, z, Blocks.PEDRA);
            else if (k == 0) w.set(x, 120, z, Blocks.PEDRA);
            else if (k == 1) w.set(x, 120, z, Blocks.CERCA);
            else if (k == 2) w.set(x, 120, z, Blocks.all().stream().filter(b -> b.key.startsWith("laje")).findFirst().orElseThrow());
        }
        t.p.mode = GameMode.CRIATIVO;
        t.go(w, .5, 120, .5);
        for (int i = 0; i < 60; i++) {
            t.work(1000);
            t.tick();
        }
        for (Entity e : w.entities()) if (e != t.p) e.removed = true;
        t.s.time = 6000;
    }

    private static void body() throws Exception {
        if (skip("corpo")) return;
        Table t = new Table(42, 3, new Memory()).enter(3);
        arena(t, 30);
        ServerWorld w = t.p.world;
        Mob m = new Mob(w, EntityType.VACA);
        Random r = new Random(3);
        measure("corpo: 1000 passos com colisao", 200, 300, 1, () -> {
            m.pos(0, 121, 0);
            double dx = .1, dz = .05;
            long h = 0;
            for (int i = 0; i < 1000; i++) {
                if (i % 40 == 0) {
                    dx = r.nextDouble() * .3 - .15;
                    dz = r.nextDouble() * .3 - .15;
                }
                m.move(w, dx, -.08, dz);
                h = h * 31 + Double.doubleToLongBits(m.x + m.z * 3);
            }
            return h;
        });
        measure("corpo: caminho", 200, 300, 1, () -> {
            m.pos(r.nextInt(50) - 25 + .5, 120, r.nextInt(50) - 25 + .5);
            var d = Pathfinder.find(w, m, r.nextInt(50) - 25, 120, r.nextInt(50) - 25, 350);
            long h = 0;
            if (d != null) for (int[] c : d) h = h * 31 + Arrays.hashCode(c);
            return h;
        });
        measure("corpo: 200 linhas de visao", 200, 300, 1, () -> {
            int n = 0;
            for (int i = 0; i < 200; i++) if (w.sees(r.nextInt(50) - 25, 121.3, r.nextInt(50) - 25, r.nextInt(50) - 25, 121, r.nextInt(50) - 25)) n++;
            return n;
        });
    }

    private static void forest() throws Exception {
        if (skip("mata")) return;
        Table t = new Table(42, 6, new Memory()).enter(6);
        ServerWorld w = t.p.world;
        OverworldGen g = (OverworldGen) w.gen;
        int x = 0, z = 0;
        for (int i = 0; i < 4000 && g.biome(x = i % 63 * 48, z = i / 63 * 48) != br.vortex.world.Biome.MATA_YBYRA; i++) { }
        w.requireAround(x, z, 8);
        t.p.mode = GameMode.CRIATIVO;
        t.s.config.difficulty = 0;
        t.go(w, x + .5, w.ground(x, z) + 1, z + .5);
        for (int i = 0; i < 400; i++) {
            t.work(1000);
            t.tick();
        }
        measure("tick: mata com fruta e folha", 1200, 1200, 1, () -> {
            t.s.time = 6000;
            t.tick();
            return hash(w);
        });
    }

    private static void mobs(int n) throws Exception {
        String name = "tick: " + n + " seres";
        if (skip(name)) return;
        Table t = new Table(42, 4, new Memory()).enter(4);
        arena(t, 40);
        ServerWorld w = t.p.world;
        EntityType[] k = {EntityType.VACA, EntityType.PORCO, EntityType.GALINHA, EntityType.OVELHA, EntityType.ONCA, EntityType.CAPIVARA, EntityType.VULTO, EntityType.NPC_LAVRADOR, EntityType.LOBO_GUARA, EntityType.ARARA};
        Random r = new Random(9);
        for (int i = 0; i < n; i++) {
            Mob m = new Mob(w, k[i % k.length]);
            m.pos(r.nextInt(70) - 35 + .5, 121, r.nextInt(70) - 35 + .5);
            m.persistent = true;
            w.spawn(m);
        }
        measure(name, 1000, 1500, 1, () -> {
            t.s.time = 6000;
            t.tick();
            return hash(w);
        });
        if (!skip(name)) System.out.println("    vivos no fim: " + w.entities().stream().filter(e -> e instanceof Mob).count() + ", pacotes " + t.packets);
    }

    private static void drops() throws Exception {
        if (skip("itens")) return;
        Table t = new Table(42, 4, new Memory()).enter(4);
        arena(t, 40);
        t.p.mode = GameMode.ESPECTADOR;
        ServerWorld w = t.p.world;
        List<Item> all = Items.all().stream().filter(i -> i.maxStack > 1).toList();
        Random r = new Random(4);
        for (int i = 0; i < 800; i++) {
            Item k = all.get(i % all.size());
            ItemDrop d = new ItemDrop(w, new ItemStack(k, k.maxStack));
            d.pos(r.nextDouble() * 76 - 38, 122, r.nextDouble() * 76 - 38);
            w.spawn(d);
        }
        measure("itens: 800 parados no chao", 1500, 1500, 1, () -> {
            t.s.time = 6000;
            for (Entity e : w.entities()) if (e.age > 5000) e.age = 0;
            t.tick();
            return hash(w);
        });
        System.out.println("    itens no fim: " + w.entities().stream().filter(e -> e instanceof ItemDrop).count());
    }

    private static void save() throws Exception {
        if (skip("gravacao")) return;
        Memory v = new Memory();
        Table t = new Table(42, 8, v).enter(8);
        ServerWorld w = t.p.world;
        int x = MathX.floor(t.p.x), z = MathX.floor(t.p.z);
        w.requireAround(x, z, 9);
        for (int cx = -9; cx <= 9; cx++) for (int cz = -9; cz <= 9; cz++) w.set(x + cx * 16, 200, z + cz * 16, Blocks.PEDRA);
        t.s.saveAll();
        System.out.println("    gravacoes com tudo mexido: " + v.writes);
        v.writes = 0;
        measure("gravacao: nada mudou", 50, 100, 1, () -> {
            t.s.saveAll();
            return 0;
        });
        // reabrir le os mesmos chunks do disco e grava sem ninguem ter mexido
        Table[] o = new Table[1];
        measure("gravacao: mundo reaberto", 5, 20, 1, () -> {
            o[0] = new Table(42, 8, v);
            o[0].s.world(0).requireAround(x, z, 9);
            v.writes = 0;
            return 0;
        }, () -> {
            o[0].s.saveAll();
            return v.writes;
        });
        System.out.println("    gravacoes ao reabrir sem mexer: " + v.writes);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        v.files.get("dim0/estado.dat").write(new DataOutputStream(b));
        System.out.println("    estado.dat: " + b.size() + " bytes");
    }

    /** Anda em linha reta gerando mundo novo: um pedido de trabalho por tick. */
    private static void walk() throws Exception {
        if (skip("explorar")) return;
        Table t = new Table(42, 8, new Memory()).enter(8);
        t.p.mode = GameMode.ESPECTADOR;
        ServerWorld w = t.p.world;
        int[] n = {0};
        double x = t.p.x;
        measure("tick: explorar, 1 chunk por tick", 200, 600, 1, () -> {
            t.go(w, x + n[0]++ * .5, 150, t.p.z);
            t.work(1);
            t.tick();
            return w.chunks().size();
        });
    }

    /** Oito pessoas correndo para lados diferentes, cada uma com o proprio pedaco de mundo. */
    private static void group() throws Exception {
        if (skip("grupo")) return;
        Table t = new Table(42, 8, new Memory());
        t.s.config.maxPlayers = 8;
        List<ServerPlayer> l = new ArrayList<>();
        List<Connection> c = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            Connection[] k = Connection.pair();
            t.s.enter(k[0], "P" + i, 8);
            ServerPlayer p = t.s.player("P" + i);
            p.mode = GameMode.CRIATIVO;
            l.add(p);
            c.add(k[1]);
        }
        double[] x = new double[8], z = new double[8];
        for (int i = 0; i < 8; i++) {
            x[i] = l.get(i).x + Math.cos(i * .785) * 250;
            z[i] = l.get(i).z + Math.sin(i * .785) * 250;
        }
        measure("grupo: 8 pessoas longe", 1200, 1200, 1, () -> {
            for (int i = 0; i < 8; i++) {
                x[i] += Math.cos(i * .785) * .28;
                z[i] += Math.sin(i * .785) * .28;
                l.get(i).pos(x[i], 120, z[i]);
                l.get(i).resetFall();
                for (Packet m = c.get(i).poll(); m != null; m = c.get(i).poll()) t.packets++;
            }
            t.work(6);
            return 0;
        }, () -> {
            t.s.tick();
            return t.s.world(0).entities().size();
        });
        System.out.println("  chunks " + t.s.world(0).chunks().size() + ", seres " + t.s.world(0).entities().size());
    }
}
