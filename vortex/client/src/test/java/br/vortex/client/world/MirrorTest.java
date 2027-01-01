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
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.world.Chunk;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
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

    private ItemStack any(Random r) {
        var i = Items.of(1 + r.nextInt(Items.count() - 1));
        return new ItemStack(i, 1 + r.nextInt(i.maxStack));
    }

    /** O que so o dono do mundo ou o acaso fariam. */
    private void fate(Random r) {
        int i = r.nextInt(2);
        ServerPlayer p = p(i);
        if (!p.alive()) return;
        switch (r.nextInt(9)) {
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

    private void start(Path d) throws Exception {
        ServerConfig f = new ServerConfig();
        f.seed = 42;
        f.viewDistance = 3;
        f.difficulty = 2;
        s = new GameServer(f, d);
        for (int i = 0; i < 2; i++) {
            Connection[] l = Connection.pair();
            s.connect(l[0]);
            c[i] = new Session(l[1], Sounds.SILENCE, NAMES[i], Identity.create(), 3);
        }
        for (int i = 0; i < 2000 && !(c[0].spawned && c[1].spawned); i++) {
            step(null);
            Thread.sleep(2);
        }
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
                }
                for (int i = 0; i < 400; i++) {
                    step(null);
                    Thread.sleep(0, 300_000);
                    if (i > 40 && c[0].spawned && c[1].spawned && c[0].world.ready((int) Math.floor(p(0).x) >> 4, (int) Math.floor(p(0).z) >> 4) && ((java.util.Set<?>) field(p(0), "sent")).size() > 25 && ((java.util.Set<?>) field(p(1), "sent")).size() > 25) break;
                }
                // so vale a diferenca que nao se desfaz: o servidor conta as novidades a cada 2 ou 4 ticks
                for (int i = 0; ; i++) {
                    s.tick();
                    for (Session k : c) k.receive(1e6);
                    try {
                        same(0);
                        same(1);
                        break;
                    } catch (AssertionError e) {
                        if (i > 25) throw e;
                    }
                    for (Session k : c) k.tick(new Session.Controls());
                }
            } catch (Throwable t) {
                throw new AssertionError("semente " + seed + ", volta " + round + ", depois de " + log + ": " + t.getMessage(), t);
            }
        }
        s.strict = false;
        s.stop();
    }
}
