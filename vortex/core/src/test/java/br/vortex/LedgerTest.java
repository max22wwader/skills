package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.Container;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Quest;
import br.vortex.server.Actions;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.server.Trades;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Livro-caixa: cada acao de quatro jogadores muda os itens do mundo exatamente pelo que a regra diz. */
class LedgerTest {
    private static final List<EntityType> NPCS = List.of(EntityType.NPC_MASCATE, EntityType.NPC_FERREIRA, EntityType.NPC_CURANDEIRA, EntityType.NPC_LAVRADOR, EntityType.NPC_CONTADOR, EntityType.NPC_GUARDA);
    private static int trades, crafts, favors, upgrades, builds;

    @TempDir Path dir;
    private GameServer s;
    private final Bot[] bots = new Bot[4];
    private final List<Mob> npcs = new ArrayList<>();

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir);
        for (int i = 0; i < 4; i++) bots[i] = Bot.join(s, "P" + i);
        bots[0].fresh();
        s.config.difficulty = 0;
        ServerWorld w = s.world(0);
        int x = bots[0].bx(), y = bots[0].by(), z = bots[0].bz();
        for (int a = -5; a <= 5; a++) for (int h = 0; h < 4; h++) for (int[] q : new int[][]{{a, -5}, {a, 5}, {-5, a}, {5, a}}) w.set(x + q[0], y + h, z + q[1], Blocks.VIDRO);
        Block[] st = {Blocks.BANCADA, Blocks.FORNALHA, Blocks.ALTAR, Blocks.FORJA};
        for (int i = 0; i < 4; i++) {
            w.set(x - 2 + i, y, z + 4, st[i]);
            ServerPlayer p = bots[i].p;
            p.mode = GameMode.SOBREVIVENCIA;
            p.pos(x - 1 + i % 2 + .5, y, z - 1 + i / 2 + .5);
            java.util.Arrays.fill(p.inv.slots, null);
            p.level = 40;
            p.questIndex = Quest.MAIN.size();
        }
        for (int i = 0; i < NPCS.size(); i++) npcs.add(bots[0].mob(NPCS.get(i), i % 3 - 1, i < 3 ? -3 : 2));
        bots[0].tick(2);
    }

    @AfterEach
    void close() { s.stop(); }

    @AfterAll
    static void usouTudo() { assertTrue(trades > 100 && crafts > 100 && favors > 10 && upgrades > 20 && builds > 50, trades + " " + crafts + " " + favors + " " + upgrades + " " + builds); }

    private static void add(Map<String, Integer> m, ItemStack q) { if (q != null) m.merge(q.item().key, q.count(), Integer::sum); }

    private Map<String, Integer> count() {
        Map<String, Integer> m = new TreeMap<>();
        for (Bot b : bots) {
            for (Container c : new Container[]{b.p.inv, b.p.pack, b.p.grid}) for (ItemStack q : c.slots) add(m, q);
            add(m, b.p.cursor);
        }
        try {
            var f = ServerWorld.class.getDeclaredField("incoming");
            f.setAccessible(true);
            List<Entity> l = new ArrayList<>(s.world(0).entities());
            for (Object e : (Collection<?>) f.get(s.world(0))) l.add((Entity) e);
            for (Entity e : l) if (!e.removed && e instanceof ItemDrop d) add(m, d.stack);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        return m;
    }

    /** O que mudou entre duas contagens. */
    private static Map<String, Integer> diff(Map<String, Integer> a, Map<String, Integer> b) {
        Map<String, Integer> d = new TreeMap<>(b);
        a.forEach((k, v) -> d.merge(k, -v, Integer::sum));
        d.values().removeIf(v -> v == 0);
        return d;
    }

    private static Map<String, Integer> rule(int times, ItemStack[] in, ItemStack... out) {
        Map<String, Integer> d = new TreeMap<>();
        for (ItemStack q : in) if (q != null) d.merge(q.item().key, -q.count() * times, Integer::sum);
        for (ItemStack q : out) d.merge(q.item().key, q.count() * times, Integer::sum);
        d.values().removeIf(v -> v == 0);
        return d;
    }

    private static boolean made(Recipe r, Map<String, Integer> d, int most) {
        for (int n = 1; n <= most; n++) {
            Map<String, Integer> left = diff(rule(n, r.in(), r.out()), d);
            int fuel = 0;
            boolean ok = true;
            for (var e : left.entrySet()) {
                ok &= r.station() == Blocks.FORNALHA && e.getValue() < 0 && Items.get(e.getKey()).fuel > 0;
                fuel -= e.getValue();
            }
            if (ok && fuel <= n) return true;
        }
        return false;
    }

    private void settle() {
        for (Bot b : bots) b.pump();
        bots[0].tick(1);
        for (Bot b : bots) {
            b.pump();
            b.got.clear();
        }
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12})
    void t77_cadaAcaoFechaAConta(long seed) {
        Random r = new Random(seed);
        List<Recipe> all = Recipes.all();
        for (int t = 0; t < 1200; t++) {
            Bot b = bots[r.nextInt(4)], o = bots[r.nextInt(4)];
            ServerPlayer p = b.p;
            for (Mob m : npcs) m.vx = m.vz = 0;
            p.level = 40;
            p.food = p.water = 20;
            if (t % 40 == 0) {
                for (int i = 0; i < 36; i++) if (r.nextInt(2) == 0) p.inv.slots[i] = null;
                for (Entity e : s.world(0).entities()) if (e instanceof ItemDrop) e.removed = true;
            }
            int act = r.nextInt(6);
            Recipe rec = all.get(r.nextInt(all.size()));
            Mob npc = npcs.get(r.nextInt(npcs.size()));
            List<Trades.Offer> offers = Trades.of(npc.type);
            int deal = r.nextInt(9), slot = r.nextInt(41), times = 1 + r.nextInt(4);
            // metade das vezes, com o material na mao
            if (r.nextBoolean()) {
                if (act == 0 || act == 4) for (ItemStack q : rec.in()) p.inv.add(q);
                if (act == 1 && deal < offers.size()) for (ItemStack q : new ItemStack[]{offers.get(deal).a(), offers.get(deal).b()}) if (q != null) p.inv.add(q);
                if (act == 2 && p.errand >= 0 && Errand.ALL.get(p.errand).item() != null) p.inv.add(new ItemStack(Errand.ALL.get(p.errand).item(), Errand.ALL.get(p.errand).amount()));
                if (act == 3) {
                    p.inv.slots[slot % 9] = ItemStack.of("espada_ferro", 1);
                    slot %= 9;
                    p.inv.add(Actions.upgradeCost(p.inv.slots[slot]));
                }
                if (act == 0 && rec.station() == Blocks.FORNALHA) p.inv.add(ItemStack.of("turfa", 2));
            }
            int errand = p.errand;
            boolean undo = act == 3 && r.nextBoolean();
            if (undo && r.nextBoolean()) p.inv.slots[slot] = new ItemStack(Items.get("espada_ferro"), 1, r.nextInt(400), 1 + r.nextInt(5));
            ItemStack forged = p.inv.slots[slot];
            Recipes.Match match = Recipes.match(p.grid);
            Map<String, Integer> before = count();
            switch (act) {
                case 0 -> b.send(new Packets.Craft(rec.id(), times));
                case 1 -> b.send(new Packets.Trade(npc.id, deal));
                case 2 -> b.send(new Packets.Favor(npc.id, r.nextInt(20) == 0 ? Packets.FAVOR_DESISTIR : r.nextInt(2)));
                case 3 -> b.send(new Packets.Upgrade(undo ? ~slot : slot));
                case 4 -> b.send(new Packets.Arrange(rec.id(), times));
                default -> b.send(new Packets.Click(2, 9, 0, r.nextBoolean()));
            }
            // outro jogador mexe na mochila no mesmo tick
            o.send(new Packets.Click(0, r.nextInt(41), r.nextInt(2), r.nextBoolean()));
            settle();
            Map<String, Integer> d = diff(before, count());
            String what = "passo " + t + " acao " + act + " mudou " + d;
            if (d.isEmpty()) continue;
            switch (act) {
                case 0 -> {
                    assertTrue(made(rec, d, times), what + " receita " + rec.out().item().key);
                    crafts++;
                }
                case 1 -> {
                    Trades.Offer f = offers.get(deal);
                    assertEquals(rule(1, new ItemStack[]{f.a(), f.b()}, f.out()), d, what);
                    trades++;
                }
                case 2 -> {
                    assertTrue(errand >= 0 && p.errand < 0, what);
                    Errand e = Errand.ALL.get(errand);
                    assertEquals(rule(1, new ItemStack[]{e.item() == null ? null : new ItemStack(e.item(), e.amount())}, e.reward()), d, what + " " + e.key());
                    favors++;
                    p.favorsToday = 0;
                }
                case 3 -> {
                    assertEquals(undo ? rule(1, new ItemStack[0], Actions.undoGain(forged)) : rule(1, new ItemStack[]{Actions.upgradeCost(forged)}), d, what);
                    upgrades++;
                }
                case 4 -> fail("arrumar a grade " + what);
                default -> {
                    assertNotNull(match, what);
                    assertTrue(made(match.recipe(), d, 64), what + " grade " + match.recipe().out().item().key);
                    builds++;
                }
            }
        }
    }

    /** Negocio que nao pode acontecer: longe, espectador, morto, morador caido. */
    @ParameterizedTest
    @ValueSource(strings = {"longe", "espectador", "morto", "morador caido", "outra dimensao", "pobre"})
    void t77_negocioRecusado(String why) {
        Bot b = bots[1];
        Mob m = npcs.get(0);
        if (!why.equals("pobre")) b.p.inv.add(ItemStack.of("moeda", 20));
        switch (why) {
            case "longe" -> m.pos(m.x, m.y + 30, m.z);
            case "espectador" -> b.p.mode = GameMode.ESPECTADOR;
            case "morto" -> {
                b.p.age = 1000;
                b.p.invuln = 0;
                b.p.hurt(br.vortex.combat.DamageType.QUEDA, 1000, null, 0);
                assertFalse(b.p.alive());
            }
            case "morador caido" -> {
                m.invuln = 0;
                m.hurt(br.vortex.combat.DamageType.VAZIO, 1e6f, null, 0);
                assertFalse(m.alive());
            }
            case "outra dimensao" -> b.tp(s.world(1), 0, 100, 0);
            default -> { }
        }
        b.send(new Packets.Trade(m.id, 3));
        s.tick();
        assertEquals(0, count().getOrDefault("lanterna", 0), why);
        if (!why.equals("outra dimensao")) assertEquals(why.equals("pobre") ? 0 : 20, count().getOrDefault("moeda", 0), why);
    }

    /** Todo oficio: a mesma oferta por dois jogadores no mesmo tick cobra os dois. */
    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"NPC_MASCATE", "NPC_FERREIRA", "NPC_CURANDEIRA", "NPC_LAVRADOR", "NPC_CONTADOR"})
    void t77_doisCompramAoMesmoTempo(EntityType t) {
        Mob m = npcs.get(NPCS.indexOf(t));
        for (int i = 0; i < Trades.of(t).size(); i++) {
            Trades.Offer f = Trades.of(t).get(i);
            for (int k = 0; k < 2; k++) {
                java.util.Arrays.fill(bots[k].p.inv.slots, null);
                for (ItemStack q : new ItemStack[]{f.a(), f.b()}) if (q != null) bots[k].p.inv.add(q);
            }
            Map<String, Integer> before = count();
            for (int k = 0; k < 2; k++) bots[k].send(new Packets.Trade(m.id, i));
            for (int k = 0; k < 2; k++) bots[k].send(new Packets.Trade(m.id, i));
            settle();
            assertEquals(rule(2, new ItemStack[]{f.a(), f.b()}, f.out()), diff(before, count()), t + " " + i);
        }
    }

    @Test
    void t77_cadaUmComASuaEncomenda() {
        Mob m = npcs.get(3);
        for (Bot b : bots) b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
        settle();
        int e = bots[0].p.errand;
        assertTrue(e >= 0);
        for (Bot b : bots) assertTrue(b.p.errand >= 0, b.name);
        bots[0].p.errandDone = 99;
        if (Errand.ALL.get(e).item() != null) bots[0].p.inv.add(new ItemStack(Errand.ALL.get(e).item(), Errand.ALL.get(e).amount()));
        bots[0].send(new Packets.Favor(m.id, Packets.FAVOR_ENTREGAR));
        settle();
        assertEquals(-1, bots[0].p.errand);
        assertTrue(bots[1].p.errand >= 0, "a dos outros continua");
        assertEquals(1, bots[0].p.favors);
        assertEquals(0, bots[1].p.favors);
    }
}
