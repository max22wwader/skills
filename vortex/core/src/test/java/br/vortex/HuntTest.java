package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.FallingBlock;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.Container;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.rpg.Errand;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.server.Trades;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** O que tem de continuar verdade aconteca o que acontecer: itens nao se multiplicam, copias do mundo nao divergem. */
class HuntTest {
    private record Swap(ItemStack[] in, ItemStack out) {}

    /** Nenhuma volta de receitas e trocas devolve mais do que gastou. */
    @Test
    void t56_economiaSemMoto() {
        List<Swap> all = new ArrayList<>();
        for (Recipe r : Recipes.all()) all.add(new Swap(r.in(), r.out()));
        for (EntityType t : EntityType.values()) for (Trades.Offer o : Trades.of(t)) all.add(new Swap(o.b() == null ? new ItemStack[]{o.a()} : new ItemStack[]{o.a(), o.b()}, o.out()));
        for (Item s : Items.all()) {
            Map<Item, Double> cost = new HashMap<>();
            cost.put(s, 1.0);
            for (int k = 0; k < 12; k++) for (Swap g : all) {
                double t = 0;
                for (ItemStack i : g.in) t += cost.getOrDefault(i.item(), 1e18) * i.count();
                cost.merge(g.out.item(), t / g.out.count(), Math::min);
                assertTrue(cost.get(s) > 1 - 1e-9, "lucro sem fim com " + s.key);
            }
        }
    }

    /** Baus do cenario do teste; os de aldeias em volta chegam quando o chunk fica pronto e nao entram na conta. */
    private static boolean near(Chunk c, int i, int x, int z) { return Math.abs(c.cx * 16 + (i & 15) - x) < 6 && Math.abs(c.cz * 16 + (i >> 4 & 15) - z) < 6; }

    private static Map<String, Integer> total(ServerWorld w, List<Bot> bs, int x, int z) {
        Map<String, Integer> m = new TreeMap<>();
        List<ItemStack> l = new ArrayList<>();
        for (Bot b : bs) {
            l.addAll(Arrays.asList(b.p.inv.slots));
            l.addAll(Arrays.asList(b.p.grid.slots));
            l.add(b.p.cursor);
        }
        for (Entity e : w.entities()) if (!e.removed && e instanceof ItemDrop i) l.add(i.stack);
        for (Chunk c : w.chunks()) for (var k : c.containers.entrySet()) if (near(c, k.getKey(), x, z)) l.addAll(Arrays.asList(k.getValue().slots));
        for (ItemStack i : l) if (i != null) m.merge(i.item().key + "+" + i.plus(), i.count(), Integer::sum);
        return m;
    }

