package br.vortex.server;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Living;
import br.vortex.entity.Mob;
import br.vortex.gen.Generator;
import br.vortex.gen.BraseiroGen;
import br.vortex.gen.OverworldGen;
import br.vortex.gen.Portals;
import br.vortex.gen.Sites;
import br.vortex.item.Inventory;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Loot;
import br.vortex.net.Connection;
import br.vortex.net.Fx;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Stat;
import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.save.Vault;
import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import br.vortex.world.coords.WorldCoords;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Servidor autoritativo de Vortex. E o mesmo no modo solo (dentro do cliente), na LAN e no servidor dedicado.
 * Toda a simulacao roda em uma unica thread; rede, geracao e disco ficam em outras.
 */
public final class GameServer {
    public static final int TPS = 20, DAY = 24000;
    private static final long STEP = 1_000_000_000L / TPS;

    /** Nos testes, erro inesperado para tudo, para nao passar despercebido. */
    public boolean strict = "sim".equals(System.getProperty("vortex.estrito"));
    public final ServerConfig config;
    public final Vault store;
    final Executor workers;
    private final Runnable rest;
    /** Ausente quando so ha o jogador local. */
    private Door door;
    private final ServerWorld[] worlds = new ServerWorld[2];
    private final Map<String, ServerPlayer> players = new LinkedHashMap<>();
    private final ConcurrentLinkedQueue<Runnable> tasks = new ConcurrentLinkedQueue<>();
    private final AtomicInteger ids = new AtomicInteger(1);
    final Actions actions = new Actions(this);
    private final Commands commands = new Commands(this);
    private Thread thread;
    private volatile boolean running;
    private LanHost lan;

    public long time = 1000;
    /** 0 limpo, 1 chuva, 2 tempestade. */
    public int weather;
    private int weatherLeft = 9000;
    public WorldEvent event = WorldEvent.NENHUM;
    private double[] spawn;
    private long ticks;
    private volatile double mspt;

    /** Regras de geracao deste mundo; ver Generator.RULES. */
    public final int rules;

    public GameServer(ServerConfig config, Path dir) throws IOException {
        this(config, folder(dir), pool());
    }

    private static SaveStore folder(Path dir) throws IOException {
        SaveStore s = new SaveStore(dir);
        try {
            Tag t = s.read("mundo.dat");
            if (t != null && t.i("versao", 1) > Migration.VERSION) throw new IOException("Este mundo foi salvo por uma versão mais nova do Vortex.");
            Loot.configure(dir.resolve("drops.properties"));
            if (t != null && t.i("versao", 1) < Migration.VERSION) Migration.backup(dir);
            s.rename();
            return s;
        } catch (IOException | RuntimeException e) {
            // solta a trava: consertado o arquivo, o mundo abre sem reiniciar o programa
            s.close();
            throw e instanceof IOException i ? i : new IOException(e.getMessage(), e);
        }
    }

    private static ExecutorService pool() {
        return Executors.newFixedThreadPool(Math.clamp(Runtime.getRuntime().availableProcessors() - 2, 1, 6), r -> {
            Thread w = new Thread(r, "vortex-gerador");
            w.setDaemon(true);
            w.setPriority(Thread.NORM_PRIORITY - 1);
            return w;
        });
    }

    private GameServer(ServerConfig config, SaveStore dir, ExecutorService pool) throws IOException {
        this(config, dir, pool, pool::shutdownNow);
        door = new Door(this);
    }

    /**
     * Servidor sem pasta, rede nem linhas de execucao proprias: quem o cria chama tick() e deixa entrar com enter().
     * workers recebe o trabalho pesado de gerar chunks; rest e chamado ao encerrar.
     */
    public GameServer(ServerConfig config, Vault vault, Executor workers, Runnable rest) throws IOException {
        this.config = config;
        this.workers = workers;
        this.rest = rest;
        store = vault;
        Tag t = store.read("mundo.dat");
        boolean old = t != null && t.i("versao", 1) < Migration.VERSION;
        if (t != null) time = t.l("hora", 1000);
        if (config.seed == 0) config.seed = t != null ? t.l("semente", 1) : Hash.seedFromText("");
        store.rules(config);
        // mundo que perdeu o mundo.dat ainda e mundo antigo
        rules = t != null ? t.i("geracao", 1) : store.has("dim0/estado.dat") ? 1 : Generator.RULES;
        for (int d = 0; d < 2; d++) {
            worlds[d] = new ServerWorld(this, d);
            worlds[d].loadState(store.read("dim" + d + "/estado.dat"));
        }
        if (t != null) {
            weather = MathX.clamp(t.i("clima", 0), 0, 2);
            weatherLeft = t.i("climaResta", 9000);
            event = WorldEvent.values()[Math.floorMod(t.i("evento", 0), WorldEvent.values().length)];
            for (Tag a : t.list("altares")) bossRest.put(a.s("onde", ""), a.l("hora", 0));
            if (t.has("sx") && WorldCoords.inside(t.d("sx", 0), t.d("sz", 0)) && Math.abs(t.d("sy", 70)) < 4096) spawn = new double[]{0, t.d("sx", 0), t.d("sy", 70) + (old ? Migration.LIFT : 0), t.d("sz", 0)};
        }
        if (spawn == null) spawn = findSpawn();
    }

