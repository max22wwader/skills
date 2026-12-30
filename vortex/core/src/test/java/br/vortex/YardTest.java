package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Loot;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.save.Tag;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerWorld;
import br.vortex.server.Spawner;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Terreiro (galinha e ovelha) e itens no chao. */
class YardTest {
    @TempDir
    Path dir;
    private GameServer s;
    private Bot b;
    private ServerWorld w;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir.resolve("m"));
        b = Bot.join(s, "Zefa");
        b.fresh();
        w = b.p.world;
    }

    @AfterEach
    void close() { s.stop(); }

    private List<ItemDrop> drops() { return w.entities().stream().filter(e -> e instanceof ItemDrop && !e.removed).map(e -> (ItemDrop) e).toList(); }
    private int lying(String k) { return drops().stream().filter(d -> d.stack.item().key.equals(k)).mapToInt(d -> d.stack.count()).sum(); }

    private ItemDrop lay(ItemStack i, double dx, double dy, double dz) {
        ItemDrop d = new ItemDrop(w, i);
        d.pos(b.p.x + dx, b.p.y + dy, b.p.z + dz);
        w.spawn(d);
        return d;
    }

    // ---- bichos

    @Test
    void t60_galinhaBotaOvo() {
        Mob g = b.mob(EntityType.GALINHA, 5, 0);
        assertTrue(g.layIn >= 7200 && g.layIn <= 14400);
        g.layIn = 5;
        b.tick(12);
        assertEquals(1, lying("ovo"));
        assertTrue(g.layIn > 7000);
        Mob pinto = b.mob(EntityType.GALINHA, -5, 0);
        pinto.makeBaby();
        pinto.layIn = 1;
        b.tick(10);
        assertEquals(1, lying("ovo"), "pinto nao bota");
    }

    @Test
    void t60_terreiroTemLimiteDeOvos() {
        lay(ItemStack.of("ovo", 8), 8, 0, 8);
        Mob g = b.mob(EntityType.GALINHA, 6, 0);
        for (int i = 0; i < 5; i++) {
            g.layIn = 1;
            b.tick(3);
        }
        assertEquals(8, lying("ovo"));
    }

    @Test
    void t60_ovoLargadoNaoContaDeNovo() {
        int e = br.vortex.rpg.Stat.OVOS.ordinal();
        ItemDrop d = lay(ItemStack.of("ovo", 1), 0, 0, 0);
        d.fresh = 1;
        b.until(30, () -> b.has("ovo") == 1, "pegar");
        assertEquals(1, b.p.counts[e]);
        b.p.inv.slots[0] = null;
        lay(ItemStack.of("ovo", 1), 0, 0, 0);
        b.until(30, () -> b.has("ovo") == 1, "pegar");
        assertEquals(1, b.p.counts[e]);
    }

    @Test
    void t60_galinhaDesceDevagarSemDano() {
        Mob g = b.mob(EntityType.GALINHA, 4, 0), v = b.mob(EntityType.PORCO, -4, 0);
        g.pos(g.x, g.y + 9, g.z);
        v.pos(v.x, v.y + 9, v.z);
        b.tick(20);
        assertTrue(g.y > v.y + 4, "caiu como pedra");
        b.tick(160);
        assertEquals(b.by(), g.y, .1);
        assertEquals(g.maxHp, g.hp);
        assertTrue(v.hp < v.maxHp);
    }

    @Test
    void t60_tosquiaLaVoltaPastando() {
        for (int dx = -12; dx <= 12; dx++) for (int dz = -12; dz <= 12; dz++) w.set(b.bx() + dx, b.by() - 1, b.bz() + dz, Blocks.GRAMA);
        Mob o = b.mob(EntityType.OVELHA, 3, 0);
        b.hold("foice_pedra", 1);
        b.tick(2);
        b.send(new Packets.Interact(o.id));
        b.tick(2);
        int wool = lying("la") + b.has("la");
        assertTrue(wool == 2 || wool == 3);
        assertTrue((o.flags() & Entity.F_TOSQUIADA) != 0);
        assertTrue((b.got.stream().filter(k -> k instanceof Packets.State q && q.id() == o.id).map(k -> ((Packets.State) k).flags()).reduce((p, q) -> q).orElse(0) & Entity.F_TOSQUIADA) != 0, "o cliente nao soube");
        b.send(new Packets.Interact(o.id));
        b.tick(2);
        assertEquals(wool, lying("la") + b.has("la"), "tosquiou pelada");
        // salva pelada
        Mob k = new Mob(w, EntityType.OVELHA);
        k.load(o.save());
        assertEquals(o.shorn, k.shorn);
        assertTrue(k.persistent);
        b.until(12000, () -> o.shorn == 0, "la nova");
        assertEquals(0, o.flags() & Entity.F_TOSQUIADA);
    }

    @Test
    void t60_peladaNaoSoltaLaECordeiroNaoTosquia() {
        Mob o = b.mob(EntityType.OVELHA, 5, 0);
        o.shorn = 3;
        o.hurt(DamageType.CORPO, 1000, b.p, 0);
        b.tick(2);
        assertEquals(0, lying("la"));
        Mob c = b.mob(EntityType.OVELHA, -5, 0);
        c.makeBaby();
        assertFalse(c.shear());
        assertFalse(b.mob(EntityType.VACA, 0, 5).shear());
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GALINHA", "OVELHA"})
    void t60_reproduzESalva(EntityType t) {
        Mob a = b.mob(t, 2, 0), c = b.mob(t, 3.2, 0);
        b.tick(1);
        a.feed(b.p, ItemStack.of(t.foods[0], 1));
        c.feed(b.p, ItemStack.of(t.foods[0], 1));
        b.until(500, () -> b.near().anyMatch(e -> e instanceof Mob m && m.type == t && m.baby()), "filhote");
        a.layIn = 77;
        Mob k = new Mob(w, t);
        k.load(a.save());
        assertEquals(a.breedCooldown, k.breedCooldown);
        if (t == EntityType.GALINHA) assertEquals(77, k.layIn);
        Tag bad = a.save().put("ovo", -5).put("tosquiada", 999);
        k.load(bad);
        assertTrue(k.layIn >= 1 && k.shorn <= 4);
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GALINHA", "OVELHA"})
    void t60_loboCaca(EntityType t) {
        assertTrue(EntityType.LOBO_GUARA.preyOf(t) || t.preyOf(EntityType.LOBO_GUARA));
        Set<Biome> where = new HashSet<>();
        for (Biome k : Biome.values()) if (Spawner.animals(k) != null && java.util.Arrays.asList(Spawner.animals(k)).contains(t)) where.add(k);
        assertTrue(where.contains(Biome.COXILHAS) && where.size() >= 2, where.toString());
    }

    @Test
    void t60_queimadaSaiAssada() {
        for (EntityType t : List.of(EntityType.GALINHA, EntityType.OVELHA)) {
            Mob m = b.mob(t, 5, 0);
            m.effect(br.vortex.combat.Effect.FOGO, 200, 0);
            m.hurt(DamageType.CORPO, 1000, b.p, 0);
            b.tick(2);
        }
        assertEquals(1, lying("galinha_assada"));
        assertTrue(lying("ovelha_assada") >= 1);
        assertEquals(0, lying("carne_galinha") + lying("carne_ovelha"));
    }

    /** Cada bicho rende algo, e nenhum par de especies rende exatamente a mesma coisa. */
    @Test
    void t60_saquePorEspecie() {
        var all = Loot.load(null);
        Set<String> seen = new HashSet<>();
        for (EntityType t : EntityType.values()) {
            if (t.cat != EntityType.Cat.ANIMAL) continue;
            var l = all.get(t.key);
            assertNotNull(l, t.key);
            assertTrue(l.size() >= 1 && l.size() <= 4);
            StringBuilder k = new StringBuilder();
            for (var x : l) k.append(x.item().key).append(x.min()).append(x.max()).append(x.chance()).append(' ');
            assertTrue(seen.add(k.toString()), t.key + " repete outro bicho");
        }
    }

    @Test
    void t60_receitasNovasUsamOTerreiro() {
        for (String k : new String[]{"ovo", "la", "carne_galinha", "carne_ovelha", "laranja", "maca", "pera"}) {
            Item i = Items.get(k);
            boolean used = false;
            for (Recipe r : Recipes.all()) for (ItemStack q : r.in()) used |= q.item() == i;
            assertTrue(used, k + " nao serve para nada");
        }
    }

    // ---- itens no chao

    @ParameterizedTest
    @ValueSource(strings = {"laje_madeira", "degrau_madeira", "pedra"})
    void t60_pousaEmCimaSemAfundar(String key) {
        Block k = Blocks.all().stream().filter(q -> q.key.equals(key)).findFirst().orElseGet(() -> Blocks.all().stream().filter(q -> q.key.startsWith(key.split("_")[0])).findFirst().orElseThrow());
        for (int dir = 0; dir < 4; dir++) {
            b.clear();
            int x = b.bx() + 5, z = b.bz();
            w.set(x, b.by(), z, Blocks.state(k, key.equals("pedra") ? 0 : key.startsWith("laje") ? dir & 1 : dir));
            for (int i = 0; i < 5; i++) {
                ItemDrop d = lay(ItemStack.of("osso", 1), 4.6 + i * .2, 7, .1 * i - .2);
                for (int j = 0; j < 80; j++) {
                    b.tick(1);
                    assertFalse(d.collides(w), key + " " + dir + ": afundou em y=" + d.y);
                }
                assertTrue(d.onGround && d.y >= b.by() - 1e-6);
                d.removed = true;
            }
        }
    }

    @Test
    void t60_quedaAltaNaoAtravessaOChao() {
        for (int v = 1; v <= 5; v++) {
            ItemDrop d = lay(ItemStack.of("osso", 1), v, 10, 5);
            d.vy = -v * 1.2;
            b.tick(40);
            assertEquals(b.by(), d.y, .01);
            d.removed = true;
        }
    }

    @Test
    void t60_blocoPostoEmCimaEmpurraParaFora() {
        ItemDrop d = lay(ItemStack.of("osso", 1), 5, 0, 0);
        b.tick(20);
        w.set(b.bx() + 5, b.by(), b.bz(), Blocks.PEDRA);
        b.tick(20);
        assertFalse(d.collides(w));
        assertTrue(d.y >= b.by() - .01 && d.y < b.by() + 1.3);
        // chao que some: o item parado volta a cair
        w.set(b.bx() + 5, b.by(), b.bz(), Blocks.AR);
        w.set((int) Math.floor(d.x), b.by() - 1, (int) Math.floor(d.z), Blocks.AR);
        double y = d.y;
        b.tick(20);
        assertTrue(d.y < y - .5 || d.y <= b.by() + .01);
    }

    @Test
    void t60_limitePorRegiaoJuntaAntesDeDescartar() {
        // 320 ossos soltos cabem em 5 pilhas: nada se perde
        for (int i = 0; i < 320; i++) lay(ItemStack.of("osso", 1), 3 + i % 8 * .1, 0, 3 + i / 40 * .1);
        b.tick(12);
        assertEquals(320, lying("osso"));
        assertTrue(drops().size() <= ServerWorld.MAX_NEAR, "ficaram " + drops().size());
    }

    @Test
    void t60_descartaVelhoEComumNuncaORaro() {
        List<Item> common = Items.all().stream().filter(i -> i.block != null && i.durability == 0 && i.maxStack > 1).limit(100).toList();
        ItemDrop rare = lay(ItemStack.of("turmalina", 1), 4, 0, 4);
        ItemDrop up = lay(new ItemStack(Items.get("espada_ferro"), 1, 5, 2), 4, 0, 4.2);
        ItemDrop mine = lay(ItemStack.of("osso", 1), 4.2, 0, 4);
        mine.kept = true;
        for (ItemDrop d : List.of(rare, up, mine)) d.age = 5000;
        int k = 0;
        ItemDrop oldest = null, newest = null;
        for (int n = 0; n < 2; n++) for (Item i : common) {
            // pilhas cheias nao se juntam
            ItemDrop d = lay(new ItemStack(i, i.maxStack), 3 + k % 10 * .1, 0, 3 + k / 20 * .1);
            d.age = 4000 - k * 10;
            if (k == 0) oldest = d;
            newest = d;
            k++;
        }
        b.tick(12);
        assertEquals(ServerWorld.MAX_NEAR, drops().size());
        assertTrue(oldest.removed);
        assertFalse(newest.removed);
        for (ItemDrop d : List.of(rare, up, mine)) assertFalse(d.removed, d.stack.item().key);
    }

    @Test
    void t60_mochilaDeQuemMorreuFicaMarcada() {
        b.p.give(ItemStack.of("terra", 40));
        b.p.inv.slots[5] = ItemStack.of("osso", 3);
        b.p.hurt(DamageType.CORPO, 10000, null, 0);
        b.tick(2);
        assertFalse(b.p.alive());
        assertTrue(drops().size() >= 2);
        for (ItemDrop d : drops()) assertTrue(d.kept && d.precious());
    }

    @Test
    void t60_salvaPosicaoIdadeEPilha() throws Exception {
        ItemDrop d = lay(new ItemStack(Items.get("ovo"), 7), 6, 0, 6);
        d.fresh = 3;
        d.kept = true;
        b.tick(30);
        double x = d.x, y = d.y, z = d.z;
        int age = d.age;
        s.stop();
        s = new GameServer(ServerConfig.load(dir.resolve("m")), dir.resolve("m"));
        b = Bot.join(s, "Zefa");
        w = b.p.world;
        w.requireAround((int) x, (int) z, 1);
        b.tick(3);
        ItemDrop r = drops().stream().filter(q -> q.stack.item().key.equals("ovo")).findFirst().orElseThrow();
        assertEquals(7, r.stack.count());
        assertEquals(x, r.x, .01);
        assertEquals(y, r.y, .01);
        assertEquals(z, r.z, .01);
        assertTrue(r.age >= age && r.age < age + 20, age + " virou " + r.age);
        assertTrue(r.kept);
        assertEquals(3, r.fresh);
    }

    @Test
    void t60_clienteRecebeAPilha() {
        b.got.clear();
        ItemDrop d = lay(ItemStack.of("osso", 17), 5, 0, 5);
        b.tick(5);
        assertTrue(b.got.stream().anyMatch(k -> k instanceof Packets.State q && q.id() == d.id && q.held() == 17));
    }

    @Test
    void t60_desempenhoComMuitosItens() {
        List<Item> all = Items.all().stream().filter(i -> i.maxStack > 1).toList();
        java.util.Random r = new java.util.Random(4);
        for (int i = 0; i < 3000; i++) {
            Item k = all.get(r.nextInt(all.size()));
            ItemDrop d = lay(new ItemStack(k, 1 + r.nextInt(k.maxStack)), r.nextDouble() * 22 - 11, 1 + r.nextDouble() * 6, r.nextDouble() * 22 - 11);
            d.pickDelay = 100000;
        }
        b.tick(12);
        int left = drops().size();
        long t0 = System.nanoTime();
        b.tick(100);
        double ms = (System.nanoTime() - t0) / 1e8;
        System.out.println("itens: " + left + " vivos, " + ms + " ms por tick");
        assertTrue(ms < 25, ms + " ms por tick");
        assertTrue(left < 1500, "sobraram " + left);
    }
}
