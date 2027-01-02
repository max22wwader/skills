package br.vortex.web;

import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Connection;
import br.vortex.net.Packet;
import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.save.Vault;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.world.Chunk;
import br.vortex.world.Dirty;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/** O servidor do jogo dentro da oficina: as mesmas regras do programa, com um so jogador. */
final class Host {
    static final String PLAYER = "Viajante";
    private static final String PLAYER_FILE = "jogadores/" + PLAYER.toLowerCase(java.util.Locale.ROOT) + ".dat";

    /** Barra de quem comeca criando. */
    private static final String[] KIT = {"terra", "pedra", "tijolo", "tabua_ipe", "vidro", "tocha", "areia", "lanterna", "tronco_ipe"};

    /** Mundo em memoria; a pagina leva cada arquivo novo para o banco do navegador. */
    static final class Files implements Vault {
        final Map<String, byte[]> all = new HashMap<>();
        /** Nomes gravados que a pagina ainda nao levou. */
        final java.util.LinkedHashSet<String> fresh = new java.util.LinkedHashSet<>();
        /** Ja gravados para o jogo, ainda por compactar. A pagina so recebe quando nao sobra nenhum: assim vao todos do mesmo instante. */
        private final java.util.LinkedHashMap<String, Tag> raw = new java.util.LinkedHashMap<>();
        private IOException failure;

        @Override
        public void writeLater(String name, Tag t) {
            raw.put(name, t);
        }

        /** Nome do proximo arquivo que a pagina deve guardar, ou vazio. Com a fila pela metade nao sai nada. */
        String next() {
            if (!raw.isEmpty() || fresh.isEmpty()) return "";
            return fresh.removeFirst();
        }

        /** Compacta o proximo; falso se nao ha nenhum. */
        boolean squeeze() {
            var i = raw.entrySet().iterator();
            if (!i.hasNext()) return false;
            var e = i.next();
            i.remove();
            pack(e.getKey(), e.getValue());
            return true;
        }

        private void pack(String name, Tag t) {
            try {
                ByteArrayOutputStream b = new ByteArrayOutputStream(8192);
                try (DataOutputStream o = new DataOutputStream(new GZIPOutputStream(b, 8192))) {
                    t.write(o);
                }
                all.put(name, b.toByteArray());
                fresh.add(name);
            } catch (IOException e) {
                failure = e;
            }
        }

        @Override
        public Tag read(String name) {
            Tag t = raw.get(name);
            if (t != null) return t;
            byte[] b = all.get(name);
            if (b == null) return null;
            try (DataInputStream in = new DataInputStream(new GZIPInputStream(new ByteArrayInputStream(b), 8192))) {
                return Tag.read(in);
            } catch (IOException | RuntimeException e) {
                System.err.println(name + " danificado: " + e.getMessage());
                return null;
            }
        }

        @Override
        public boolean has(String name) { return raw.containsKey(name) || all.containsKey(name); }

        @Override
        public void rules(ServerConfig c) {}

        @Override
        public void flush() {}

        @Override
        public IOException takeFailure() {
            IOException e = failure;
            failure = null;
            return e;
        }

        @Override
        public void close() {}
    }

    /** Fio ate a pagina. Chunks vao crus, sem compactar, e tudo sai na ordem em que foi enviado. */
    private static final class Line implements Connection {
        final ArrayDeque<Packet> in = new ArrayDeque<>();
        /** byte[] com pacotes seguidos, ou um Chunk. */
        final ArrayDeque<Object> out = new ArrayDeque<>();
        private final ByteArrayOutputStream raw = new ByteArrayOutputStream(1024);
        private final DataOutputStream buf = new DataOutputStream(raw);
        int dim;
        private String why;

        @Override
        public void send(Packet p) {
            try {
                Pacotes.write(buf, p);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }

        @Override
        public void chunk(int dim, Chunk c) {
            flush();
            out.add(new Object[]{dim, c});
        }

        void flush() {
            if (raw.size() == 0) return;
            out.add(raw.toByteArray());
            raw.reset();
        }

        @Override
        public Packet poll() { return in.poll(); }

        @Override
        public boolean open() { return why == null; }

        @Override
        public void close(String r) { if (why == null) why = r; }

        @Override
        public String reason() { return why; }

        @Override
        public String address() { return "local"; }
    }

    final Files files = new Files();
    private final ArrayDeque<Runnable> jobs = new ArrayDeque<>();
    private final Dirty[] dirty = {new Dirty(), new Dirty()};
    private GameServer server;
    private ServerPlayer player;
    private Line line;

    void open(String seed, int mode, int difficulty, int view) throws IOException { open(seed, mode, difficulty, view, ""); }