    public int nextId() { return ids.getAndIncrement(); }
    public ServerWorld world(int d) { return worlds[d == 1 ? 1 : 0]; }
    public Collection<ServerPlayer> players() { return players.values(); }
    void recount() { for (ServerWorld w : worlds) w.recount(); }
    public double mspt() { return mspt; }
    public long ticks() { return ticks; }
    public double[] spawnPoint() { return spawn.clone(); }

    /** Troca o ponto inicial de quem chega ao mundo. */
    public void spawnAt(double x, double y, double z) { spawn = new double[]{0, x, y, z}; }

    public ServerPlayer player(String name) {
        for (ServerPlayer p : players.values()) if (p.name.equalsIgnoreCase(name)) return p;
        return null;
    }

    void log(String s) { System.out.println("[servidor] " + s); }

    public void broadcast(String s, int color) {
        log(s);
        for (ServerPlayer p : players.values()) p.message(s, color);
    }

    private void all(Packet p) {
        for (ServerPlayer q : players.values()) q.send(p);
    }

    // ---- ponto inicial

    /** Terra firme e seca a poucos passos de uma aldeia. */
    private double[] findSpawn() {
        OverworldGen g = (OverworldGen) worlds[0].gen;
        Sites.Site v = g.sites().nearest("aldeia", 0, 0, 3);
        int ox = v == null ? 0 : v.x() + 42, oz = v == null ? 0 : v.z() + 20;
        for (int r = 0; r < 400; r += 4)
            for (int a = 0; a < 16; a++) {
                int x = ox + (int) (Math.cos(a * .3927) * r), z = oz + (int) (Math.sin(a * .3927) * r), h = g.height(x, z);
                Biome b = g.biome(x, z);
                if (h <= World.SEA || h > World.SEA + 34 || b == Biome.MAR || b == Biome.MANGUE) continue;
                if (Math.abs(g.height(x + 2, z) - h) > 1 || Math.abs(g.height(x, z + 2) - h) > 1) continue;
                worlds[0].requireAround(x, z, 0);
                int y = worlds[0].ground(x, z);
                // nem com a cabeca na copa de uma arvore
                if (worlds[0].block(x, y, z).solid || worlds[0].block(x, y + 1, z).solid) continue;
                if (y > 0 && y <= h + 2) return new double[]{0, x + .5, y, z + .5};
            }
        return new double[]{0, .5, 100, .5};
    }

    double[] spawnFor(ServerPlayer p) {
        if (p.bedValid()) return p.bed.clone();
        if (p.bed != null) {
            p.bed = null;
            p.message("Sua rede sumiu. Você acorda onde tudo começou.", 0xe0b46a);
        }
        worlds[0].requireAround((int) spawn[1], (int) spawn[3], 1);
        double[] s = spawn.clone();
        while (s[2] < World.H - 2 && (worlds[0].block(MathX.floor(s[1]), (int) s[2], MathX.floor(s[3])).solid || worlds[0].block(MathX.floor(s[1]), (int) s[2] + 1, MathX.floor(s[3])).solid)) s[2]++;
        return s;
    }

    // ---- ciclo de vida

    public void start() {
        running = true;
        thread = new Thread(this::loop, "vortex-servidor");
        thread.start();
    }

