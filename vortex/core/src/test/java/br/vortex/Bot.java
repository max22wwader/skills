package br.vortex;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
import br.vortex.net.Connection;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** Jogador de teste: fala com o servidor so por pacotes, como o cliente real. */
final class Bot {
    final GameServer s;
    final Connection c;
    final String name;
    final List<Packet> got = new ArrayList<>();
    ServerPlayer p;

    Bot(GameServer s, String name, Connection client) {
        this.s = s;
        this.name = name;
        this.c = client;
    }

    static ServerConfig config(long seed) {
        ServerConfig c = new ServerConfig();
        c.seed = seed;
        c.viewDistance = 3;
        c.difficulty = 2;
        return c;
    }

    static GameServer server(Path dir) throws IOException { return new GameServer(config(42), dir); }

    static Bot join(GameServer s, String name) {
        Connection[] k = Connection.pair();
        s.connect(k[0]);
        Bot b = new Bot(s, name, k[1]);
        b.hello("chave-" + name);
        b.tick(3);
        b.p = s.player(name);
        return b;
    }

    private static final java.util.Map<String, br.vortex.net.Identity> IDS = new java.util.concurrent.ConcurrentHashMap<>();
    br.vortex.net.Identity id;

    /** Apresenta-se com a identidade de apelido dado; o mesmo apelido e sempre a mesma pessoa. */
    void hello(String who) {
        id = IDS.computeIfAbsent(who, k -> br.vortex.net.Identity.create());
        c.send(new Packets.Hello(Packets.PROTOCOL, name, id.open(), 3));
    }

    /** Avanca o servidor, confirmando teleportes como o cliente faz. */
    Bot tick(int n) {
        for (int i = 0; i < n; i++) {
            s.tick();
            pump();
        }
        return this;
    }

    void pump() {
        for (Packet m = c.poll(); m != null; m = c.poll()) {
            got.add(m);
            if (m instanceof Packets.Challenge t) c.send(new Packets.Proof(id.sign(t.nonce())));
            if (m instanceof Packets.Teleport t) c.send(new Packets.TpAck(t.seq()));
            if (m instanceof Packets.Ping t) c.send(new Packets.Pong(t.stamp()));
        }
    }

    void send(Packet m) { c.send(m); }

    <T extends Packet> T last(Class<T> k) {
        for (int i = got.size() - 1; i >= 0; i--) if (k.isInstance(got.get(i))) return k.cast(got.get(i));
        return null;
    }

    <T extends Packet> long count(Class<T> k) { return got.stream().filter(k::isInstance).count(); }

    /** Plataforma vazia no alto, longe de interferencias do terreno, com o jogador no centro. */
    Bot arena() { return arena(Blocks.PEDRA); }

    Bot arena(Block floor) {
        ServerWorld w = p.world;
        s.config.difficulty = Math.max(1, s.config.difficulty);
        int x = (int) Math.floor(p.x), z = (int) Math.floor(p.z), y = 100;
        w.requireAround(x, z, 1);
        for (int dx = -12; dx <= 12; dx++)
            for (int dz = -12; dz <= 12; dz++) {
                w.set(x + dx, y - 1, z + dz, floor);
                for (int dy = 0; dy < 12; dy++) w.set(x + dx, y + dy, z + dz, Blocks.AR);
            }
        p.pos(x + .5, y, z + .5);
        p.resetFall();
        clear();
        // o que caiu de baus e plantas da arena anterior
        tick(1);
        clear();
        tick(1);
        p.age += 1000;
        return this;
    }

    /** Jogador novo em folha no centro de uma arena de pedra, ao meio-dia. */
    Bot fresh() {
        if (!p.alive()) {
            send(new Packets.RespawnReq());
            tick(2);
        }
        if (p.world.dim == 1) {
            double[] s0 = s.spawnPoint();
            p.mode = br.vortex.server.GameMode.CRIATIVO;
            s.world(0).requireAround((int) s0[1], (int) s0[3], 1);
            tp(s.world(0), s0[1], s0[2], s0[3]);
        }
        p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
        s.config.difficulty = 2;
        s.config.keepInventory = false;
        s.config.pvp = true;
        s.time = 6000;
        if (s.weather != 0) s.setWeather(0);
        arena();
        send(new Packets.Move(p.x, p.y, p.z, 0, 0, 1));
        tick(1);
        clear();
        java.util.Arrays.fill(p.inv.slots, null);
        java.util.Arrays.fill(p.skills, 0);
        p.cursor = null;
        p.inv.selected = 0;
        p.effects.clear();
        p.maxHp = p.hp = 20;
        p.food = p.water = 20;
        p.stamina = 100;
        p.temp = 50;
        p.breath = 300;
        p.level = 1;
        p.xp = p.points = 0;
        p.invuln = 0;
        p.yaw = p.pitch = 0;
        p.sinceHurt = 1000;
        p.lastAttacker = p.lastVictim = null;
        got.clear();
        return this;
    }

    void tp(ServerWorld w, double x, double y, double z) {
        try {
            var m = ServerPlayer.class.getDeclaredMethod("teleport", ServerWorld.class, double.class, double.class, double.class);
            m.setAccessible(true);
            m.invoke(p, w, x, y, z);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        tick(1);
    }

    /** Espera ate a condicao valer; falha apos max ticks. */
    int until(int max, java.util.function.BooleanSupplier c, String what) {
        for (int i = 0; i < max; i++) {
            if (c.getAsBoolean()) return i;
            tick(1);
        }
        if (c.getAsBoolean()) return max;
        throw new AssertionError("nao aconteceu em " + max + " ticks: " + what);
    }

    /** Seres e itens perto do jogador, sem a fauna que nasce em volta. */
    java.util.stream.Stream<br.vortex.entity.Entity> near() { return p.world.entities().stream().filter(e -> !e.removed && e.dist2(p) < 14 * 14); }

    void clear() {
        for (var e : p.world.entities()) if (!(e instanceof ServerPlayer)) e.removed = true;
    }

    int bx() { return (int) Math.floor(p.x); }
    int by() { return (int) Math.floor(p.y); }
    int bz() { return (int) Math.floor(p.z); }

    void hold(String item, int n) {
        p.inv.slots[p.inv.selected] = ItemStack.of(item, n);
    }

    int has(String item) { return p.inv.count(br.vortex.item.Items.get(item)); }

    Mob mob(EntityType t, double dx, double dz) {
        Mob m = new Mob(p.world, t);
        m.pos(p.x + dx, p.y + .01, p.z + dz);
        p.world.spawn(m);
        return m;
    }

    void use(int x, int y, int z, int nx, int ny, int nz) { send(new Packets.UseBlock(x, y, z, nx, ny, nz, .2f)); }

    void dig(int x, int y, int z, int ticks) {
        send(new Packets.BreakStart(x, y, z));
        tick(1 + ticks);
        send(new Packets.BreakEnd(x, y, z));
        tick(1);
    }
}
