package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.audio.Sounds;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Living;
import br.vortex.entity.Mob;
import br.vortex.item.Inventory;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Connection;
import br.vortex.net.Identity;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Dois jogos completos no mesmo mundo, jogando ao acaso: cada um ve exatamente o que o servidor tem. */
class MirrorTest {
    private static final String[] NAMES = {"Ana", "Beto"};
    private static final EntityType[] KINDS = Arrays.stream(EntityType.values()).filter(t -> t.living() && t != EntityType.JOGADOR).toArray(EntityType[]::new);

    private GameServer s;
    private final Session[] c = new Session[2];
    private final Deque<String> log = new ArrayDeque<>();

    private ServerPlayer p(int i) { return s.player(NAMES[i]); }

    private void step(Session.Controls[] k) {
        s.tick();
        for (int i = 0; i < 2; i++) {
            net[i].pass();
            c[i].receive(1e6);
            assertTrue(c[i].open(), NAMES[i] + " caiu: " + c[i].conn.reason() + " " + c[i].kick);
            c[i].tick(k == null ? new Session.Controls() : k[i]);
        }
    }

    private void note(String t) {
        log.add(t);
        if (log.size() > 14) log.poll();
    }

    private static Object field(Object o, String n) {
        try {
            for (Class<?> k = o.getClass(); k != null; k = k.getSuperclass())
                for (var f : k.getDeclaredFields()) if (f.getName().equals(n)) {
                    f.setAccessible(true);
                    return f.get(o);
                }
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        throw new AssertionError(n);
    }

    private static int chests;

    private ItemStack any(Random r) {
        var i = Items.of(1 + r.nextInt(Items.count() - 1));
        return new ItemStack(i, 1 + r.nextInt(i.maxStack));
    }

    /** O que so o dono do mundo ou o acaso fariam. */
    private void fate(Random r) {
        int i = r.nextInt(2);
        ServerPlayer p = p(i);
        if (!p.alive()) return;
        switch (r.nextInt(14)) {
            case 9, 10 -> fair(r);
            case 11 -> s.startEvent(br.vortex.server.WorldEvent.values()[r.nextInt(br.vortex.server.WorldEvent.values().length)]);
            case 0 -> {
                var to = s.world(r.nextInt(4) == 0 ? 1 : 0);
                boolean both = r.nextInt(3) > 0;
                int x = r.nextInt(3000) - 1500, z = r.nextInt(3000) - 1500;
                to.requireAround(x, z, 1);
                for (int k = 0; k < 2; k++) if (k == i || both && p(k).alive()) p(k).teleport(to, x + .5 + k * 2, to.top(x + k * 2, z) + 1, z + .5);
                note("vai a " + to.dim + ":" + x + "," + z + (both ? " juntos" : " " + NAMES[i]));
            }
            case 1 -> s.time = r.nextInt(24000);
            case 2 -> s.setWeather(r.nextInt(3));
            case 3 -> {
                int m = r.nextInt(5);
                p.mode = GameMode.of(m > 2 ? 0 : m == 2 ? 3 : m);
                p.send(new Packets.Mode(p.mode.ordinal(), p.op));
                note(NAMES[i] + " modo " + p.mode);
            }
            case 4, 5 -> {
                for (int k = 0; k < 3; k++) {
                    Mob m = new Mob(p.world, KINDS[r.nextInt(KINDS.length)]);
                    m.pos(p.x + r.nextInt(9) - 4, p.y + 1, p.z + r.nextInt(9) - 4);
                    p.world.spawn(m);
                }
            }
            default -> {
                for (int k = 0; k < 41; k++) if (r.nextInt(3) == 0) p.inv.slots[k] = any(r);
                p.invDirty = true;
                p.food = p.water = 20;
            }
        }
    }

    /** Junta os dois perto de um bau, um morador, uma canoa e as bancadas. */
    private void fair(Random r) {
        ServerPlayer a = p(0), b = p(1);
        if (!a.alive() || !b.alive()) return;
        for (ServerPlayer q : new ServerPlayer[]{a, b}) if (q.mode == GameMode.ESPECTADOR) {
            q.mode = GameMode.SOBREVIVENCIA;
            q.send(new Packets.Mode(q.mode.ordinal(), q.op));
        }
        b.teleport(a.world, a.x, a.y, a.z);
        int x = (int) Math.floor(a.x), y = (int) Math.floor(a.y), z = (int) Math.floor(a.z);
        String[] k = {"bau", "bancada", "fornalha", "marco"};
        for (int i = 0; i < 4; i++) a.world.set(x + (i < 2 ? 1 : -1), y, z + (i % 2 == 0 ? 1 : -1), Blocks.byKey(k[i]));
        EntityType[] npc = Arrays.stream(KINDS).filter(t -> t.cat == EntityType.Cat.NPC).toArray(EntityType[]::new);
        Mob m = new Mob(a.world, npc[r.nextInt(npc.length)]);
        m.pos(a.x + .5, a.y, a.z);
        a.world.spawn(m);
        spot = new int[]{x, y, z, m.id};
        note("feira com " + m.type);
    }

    private int[] spot = {0, 0, 0, 0};

    /** O que se faz na feira, pelas mesmas mensagens da tela. */
    private void deal(int i, Random r) {
        Session k = c[i];
        int n = r.nextInt(4), x = spot[0] + (n < 2 ? 1 : -1), z = spot[2] + (n % 2 == 0 ? 1 : -1);
        switch (r.nextInt(12)) {
            case 0, 1, 2 -> k.conn.send(new Packets.UseBlock(spot[0] + 1, spot[1], spot[2] + 1, 0, 1, 0, .5f));
            case 3 -> k.conn.send(new Packets.UseBlock(x, spot[1], z, 0, 1, 0, .5f));
            case 4 -> k.conn.send(new Packets.Interact(spot[3]));
            case 5, 6 -> k.conn.send(new Packets.Trade(spot[3], r.nextInt(6)));
            case 7 -> k.conn.send(new Packets.Favor(spot[3], r.nextInt(3)));
            case 8 -> k.conn.send(new Packets.Craft(r.nextInt(208), 1 + r.nextInt(3)));
            case 9 -> k.conn.send(new Packets.SkillUp(r.nextInt(br.vortex.rpg.Skill.values().length)));
            case 10 -> k.conn.send(new Packets.Upgrade(r.nextInt(41)));
            default -> k.conn.send(new Packets.Travel(r.nextInt(3)));
        }
    }

    private void hands(int i, Random r) {
        Session k = c[i];
        switch (r.nextInt(8)) {
            case 0 -> k.select(r.nextInt(9));
            case 1 -> k.conn.send(new Packets.SwapHands());
            case 2 -> k.conn.send(new Packets.Throw(r.nextBoolean()));
            case 3, 4 -> {
                for (int n = 0; n < 6; n++) k.conn.send(new Packets.Click(r.nextInt(3), r.nextInt(41), r.nextInt(2), r.nextInt(3) == 0));
            }
            case 5 -> k.conn.send(new Packets.CloseScreen());
            case 6 -> k.conn.send(new Packets.Arrange(r.nextInt(170), 1));
            default -> { }
        }
        for (int n = r.nextInt(3); n > 0; n--) deal(i, r);
        if (k.dead) k.conn.send(new Packets.RespawnReq());
    }

    private void same(int i) {
        ServerPlayer p = p(i);
        Session k = c[i];
        String who = NAMES[i] + " ";
        assertEquals(!p.alive(), k.dead, who + "caido");
        assertEquals(p.world.dim, k.world.dim, who + "dimensao");
        assertEquals(p.mode, k.mode, who + "modo");
        assertEquals(s.weather, k.env.weather(), who + "clima");
        for (int n = 0; n < p.inv.slots.length; n++) assertEquals(p.inv.slots[n], k.inv.slots[n], who + "mochila " + n);
        assertEquals(p.inv.selected, k.inv.selected, who + "mao escolhida");
        assertEquals(p.cursor, k.cursor, who + "cursor");
        if (p.alive()) {
            assertEquals(p.hp, k.stats.hp(), .6, who + "vida");
            assertEquals(p.maxHp, k.stats.maxHp(), .01, who + "vida maxima");
            assertEquals(p.food, k.stats.food(), .6, who + "fome");
            assertEquals(p.water, k.stats.water(), .6, who + "sede");
            assertEquals(p.level, k.stats.level(), who + "nivel");
            assertEquals(p.xp, k.stats.xp(), who + "experiencia");
            assertEquals(p.inv.armor(), k.stats.armor(), who + "defesa");
            for (var e : br.vortex.combat.Effect.values()) assertEquals(p.level(e), k.effect(e), who + "efeito " + e);
            assertEquals(List.of(field(p, "questIndex"), field(p, "questProgress"), field(p, "errand"), field(p, "errandDone")), List.of(k.quests.index(), k.quests.progress(), k.quests.errand(), k.quests.done()), who + "missoes");
            assertArrayEquals((int[]) field(field(p, "journal"), "feats"), k.feats.when(), who + "conquistas");
            assertArrayEquals(((br.vortex.item.Container) field(p, "grid")).slots, k.grid.slots, who + "grade");
            assertEquals(s.event.ordinal(), k.env.event(), who + "acontecimento");
            assertTrue(Math.abs(s.time - k.time) < 60, who + "hora " + s.time + " e " + k.time);
            int[] at = (int[]) field(p, "chest");
            if ((boolean) field(p, "packOpen")) assertArrayEquals(((br.vortex.item.Container) field(p, "pack")).slots, k.chest, who + "embornal");
            else if (at != null && p.world.container(at[0], at[1], at[2]) != null) {
                chests++;
                assertArrayEquals(p.world.container(at[0], at[1], at[2]).slots, k.chest, who + "bau");
            }
            var boat = (Entity) field(p, "canoe");
            assertEquals(boat == null ? 0 : boat.id, k.mount, who + "canoa");
            assertTrue(Math.abs(p.x - k.me.x) + Math.abs(p.y - k.me.y) + Math.abs(p.z - k.me.z) < 2.5, who + "posicao " + p.x + "," + p.y + "," + p.z + " e " + k.me.x + "," + k.me.y + "," + k.me.z);
        }
        int cx = (int) Math.floor(p.x) >> 4, cz = (int) Math.floor(p.z) >> 4, n = 0;
        for (int dz = -3; dz <= 3; dz++) for (int dx = -3; dx <= 3; dx++) {
            Chunk a = p.world.chunk(cx + dx, cz + dz), b = k.world.chunk(cx + dx, cz + dz);
            if (a == null || b == null) continue;
            n++;
            for (int y = 0; y < Chunk.H; y++) for (int z = 0; z < 16; z++) for (int x = 0; x < 16; x++)
                if (a.get(x, y, z) != b.get(x, y, z)) fail(who + "bloco " + (a.cx * 16 + x) + "," + y + "," + (a.cz * 16 + z) + ": servidor " + br.vortex.world.Blocks.of(a.get(x, y, z)).key + ":" + a.get(x, y, z) + ", tela " + br.vortex.world.Blocks.of(b.get(x, y, z)).key + ":" + b.get(x, y, z));
        }
        assertTrue(n > 20, who + "so viu " + n + " pedacos");
        var known = (java.util.Map<?, ?>) field(p, "known");
        for (ClientEntity e : k.entities.values()) if (e.dead == 0) assertTrue(known.containsKey(e.id), who + "ve " + e.type + " que nao existe");
        for (Entity e : p.world.entities()) {
            if (!known.containsKey(e.id) || e.removed) continue;
            ClientEntity v = k.entities.get(e.id);
            assertNotNull(v, who + "nao ve " + e.type);
            if (v.dead > 0) fail(who + "ve caido " + e.type + " que esta de pe");
            assertEquals(e.type, v.type);
            assertTrue(e.dist2(v.x, v.y, v.z) < 9, who + "ve " + e.type + " longe do lugar: " + Math.sqrt(e.dist2(v.x, v.y, v.z)));
            assertEquals(e.flags(), v.flags, who + "estado de " + e.type);
            if (e instanceof Living l) assertEquals(l.hp, v.hp, .6, who + "vida de " + e.type);
            if (e instanceof ServerPlayer q) {
                assertEquals(q.inv.held() == null ? -1 : q.inv.held().item().id, v.held, who + "mao de " + q.name);
                assertEquals(q.inv.offhand() == null ? -1 : q.inv.offhand().item().id, v.off, who + "outra mao de " + q.name);
                for (int a = 0; a < 4; a++) assertEquals(q.inv.slots[Inventory.ARMOR + a] == null ? -1 : q.inv.slots[Inventory.ARMOR + a].item().id, v.armor[a], who + "roupa de " + q.name);
            }
        }
    }

    /** Rede com atraso que varia, sem trocar a ordem; lag = maior atraso em ticks para cada lado. */
    private static final class Lag implements Connection {
        private record Late(long due, Packet p) {}
        private final Connection k;
        private final GameServer s;
        private final Random r;
        private final int lag;
        private final Deque<Late> up = new ArrayDeque<>(), down = new ArrayDeque<>();

        Lag(Connection k, GameServer s, int lag, long seed) {
            this.k = k;
            this.s = s;
            this.lag = lag;
            r = new Random(seed);
        }

        /** Entrega tudo na hora: a tela alcanca o servidor para poder ser conferida. */
        boolean calm;

        private long due() { return s.ticks() + lag / 2 + r.nextInt(lag - lag / 2 + 1); }

        void pass() {
            while (!up.isEmpty() && (calm || up.peek().due <= s.ticks())) k.send(up.poll().p);
            for (Packet p; (p = k.poll()) != null; ) down.add(new Late(due(), p));
        }

        @Override
        public void send(Packet p) { up.add(new Late(due(), p)); }

        @Override
        public Packet poll() { return down.isEmpty() || !calm && down.peek().due > s.ticks() ? null : down.poll().p; }

        @Override
        public boolean open() { return k.open(); }

        @Override
        public void close(String why) { k.close(why); }

        @Override
        public String reason() { return k.reason(); }

        @Override
        public String address() { return "longe"; }
    }

    private final Lag[] net = new Lag[2];
    private final Identity[] who = {Identity.create(), Identity.create()};
    private int lag;

    private void enter(int i) {
        Connection[] l = Connection.pair();
        s.connect(l[0]);
        net[i] = new Lag(l[1], s, lag, i);
        c[i] = new Session(net[i], Sounds.SILENCE, NAMES[i], who[i], 3);
    }

    private void start(Path d) throws Exception {
        ServerConfig f = new ServerConfig();
        f.seed = 42;
        f.viewDistance = 3;
        f.difficulty = 2;
        s = new GameServer(f, d);
        for (int i = 0; i < 2; i++) enter(i);
        for (int i = 0; i < 2000 && !(c[0].spawned && c[1].spawned); i++) {
            step(null);
            Thread.sleep(2);
        }
    }

    /** Andar, correr e pular com atraso na rede: o servidor nao puxa ninguem de volta. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 2, 4, 8, 12, 20, 26, 30, 34})
    void t30_atrasoNaoPuxaDeVolta(int lag, @TempDir Path d) throws Exception {
        this.lag = lag;
        start(d);
        s.config.difficulty = 0;
        Random r = new Random(lag);
        int pulls = 0;
        for (int n = 0; n < 150; n++) {
            Session.Controls[] k = {new Session.Controls(), new Session.Controls()};
            for (int i = 0; i < 2; i++) {
                p(i).food = p(i).water = 20;
                p(i).hp = p(i).maxHp;
                k[i].ahead = 1;
                k[i].side = r.nextInt(3) - 1;
                k[i].run = r.nextInt(3) > 0;
                k[i].jump = r.nextInt(2) == 0;
                c[i].me.yaw += r.nextInt(120) - 60;
            }
            for (int t = 0; t < 15; t++) {
                Object a = field(p(0), "seqTp"), b = field(p(1), "seqTp");
                step(k);
                if (!a.equals(field(p(0), "seqTp"))) pulls++;
                if (!b.equals(field(p(1), "seqTp"))) pulls++;
            }
        }
        assertEquals(0, pulls, "puxado de volta");
        s.strict = false;
        s.stop();
    }

    /** Escolher a mao com a rede atrasada: um aviso antigo do servidor nao desfaz a escolha. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 4, 12, 24, 30})
    void t30_atrasoNaoTrocaAMao(int lag, @TempDir Path d) throws Exception {
        this.lag = lag;
        start(d);
        s.config.difficulty = 0;
        Random r = new Random(lag);
        int want = 0;
        for (int n = 0; n < 300; n++) {
            if (r.nextInt(8) == 0) c[0].select(want = r.nextInt(9));
            p(0).invDirty = r.nextInt(3) == 0;
            step(null);
            assertEquals(want, c[0].inv.selected, "a mao mudou sozinha no tick " + n);
        }
        for (int n = 0; n < 2 * lag + 5; n++) step(null);
        assertEquals(want, p(0).inv.selected);
        s.strict = false;
        s.stop();
    }

    /** Quem ve o outro cair ve o tombo, e o ve de novo assim que renasce. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 1, 2, 3, 10, 40})
    void t28_quedaDoOutroAparece(int wait, @TempDir Path d) throws Exception {
        start(d);
        int id = p(1).id;
        for (int n = 0; n < 4; n++) {
            p(1).mode = GameMode.SOBREVIVENCIA;
            p(1).teleport(p(0).world, p(0).x + 2, p(0).y, p(0).z);
            for (int i = 0; i < 20; i++) step(null);
            assertEquals(0, c[0].entities.get(id).dead);
            p(1).invuln = 0;
            p(1).hurt(br.vortex.combat.DamageType.VAZIO, 1e6f, null, 0);
            assertFalse(p(1).alive());
            for (int i = 0; i < wait; i++) {
                step(null);
                if (i < 15) assertTrue(c[0].entities.get(id) != null && c[0].entities.get(id).dead > 0 && c[0].entities.get(id).corpse != null, "sumiu sem tombar, tick " + i);
            }
            c[1].conn.send(new Packets.RespawnReq());
            for (int i = 0; i < 12; i++) step(null);
            p(1).teleport(p(0).world, p(0).x + 2, p(0).y, p(0).z);
            for (int i = 0; i < 12; i++) step(null);
            assertTrue(c[0].entities.get(id) != null && c[0].entities.get(id).dead == 0, "nao voltou a ser visto");
        }
        s.strict = false;
        s.stop();
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t28_osDoisVeemOMesmoQueOServidor(long seed, @TempDir Path d) throws Exception {
        lag = (int) (seed % 4) * 4;
        start(d);
        Random r = new Random(seed * 982451653L);
        for (int round = 0; round < 60; round++) {
            try {
                for (int n = 0; n < 6; n++) {
                    if (r.nextInt(3) == 0) fate(r);
                    Session.Controls[] k = {new Session.Controls(), new Session.Controls()};
                    for (int i = 0; i < 2; i++) {
                        k[i].ahead = r.nextInt(3) - .5;
                        k[i].side = r.nextInt(3) - 1;
                        k[i].jump = r.nextInt(4) == 0;
                        k[i].sneak = r.nextInt(6) == 0;
                        k[i].run = r.nextBoolean();
                        k[i].attack = k[i].attackHit = r.nextInt(2) == 0;
                        k[i].use = k[i].useHit = r.nextInt(3) == 0;
                        c[i].me.yaw = r.nextInt(360) - 180;
                        c[i].me.pitch = r.nextInt(120) - 40;
                    }
                    for (int t = 0; t < 12; t++) {
                        step(k);
                        for (Session.Controls q : k) q.attackHit = q.useHit = false;
                    }
                    for (int i = 0; i < 2; i++) hands(i, r);
                    if (r.nextInt(40) == 0) {
                        int i = r.nextInt(2);
                        note(NAMES[i] + " cai e volta");
                        c[i].conn.close("queda");
                        enter(i);
                        for (int n2 = 0; n2 < 2000 && !c[i].spawned; n2++) {
                            step(null);
                            Thread.sleep(0, 300_000);
                        }
                        assertTrue(c[i].spawned, "nao voltou");
                    }
                }
                for (int i = 0; i < 400; i++) {
                    step(null);
                    Thread.sleep(0, 300_000);
                    if (i > 40 && c[0].spawned && c[1].spawned && c[0].world.ready((int) Math.floor(p(0).x) >> 4, (int) Math.floor(p(0).z) >> 4) && ((java.util.Set<?>) field(p(0), "sent")).size() > 25 && ((java.util.Set<?>) field(p(1), "sent")).size() > 25) break;
                }
                // so vale a diferenca que nao se desfaz: o servidor conta as novidades a cada 2 ou 4 ticks
                for (Lag k : net) k.calm = true;
                for (int i = 0; ; i++) {
                    s.tick();
                    for (int q = 0; q < 2; q++) {
                        net[q].pass();
                        c[q].receive(1e6);
                    }
                    try {
                        same(0);
                        same(1);
                        break;
                    } catch (AssertionError e) {
                        if (i > 25) throw e;
                    }
                    for (Session k : c) k.tick(new Session.Controls());
                }
                for (Lag k : net) k.calm = false;
            } catch (Throwable t) {
                throw new AssertionError("semente " + seed + ", volta " + round + ", depois de " + log + ": " + t.getMessage(), t);
            }
        }
        s.strict = false;
        s.stop();
    }
}
