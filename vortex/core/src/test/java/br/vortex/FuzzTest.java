package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.lang.reflect.RecordComponent;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Mensagens que nenhum cliente honesto manda: o mundo segue de pe, e quem joga ao lado nem percebe. */
class FuzzTest {
    private static final int[] INTS = {0, 1, 2, 3, 5, 8, 9, 26, 27, 40, 41, 63, 64, 255, 256, 9999, -1, -2, -64, Integer.MAX_VALUE, Integer.MIN_VALUE, Integer.MAX_VALUE - 1, 30_000_000, -30_000_000};
    private static final double[] REALS = {0, .5, 1, -1, 90, 1e6, -1e6, 1e18, -1e300, Double.MAX_VALUE, Double.MIN_VALUE, Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY};
    private static final String[] TEXTS = {"", " ", "/", "/ ", "//", "/dar", "/dar x x x", "/modo 99", "/tp", "/tempo -1", "\u0000", "%s%n", "a".repeat(5000), "\ud800"};
    private static final List<Class<?>> KINDS = List.of(Packets.Move.class, Packets.Row.class, Packets.TpAck.class, Packets.BreakStart.class, Packets.BreakEnd.class, Packets.UseBlock.class,
            Packets.UseItem.class, Packets.Release.class, Packets.Interact.class, Packets.Attack.class, Packets.Swing.class, Packets.Select.class, Packets.Click.class, Packets.Throw.class,
            Packets.SwapHands.class, Packets.CloseScreen.class, Packets.Craft.class, Packets.Arrange.class, Packets.Upgrade.class, Packets.SkillUp.class, Packets.Travel.class, Packets.Trade.class,
            Packets.Favor.class, Packets.CreativeTake.class, Packets.Say.class, Packets.RespawnReq.class, Packets.Pong.class, Packets.View.class, Packets.Dress.class, Packets.Show.class);

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12})
    void t74_valoresAbsurdosNaoDerrubam(long seed, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot good = Bot.join(s, "Ana").arena(), bad = Bot.join(s, "Beto");
        bad.p.mode = seed % 3 == 0 ? GameMode.CRIATIVO : GameMode.SOBREVIVENCIA;
        bad.p.op = seed % 4 == 0;
        Random r = new Random(seed);
        int kicked = 0;
        for (int i = 0; i < 6000; i++) {
            if (i % 50 == 0) {
                bad.p.pos(good.p.x + 2, good.p.y, good.p.z);
                bad.p.hp = bad.p.maxHp;
                bad.p.inv.slots[r.nextInt(9)] = ItemStack.of(Items.all().get(1 + r.nextInt(Items.all().size() - 1)).key, 1);
                good.p.world.set(good.bx() + 3, good.by(), good.bz(), List.of(Blocks.BAU, Blocks.MARCO, Blocks.byKey("bancada"), Blocks.AR).get(r.nextInt(4)));
            }
            Packet p = any(r, good, bad);
            bad.send(p);
            try {
                if (i % 5 == 0) s.tick();
            } catch (RuntimeException | Error e) {
                throw new AssertionError("passo " + i + " perto de " + p, e);
            }
            bad.pump();
            good.pump();
            if (bad.got.size() > 400) bad.got.clear();
            if (good.got.size() > 400) good.got.clear();
            assertTrue(Double.isFinite(bad.p.x) && Double.isFinite(bad.p.y) && Double.isFinite(bad.p.z) && Float.isFinite(bad.p.yaw) && Float.isFinite(bad.p.pitch), "posicao apos " + p);
            assertTrue(Double.isFinite(bad.p.vx + bad.p.vy + bad.p.vz) && Float.isFinite(bad.p.hp), "estado apos " + p);
            if (!bad.c.open()) {
                // numero infinito na posicao e o unico motivo para expulsar
                assertEquals("Movimento inválido.", bad.c.reason(), "caiu com " + p);
                kicked++;
                s.tick();
                bad = Bot.join(s, "Beto");
                bad.p.mode = seed % 3 == 0 ? GameMode.CRIATIVO : GameMode.SOBREVIVENCIA;
                bad.p.op = seed % 4 == 0;
            }
        }
        assertTrue(kicked > 0);
        assertTrue(good.c.open());
        for (Entity e : good.p.world.entities()) assertTrue(Double.isFinite(e.x + e.y + e.z + e.vx + e.vy + e.vz), e.type + " fora do mundo");
        s.stop();
    }

    private static Entity broken(Bot b) {
        Entity e = new Entity(b.p.world, EntityType.ITEM) {
            @Override
            public void tick() { throw new IllegalStateException("defeito de teste"); }
        };
        e.pos(b.p.x + 3, b.p.y, b.p.z);
        return e;
    }

    @Test
    void t74_erroDeUmaCriaturaNaoParaOMundo(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").arena();
        s.strict = false;
        Entity e = broken(a);
        a.p.world.spawn(e);
        a.tick(5);
        assertTrue(e.removed);
        assertTrue(a.c.open());
        s.strict = true;
        a.p.world.spawn(broken(a));
        assertThrows(IllegalStateException.class, s::tick, "nos testes o erro aparece");
        // sem fechar, o disco ainda grava quando a pasta do teste e apagada, e o Windows nao deixa
        s.strict = false;
        s.stop();
    }

    @Test
    void t74_erroDeUmJogadorSoTiraEle(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").arena(), b = Bot.join(s, "Beto");
        s.strict = false;
        b.p.inv.add(ItemStack.of("turmalina", 7));
        b.send(new Packets.Say(null));
        s.tick();
        s.tick();
        assertFalse(b.c.open());
        assertNull(s.player("Beto"));
        assertTrue(a.c.open());
        Bot again = Bot.join(s, "Beto");
        assertEquals(7, again.has("turmalina"), "nada se perde");
        s.stop();
    }

    /** Posicao estragada no arquivo: a criatura some, o mundo abre. */
    @ParameterizedTest
    @ValueSource(strings = {"x", "y", "z", "yaw", "hp", "max", "hx", "hz"})
    void t74_registroEstragadoNaoContamina(String key, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").arena();
        br.vortex.entity.Mob m = a.mob(br.vortex.entity.EntityType.CAPIVARA, 2, 2);
        m.persistent = true;
        br.vortex.save.Tag t = m.save();
        m.removed = true;
        a.tick(1);
        assertTrue(t.d(key, -1) != -1 || key.startsWith("h"), "grava " + key);
        t.put(key, Double.NaN);
        var wake = br.vortex.server.ServerWorld.class.getDeclaredMethod("wake", br.vortex.save.Tag.class);
        wake.setAccessible(true);
        wake.invoke(a.p.world, t);
        a.tick(3);
        for (Entity e : a.p.world.entities()) assertTrue(Double.isFinite(e.x + e.y + e.z + e.vx + e.vy + e.vz));
        for (Entity e : a.p.world.entities()) if (e instanceof br.vortex.entity.Living l) assertTrue(l.hp > 0 && l.hp <= l.maxHp && Float.isFinite(l.yaw), l.type + " " + l.hp);
        s.stop();
    }

    /** Ficha do jogador com um numero invalido: ele entra, com os itens. */
    @ParameterizedTest
    @ValueSource(strings = {"x", "y", "z", "yaw", "pitch", "hp", "food", "water"})
    void t74_fichaEstragadaAindaEntra(String key, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").arena();
        a.p.inv.add(ItemStack.of("turmalina", 5));
        br.vortex.save.Tag t = a.p.save();
        assertTrue(t.has(key), key);
        a.p.load(t.put(key, Double.NaN));
        assertTrue(Double.isFinite(a.p.x + a.p.y + a.p.z + a.p.yaw + a.p.pitch) && a.p.hp > 0 && a.p.food >= 0 && a.p.water >= 0);
        assertEquals(5, a.has("turmalina"));
        a.tick(5);
        assertTrue(a.c.open());
        s.stop();
    }

    private static Packet any(Random r, Bot good, Bot bad) throws Exception {
        Class<?> k = KINDS.get(r.nextInt(KINDS.size()));
        RecordComponent[] rc = k.getRecordComponents();
        Object[] v = new Object[rc.length];
        boolean near = r.nextBoolean();
        for (int i = 0; i < v.length; i++) {
            Class<?> t = rc[i].getType();
            String n = rc[i].getName();
            if (t == int.class) {
                int q = r.nextInt(3) == 0 ? r.nextInt(200) - 20 : INTS[r.nextInt(INTS.length)];
                if (near && n.equals("x")) q = good.bx() + r.nextInt(6);
                if (near && n.equals("y")) q = good.by() + r.nextInt(3) - 1;
                if (near && n.equals("z")) q = good.bz() + r.nextInt(3) - 1;
                if (near && n.matches("n[xyz]")) q = r.nextInt(3) - 1;
                if (near && n.equals("id") && !good.p.world.entities().isEmpty()) q = good.p.world.entities().get(r.nextInt(good.p.world.entities().size())).id;
                v[i] = q;
            } else if (t == double.class) v[i] = near ? (n.equals("x") ? bad.p.x : n.equals("y") ? bad.p.y : bad.p.z) + r.nextGaussian() * .2 : REALS[r.nextInt(REALS.length)];
            else if (t == float.class) v[i] = (float) REALS[r.nextInt(REALS.length)];
            else if (t == long.class) v[i] = r.nextBoolean() ? r.nextLong() : Long.MIN_VALUE;
            else if (t == boolean.class) v[i] = r.nextBoolean();
            else if (t == String.class) v[i] = TEXTS[r.nextInt(TEXTS.length)];
            else throw new AssertionError(k + "." + n);
        }
        return (Packet) k.getDeclaredConstructor(Arrays.stream(rc).map(RecordComponent::getType).toArray(Class[]::new)).newInstance(v);
    }
}