    /** rules: linhas nome=valor com as regras que vieram de um mundo do computador. */
    void open(String seed, int mode, int difficulty, int view, String rules) throws IOException {
        var p = new java.util.Properties();
        for (String l : rules.split("\n")) {
            int i = l.indexOf('=');
            if (i > 0) p.setProperty(l.substring(0, i), l.substring(i + 1));
        }
        ServerConfig c = ServerConfig.read(p);
        // quem abre o arquivo no proprio navegador e o dono
        c.banned.clear();
        c.name = seed;
        c.seed = Hash.seedFromText(seed);
        if (!p.containsKey("modo")) c.mode = GameMode.of(mode);
        c.difficulty = difficulty;
        c.viewDistance = 24;
        server = new GameServer(c, files, jobs::add, jobs::clear);
        for (int d = 0; d < 2; d++) {
            server.world(d).watch = dirty[d];
            for (Chunk k : server.world(d).chunks()) dirty[d].added(server.world(d), k);
        }
        line = new Line();
        boolean first = !files.has(PLAYER_FILE);
        server.enter(line, PLAYER, view);
        player = server.player(PLAYER);
        if (player == null) throw new IOException(line.reason());
        if (first && player.mode == GameMode.CRIATIVO) for (int i = 0; i < KIT.length; i++) player.inv.slots[i] = ItemStack.of(KIT[i], Items.get(KIT[i]).maxStack);
        player.invDirty = true;
    }

    int difficulty() { return server.config.difficulty; }
    int[] place() { return new int[]{player.world.dim, MathX.floor(player.x) >> 4, MathX.floor(player.z) >> 4}; }
    ServerWorld world() { return player.world; }
    Dirty dirty() { return dirty[player.world.dim]; }
    void redoAll() { for (Chunk c : world().chunks()) dirty().column(c); }

    void tick() {
        server.tick();
        line.flush();
    }

    /** Gera ou le um chunk pedido; falso se nao ha pedidos. */
    boolean job() {
        Runnable r = jobs.poll();
        if (r != null) r.run();
        return r != null;
    }

    Object next() { return line.out.poll(); }

    void receive(byte[] b) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(b));
        while (in.available() > 0) line.in.add(Pacotes.read(in));
    }

    void pause(boolean on) { server.paused = on; }
    /** calm: a compactacao, que e a parte demorada, fica para os intervalos; senao tudo sai pronto daqui. */
    void save(boolean calm) {
        server.saveAll();
        if (!calm) while (files.squeeze()) { }
    }

    // ---- mundos da versao sem criaturas

    /** Chunk gravado pela pagina antiga. */
    void oldChunk(int cx, int cz, byte[] b) throws IOException { files.writeLater(SaveStore.chunkName(0, cx, cz), SaveStore.encode(ChunkCodec.decode(cx, cz, b))); }

    /** Jogador e ponto de partida da pagina antiga. items: "chave:quantos" por vaga, vazio se nada. */
    void oldPlayer(String seed, int mode, double time, double[] at, double[] home, double life, String[] items) {
        List<ItemStack> l = new ArrayList<>();
        ItemStack[] bag = new ItemStack[Inventory.MAIN];
        for (int i = 0; i < items.length; i++) {
            String[] f = items[i].split(":");
            Item it = f.length < 2 ? null : Items.find(f[0]);
            if (it == null) continue;
            for (int n = Integer.parseInt(f[1]); n > 0; n -= it.maxStack) {
                ItemStack k = new ItemStack(it, Math.min(n, it.maxStack));
                if (i < bag.length && bag[i] == null) bag[i] = k;
                else l.add(k);
            }
        }
        // o que passava de uma pilha ocupa as vagas livres
        List<Tag> t = new ArrayList<>();
        for (int i = 0; i < bag.length; i++) {
            if (bag[i] == null && !l.isEmpty()) bag[i] = l.remove(0);
            if (bag[i] != null) t.add(Tag.stack(bag[i]).put("s", i));
        }
        // e o que nem assim coube espera no chao, aos pes do jogador
        List<Tag> floor = new ArrayList<>();
        for (ItemStack s : l) floor.add(new Tag().put("t", "item").put("x", at[0]).put("y", at[1] + .5).put("z", at[2]).put("item", Tag.stack(s)));
        files.writeLater("dim0/estado.dat", new Tag().put("formato", Migration.VERSION).put("seres", floor));
        files.writeLater("mundo.dat", new Tag().put("versao", Migration.VERSION).put("semente", Hash.seedFromText(seed)).put("hora", (long) time).put("sx", home[0]).put("sy", home[1]).put("sz", home[2]));
        files.writeLater(PLAYER_FILE, new Tag().put("formato", Migration.VERSION).put("chave", "local").put("x", at[0]).put("y", at[1]).put("z", at[2]).put("yaw", (float) at[3]).put("pitch", (float) at[4])
                .put("modo", mode).put("hp", (float) life).put("itens", t));
    }
}