    private void loop() {
        long next = System.nanoTime();
        try {
            while (running) {
                tick();
                next += STEP;
                long wait = next - System.nanoTime();
                if (wait > 0) Thread.sleep(wait / 1_000_000, (int) (wait % 1_000_000));
                else if (wait < -STEP * 20) next = System.nanoTime();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException | Error e) {
            e.printStackTrace();
            for (ServerPlayer p : players.values()) refuse(p.conn, "O servidor parou por um erro: " + e);
        } finally {
            running = false;
            shutdown();
        }
    }

    /** Pede o encerramento, salva tudo e espera. */
    public void stop() {
        if (thread == null) {
            shutdown();
            return;
        }
        running = false;
        try {
            thread.join(30_000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public boolean running() { return running; }

    private boolean down;

    private synchronized void shutdown() {
        if (down) return;
        down = true;
        if (lan != null) lan.close();
        List<ServerPlayer> gone = new ArrayList<>(players.values());
        for (ServerPlayer p : gone) {
            p.stowCursor();
            savePlayer(p);
            refuse(p.conn, "O anfitrião encerrou o mundo. Seu personagem ficou salvo.");
        }
        rest.run();
        try {
            saveAll();
            store.flush();
        } catch (IOException e) {
            log("FALHA AO SALVAR: " + e.getMessage());
        }
        try {
            store.close();
        } catch (IOException e) {
            log("Falha ao liberar o mundo: " + e.getMessage());
        }
        // o programa pode acabar logo depois daqui
        long end = System.nanoTime() + 1_000_000_000L;
        for (ServerPlayer p : gone) p.conn.settle((end - System.nanoTime()) / 1_000_000);
    }

    public void saveAll() { store.together(this::saveEach); }

    private void saveEach() {
        List<Tag> altars = new ArrayList<>();
        bossRest.forEach((k, h) -> { if (time - h < DAY) altars.add(new Tag().put("onde", k).put("hora", h)); });
        store.writeLater("mundo.dat", new Tag().put("versao", Migration.VERSION).put("semente", config.seed).put("geracao", rules).put("hora", time).put("clima", weather).put("climaResta", weatherLeft)
                .put("evento", event.ordinal()).put("sx", spawn[1]).put("sy", spawn[2]).put("sz", spawn[3]).put("altares", altars).put("salvoEm", System.currentTimeMillis()));
        for (ServerWorld w : worlds) w.save();
        for (ServerPlayer p : players.values()) savePlayer(p);
    }

    private static String fileOf(String name) { return SaveStore.playerFile(name); }

    /** Ja jogou neste mundo? O nome vem digitado: so letras, numeros, _ e - viram arquivo. */
    boolean known(String name) { return name.matches("[\\p{L}\\p{N}_-]{2,16}") && store.read(fileOf(name)) != null; }

    private void savePlayer(ServerPlayer p) {
        store.writeLater(fileOf(p.name), p.save().put("chave", p.tokenHash).put("anfitriao", p.local));
    }

    /** Congela o mundo enquanto o unico jogador esta no menu de pausa. */
    public volatile boolean paused;

    /** Agenda uma acao para a thread do servidor. */
    public void run(Runnable r) { tasks.add(r); }

    // ---- LAN

    /** Abre o mundo na rede local e devolve a porta usada. */
    public synchronized int openLan(int port) throws IOException {
        if (lan == null) lan = new LanHost(this, port);
        return lan.port();
    }

    public boolean lanOpen() { return lan != null; }

    public void connect(Connection c) { door.knock(c); }

    /** Entrada direta do dono do mundo, sem conferir identidade. So para o servidor sem rede. */
    public void enter(Connection c, String name, int view) { join(c, name, view, "local"); }

    // ---- tick

    public void tick() {
        long t0 = System.nanoTime(), deadline = t0 + STEP / 2;
        ticks++;
        for (Runnable r = tasks.poll(); r != null; r = tasks.poll()) r.run();
        if (door != null) door.run();
        for (ServerPlayer p : new ArrayList<>(players.values())) network(p);
        // pausa so vale para quem joga sozinho no proprio computador
        if (!(paused && lan == null && players.size() <= 1)) {
            clock();
            for (ServerWorld w : worlds) w.tick(deadline);
        }
        if (ticks % 2 == 0) for (ServerWorld w : worlds) syncEntities(w);
        for (ServerPlayer p : players.values()) stream(p);
        if (ticks % 100 == 0) roster();
        if (ticks % 20 == 0) {
            List<ServerPlayer> l = List.copyOf(players.values());
            for (ServerPlayer p : l) p.mates(l);
        }
        if (ticks % (TPS * 60) == 0) {
            saveAll();
            IOException e = store.takeFailure();
            if (e != null) broadcast("Não foi possível salvar o mundo: " + e.getMessage(), 0xff6a5a);
        }
        mspt = mspt * .95 + (System.nanoTime() - t0) / 1e6 * .05;
    }

    static void refuse(Connection c, String why) {
        c.send(new Packets.Kick(why));
        c.close(why);
    }

    /** O nome ja vem conferido; th identifica o dono dele neste mundo. */
    void join(Connection c, String asked, int view, String th) {
        String name = asked.trim();
        boolean local = door == null || c instanceof Connection.Local;
        if (!local && config.banned.contains(name.toLowerCase(java.util.Locale.ROOT))) {
            refuse(c, "Você foi banido deste mundo.");
            return;
        }
        ServerPlayer old = player(name);
        if (old != null) {
            if (!old.tokenHash.equals(th)) {
                refuse(c, "Já existe alguém com esse nome no mundo.");
                return;
            }
            // reconexao: a sessao antiga cede lugar
            refuse(old.conn, "Você entrou de outro lugar.");
            leave(old, false);
        }
        if (players.size() >= config.maxPlayers) {
            refuse(c, "O mundo está cheio.");
            return;
        }
        Tag t = store.read(fileOf(name));
        // quem abriu a pasta do mundo e dono do proprio personagem mesmo com chave nova; os dos convidados continuam deles
        if (t != null && !t.s("chave", th).equals(th) && !(local && t.b("anfitriao", true))) {
            refuse(c, "Esse nome pertence a outro jogador deste mundo.");
            return;
        }
        ServerPlayer p = new ServerPlayer(this, worlds[0], name, c);
        p.tokenHash = th;
        p.view = MathX.clamp(view, 2, config.viewDistance);
        p.local = local;
        p.op = local || config.ops.contains(name.toLowerCase(java.util.Locale.ROOT));
        ServerWorld w = worlds[0];
        if (t != null) {
            p.load(Migration.player(t));
            w = world(t.i("dim", 0));
            // posicao fora do mundo so vem de arquivo estragado
            if (t.b("morto", false) || !WorldCoords.inside(t.d("x", 0), t.d("z", 0)) || Math.abs(t.d("y", 64)) > 4096) {
                double[] s = spawnFor(p);
                w = world((int) s[0]);
                p.pos(s[1], s[2], s[3]);
            }
        } else {
            p.mode = config.mode;
            double[] s = spawnFor(p);
            p.pos(s[1], s[2], s[3]);
            p.inv.add(ItemStack.of("tocha", 4));
            p.inv.add(ItemStack.of("manga", 4));
        }
        w.requireAround(MathX.floor(p.x), MathX.floor(p.z), 1);
        players.put(name.toLowerCase(java.util.Locale.ROOT), p);
        recount();
        p.send(new Packets.Welcome(p.id, config.name, names()));
        p.send(new Packets.Mode(p.mode.ordinal(), p.op));
        w.addPlayer(p);
        p.teleport(w, p.x, p.y, p.z);
        p.stowCursor();
        env(p);
        p.sendInv();
        p.sendStats();
        p.settle();
        p.sendQuests();
        p.journal.send();
        p.send(p.looks());
        // o nome fica reservado desde ja, mesmo se o servidor cair antes da proxima gravacao
        if (t == null) savePlayer(p);
        broadcast(name + " entrou no mundo.", 0xf2c14e);
        roster();
    }

    private String[] names() { return players.values().stream().map(p -> p.name).toArray(String[]::new); }

    private void roster() {
        all(new Packets.Roster(names(), players.values().stream().mapToInt(p -> p.ping).toArray()));
        long now = System.nanoTime();
        all(new Packets.Ping(now));
    }

    private void leave(ServerPlayer p, boolean say) {
        p.drift();
        p.stowCursor();
        savePlayer(p);
        p.world.removePlayer(p);
        p.world.vanish(p, 0);
        players.remove(p.name.toLowerCase(java.util.Locale.ROOT));
        recount();
        // a mochila dele e o mundo que ele mexeu ficam gravados no mesmo instante
        saveAll();
        if (say) broadcast(p.name + " saiu.", 0xb9b2a0);
        roster();
    }

    /** Erro que atinge so um jogador ou uma criatura: fica registrado e o mundo segue. */
    void fault(String where, RuntimeException e) {
        if (strict) throw e;
        System.err.println("[servidor] erro em " + where);
        e.printStackTrace();
    }

    void kick(ServerPlayer p, String why) {
        refuse(p.conn, why);
    }

    private void network(ServerPlayer p) {
        for (int i = 0; i < 400; i++) {
            Packet m = p.conn.poll();
            if (m == null) break;
            try {
                handle(p, m);
            } catch (RuntimeException e) {
                fault("mensagem " + m.getClass().getSimpleName(), e);
                p.conn.close("Algo deu errado com esta ação. Entre de novo no mundo.");
                break;
            }
        }
        if (!p.conn.open()) leave(p, true);
    }

    private void handle(ServerPlayer p, Packet m) {
        switch (m) {
            case Packets.Move v -> p.move(v);
            case Packets.Row v -> {
                if (p.canoe != null && Float.isFinite(v.yaw()) && Float.isFinite(v.lean())) p.canoe.steer(v.yaw(), v.lean());
            }
            case Packets.TpAck v -> {
                if (v.seq() == p.waitTp) p.waitTp = 0;
            }
            case Packets.BreakStart v -> actions.breakStart(p, v.x(), v.y(), v.z());
            case Packets.BreakEnd v -> actions.breakEnd(p, v.x(), v.y(), v.z());
            case Packets.UseBlock v -> actions.useBlock(p, v);
            case Packets.UseItem v -> actions.useItem(p);
            case Packets.Release v -> actions.release(p, v.power());
            case Packets.Interact v -> actions.interact(p, v.id());
            case Packets.Attack v -> p.attack(p.world.entity(v.id()));
            case Packets.Swing v -> p.world.track(p, new Packets.Event(p.id, Fx.E_ATAQUE));
            case Packets.Select v -> {
                if (v.slot() >= 0 && v.slot() < Inventory.HOTBAR) {
                    p.inv.selected = v.slot();
                    p.stateVersion++;
                }
            }
            case Packets.Click v -> actions.click(p, v.area(), v.slot(), v.button(), v.shift());
            case Packets.Throw v -> actions.toss(p, v.all());
            case Packets.SwapHands v -> actions.swapHands(p);
            case Packets.Arrange v -> actions.arrange(p, v.recipe(), v.times());
            case Packets.CloseScreen v -> actions.close(p);
            case Packets.Craft v -> actions.craft(p, v.recipe(), v.times());
            case Packets.Upgrade v -> actions.upgrade(p, v.slot());
            case Packets.SkillUp v -> p.skillUp(v.skill());
            case Packets.Travel v -> actions.travel(p, v.index());
            case Packets.Trade v -> actions.trade(p, v.npc(), v.index());
            case Packets.Dress v -> p.dress(v.look());
            case Packets.Favor v -> actions.favor(p, v.npc(), v.action());
            case Packets.CreativeTake v -> actions.creativeTake(p, v.item());
            case Packets.Say v -> say(p, v.text());
            case Packets.Show v -> show(p, v);
            case Packets.RespawnReq v -> p.respawn();
            case Packets.Pong v -> {
                p.ping = (int) Math.min(9999, (System.nanoTime() - v.stamp()) / 1_000_000);
                p.pace.answered(v.stamp(), ticks);
            }
            case Packets.View v -> p.view = MathX.clamp(v.chunks(), 2, config.viewDistance);
            default -> p.conn.close("Mensagem inesperada.");
        }
    }

    private boolean calm(ServerPlayer p) {
        if (p.chatHeat > 100) {
            p.message("Calma, uma mensagem de cada vez.", 0xe0b46a);
            return false;
        }
        p.chatHeat += 20;
        return true;
    }

    private void show(ServerPlayer p, Packets.Show v) {
        if (!calm(p)) return;
        String n = v.name().replaceAll("\\p{Cntrl}", " ").strip();
        if (n.isEmpty() || n.length() > 24 || v.y() < 0 || v.y() > 255 || !WorldCoords.inside(v.x(), v.z())) return;
        if (players.size() < 2) {
            p.message("Não há mais ninguém no mundo para ver.", 0xe0b46a);
            return;
        }
        all(new Packets.Shown(p.name, p.world.dim, v.x(), v.y(), v.z(), n));
    }

    private void say(ServerPlayer p, String text) {
        text = text.strip();
        if (text.isEmpty() || text.length() > 200 || !calm(p)) return;
        if (text.startsWith("/")) commands.run(p, text.substring(1));
        else broadcast("<" + p.name + "> " + text, 0xf4ead2);
    }

    // ---- tempo, clima e acontecimentos

    private void clock() {
        long before = Math.floorMod(time, DAY);
        time++;
        long now = Math.floorMod(time, DAY);
        for (ServerPlayer p : players.values()) if (p.chatHeat > 0) p.chatHeat--;
        if (before < 13000 && now >= 13000) dusk();
        if (before < 23200 && now >= 23200 && event != WorldEvent.NENHUM) {
            if (event == WorldEvent.LUA_BRASA) for (ServerPlayer p : worlds[0].players()) if (p.alive() && p.outlasted()) p.journal.count(Stat.LUA_BRASA, 1);
            setEvent(WorldEvent.NENHUM);
        }
        if (--weatherLeft <= 0) setWeather(weather == 0 ? worlds[0].rng.nextInt(3) == 0 ? 2 : 1 : 0);
        if (weather == 2 && ticks % 40 == 0 && worlds[0].rng.nextInt(3) == 0) {
            List<ServerPlayer> l = worlds[0].players();
            if (!l.isEmpty()) {
                ServerPlayer p = l.get(worlds[0].rng.nextInt(l.size()));
                int x = MathX.floor(p.x) + worlds[0].rng.nextInt(121) - 60, z = MathX.floor(p.z) + worlds[0].rng.nextInt(121) - 60;
                if (worlds[0].loaded(x, z)) actions.lightning(worlds[0], x + .5, worlds[0].top(x, z) + 1, z + .5);
            }
        }
        if (ticks % 40 == 0) for (ServerPlayer p : players.values()) env(p);
    }

    private void env(ServerPlayer p) { p.send(new Packets.Env(time, weather, event.ordinal())); }

    public void setWeather(int w) {
        weather = w;
        weatherLeft = (w == 0 ? 8000 : 3000) + worlds[0].rng.nextInt(8000);
        for (ServerPlayer p : players.values()) env(p);
    }

    public void setEvent(WorldEvent e) { setEvent(e, players()); }

    private void setEvent(WorldEvent e, java.util.Collection<ServerPlayer> told) {
        event = e;
        for (ServerPlayer p : players.values()) env(p);
        if (e != WorldEvent.NENHUM) for (ServerPlayer p : told) p.toast(6, e.nome, e.desc, null);
    }

    private void dusk() {
        if (players.isEmpty()) return;
        int r = worlds[0].rng.nextInt(10);
        long day = time / DAY;
        WorldEvent e = day > 1 && r == 0 ? WorldEvent.LUA_BRASA : r <= 2 ? WorldEvent.VAGALUMES : r == 3 ? WorldEvent.CARAVANA : day > 0 && r == 4 ? WorldEvent.ENXAME : WorldEvent.NENHUM;
        if (e != WorldEvent.NENHUM) startEvent(e);
    }

    /** Comeca so o que pode cumprir o que anuncia. Devolve se comecou. */
    public boolean startEvent(WorldEvent e) {
        // no pacifico nao ha bicho do escuro
        if (config.difficulty == 0 && (e == WorldEvent.LUA_BRASA || e == WorldEvent.ENXAME)) return false;
        if (e == WorldEvent.CARAVANA) return caravan();
        setEvent(e);
        if (e == WorldEvent.ENXAME) for (ServerPlayer p : worlds[0].players()) for (int i = 0; i < 6 && p.alive(); i++) {
            int[] s = around(p, 18);
            if (s == null) continue;
            // no mar elas chegam rentes a agua
            Mob m = worlds[0].spawner.place(EntityType.MARIPOSA_LUME, s[0] + .5, (s[1] < 0 ? br.vortex.world.World.SEA : s[1]) + 3, s[2] + .5);
            if (m != null) m.target = p;
        }
        return true;
    }

    /** Um mascate por grupo de jogadores, e o aviso so chega a quem tem um por perto. */
    private boolean caravan() {
        List<Mob> l = new ArrayList<>();
        for (ServerPlayer p : worlds[0].players()) {
            if (!p.alive() || p.spectator() || near(l, p)) continue;
            for (int i = 0; i < 40; i++) {
                int[] s = around(p, 7 + i / 2);
                if (s == null || s[1] < 0) continue;
                Mob m = worlds[0].spawner.place(EntityType.NPC_MASCATE, s[0] + .5, s[1], s[2] + .5);
                if (m == null) continue;
                m.persistent = false;
                l.add(m);
                break;
            }
        }
        if (l.isEmpty()) return false;
        setEvent(WorldEvent.CARAVANA, worlds[0].players().stream().filter(p -> near(l, p)).toList());
        return true;
    }

    private static boolean near(List<Mob> l, ServerPlayer p) {
        for (Mob m : l) if (Math.hypot(m.x - p.x, m.z - p.z) < 40) return true;
        return false;
    }

    /** Coluna sorteada em volta do jogador e o chao dela (-1 na agua); null se nao esta carregada. */
    private int[] around(ServerPlayer p, double d) {
        double a = worlds[0].rng.nextDouble() * Math.PI * 2;
        int x = MathX.floor(p.x + Math.cos(a) * d), z = MathX.floor(p.z + Math.sin(a) * d);
        return worlds[0].loaded(x, z) ? new int[]{x, worlds[0].ground(x, z), z} : null;
    }

    /** Cochilo de dia: chega ate a beira do anoitecer, que acontece logo depois do jeito de sempre. */
    void skipDay() {
        long left = 12900 - Math.floorMod(time, DAY);
        if (left <= 0) return;
        time += left;
        weatherLeft = (int) Math.max(1, weatherLeft - left);
        for (ServerPlayer p : players.values()) env(p);
        broadcast("A tarde passou. Logo escurece.", 0xf2c14e);
    }

    void skipNight() {
        time += DAY - Math.floorMod(time, DAY) + 200;
        if (weather > 0) setWeather(0);
        if (event != WorldEvent.NENHUM) setEvent(WorldEvent.NENHUM);
        for (ServerPlayer p : players.values()) env(p);
        broadcast("O dia nasceu.", 0xf2c14e);
    }

    // ---- chefes e portais

    void wakeBoss(ServerPlayer p, EntityType t, int x, int y, int z) {
        ServerWorld w = p.world;
        if (config.difficulty == 0) {
            p.message("O altar está frio. No modo pacífico nada acorda aqui.", 0xb9b2a0);
            return;
        }
        for (Entity e : w.entities()) if (e.type == t && !e.removed) {
            p.message("Ele já está acordado.", 0xe0876a);
            return;
        }
        String key = t.key + "@" + x + "," + z;
        Long last = bossRest.get(key);
        // atrasar o relogio por comando nao pode trancar o altar
        if (last != null && last <= time && time - last < DAY) {
            p.message("O altar ainda está quente do último encontro. Volte amanhã.", 0xe0b46a);
            return;
        }
        bossRest.put(key, time);
        Mob m = new Mob(w, t);
        m.pos(x + .5, y + 1.2, z + 3.5);
        if (m.collides(w)) m.pos(x + .5, y + 2, z + .5);
        m.home(x + .5, y + 1, z + .5);
        m.target = p;
        w.spawn(m);
        w.fx(Fx.ONDA, x + .5, y + 1, z + .5, t.ordinal());
        w.sound("chefe", x, y, z, 3, 1);
        for (ServerPlayer q : w.players()) if (q.dist2(x, y, z) < 64 * 64) q.toast(7, t.nome, "despertou", null);
    }

    private final Map<String, Long> bossRest = new java.util.HashMap<>();

    public void bossDown(Mob l, ServerPlayer killer) {
        if (l.type.cat != EntityType.Cat.CHEFE) return;
        broadcast(l.type.nome + " caiu.", 0xf2c14e);
        l.world.fx(Fx.ONDA, l.x, l.y, l.z, l.type.ordinal());
        // aliados proximos tambem aprendem com a luta
        for (ServerPlayer p : l.world.players()) if (p != killer && p.dist2(l) < 40 * 40) p.killed(l);
    }

    /** O deslocamento do outro lado vale quatro vezes aqui: sem lembrar o par, a volta sairia longe da ida. */
    private int[] linked(ServerPlayer p, int[] here, ServerWorld to) {
        int[] other = pair(p, here);
        if (other == null) return null;
        to.requireAround(other[0], other[2], 2);
        return Portals.find(to, other[0], other[2], 3);
    }

    private static int[] pair(ServerPlayer p, int[] here) {
        int[] mine = p.gates[p.world.dim];
        return mine == null || Math.abs(mine[0] - here[0]) > 3 || Math.abs(mine[1] - here[1]) > 3 || Math.abs(mine[2] - here[2]) > 3 ? null : p.gates[p.world.dim == 0 ? 1 : 0];
    }

    /** Pisou no portal: o outro lado vai sendo carregado fora do ciclo, para a travessia nao travar o mundo. */
    void prepare(ServerPlayer p) {
        ServerWorld to = worlds[p.world.dim == 0 ? 1 : 0];
        double k = to.dim == 1 ? .25 : 4;
        to.requestAround(MathX.floor(p.x * k), MathX.floor(p.z * k), 2);
        int[] other = pair(p, new int[]{MathX.floor(p.x), MathX.floor(p.y), MathX.floor(p.z)});
        if (other != null) to.requestAround(other[0], other[2], 2);
    }

    void travel(ServerPlayer p) {
        // saiu do mundo entre pisar no portal e a hora de atravessar
        if (player(p.name) != p) return;
        ServerWorld from = p.world, to = worlds[from.dim == 0 ? 1 : 0];
        double k = to.dim == 1 ? .25 : 4;
        int x = MathX.floor(p.x * k), z = MathX.floor(p.z * k);
        to.requireAround(x, z, 2);
        int[] here = Portals.find(from, MathX.floor(p.x), MathX.floor(p.z), 4), at = here == null ? null : linked(p, here, to);
        if (at == null) at = Portals.find(to, x, z, 36);
        if (at == null) {
            int bx = x, bz = z, y = -1;
            for (int r = 0; r <= 24 && y < 0; r += 3)
                for (int a = 0; a < 8 && y < 0; a++) {
                    bx = x + (int) (Math.cos(a * .785) * r);
                    bz = z + (int) (Math.sin(a * .785) * r);
                    if (to.loaded(bx, bz)) y = to.ground(bx, bz);
                }
            if (y < 0) {
                bx = x;
                bz = z;
                y = to.dim == 1 ? BraseiroGen.LAVA_SEA + 4 : World.SEA + 3;
            }
            Portals.build(to, bx, Math.min(y, World.H - 8), bz);
            at = new int[]{bx, Math.min(y, World.H - 8), bz};
        }
        p.gates[from.dim] = here;
        p.gates[to.dim] = at;
        p.portalLock = true;
        from.sound("portal", p.x, p.y, p.z, 1, 1);
        p.teleport(to, at[0] + .5, at[1] + 1, at[2] + .5);
        to.sound("portal", p.x, p.y, p.z, 1, .8f);
        if (to.dim == 1) {
            p.journal.count(Stat.BRASEIRO, 1);
            p.goal(Quest.Goal.DIMENSAO, "1", 1);
        } else p.journal.count(Stat.RETORNO, 1);
    }

    // ---- sincronizacao

    private static final int[][] SPIRAL = spiral(24);

    private static int[][] spiral(int r) {
        List<int[]> l = new ArrayList<>();
        for (int x = -r; x <= r; x++) for (int z = -r; z <= r; z++) if (x * x + z * z <= (r + .5) * (r + .5)) l.add(new int[]{x, z});
        l.sort((a, b) -> Integer.compare(a[0] * a[0] + a[1] * a[1], b[0] * b[0] + b[1] * b[1]));
        return l.toArray(new int[0][]);
    }

    /** Envia os chunks mais proximos primeiro e esquece os distantes. */
    private void stream(ServerPlayer p) {
        int cx = MathX.floor(p.x) >> 4, cz = MathX.floor(p.z) >> 4, r = p.view, sent = 0, asked = 0;
        if (p.sent.size() > 0 && ticks % 10 == 0) p.sent.removeIf(k -> {
            int dx = MathX.keyX(k) - cx, dz = MathX.keyZ(k) - cz;
            if (dx * dx + dz * dz <= (r + 2) * (r + 2)) return false;
            p.send(new Packets.ChunkDrop(MathX.keyX(k), MathX.keyZ(k)));
            return true;
        });
        // rede ou computador lento: o mundo espera a fila andar, para nao atrasar o resto
        int most = Math.min(p.conn.burst(), p.pace.room());
        if (p.conn.behind() > 8) return;
        if (p.pace.fresh()) mark(p, 0);
        for (int[] o : SPIRAL) {
            if (o[0] * o[0] + o[1] * o[1] > (r + .5) * (r + .5)) break;
            int x = cx + o[0], z = cz + o[1];
            long k = MathX.key(x, z);
            if (p.sent.contains(k)) continue;
            Chunk c = p.world.chunk(x, z);
            if (c == null) {
                p.world.request(x, z);
                if (++asked > 24) break;
            } else if (sent < most && (sent < 5 || p.conn.behind() <= 8)) {
                p.conn.chunk(p.world.dim, c);
                p.sent.add(k);
                sent++;
            }
            // chegou ao limite de envio: segue so para pedir os proximos, que ja ficam prontos
        }
        if (sent > 0) mark(p, sent);
    }

    /** A resposta a este Ping diz que tudo o que foi antes dele ja foi tratado. */
    private void mark(ServerPlayer p, int chunks) {
        long now = System.nanoTime();
        p.pace.sent(now, ticks, chunks);
        p.send(new Packets.Ping(now));
    }

    private final List<Entity> moving = new ArrayList<>();
    private long looks;

    private void syncEntities(ServerWorld w) {
        for (Entity e : w.entities()) {
            e.refresh(e instanceof Living l ? l.hp : 1);
            e.moved = Math.abs(e.x - e.sentX) + Math.abs(e.y - e.sentY) + Math.abs(e.z - e.sentZ) > .004 || Math.abs(e.yaw - e.sentYaw) + Math.abs(e.pitch - e.sentPitch) > 1;
            if (!e.moved) continue;
            e.sentX = e.x;
            e.sentY = e.y;
            e.sentZ = e.z;
            e.sentYaw = e.yaw;
            e.sentPitch = e.pitch;
        }
        for (ServerPlayer p : w.players()) {
            List<Entity> mv = moving;
            mv.clear();
            double range = Math.min(96, p.view * 16);
            int seen = 0;
            long stamp = ++looks;
            for (Entity e : w.entities()) {
                if (e == p || e.removed || e instanceof ServerPlayer q && (!q.alive() || q.spectator()) || p.dist2(e) > range * range) continue;
                seen++;
                e.seen = stamp;
                Integer v = p.known.get(e.id);
                if (v == null) {
                    p.send(new Packets.Spawn(e.id, e.type.ordinal(), e.x, e.y, e.z, e.yaw, e.name(), e.data(), e instanceof Living l ? l.hp : 1, e instanceof Living l ? l.maxHp : 1));
                    if (e instanceof ServerPlayer q) p.send(q.looks());
                    p.send(state(e));
                    p.known.put(e.id, e.stateVersion);
                } else {
                    if (v != e.stateVersion) {
                        p.send(state(e));
                        p.known.put(e.id, e.stateVersion);
                    }
                    if (e.moved) mv.add(e);
                }
            }
            // todo visto e conhecido: contas iguais = ninguem sumiu
            if (p.known.size() > seen) {
                java.util.Set<Integer> now = new java.util.HashSet<>();
                for (Entity e : w.entities()) if (e.seen == stamp) now.add(e.id);
                forget(p, now);
            }
            if (mv.isEmpty()) continue;
            int[] ids = new int[mv.size()];
            double[] xs = new double[ids.length * 5];
            for (int i = 0; i < ids.length; i++) {
                Entity e = mv.get(i);
                ids[i] = e.id;
                xs[i * 5] = e.x;
                xs[i * 5 + 1] = e.y;
                xs[i * 5 + 2] = e.z;
                xs[i * 5 + 3] = e.yaw;
                xs[i * 5 + 4] = e.pitch;
            }
            p.send(new Packets.Moves(ids, xs));
        }
        if (ticks % 200 == 0) deadIds.clear();
    }

    private final java.util.Set<Integer> deadIds = new java.util.HashSet<>();

    private void forget(ServerPlayer p, java.util.Set<Integer> now) {
        p.known.keySet().removeIf(id -> {
            if (now.contains(id)) return false;
            p.send(new Packets.Despawn(id, deadIds.contains(id) ? 1 : 0));
            return true;
        });
    }

    /** Marca a entidade para sumir com animacao de morte. */
    public void died(Entity e) { deadIds.add(e.id); }

    private static Packets.State state(Entity e) {
        int held = -1, off = -1;
        int[] armor = {-1, -1, -1, -1};
        if (e instanceof ServerPlayer p) {
            held = p.inv.held() == null ? -1 : p.inv.held().item().id;
            off = p.inv.offhand() == null ? -1 : p.inv.offhand().item().id;
            for (int i = 0; i < 4; i++) if (p.inv.slots[Inventory.ARMOR + i] != null) armor[i] = p.inv.slots[Inventory.ARMOR + i].item().id;
        } else if (e.type == EntityType.NPC_GUARDA) held = Items.get("lanca_ferro").id;
        else if (e.type == EntityType.CASCA_OCA) held = Items.get("espada_pedra").id;
        else if (e instanceof br.vortex.entity.ItemDrop d) held = d.stack.count();
        return new Packets.State(e.id, e.flags(), held, off, armor, e instanceof Living l ? l.hp : 1);
    }
}
