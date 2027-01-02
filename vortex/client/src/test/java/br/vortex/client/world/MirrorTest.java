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
    private static final String[] NAMES = {"Ana", "Beto", "Caio", "Duda"};
    private static final EntityType[] KINDS = Arrays.stream(EntityType.values()).filter(t -> t.living() && t != EntityType.JOGADOR).toArray(EntityType[]::new);

    private GameServer s;
    /** Quantos jogam. */
    private int many = 2;
    private final Session[] c = new Session[4];
    private final Deque<String> log = new ArrayDeque<>();

    private ServerPlayer p(int i) { return s.player(NAMES[i]); }

    private void step(Session.Controls[] k) {
        s.tick();
        for (int i = 0; i < many; i++) {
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

    private ItemStack any(Random r) {
        var i = Items.of(1 + r.nextInt(Items.count() - 1));
        return new ItemStack(i, 1 + r.nextInt(i.maxStack));
    }

    /** O que so o dono do mundo ou o acaso fariam. */
    private void fate(Random r) {
        int i = r.nextInt(many);
        ServerPlayer p = p(i);
        if (!p.alive()) return;
        switch (r.nextInt(22)) {
            case 18, 19, 20, 21 -> {
                // de volta a um lugar conhecido, que pode ter saido da memoria ou estar com o outro
                if (past.isEmpty()) break;
                int[] q = past.get(r.nextInt(past.size()));
                var to = s.world(q[0]);
                to.requireAround(q[1], q[2], 1);
                p.teleport(to, q[1] + .5, to.top(q[1], q[2]) + 1, q[2] + .5);
                note(NAMES[i] + " volta a " + Arrays.toString(q));
            }
            case 9, 10 -> fair(r);
            case 14 -> lake();
            case 15, 16 -> beds(r);
            case 17 -> gate(i);
            case 11 -> s.startEvent(br.vortex.server.WorldEvent.values()[r.nextInt(br.vortex.server.WorldEvent.values().length)]);
            case 0 -> {
                var to = s.world(r.nextInt(4) == 0 ? 1 : 0);
                boolean both = r.nextInt(3) > 0;
                int x = r.nextInt(3000) - 1500, z = r.nextInt(3000) - 1500;
                to.requireAround(x, z, 1);
                for (int k = 0; k < many; k++) if (k == i || both && p(k).alive()) p(k).teleport(to, x + .5 + k * 2, to.top(x + k * 2, z) + 1, z + .5);
                past.add(new int[]{to.dim, x, z});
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
        for (int k = 2; k < many; k++) if (p(k).alive()) p(k).teleport(a.world, a.x, a.y, a.z);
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

    /** Os dois a beira de um lago raso com duas canoas. */
    private void lake() {
        ServerPlayer a = p(0), b = p(1);
        if (!a.alive() || !b.alive()) return;
        int x = (int) Math.floor(a.x), y = Math.max(5, (int) Math.floor(a.y)), z = (int) Math.floor(a.z);
        for (int dx = -7; dx <= 7; dx++) for (int dz = -7; dz <= 7; dz++) {
            a.world.set(x + dx, y - 2, z + dz, Blocks.PEDRA);
            a.world.set(x + dx, y - 1, z + dz, Math.max(Math.abs(dx), Math.abs(dz)) == 7 ? Blocks.PEDRA : Blocks.AGUA);
            for (int k = 0; k < 4; k++) a.world.set(x + dx, y + k, z + dz, Blocks.AR);
        }
        for (int k = 0; k < 2; k++) {
            var v = new br.vortex.entity.Canoe(a.world);
            v.place(x + .5, y - .2, z - 2 + k * 4, 0);
            a.world.spawn(v);
            boat[k] = v.id;
        }
        a.teleport(a.world, x + .5, y + .2, z + .5);
        b.teleport(a.world, x + 1.5, y + .2, z + .5);
        note("lago");
    }

    /** Duas redes, um saco de dormir e, em geral, noite sem bicho por perto. */
    private void beds(Random r) {
        ServerPlayer a = p(0), b = p(1);
        if (!a.alive() || !b.alive()) return;
        if (r.nextInt(4) > 0) s.time = 15000 + r.nextInt(3000);
        b.teleport(a.world, a.x, a.y, a.z);
        for (int k = 2; k < many; k++) if (p(k).alive()) p(k).teleport(a.world, a.x, a.y, a.z);
        bed = new int[]{(int) Math.floor(a.x) - 2, (int) Math.floor(a.y), (int) Math.floor(a.z) - 1};
        for (int k = 0; k < 3; k++) a.world.set(bed[0], bed[1], bed[2] + k, k < 2 ? Blocks.REDE : Blocks.SACO_DORMIR);
        if (r.nextInt(5) > 0) for (Entity e : a.world.entities()) if (e instanceof Mob m && m.type.monster()) m.removed = true;
        note("redes");
    }

    /** Um portal bem onde a pessoa esta. */
    private void gate(int i) {
        ServerPlayer p = p(i);
        int x = (int) Math.floor(p.x), y = Math.min(110, Math.max(3, (int) Math.floor(p.y))), z = (int) Math.floor(p.z);
        br.vortex.gen.Portals.build(p.world, x, y - 1, z);
        int[] at = br.vortex.gen.Portals.find(p.world, x, z, 4);
        if (at != null) p.teleport(p.world, at[0] + .5, at[1] + 1, at[2] + .5);
        note(NAMES[i] + " no portal");
    }

    private final int[] boat = new int[2];
    private int[] bed = {0, 0, 0};

    private final List<int[]> past = new java.util.ArrayList<>();

    private int[] spot = {0, 0, 0, 0};

    /** O que se faz na feira, pelas mesmas mensagens da tela. */
    private void deal(int i, Random r) {
        Session k = c[i];
        int n = r.nextInt(4), x = spot[0] + (n < 2 ? 1 : -1), z = spot[2] + (n % 2 == 0 ? 1 : -1);
        switch (r.nextInt(18)) {
            case 12, 13, 14 -> k.conn.send(new Packets.Interact(boat[r.nextInt(2)]));
            case 15, 16, 17 -> k.conn.send(new Packets.UseBlock(bed[0], bed[1], bed[2] + r.nextInt(3), 0, 1, 0, .5f));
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
            case 6 -> k.conn.send(new Packets.Arrange(r.nextInt(br.vortex.item.Recipes.all().size() + 2), 1));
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
                assertArrayEquals(p.world.container(at[0], at[1], at[2]).slots, k.chest, who + "bau");
            }
            var boat = (Entity) field(p, "canoe");
            boolean nap = (int) field(p, "sleepTicks") > 0;
            assertEquals(nap, k.cine.kind == Cine.Kind.SONO, who + "dormindo");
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
            // a tela anda uns 2 ciclos atras: o que cai depressa aparece mais longe
            assertTrue(Math.sqrt(e.dist2(v.x, v.y, v.z)) < 3 + 3 * Math.abs(e.vy), who + "ve " + e.type + " longe do lugar: " + Math.sqrt(e.dist2(v.x, v.y, v.z)));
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

    /** Dados gravados, em texto que da para comparar. */
    private static String text(Object o) {
        if (o instanceof br.vortex.save.Tag t) {
            var l = new java.util.TreeMap<String, String>();
            ((java.util.Map<?, ?>) field(t, "m")).forEach((k, v) -> {
                if (!(v instanceof List<?> e) || !e.isEmpty()) l.put(k.toString(), text(v));
            });
            return l.toString();
        }
        if (o instanceof List<?> l) return l.stream().map(MirrorTest::text).toList().toString();
        if (o instanceof int[] a) return Arrays.toString(a);
        if (o instanceof byte[] a) return Arrays.toString(a);
        return String.valueOf(o);
    }

    private static void sum(java.util.Map<String, Integer> m, ItemStack i) { if (i != null) m.merge(i.item().key, i.count(), Integer::sum); }

    /** Tudo o que existe: nas pessoas, no chao e nos baus dos pedacos dados. */
    private java.util.Map<String, Integer> goods(List<List<long[]>> where) {
        var m = new java.util.TreeMap<String, Integer>();
        for (int k = 0; k < many; k++) {
            ServerPlayer p = p(k);
            for (ItemStack i : p.inv.slots) sum(m, i);
            for (ItemStack i : p.pack.slots) sum(m, i);
            for (ItemStack i : p.grid.slots) sum(m, i);
            sum(m, p.cursor);
        }
        for (int d = 0; d < 2; d++) for (long[] k : where.get(d)) {
            for (var b : s.world(d).chunk((int) k[0], (int) k[1]).containers.values()) for (ItemStack i : b.slots) sum(m, i);
        }
        for (int d = 0; d < 2; d++) for (Entity e : all(s.world(d))) if (!e.removed && e instanceof br.vortex.entity.ItemDrop i) sum(m, i.stack);
        return m;
    }

    /** Inclui quem acabou de surgir e so entra na lista no proximo ciclo. */
    private static List<Entity> all(br.vortex.server.ServerWorld w) {
        var l = new java.util.ArrayList<Entity>(w.entities());
        for (Object e : (java.util.Collection<?>) field(w, "incoming")) l.add((Entity) e);
        // areia no ar e flecha de jogador sao gravadas como item
        l.replaceAll(e -> e.removed ? e : e instanceof br.vortex.entity.FallingBlock f ? f.asDrop() : e instanceof br.vortex.entity.Projectile q && q.mine() ? q.asDrop() : e);
        return l;
    }

    private static List<String> beings(br.vortex.server.ServerWorld w) {
        var l = new java.util.ArrayList<String>();
        for (Entity e : all(w)) if (!e.removed && (e instanceof br.vortex.entity.ItemDrop || e instanceof br.vortex.entity.Canoe || e instanceof Mob m && (m.persistent || m.owner != null))) l.add(text(e.save()));
        java.util.Collections.sort(l);
        return l;
    }

    /** Fecha o mundo, abre de novo da pasta e confere: nada se perde e nada aparece. */
    private void reopen(Path d) throws Exception {
        note("fecha e reabre");
        var where = List.<List<long[]>>of(new java.util.ArrayList<>(), new java.util.ArrayList<>());
        for (int i = 0; i < 2; i++) for (Chunk k : s.world(i).chunks()) where.get(i).add(new long[]{k.cx, k.cz});
        var had = goods(where);
        GameServer old = s;
        ServerPlayer[] was = new ServerPlayer[many];
        for (int i = 0; i < many; i++) was[i] = p(i);
        s.stop();
        br.vortex.save.Tag[] file = Arrays.stream(was).map(ServerPlayer::save).toArray(br.vortex.save.Tag[]::new);
        ServerConfig f = new ServerConfig();
        f.seed = 42;
        f.viewDistance = 3;
        f.difficulty = 2;
        s = new GameServer(f, d);
        assertEquals(old.time, s.time, "hora");
        assertEquals(old.weather, s.weather, "clima");
        assertEquals(old.event, s.event, "acontecimento");
        for (int i = 0; i < 2; i++) {
            for (long[] k : where.get(i)) s.world(i).requireAround((int) k[0] << 4, (int) k[1] << 4, 0);
            for (long[] k : where.get(i)) {
                Chunk a = old.world(i).chunk((int) k[0], (int) k[1]), b = s.world(i).chunk((int) k[0], (int) k[1]);
                for (int y = 0; y < Chunk.H; y++) for (int z = 0; z < 16; z++) for (int x = 0; x < 16; x++) if (a.get(x, y, z) != b.get(x, y, z))
                    fail("bloco " + i + ":" + (a.cx * 16 + x) + "," + y + "," + (a.cz * 16 + z) + " era " + Blocks.of(a.get(x, y, z)).key + ":" + a.get(x, y, z) + " e voltou " + Blocks.of(b.get(x, y, z)).key + ":" + b.get(x, y, z));
            }
            List<String> x = beings(old.world(i)), y = beings(s.world(i));
            var gone = new java.util.ArrayList<>(x);
            for (String q : y) gone.remove(q);
            // quem estava num pedaco ainda nao carregado espera por ele
            for (Object l : ((java.util.Map<?, ?>) field(s.world(i), "dormant")).values()) for (Object q : (List<?>) l) gone.remove(text(q));
            var more = new java.util.ArrayList<>(y);
            for (String q : x) more.remove(q);
            assertTrue(gone.isEmpty() && more.isEmpty(), "seres que sumiram " + gone + " e que apareceram " + more);
        }
        for (int i = 0; i < many; i++) {
            // so o personagem, lido da pasta como na entrada
            ServerPlayer q = new ServerPlayer(s, s.world(was[i].world.dim), NAMES[i], Connection.pair()[0]);
            q.load(br.vortex.save.Migration.player(s.store.read(br.vortex.save.SaveStore.playerFile(NAMES[i]))));
            if (was[i].alive()) {
                var x = (java.util.Map<?, ?>) field(file[i], "m");
                var y = (java.util.Map<?, ?>) field(q.save(), "m");
                var keys = new java.util.TreeSet<Object>(x.keySet());
                keys.addAll(y.keySet());
                // ao ler, o frescor apaga o fogo
                if (was[i].level(br.vortex.combat.Effect.FRESCOR) > 0) keys.remove("efeitos");
                for (Object k : keys) assertEquals(text(x.get(k)), text(y.get(k)), NAMES[i] + " voltou com outro " + k);
            }
        }
        for (int i = 0; i < many; i++) enter(i);
        for (int n = 0; n < 2000 && !in(); n++) {
            for (int i = 0; i < many; i++) if (p(i) != null) p(i).invuln = 20;
            step(null);
            if (n == 1 && Arrays.stream(NAMES, 0, many).allMatch(q -> s.player(q) != null)) {
                var has = goods(where);
                assertEquals(had, has, "itens");
            }
            Thread.sleep(0, 300_000);
        }
        assertTrue(in(), "nao voltaram");
        boat[0] = boat[1] = spot[3] = 0;
    }

    private final Lag[] net = new Lag[4];
    private final Identity[] who = {Identity.create(), Identity.create(), Identity.create(), Identity.create()};
    private int lag;

    private void enter(int i) {
        Connection[] l = Connection.pair();
        s.connect(l[0]);
        net[i] = new Lag(l[1], s, lag, i);
        c[i] = new Session(net[i], Sounds.SILENCE, NAMES[i], who[i], 3);
    }

    private boolean in() {
        for (int i = 0; i < many; i++) if (!c[i].spawned) return false;
        return true;
    }

    private void start(Path d) throws Exception {
        ServerConfig f = new ServerConfig();
        f.seed = 42;
        f.viewDistance = 3;
        f.difficulty = 2;
        s = new GameServer(f, d);
        for (int i = 0; i < many; i++) enter(i);
        for (int i = 0; i < 2000 && !in(); i++) {
            step(null);
            Thread.sleep(2);
        }
    }

    /** Andar, correr e pular com atraso na rede: o servidor nao puxa ninguem de volta. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 4, 12, 20, 28, 30, 32, 34, 36})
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

    /** Remar com a rede atrasada: ninguem e puxado nem perde a canoa. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 4, 12, 20, 28, 30, 32, 34, 36})
    void t31_remarComAtraso(int lag, @TempDir Path d) throws Exception {
        this.lag = lag;
        start(d);
        s.config.difficulty = 0;
        ServerPlayer a = p(0), b = p(1);
        a.teleport(a.world, a.x, 100, a.z);
        b.teleport(a.world, a.x, 100, a.z);
        lake();
        int x = (int) Math.floor(a.x), z = (int) Math.floor(a.z);
        for (int dx = -22; dx <= 22; dx++) for (int dz = -22; dz <= 22; dz++) {
            a.world.set(x + dx, 98, z + dz, Blocks.PEDRA);
            a.world.set(x + dx, 99, z + dz, Math.max(Math.abs(dx), Math.abs(dz)) == 22 ? Blocks.PEDRA : Blocks.AGUA);
        }
        for (int n = 0; n < 60; n++) step(null);
        for (int i = 0; i < 2; i++) c[i].conn.send(new Packets.Interact(boat[i]));
        for (int n = 0; n < 2 * lag + 20; n++) step(null);
        Random r = new Random(lag);
        int pulls = 0, lost = 0;
        double way = 0;
        for (int n = 0; n < 600; n++) {
            Session.Controls[] k = {new Session.Controls(), new Session.Controls()};
            for (int i = 0; i < 2; i++) {
                k[i].ahead = 1;
                k[i].side = Math.sin(n / 30. + i * 2);
            }
            Object u = field(a, "seqTp"), v = field(b, "seqTp");
            double ox = a.x, oz = a.z;
            step(k);
            way += Math.hypot(a.x - ox, a.z - oz);
            if (!u.equals(field(a, "seqTp")) || !v.equals(field(b, "seqTp"))) pulls++;
            for (int i = 0; i < 2; i++) if (c[i].mount != boat[i] || field(p(i), "canoe") == null) lost++;
        }
        assertEquals(0, pulls, "puxado de volta");
        assertEquals(0, lost, "perdeu a canoa");
        assertTrue(way > 100, "andou so " + way);
        s.strict = false;
        s.stop();
    }

    /** Tirado da canoa no meio da remada: a tela mostra a canoa onde ela ficou. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 2, 4, 8, 12, 16, 20, 24, 28, 32})
    void t31_canoaLargadaFicaNoLugar(int lag, @TempDir Path d) throws Exception {
        this.lag = lag;
        start(d);
        s.config.difficulty = 0;
        ServerPlayer a = p(0);
        a.teleport(a.world, a.x, 100, a.z);
        p(1).teleport(a.world, a.x, 100, a.z);
        lake();
        for (int n = 0; n < 60; n++) step(null);
        c[0].conn.send(new Packets.Interact(boat[1]));
        for (int n = 0; n < 2 * lag + 20; n++) step(null);
        assertEquals(boat[1], c[0].mount);
        Session.Controls k = new Session.Controls();
        k.ahead = 1;
        for (int n = 0; n < lag / 2 + 20; n++) step(new Session.Controls[]{k, new Session.Controls()});
        a.teleport(a.world, a.x + 12, a.y + 1, a.z);
        for (int n = 0; n < 2 * lag + 60; n++) step(null);
        Entity e = a.world.entity(boat[1]);
        for (int i = 0; i < 2; i++) {
            ClientEntity v = c[i].entities.get(boat[1]);
            assertEquals(0, Math.sqrt(e.dist2(v.x, v.y, v.z)), .1, NAMES[i] + " ve a canoa longe do lugar");
        }
        s.strict = false;
        s.stop();
    }

    /** Os dois atravessam o portal juntos e ficam do outro lado. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 4, 12, 20, 28, 30, 32, 34, 36})
    void t27_portalADoisComAtraso(int lag, @TempDir Path d) throws Exception {
        this.lag = lag;
        start(d);
        s.config.difficulty = 0;
        for (int i = 0; i < 2; i++) p(i).mode = GameMode.SOBREVIVENCIA;
        gate(0);
        p(1).teleport(p(0).world, p(0).x, p(0).y, p(0).z);
        int[] trips = new int[2];
        int[] dim = {0, 0};
        for (int n = 0; n < 600; n++) {
            step(null);
            Thread.sleep(0, 300_000);
            for (int i = 0; i < 2; i++) if (p(i).world.dim != dim[i]) {
                dim[i] = p(i).world.dim;
                trips[i]++;
            }
        }
        for (int i = 0; i < 2; i++) {
            assertEquals(1, trips[i], "viagens de " + NAMES[i]);
            assertEquals(1, c[i].world.dim);
            assertTrue(c[i].entities.containsKey(p(1 - i).id), "nao ve quem veio junto");
        }
        assertTrue(p(0).dist2(p(1)) < 9, "separados por " + Math.sqrt(p(0).dist2(p(1))));
        s.strict = false;
        s.stop();
    }

    /** Levado para outro lugar, quem dormia acorda. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {3, 5, 20, 40, 60, 100})
    void t29_dormindoELevadoParaLonge(int after, @TempDir Path d) throws Exception {
        start(d);
        s.config.difficulty = 0;
        beds(new Random(1));
        s.time = 16000;
        for (Entity e : p(0).world.entities()) if (e instanceof Mob) e.removed = true;
        for (int n = 0; n < 5; n++) step(null);
        c[0].conn.send(new Packets.UseBlock(bed[0], bed[1], bed[2], 0, 1, 0, .5f));
        for (int n = 0; n < after; n++) step(null);
        boolean was = (int) field(p(0), "sleepTicks") > 0;
        p(0).teleport(p(0).world, p(0).x + 40, 90, p(0).z);
        for (int n = 0; n < 5; n++) step(null);
        assertTrue(was, "nao chegou a dormir");
        assertEquals(0, field(p(0), "sleepTicks"));
        assertNotEquals(Cine.Kind.SONO, c[0].cine.kind, "a tela continua dormindo");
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
        if (seed % 2 == 0) many = 4;
        start(d);
        Random r = new Random(seed * 982451653L);
        for (int round = 0; round < 60; round++) {
            try {
                for (int n = 0; n < 6; n++) {
                    if (r.nextInt(3) == 0) fate(r);
                    Session.Controls[] k = new Session.Controls[many];
                    for (int i = 0; i < many; i++) k[i] = new Session.Controls();
                    for (int i = 0; i < many; i++) {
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
                    for (int i = 0; i < many; i++) hands(i, r);
                    if (r.nextInt(40) == 0) {
                        int i = r.nextInt(many);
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
                if (r.nextInt(8) == 0) reopen(d);
                for (int i = 0; i < 400; i++) {
                    step(null);
                    Thread.sleep(0, 300_000);
                    if (i > 40 && in() && c[0].world.ready((int) Math.floor(p(0).x) >> 4, (int) Math.floor(p(0).z) >> 4) && Arrays.stream(NAMES, 0, many).allMatch(q -> ((java.util.Set<?>) field(s.player(q), "sent")).size() > 25)) break;
                }
                // so vale a diferenca que nao se desfaz: o servidor conta as novidades a cada 2 ou 4 ticks
                for (int q = 0; q < many; q++) net[q].calm = true;
                for (int i = 0; ; i++) {
                    s.tick();
                    for (int q = 0; q < many; q++) {
                        net[q].pass();
                        c[q].receive(1e6);
                    }
                    try {
                        for (int q = 0; q < many; q++) same(q);
                        break;
                    } catch (AssertionError e) {
                        if (i > 25) throw e;
                    }
                    for (int q = 0; q < many; q++) c[q].tick(new Session.Controls());
                }
                for (int q = 0; q < many; q++) net[q].calm = false;
            } catch (Throwable t) {
                throw new AssertionError("semente " + seed + ", volta " + round + ", depois de " + log + ": " + t.getMessage(), t);
            }
        }
        s.strict = false;
        s.stop();
    }
}
