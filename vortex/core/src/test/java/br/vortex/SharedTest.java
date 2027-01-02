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
import java.util.ArrayList;
import java.util.Collection;
import java.util.Deque;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.AfterAll;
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
    private int x, y, z;
    private static int stored, broken, deaths, crossed;

    /** A soma das partidas passou mesmo pelos casos dificeis. */
    @AfterAll
    static void usouTudo() {
        assertTrue(stored > 1000 && broken > 100 && deaths > 50 && crossed > 300, stored + " " + broken + " " + deaths + " " + crossed);
    }

    private static int in(Container c, Item i) { return c.count(i); }

    /** Inclui quem nasceu neste tick e so entra na lista no proximo. */
    private static List<Entity> all(ServerWorld w) {
        try {
            var f = ServerWorld.class.getDeclaredField("incoming");
            f.setAccessible(true);
            List<Entity> l = new ArrayList<>(w.entities());
            for (Object e : (Collection<?>) f.get(w)) l.add((Entity) e);
            return l;
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
    }

    private int total(Item i) {
        ServerWorld w = s.world(0), far = s.world(1);
        int n = w.block(x, y, z) == Blocks.BAU ? in(w.container(x, y, z), i) : 0;
        for (Entity e : all(w)) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == i) n += d.stack.count();
        for (Entity e : all(far)) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == i) n += d.stack.count();
        for (Bot b : bots) {
            ServerPlayer p = b.p;
            n += in(p.inv, i) + in(p.pack, i) + in(p.grid, i) + (p.cursor != null && p.cursor.item() == i ? p.cursor.count() : 0);
        }
        return n;
    }

    /** Onde esta cada unidade, para explicar uma falha. */
    private String where(Item i) {
        StringBuilder o = new StringBuilder();
        if (s.world(0).block(x, y, z) == Blocks.BAU) o.append("bau ").append(in(s.world(0).container(x, y, z), i));
        for (int k = 0; k < 2; k++) for (Entity e : all(s.world(k))) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == i)
            o.append(" | chao").append(k).append(" #").append(e.id).append(" ").append(d.stack.count()).append(" em ").append((int) e.x).append(",").append((int) e.y).append(",").append((int) e.z).append(" idade ").append(e.age);
        for (Bot b : bots) o.append(" | ").append(b.name).append(" d").append(b.p.world.dim).append(" ").append(in(b.p.inv, i)).append("+").append(in(b.p.pack, i)).append("+").append(in(b.p.grid, i)).append("+").append(b.p.cursor != null && b.p.cursor.item() == i ? b.p.cursor.count() : 0);
        return o.toString();
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24})
    void t73_nadaSomeEntreQuatro(long seed, @TempDir Path d) throws Exception {
        s = Bot.server(d);
        // sem monstros: o que eles deixam cair estragaria a conta
        s.config.difficulty = 0;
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
        // alguem fica de olho em cada lado, para as regioes nao sairem da memoria e os itens poderem ser contados
        for (int k = 0; k < 2; k++) {
            Bot o = Bot.join(s, "Olho" + k);
            o.p.mode = br.vortex.server.GameMode.ESPECTADOR;
            o.tp(s.world(k), k == 0 ? x : x / 4, 120, k == 0 ? z : z / 4);
        }
        Random r = new Random(seed);
        for (int t = 0; t < 3000; t++) {
            String[] before = new String[KEYS.length];
            for (int k = 0; k < KEYS.length; k++) before[k] = where(Items.get(KEYS[k]));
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
            for (int k = 0; k < KEYS.length; k++) assertEquals(want[k], total(Items.get(KEYS[k])), KEYS[k] + " no passo " + t + ": " + log + "\nantes  " + before[k] + "\ndepois " + where(Items.get(KEYS[k])));
        }
        s.stop();
    }

    private void home(Bot b, int i) {
        b.p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
        if (b.p.world.dim == 1) b.tp(s.world(0), x, y, z);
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
        // no Braseiro, cair na lava queima os itens, como deve ser: aqui ninguem morre la
        if (p.world.dim == 1) p.hp = p.maxHp = 1e6f;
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
                if (p.world.dim == 1 || r.nextInt(12) > 0) return "nada";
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
            case 13 -> {
                if (r.nextInt(4) > 0) return "nada";
                // com tela aberta, cursor cheio ou grade armada
                p.invuln = 0;
                p.op = true;
                b.send(new Packets.Say("/dimensao"));
                b.tick(2);
                p.op = false;
                crossed++;
                if (p.world.dim == 0) home(b, i);
                return "atravessa para " + p.world.dim;
            }
            case 11 -> {
                b.send(new Packets.Arrange(r.nextInt(3) == 0 ? -1 : r.nextInt(br.vortex.item.Recipes.all().size() + 2), 1 + r.nextInt(3)));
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