    /** Dois jogadores mexem ao acaso nos mesmos baus, que somem e voltam, e morrem: a soma de cada item nunca muda. */
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4})
    void t56_itensNaoSomemNemSeMultiplicam(long seed, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana").fresh(), b = Bot.join(s, "Beto").fresh();
        List<Bot> bs = List.of(a, b);
        ServerWorld w = a.p.world;
        b.tp(w, a.p.x + 1, a.p.y, a.p.z);
        s.config.difficulty = 0;
        s.config.keepInventory = seed % 2 == 0;
        Random r = new Random(seed);
        int x = a.bx(), y = a.by(), z = a.bz() + 2, deaths = 0, opened = 0;
        for (int i = 0; i < 2; i++) w.set(x + 2 * i, y, z, Blocks.BAU);
        a.clear();
        for (Chunk c : w.chunks()) for (Container k : c.containers.values()) Arrays.fill(k.slots, null);
        String[] keys = {"barra_ferro", "tocha", "espada_ferro", "peitoral_ferro", "moeda", "arco", "flecha"};
        for (Bot q : bs) for (int i = 0; i < 24; i++) {
            Item it = Items.get(keys[r.nextInt(keys.length)]);
            q.p.inv.slots[i] = new ItemStack(it, 1 + r.nextInt(it.maxStack), 0, it.durability > 0 ? r.nextInt(3) : 0);
        }
        a.tick(1);
        Map<String, Integer> base = total(w, bs, x, z);
        for (int t = 0; t < 2500; t++) {
            for (Bot q : bs) {
                switch (r.nextInt(12)) {
                    case 0, 1, 2, 3, 4 -> q.send(new Packets.Click(r.nextInt(3), r.nextInt(45) - 1, r.nextInt(3), r.nextInt(3) == 0));
                    case 5 -> q.send(new Packets.SwapHands());
                    case 6 -> q.send(new Packets.Throw(r.nextBoolean()));
                    case 7, 8 -> {
                        q.p.inv.selected = 8;
                        if (q.p.inv.held() == null || q.p.inv.held().item().block == null) q.use(x + 2 * r.nextInt(2), y, z, 0, 0, -1);
                    }
                    case 9 -> q.send(new Packets.CloseScreen());
                    case 10 -> q.send(new Packets.Select(r.nextInt(11) - 1));
                    default -> q.send(new Packets.RespawnReq());
                }
                if (q.p.alive() && q.p.dist2(x, y, z) > 200) q.tp(w, x + .5, y, z - 1.5);
                q.p.food = q.p.water = 20;
            }
            if (r.nextInt(120) == 0) {
                int k = x + 2 * r.nextInt(2);
                w.set(k, y, z, w.block(k, y, z) == Blocks.BAU ? Blocks.AR : Blocks.BAU);
            }
            if (r.nextInt(300) == 0) {
                Bot q = bs.get(r.nextInt(2));
                q.p.invuln = 0;
                q.p.hurt(DamageType.QUEDA, 1000, null, 0);
                deaths++;
            }
            a.tick(1);
            b.pump();
            for (Bot q : bs) {
                if (q.last(Packets.Open.class) != null) opened++;
                q.got.clear();
            }
            for (Entity e : w.entities()) if (e instanceof ItemDrop i) i.age %= 100;
            assertEquals(base, total(w, bs, x, z), "tick " + t);
        }
        assertTrue(deaths > 1 && opened > 20, "o teste nao exercitou o que devia: " + deaths + " mortes, " + opened + " aberturas");
        s.stop();
    }

    private static void mirror(Bot a, World c) throws Exception {
        for (Packet m : a.got) {
            if (m instanceof Packets.ChunkData k && k.dim() == 0) {
                c.removeChunk(k.cx(), k.cz());
                c.addChunk(ChunkCodec.decode(k.cx(), k.cz(), k.data()));
            }
            if (m instanceof Packets.ChunkDrop k) c.removeChunk(k.cx(), k.cz());
            if (m instanceof Packets.BlockSet k) {
                assertTrue(c.loaded(k.x(), k.z()), "bloco de um chunk que o cliente nao tem");
                c.set(k.x(), k.y(), k.z(), k.state());
            }
        }
        a.got.clear();
    }

    private static boolean around(World c, Bot a) {
        for (int i = 0; i < 9; i++) if (!c.loaded(a.bx() + (i % 3 - 1) * 16, a.bz() + (i / 3 - 1) * 16)) return false;
        return true;
    }

    /** O que o cliente recebeu e o que volta do disco sao iguais ao mundo do servidor, bloco e luz. */
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3})
    void t56_copiasDoMundoIguais(long seed, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot a = Bot.join(s, "Ana");
        a.p.mode = GameMode.CRIATIVO;
        s.config.difficulty = 0;
        ServerWorld w = a.p.world;
        World c = new World(0);
        Random r = new Random(seed);
        List<Block> all = Blocks.all();
        for (int t = 0; t < 1500; t++) {
            if (t % 250 == 100) a.tp(w, a.p.x + r.nextInt(160) - 80, 110, a.p.z + r.nextInt(160) - 80);
            // os chunks nascem em segundo plano: espera os de perto, para nao depender da velocidade da maquina
            for (int i = 0; i < 5000 && !(around(c, a) && c.chunks().size() > 20); i++) {
                Thread.sleep(2);
                a.tick(1);
                mirror(a, c);
            }
            int x = a.bx() + r.nextInt(60) - 30, z = a.bz() + r.nextInt(60) - 30;
            if (w.loaded(x, z)) w.set(x, MathX.clamp(w.ground(x, z) - 3 + r.nextInt(8), 1, 250), z, r.nextInt(3) == 0 ? Blocks.AR : r.nextInt(4) == 0 ? Blocks.AGUA : all.get(r.nextInt(all.size())));
            a.tick(1);
            mirror(a, c);
        }
        assertTrue(c.chunks().size() > 20);
        for (Chunk k : c.chunks()) {
            Chunk q = w.chunk(k.cx, k.cz);
            boolean inner = true;
            for (int i = 0; i < 9; i++) inner &= c.chunk(k.cx + i % 3 - 1, k.cz + i / 3 - 1) != null && w.chunk(k.cx + i % 3 - 1, k.cz + i / 3 - 1) != null;
            for (int i = 0; i < Chunk.H << 8; i++) {
                if (k.at(i) != q.at(i)) fail("bloco diferente no cliente");
                if (inner && k.lightAt(i) != q.lightAt(i)) fail("luz diferente no cliente");
            }
        }
        Map<Long, int[]> was = new HashMap<>();
        for (Chunk k : w.chunks()) was.put(MathX.key(k.cx, k.cz), java.util.stream.IntStream.range(0, Chunk.H << 8).map(k::at).toArray());
        s.stop();
        GameServer again = new GameServer(ServerConfig.load(d), d);
        for (var e : was.entrySet()) {
            Chunk k = again.world(0).require(MathX.keyX(e.getKey()), MathX.keyZ(e.getKey()));
            assertArrayEquals(e.getValue(), java.util.stream.IntStream.range(0, Chunk.H << 8).map(k::at).toArray(), "bloco diferente no disco");
        }
        again.stop();
    }

    @Test
    void t56_melhoriaNaoSePerde(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        // gasta o arco comum mesmo com o melhorado na frente e atras dele
        Item bow = Items.get("arco");
        b.p.inv.slots[3] = new ItemStack(bow, 1, 0, 5);
        b.p.inv.slots[10] = new ItemStack(bow, 1, 7, 0);
        b.p.inv.slots[11] = new ItemStack(bow, 1, 2, 0);
        b.p.inv.slots[20] = new ItemStack(bow, 1, 0, 2);
        assertTrue(b.p.inv.take(bow, 1));
        assertNull(b.p.inv.slots[10], "o mais gasto vai primeiro");
        assertTrue(b.p.inv.take(bow, 1));
        assertNull(b.p.inv.slots[11]);
        assertTrue(b.p.inv.take(bow, 1));
        assertNotNull(b.p.inv.slots[3], "o melhor fica por ultimo");
        assertNull(b.p.inv.slots[20]);
        // e o melhorado passa a melhoria para o que nasce dele
        Recipe r = Recipes.find("arco_vortice");
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), r.station());
        b.p.level = 20;
        for (ItemStack i : r.in()) if (i.item() != bow) b.p.give(i);
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        ItemStack got = Arrays.stream(b.p.inv.slots).filter(i -> i != null && i.item() == r.out().item()).findFirst().orElseThrow();
        assertEquals(5, got.plus());
        assertEquals(0, b.p.inv.count(bow));
        s.stop();
    }

    @Test
    void t56_areiaCaindoNaoSomeAoSalvar(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        b.p.world.set(b.bx() + 5, b.by() + 10, b.bz(), Blocks.AREIA);
        b.until(10, () -> b.near().anyMatch(e -> e instanceof FallingBlock), "areia no ar");
        s.stop();
        GameServer again = new GameServer(ServerConfig.load(d), d);
        Bot c = Bot.join(again, "Ana");
        assertEquals(1, c.near().filter(e -> e instanceof ItemDrop i && i.stack.item().key.equals("areia")).count());
        again.stop();
    }

    @Test
    void t56_aguaVoltaACorrer(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        w.set(x + 6, y, z, Blocks.AGUA);
        // para no meio do caminho
        b.until(60, () -> w.block(x + 4, y, z) == Blocks.AGUA, "agua andou dois blocos");
        assertNotEquals(Blocks.AGUA, w.block(x + 2, y, z));
        s.stop();
        GameServer again = new GameServer(ServerConfig.load(d), d);
        Bot c = Bot.join(again, "Ana");
        c.until(100, () -> c.p.world.block(x + 2, y, z) == Blocks.AGUA, "agua continuou depois de abrir o mundo");
        again.stop();
    }

    @Test
    void t54_limitePorDia(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        Mob m = b.mob(EntityType.NPC_LAVRADOR, 1.5, 0);
        for (int i = 0; i < ServerPlayer.FAVORS_A_DAY; i++) {
            b.tick(1);
            b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
            b.tick(1);
            assertTrue(b.p.errand >= 0, "encomenda " + i);
            Errand e = Errand.ALL.get(b.p.errand);
            if (e.item() != null) b.p.give(new ItemStack(e.item(), e.amount()));
            else b.p.errandDone = e.amount();
            b.send(new Packets.Favor(m.id, Packets.FAVOR_ENTREGAR));
            b.tick(1);
            assertEquals(i + 1, b.p.favorsToday);
        }
        assertEquals(-1, b.last(Packets.Trades.class).errand());
        assertTrue(b.last(Packets.Trades.class).line().contains("amanhã"));
        b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
        b.tick(1);
        assertEquals(-1, b.p.errand);
        s.time += GameServer.DAY;
        b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
        b.tick(1);
        assertTrue(b.p.errand >= 0, "no dia seguinte volta a pedir");
        s.stop();
    }

    /** Com a janela aberta, a troca da experiencia e o dia pode virar: aceita-se a encomenda que estava escrita. */
    @ParameterizedTest(name = "{displayName} {0} nivel {1} dia {2}")
    @org.junit.jupiter.params.provider.CsvSource({"NPC_MASCATE,3,0", "NPC_MASCATE,7,0", "NPC_FERREIRA,1,0", "NPC_FERREIRA,3,0", "NPC_FERREIRA,4,0", "NPC_CURANDEIRA,2,0", "NPC_LAVRADOR,1,0", "NPC_GUARDA,1,0", "NPC_GUARDA,2,0", "NPC_CONTADOR,4,0", "NPC_MASCATE,9,1", "NPC_FERREIRA,9,1", "NPC_CONTADOR,9,1"})
    void t54_aceitaAEncomendaLida(EntityType t, int level, int days, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        Mob m = b.mob(t, 1.5, 0);
        b.tick(1);
        for (int done = 0; done < 8; done++) {
            b.p.level = level;
            b.p.favors = done;
            b.p.inv.slots[b.p.inv.selected] = null;
            b.send(new Packets.Interact(m.id));
            b.tick(1);
            int read = b.last(Packets.Trades.class).errand();
            assertTrue(read >= 0);
            if (days == 0) b.p.level++;
            s.time += days * GameServer.DAY;
            b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
            b.tick(1);
            assertEquals(read, b.p.errand, "apos " + done + " entregas");
            b.send(new Packets.Favor(m.id, Packets.FAVOR_DESISTIR));
            b.tick(1);
            assertEquals(-1, b.p.errand);
        }
        s.stop();
    }

    /** Monstros que moram numa construcao nao contam no limite da noite. */
    @Test
    void t24_minaCheiaNaoEsvaziaANoite(@TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        for (int i = 0; i < 30; i++) b.mob(EntityType.CASCA_OCA, 0, 0).persistent = true;
        for (Entity e : b.p.world.entities()) if (e instanceof Mob m) m.pos(b.p.x + 60, 30, b.p.z);
        s.time = 15000;
        b.p.age = 1000;
        b.until(1200, () -> {
            b.p.hp = b.p.maxHp;
            return b.p.world.entities().stream().anyMatch(e -> e instanceof Mob m && m.type.monster() && !m.persistent);
        }, "nasceu monstro na noite");
        s.stop();
    }
}
