package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.Entity;
import br.vortex.entity.ItemDrop;
import br.vortex.item.Container;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Random;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Quatro pessoas no mesmo bau, mexendo em tudo ao acaso: nada some e nada se multiplica. */
class SharedTest {
    private static final String[] NAMES = {"Ana", "Beto", "Caio", "Dora"}, KEYS = {"moeda", "pena", "berrante", "embornal", "escama"};
    private static final int[] EACH = {30, 17, 3, 1, 64};

    private final Bot[] bots = new Bot[4];
    private final Deque<String> log = new ArrayDeque<>();
    private GameServer s;
    private int x, y, z, stored, broken, deaths;

    private static int in(Container c, Item i) { return c.count(i); }

    private int total(Item i) {
        ServerWorld w = s.world(0);
        int n = w.block(x, y, z) == Blocks.BAU ? in(w.container(x, y, z), i) : 0;
        for (Entity e : w.entities()) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == i) n += d.stack.count();
        for (Bot b : bots) {
            ServerPlayer p = b.p;
            n += in(p.inv, i) + in(p.pack, i) + in(p.grid, i) + (p.cursor != null && p.cursor.item() == i ? p.cursor.count() : 0);
        }
        return n;
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t73_nadaSomeEntreQuatro(long seed, @TempDir Path d) throws Exception {
        s = Bot.server(d);
        for (int i = 0; i < 4; i++) bots[i] = Bot.join(s, NAMES[i]);
        bots[0].fresh();
        x = bots[0].bx() + 2;
        y = bots[0].by();
        z = bots[0].bz();
        ServerWorld w = s.world(0);
        // cercado, para nada cair longe
        for (int a = -5; a <= 5; a++) for (int h = 0; h < 5; h++) for (int[] q : new int[][]{{a, -5}, {a, 5}, {-5, a}, {5, a}}) w.set(x + q[0], y + h, z + q[1], Blocks.VIDRO);
        w.set(x, y, z, Blocks.BAU);
        for (int i = 0; i < 4; i++) {
            home(bots[i], i);
            java.util.Arrays.fill(bots[i].p.inv.slots, null);
        }
        bots[0].tick(2);
        bots[0].clear();
        bots[0].tick(1);
        int[] want = new int[KEYS.length];
        for (int i = 0; i < 4; i++) for (int k = 0; k < KEYS.length; k++) {
            assertNull(bots[i].p.inv.add(ItemStack.of(KEYS[k], EACH[k])));
            want[k] += EACH[k];
        }
        Random r = new Random(seed);
        for (int t = 0; t < 3000; t++) {
            int i = r.nextInt(4);
            String did = act(i, r);
            log.addLast(NAMES[i] + " " + did);
            if (log.size() > 12) log.removeFirst();
            for (Bot b : bots) b.pump();
            bots[0].tick(1);
            for (Bot b : bots) if (b.got.size() > 300) b.got.clear();
            if (w.block(x, y, z) == Blocks.BAU) for (ItemStack q : w.container(x, y, z).slots) if (q != null) {
                stored++;
                break;
            }
            for (int k = 0; k < KEYS.length; k++) assertEquals(want[k], total(Items.get(KEYS[k])), KEYS[k] + " no passo " + t + ": " + log);
        }
        assertTrue(stored > 100, "bau usado " + stored);
        assertTrue(broken > 3, "bau quebrado " + broken);
        assertTrue(deaths > 0, "mortes " + deaths);
        s.stop();
    }

    private void home(Bot b, int i) {
        b.p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
        b.p.pos(x + (i < 2 ? -1.5 : 2.5), y, z + (i % 2 == 0 ? -1.5 : 2.5));
        b.p.resetFall();
        b.p.maxHp = b.p.hp = 20;
        b.p.food = b.p.water = 20;
    }

    private String act(int i, Random r) {
        Bot b = bots[i];
        ServerPlayer p = b.p;
        if (!p.alive()) {
            b.send(new Packets.RespawnReq());
            b.tick(2);
            home(b, i);
            return "renasce";
        }
        p.food = p.water = 20;
        switch (r.nextInt(24)) {
            case 0, 1, 2 -> {
                b.use(x, y, z, 0, 1, 0);
                return "abre o bau";
            }
            case 3 -> {
                for (int k = 0; k < 9; k++) if (p.inv.slots[k] != null && p.inv.slots[k].item().key.equals("embornal")) b.send(new Packets.Select(k));
                b.send(new Packets.UseItem());
                return "usa a mao";
            }
            case 4 -> {
                b.send(new Packets.CloseScreen());
                return "fecha";
            }
            case 5 -> {
                b.send(new Packets.Throw(r.nextBoolean()));
                return "larga";
            }
            case 6 -> {
                b.send(new Packets.SwapHands());
                return "troca de mao";
            }
            case 7 -> {
                b.send(new Packets.Select(r.nextInt(9)));
                return "escolhe";
            }
            case 8 -> {
                if (r.nextInt(12) > 0) return "nada";
                p.invuln = 0;
                p.hurt(DamageType.QUEDA, 1000, null, 0);
                deaths++;
                return "morre";
            }
            case 9 -> {
                if (r.nextInt(8) > 0) return "nada";
                b.c.close("saiu");
                s.tick();
                bots[i] = Bot.join(s, NAMES[i]);
                home(bots[i], i);
                return "sai e volta";
            }
            case 10 -> {
                if (r.nextInt(6) > 0) return "nada";
                // o mesmo dono entra por outra janela com a primeira ainda aberta
                bots[i] = Bot.join(s, NAMES[i]);
                home(bots[i], i);
                return "entra de outro lugar";
            }
            case 12 -> {
                if (r.nextInt(8) > 0) return "nada";
                // os outros continuam com a tela aberta
                ServerWorld w = s.world(0);
                if (w.block(x, y, z) == Blocks.BAU) {
                    w.breakNaturally(x, y, z);
                    broken++;
                    return "quebra o bau";
                }
                w.set(x, y, z, Blocks.BAU);
                return "poe o bau";
            }
            case 11 -> {
                b.send(new Packets.Arrange(r.nextInt(3) == 0 ? -1 : r.nextInt(170), 1 + r.nextInt(3)));
                return "arruma a grade";
            }
            default -> {
                int area = r.nextInt(3), slot = area == 0 ? r.nextInt(41) : area == 1 ? r.nextInt(27) : r.nextInt(9), button = r.nextInt(2);
                boolean shift = r.nextInt(3) == 0;
                b.send(new Packets.Click(area, slot, button, shift));
                return "clica " + area + ":" + slot + " " + button + (shift ? " rapido" : "");
            }
        }
    }
}
