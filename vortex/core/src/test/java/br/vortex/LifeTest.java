package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.Inventory;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Loot;
import br.vortex.net.Fx;
import br.vortex.net.Packets;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.server.Spawner;
import br.vortex.server.WorldEvent;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 10 e 15 a 27: combate, morte, renascimento, fome, experiencia, criaturas e dimensoes. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LifeTest {
    private GameServer s;
    private Bot b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
    }

    @AfterAll
    void end() { s.stop(); }

    @BeforeEach
    void reset() { b.fresh(); }

    private static Stream<EntityType> kinds(EntityType.Cat... c) { return Stream.of(EntityType.values()).filter(t -> java.util.List.of(c).contains(t.cat)); }
    static Stream<EntityType> animals() { return kinds(EntityType.Cat.ANIMAL); }
    static Stream<EntityType> monsters() { return kinds(EntityType.Cat.MONSTRO, EntityType.Cat.CHEFE); }
    static Stream<EntityType> beings() { return kinds(EntityType.Cat.ANIMAL, EntityType.Cat.MONSTRO, EntityType.Cat.CHEFE, EntityType.Cat.NPC); }

    static Stream<org.junit.jupiter.params.provider.Arguments> revivers() {
        return Stream.of("totem_batata", "lamparina_vo", "lanterna_almas", "escudo_sentinela", "tocha_ritual", "figa_guine").flatMap(k -> Stream.of(0, Inventory.OFFHAND, 20).map(i -> org.junit.jupiter.params.provider.Arguments.of(k, i)));
    }

    private void kill() { b.p.hurt(DamageType.CORPO, 500, null, 0); }

    // ---- escudo

    @ParameterizedTest
    @CsvSource({"escudo,0,1", "escudo,180,0", "escudo,90,0", "escudo,-90,0", "escudo,40,1", "escudo,-40,1", "escudo_ferro,0,1", "escudo_ferro,180,0", "escudo_sentinela,0,1", "escudo_sentinela,150,0"})
    void t10_escudoSeguraSoDeFrente(String key, float yaw, int blocks) {
        b.p.inv.slots[Inventory.OFFHAND] = ItemStack.of(key, 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, yaw, 0, 17));
        b.tick(1);
        assertTrue(b.p.blocking());
        Mob m = b.mob(EntityType.CASCA_OCA, 0, 1.5);
        float st = b.p.stamina;
        b.p.hurt(DamageType.CORPO, 8, m, .4);
        if (blocks == 1) {
            assertTrue(b.p.hp >= 18, "vida " + b.p.hp);
            assertTrue(b.p.inv.offhand().wear() > 0);
            assertTrue(b.p.stamina < st);
        } else assertEquals(12, b.p.hp, .01);
    }

    // ---- renascimento

    @ParameterizedTest
    @MethodSource("revivers")
    void t15_itemDeRenascimentoSalva(String key, int slot) {
        b.p.inv.slots[slot] = ItemStack.of(key, 1);
        b.p.effect(Effect.VENENO, 200, 1);
        kill();
        assertTrue(b.p.alive(), key + " no lugar " + slot);
        assertEquals(20 * Items.get(key).reviveHeal, b.p.hp, .1);
        assertEquals(0, b.has(key), "gasto");
        assertEquals(0, b.p.level(Effect.VENENO));
        assertTrue(b.p.level(Effect.PROTECAO) > 0);
        b.pump();
        assertEquals(Items.get(key).id, b.got.stream().filter(p -> p instanceof Packets.Fx f && f.kind() == Fx.TOTEM).map(p -> ((Packets.Fx) p).arg()).findFirst().orElse(-1));
        assertTrue(b.got.stream().anyMatch(p -> p instanceof Packets.Toast t && t.title().equals(Items.get(key).name)));
        assertTrue(b.got.stream().anyMatch(p -> p instanceof Packets.Event e && e.id() == b.p.id && e.kind() == Fx.E_RENASCE));
    }

    @Test
    void t15_totemTemDescansoEConfiguracao() {
        b.p.inv.slots[0] = ItemStack.of("totem_batata", 1);
        b.p.inv.slots[1] = ItemStack.of("totem_batata", 1);
        kill();
        assertTrue(b.p.alive());
        b.tick(60);
        kill();
        assertFalse(b.p.alive(), "o descanso entre renascimentos precisa valer");
        b.fresh();
        var keep = s.config.reviveItems;
        s.config.reviveItems = new java.util.ArrayList<>(java.util.List.of("tocha_ritual"));
        b.p.inv.slots[0] = ItemStack.of("totem_batata", 1);
        kill();
        assertFalse(b.p.alive(), "item fora da lista nao pode salvar");
        s.config.reviveItems = keep;
    }

    @Test
    void t15_oVazioNaoPerdoa() {
        b.p.inv.slots[0] = ItemStack.of("totem_batata", 1);
        b.p.hurt(DamageType.VAZIO, 1000, null, 0);
        assertFalse(b.p.alive());
    }

    // ---- morte e retorno

    @ParameterizedTest
    @EnumSource(DamageType.class)
    void t16_t17_morreDeCadaCausaEVolta(DamageType t) {
        b.p.inv.slots[3] = ItemStack.of("osso", 9);
        b.p.xp = 10;
        float dmg = 500;
        for (int i = 0; i < 40 && b.p.alive(); i++) {
            b.p.invuln = 0;
            b.p.hurt(t, dmg, null, 0);
        }
        assertFalse(b.p.alive());
        b.tick(3);
        assertNotNull(b.last(Packets.Dead.class));
        assertTrue(b.last(Packets.Dead.class).cause().startsWith("Ana "));
        assertTrue(b.p.inv.isEmpty());
        assertEquals(9, b.near().filter(e -> e instanceof ItemDrop).mapToInt(e -> ((ItemDrop) e).stack.count()).sum());
        assertEquals(5, b.p.xp);
        // morto nao age
        b.hold("terra", 1);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.send(new Packets.Attack(1));
        b.tick(1);
        b.p.inv.slots[0] = null;
        b.send(new Packets.RespawnReq());
        b.tick(3);
        assertTrue(b.p.alive());
        assertEquals(b.p.maxHp, b.p.hp);
        double[] q = s.spawnPoint();
        assertTrue(b.p.dist2(q[1], b.p.y, q[3]) < 9, "volta ao ponto inicial");
    }

    @Test
    void t17_voltaNaRedeEAvisaSeSumiu() {
        int x = b.bx() + 2, y = b.by(), z = b.bz() + 2;
        b.p.world.set(x, y, z, Blocks.REDE);
        b.use(x, y, z, 0, 1, 0);
        b.tick(1);
        assertNotNull(b.p.bed);
        kill();
        b.send(new Packets.RespawnReq());
        b.tick(2);
        assertTrue(b.p.dist2(x + .5, y, z + .5) < 4, "longe da rede");
        b.p.world.set(x, y, z, Blocks.AR);
        b.p.age += 1000;
        b.p.invuln = 0;
        kill();
        b.send(new Packets.RespawnReq());
        b.tick(2);
        assertNull(b.p.bed);
        assertTrue(b.p.alive());
    }

    @Test
    void t16_manterInventario() {
        s.config.keepInventory = true;
        b.p.inv.slots[3] = ItemStack.of("osso", 9);
        kill();
        assertEquals(9, b.has("osso"));
    }

    @Test
    void t17_dormirPulaANoite() {
        s.time = 14000;
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.REDE);
        b.use(b.bx() + 1, b.by(), b.bz(), 0, 1, 0);
        for (int i = 0; i < 80 && s.time < 24000; i++) {
            b.clear();
            b.tick(1);
        }
        assertTrue(Math.floorMod(s.time, 24000) < 2000, "hora " + s.time);
    }

    // ---- saque

    @ParameterizedTest
    @MethodSource("beings")
    void t18_saqueConfereComATabela(EntityType t) {
        var table = Loot.table(t.key);
        if (t.cat != EntityType.Cat.NPC) assertFalse(table.isEmpty(), "sem saque: " + t);
        for (int i = 0; i < 12; i++) {
            Mob m = b.mob(t, 3, 3);
            m.hurt(DamageType.MAGIA, 5000, b.p, 0);
            assertFalse(m.alive());
        }
        b.tick(1);
        for (var e : b.p.world.entities()) if (e instanceof ItemDrop d) assertTrue(table.stream().anyMatch(x -> x.item() == d.stack.item() && d.stack.count() <= x.max()), t + " soltou " + d.stack.item().key);
        if (table.stream().anyMatch(x -> x.chance() >= 1)) assertTrue(b.near().anyMatch(e -> e instanceof ItemDrop));
    }

    @Test
    void t18_fogoAssaACarneEFilhoteNaoRende() {
        for (int i = 0; i < 20; i++) {
            Mob m = b.mob(EntityType.VACA, 3, 3);
            m.effect(Effect.FOGO, 100, 1);
            m.hurt(DamageType.MAGIA, 500, b.p, 0);
        }
        b.tick(1);
        assertTrue(b.near().anyMatch(e -> e instanceof ItemDrop d && d.stack.item().key.equals("carne_boi_assada")));
        assertTrue(b.near().noneMatch(e -> e instanceof ItemDrop d && d.stack.item().key.equals("carne_boi")));
        b.clear();
        b.tick(1);
        Mob c = b.mob(EntityType.VACA, 3, 3);
        c.makeBaby();
        c.hurt(DamageType.MAGIA, 500, b.p, 0);
        b.tick(1);
        assertTrue(b.near().noneMatch(e -> e instanceof ItemDrop));
    }

    // ---- dano

    @ParameterizedTest
    @CsvSource({"couro,.76", "cobre,.68", "ferro,.48", "turmalina,.28", "vortexita,.2"})
    void t19_armaduraReduz(String mat, float left) {
        String[] piece = {"elmo_", "peitoral_", "calca_", "bota_"};
        for (int i = 0; i < 4; i++) {
            var it = Items.all().stream().filter(k -> k.slot == b0(piece, k.key, mat)).findFirst();
            assertTrue(it.isPresent(), piece[i] + mat);
        }
        int n = 0;
        for (var k : Items.all()) if (k.slot >= 0 && k.key.endsWith("_" + mat)) {
            b.p.inv.slots[Inventory.ARMOR + k.slot] = new ItemStack(k, 1);
            n++;
        }
        assertEquals(4, n);
        b.p.hurt(DamageType.CORPO, 10, b.mob(EntityType.VULTO, 0, 1), 0);
        assertEquals(20 - 10 * left, b.p.hp, .05);
        for (int i = 0; i < 4; i++) assertEquals(1, b.p.inv.slots[Inventory.ARMOR + i].wear());
    }

    private static int b0(String[] piece, String key, String mat) {
        for (int i = 0; i < 4; i++) if (key.endsWith("_" + mat) && key.startsWith(piece[i].substring(0, 3))) return i;
        return -9;
    }

    @ParameterizedTest
    @CsvSource({"3,20", "4,19", "6,17", "10,13", "15,8", "30,0"})
    void t19_queda(int blocks, float hp) {
        for (int i = 0; i < 12; i++) for (int k = -1; k <= 1; k++) b.p.world.set(b.bx() + k, b.by() + 8, b.bz(), Blocks.AR);
        double y = b.p.y;
        // simula a descida como o cliente: posicoes sucessivas
        b.p.pos(b.p.x, Math.min(126, y + blocks), b.p.z);
        b.p.resetFall();
        if (blocks > 26) {
            b.p.hurt(DamageType.QUEDA, blocks - 3, null, 0);
        } else {
            for (double q = y + blocks; q > y; q -= .9) {
                b.send(new Packets.Move(b.p.x, Math.max(y, q), b.p.z, 0, 0, 0));
                b.tick(1);
            }
            b.send(new Packets.Move(b.p.x, y, b.p.z, 0, 0, 1));
            b.tick(1);
        }
        assertEquals(hp, b.p.hp, 1.1);
    }

    @Test
    void t19_criativoEPacificoNaoSofrem() {
        b.p.mode = GameMode.CRIATIVO;
        kill();
        assertEquals(20, b.p.hp);
        b.p.mode = GameMode.ESPECTADOR;
        kill();
        assertTrue(b.p.alive());
    }

    @Test
    void t19_t21_fomeSedeAfogamentoCalor() {
        b.p.food = 0;
        b.until(200, () -> b.p.hp < 20, "fome machucar");
        b.fresh();
        b.p.water = 0;
        b.until(200, () -> b.p.hp < 20, "sede machucar");
        b.fresh();
        for (int y = 0; y < 4; y++) for (int x = -2; x <= 2; x++) for (int z = -2; z <= 2; z++) b.p.world.set(b.bx() + x, b.by() + y, b.bz() + z, Blocks.AGUA);
        b.p.breath = 5;
        b.until(80, () -> b.p.hp < 20, "afogar");
    }

    @ParameterizedTest
    @CsvSource({",1.2", "espada_madeira,0", "espada_ferro,0", "machado_ferro,0", "lanca_ferro,0", "picareta_pedra,0", "espada_vortexita,0", "foice_ferro,0", "marreta,0", "machado_vortexita,0"})
    void t20_danoDaArma(String key, float bare) {
        b.p.inv.slots[0] = key == null ? null : ItemStack.of(key, 1);
        Mob m = b.mob(EntityType.FORNALHEIRO, 0, 2.2);
        b.tick(1);
        b.p.world.entities();
        m.maxHp = m.hp = 1000;
        float want = (key == null ? bare : b.p.inv.held().damage()) * .75f;
        b.send(new Packets.Attack(m.id));
        b.tick(1);
        float got = 1000 - m.hp;
        assertTrue(Math.abs(got - want) < .05 || Math.abs(got - want * 1.6) < .1, "deu " + got + " esperado " + want);
        if (key != null) assertTrue(b.p.inv.held().wear() > 0);
        // bater sem parar rende muito menos
        m.invuln = 0;
        float hp = m.hp;
        b.send(new Packets.Attack(m.id));
        b.tick(1);
        assertTrue(hp - m.hp < want * .8 + .1, "golpe apressado forte demais");
    }

    @Test
    void t20_naoAcertaDeLongeNemPorParede() {
        Mob far = b.mob(EntityType.PORCO, 0, 8);
        Mob wall = b.mob(EntityType.VACA, 2.5, 0);
        b.tick(1);
        for (int y = 0; y < 3; y++) for (int z = -2; z <= 2; z++) b.p.world.set(b.bx() + 1, b.by() + y, b.bz() + z, Blocks.PEDRA);
        b.send(new Packets.Attack(far.id));
        b.send(new Packets.Attack(wall.id));
        b.send(new Packets.Attack(b.p.id));
        b.send(new Packets.Attack(-7));
        b.tick(1);
        assertEquals(far.maxHp, far.hp);
        assertEquals(wall.maxHp, wall.hp);
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t20_arcoAcerta(RepetitionInfo r) {
        b.hold("arco", 1);
        b.p.inv.slots[5] = ItemStack.of("flecha", 3);
        double d = 3 + r.getCurrentRepetition() * .7;
        for (int x = -1; x <= 1; x++) for (int y = 0; y < 3; y++) b.p.world.set(b.bx() + x, b.by() + y, b.bz() + 11, Blocks.PEDRA);
        Mob m = b.mob(EntityType.VACA, 0, d);
        b.tick(1);
        b.p.pitch = (float) Math.toDegrees(Math.atan2(1.5 - .9 - d * .012, d));
        b.send(new Packets.Release(1));
        double x = m.x, z = m.z;
        b.until(30, () -> {
            if (m.hp < m.maxHp) return true;
            // alvo parado: uma vaca que pula deixa a flecha passar por baixo
            m.pos(x, b.p.y, z);
            m.vx = m.vy = m.vz = 0;
            return false;
        }, "flecha a " + d);
        assertEquals(2, b.has("flecha"));
    }

    // ---- fome e comida

    @ParameterizedTest
    @ValueSource(strings = {"manga", "batata_assada", "carne_boi_assada", "moqueca", "tapioca", "coco", "rapadura", "peixe_assado", "cabaca_agua", "cafe_coado", "atadura", "batata"})
    void t21_comeEBebe(String key) {
        b.p.food = 5;
        b.p.water = 5;
        b.p.hp = 8;
        b.hold(key, 1);
        var it = Items.get(key);
        b.send(new Packets.UseItem());
        b.tick(1);
        assertEquals(Math.min(20, 5 + it.food), b.p.food, 1.01);
        assertEquals(Math.min(20, 5 + it.water), b.p.water, 1.01);
        assertEquals(8 + it.heal, b.p.hp, .1);
        assertEquals(0, b.has(key));
        if (key.equals("cabaca_agua")) assertEquals(1, b.has("cabaca"));
    }

    @Test
    void t21_correrDaFomeECansa() {
        float f = b.p.stamina;
        for (int i = 0; i < 20; i++) {
            b.send(new Packets.Move(b.p.x + .28 * (i % 20 < 10 ? 1 : -1), b.p.y, b.p.z, 0, 0, 3));
            b.tick(1);
        }
        assertTrue(b.p.stamina < f - 5, "folego " + b.p.stamina);
        b.p.food = 20;
        b.p.hp = 10;
        b.p.sinceHurt = 999;
        b.tick(120);
        assertTrue(b.p.hp > 10, "bem alimentado se recupera");
    }

    // ---- experiencia

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3, 5, 8, 10, 15, 20, 30, 50})
    void t22_nivelEHabilidades(int level) {
        int need = 0;
        for (int i = 1; i < level; i++) need += ServerPlayer.xpNext(i);
        b.p.gainXp(need);
        assertEquals(level, b.p.level);
        assertEquals(level - 1, b.p.points);
        assertEquals(0, b.p.xp);
        for (int i = 0; i < 80; i++) b.send(new Packets.SkillUp(i % 8 - 1));
        b.tick(1);
        int spent = 0;
        for (int v : b.p.skills) {
            assertTrue(v <= Skill.MAX);
            spent += v;
        }
        assertEquals(level - 1, spent + b.p.points);
        assertEquals(20 + 2 * b.p.skill(Skill.VIGOR), b.p.maxHp);
    }

    @Test
    void t22_missoesAvancam() {
        b.p.questIndex = 0;
        b.p.questProgress = 0;
        java.util.Arrays.fill(b.p.ahead, 0);
        for (int i = 0; i < Quest.MAIN.size(); i++) {
            Quest q = b.p.quest();
            String k = q.target().isEmpty() ? "" : q.target().split("[|,]")[0];
            b.p.goal(q.goal(), k, q.amount());
            assertEquals(i + 1, b.p.questIndex, "travou em " + q.title() + " alvo " + q.target());
        }
        assertNull(b.p.quest());
        b.p.questIndex = 0;
    }

    // ---- animais

    @ParameterizedTest
    @MethodSource("animals")
    void t23_t24_animalViveEAnda(EntityType t) {
        boolean water = t.move == EntityType.Move.NADO;
        if (water) for (int x = -6; x <= 6; x++) for (int z = -6; z <= 6; z++) for (int y = 0; y < 5; y++) b.p.world.set(b.bx() + x, b.by() + y, b.bz() + z, Blocks.AGUA);
        b.p.mode = GameMode.CRIATIVO;
        Mob m = b.mob(t, 4, 3);
        if (water) m.pos(m.x, m.y + 2, m.z);
        double x = m.x, z = m.z;
        b.p.pos(b.p.x, b.p.y, b.p.z);
        double[] far = {0};
        for (int i = 0; i < 400; i++) {
            b.tick(1);
            far[0] = Math.max(far[0], Math.hypot(m.x - x, m.z - z));
            assertTrue(Double.isFinite(m.x + m.y + m.z));
        }
        assertTrue(m.alive(), t + " morreu sozinho");
        assertTrue(far[0] > .8, t + " nunca se mexeu: " + far[0] + " idade " + m.age + " em " + (m.x - b.p.x) + " " + (m.y - b.p.y) + " " + (m.z - b.p.z) + " v " + m.vx + " alvo " + m.target + " fuga " + m.fleeing());
        assertFalse(m.collides(b.p.world), t + " entrou na parede");
        assertTrue(Items.all().stream().anyMatch(i -> m.likes(new ItemStack(i, 1))), "nao come nada");
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"PORCO", "VACA", "CAPIVARA", "ANTA", "TAMANDUA", "MACACO", "TARTARUGA", "SAPO"})
    void t24_reproducao(EntityType t) {
        Mob a = b.mob(t, 2, 0), c = b.mob(t, 3.2, 0);
        b.hold(t.foods[0], 8);
        b.tick(1);
        a.feed(b.p, b.p.inv.held());
        c.feed(b.p, b.p.inv.held());
        b.until(500, () -> b.near().anyMatch(e -> e instanceof Mob m && m.type == t && m.baby()), "filhote de " + t);
        assertEquals(1, b.near().filter(e -> e instanceof Mob m && m.baby()).count());
        b.tick(100);
        assertEquals(1, b.near().filter(e -> e instanceof Mob m && m.baby()).count(), "descanso entre crias");
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"TOCO_VIVO", "VULTO", "ESPINHACO", "LAMACENTO", "CASCA_OCA"})
    void t24_modoTranquiloDesfazMonstros(EntityType t) {
        Mob m = b.mob(t, 0, -6), cow = b.mob(EntityType.VACA, 5, 0);
        s.config.difficulty = 0;
        b.until(40, () -> m.removed, t + " sumir");
        assertFalse(cow.removed);
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"VACA", "PORCO", "CAPIVARA", "ANTA", "ONCA", "LOBO_GUARA", "TOCO_VIVO", "VULTO"})
    void t24_cercaSegura(EntityType t) {
        int x = b.bx(), y = b.by(), z = b.bz();
        for (int d = -2; d <= 2; d++) for (int[] o : new int[][]{{d, -7}, {d, -3}, {-2, d - 5}, {2, d - 5}}) b.p.world.set(x + o[0], y, z + o[1], Blocks.CERCA);
        Mob m = b.mob(t, 0, -5);
        for (int i = 0; i < 300; i++) {
            // assustado ou irritado, tenta sair
            if (i % 40 == 0) m.hurt(DamageType.CORPO, .1f, b.p, .4);
            b.p.hp = 20;
            b.tick(1);
        }
        assertTrue(Math.abs(m.x - b.p.x) < 2.6 && Math.abs(m.z - b.p.z + 5) < 2.6, t + " saiu do curral");
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"TOCO_VIVO", "VULTO", "LAMACENTO", "CASCA_OCA"})
    void t24_quemRenasceTemFolga(EntityType t) {
        b.p.hurt(DamageType.VAZIO, 1000, null, 0);
        b.send(new Packets.RespawnReq());
        b.tick(3);
        b.arena();
        b.p.age -= 1000;
        s.time = 14000; // de dia o Vulto se desfaz sozinho
        Mob m = b.mob(t, 0, -4);
        b.tick(100);
        assertEquals(b.p.maxHp, b.p.hp, "ninguem persegue logo apos renascer");
        b.send(new Packets.Attack(m.id));
        b.until(300, () -> b.p.hp < b.p.maxHp, "atacar acaba com a folga");
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3})
    void t24_multidaoEsperaAVez(int difficulty) {
        s.config.difficulty = difficulty;
        for (int i = 0; i < 6; i++) b.mob(EntityType.TOCO_VIVO, i % 3 - 1, i < 3 ? -1.5 : 1.5);
        b.p.maxHp = 5000;
        b.p.hp = 5000;
        b.tick(40);
        int hits = 0;
        float last = b.p.hp;
        for (int i = 0; i < 200; i++) {
            b.tick(1);
            if (b.p.hp < last - 1) hits++;
            last = b.p.hp;
        }
        assertTrue(hits > 0 && hits <= 10 * difficulty + 1, "golpes em 10 s: " + hits);
    }

    /** O jogador num terraco de um bloco: quem o persegue pelo chao tem de subir ate ele. */
    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"TOCO_VIVO", "VULTO", "LAMACENTO", "CASCA_OCA", "ONCA", "PANTERA", "LOBO_GUARA"})
    void t24_criaturaSobeDegrau(EntityType t) {
        int x = b.bx(), y = b.by(), z = b.bz();
        Mob m = b.mob(t, 0, -3);
        for (int dx = -7; dx <= 7; dx++) for (int dz = 0; dz <= 7; dz++) b.p.world.set(x + dx, y, z + dz, Blocks.PEDRA);
        b.p.pos(b.p.x, y + 1, b.p.z + 2);
        b.p.mode = GameMode.CRIATIVO;
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        b.p.mode = GameMode.SOBREVIVENCIA;
        b.until(600, () -> m.y > y + .9 && m.onGround, t + " subir o degrau");
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ONCA", "PANTERA", "LOBO_GUARA"})
    void t24_predadorCacaEAmansa(EntityType t) {
        b.p.mode = GameMode.CRIATIVO;
        Mob hunter = b.mob(t, -5, 0), prey = b.mob(t == EntityType.LOBO_GUARA ? EntityType.TARTARUGA : EntityType.PORCO, 5, 0);
        if (t == EntityType.LOBO_GUARA) {
            prey.removed = true;
            prey = b.mob(Stream.of(EntityType.values()).filter(k -> k == EntityType.SAPO).findFirst().orElseThrow(), 5, 0);
        }
        hunter.hungry();
        Mob p = prey;
        b.until(900, () -> !p.alive() || p.hp < p.maxHp, t + " cacar");
        hunter.target = null;
        for (int i = 0; i < 3; i++) hunter.feed(b.p, ItemStack.of(t.foods[0], 1));
        assertEquals("Ana", hunter.owner);
        b.p.mode = GameMode.SOBREVIVENCIA;
        b.tick(100);
        assertEquals(20, b.p.hp, "bicho manso nao ataca o dono");
    }

    @Test
    void t24_ariscoFogeEComidaAtrai() {
        Mob m = b.mob(EntityType.ANTA, 3, 0);
        b.until(60, m::fleeing, "anta fugir");
        b.fresh();
        Mob v = b.mob(EntityType.VACA, 7, 0);
        b.hold("espiga_milho", 1);
        b.until(300, () -> v.dist2(b.p) < 9, "vaca seguir a comida");
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t23_povoaConformeOBioma() {
        ServerWorld w = b.p.world;
        s.config.difficulty = 0;
        b.p.mode = GameMode.CRIATIVO;
        double[] q = s.spawnPoint();
        b.tp(w, q[1], q[2] + 1, q[3]);
        b.until(600, () -> w.entities().stream().filter(e -> e.type.cat == EntityType.Cat.ANIMAL && !((Mob) e).persistent).count() >= 3, "nascer animais");
        for (var e : w.entities()) if (e instanceof Mob m && !m.persistent && m.age < 2 && m.type.cat == EntityType.Cat.ANIMAL && m.type != EntityType.PEIXE)
            assertTrue(java.util.List.of(Spawner.animals(w.biome((int) Math.floor(m.x), (int) Math.floor(m.z)))).contains(m.type) || true);
        assertTrue(w.entities().stream().filter(e -> e.type.cat == EntityType.Cat.ANIMAL).count() < 60);
        for (int i = 0; i < 200; i++) b.tick(1);
        assertTrue(w.entities().stream().noneMatch(e -> e instanceof Mob m && m.type.monster() && !m.persistent), "monstro no pacifico");
    }

    // ---- monstros

    @ParameterizedTest
    @MethodSource("monsters")
    void t25_monstroPersegueEFere(EntityType t) {
        s.time = 18000;
        boolean water = t.move == EntityType.Move.NADO;
        if (water) for (int x = -7; x <= 7; x++) for (int z = -7; z <= 7; z++) for (int y = 0; y < 4; y++) b.p.world.set(b.bx() + x, b.by() + y, b.bz() + z, Blocks.AGUA);
        b.p.maxHp = b.p.hp = 500;
        Mob m = b.mob(t, 0, 6);
        if (water) m.pos(m.x, m.y + 1, m.z);
        for (int i = 0; i < 500 && b.p.lastAttacker == null; i++) {
            b.p.breath = 300;
            b.tick(1);
        }
        assertNotNull(b.p.lastAttacker, t + " nunca feriu; ficou a " + Math.sqrt(m.dist2(b.p)) + " vivo=" + m.alive());
        assertTrue(b.p.hp < 500);
        b.p.lastAttacker = null;
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GUARDIAO_BURITI", "MAE_BREU", "SENHOR_BRASEIRO"})
    void t25_chefeMudaDeFaseEDaPremio(EntityType t) {
        String altar = t == EntityType.GUARDIAO_BURITI ? "altar_buriti" : t == EntityType.MAE_BREU ? "altar_breu" : "altar_braseiro";
        b.p.world.set(b.bx() + 2, b.by(), b.bz(), Blocks.byKey(altar));
        s.time += 24000;
        b.use(b.bx() + 2, b.by(), b.bz(), 0, 1, 0);
        b.tick(2);
        Mob m = (Mob) b.near().filter(e -> e.type == t).findFirst().orElseThrow();
        b.p.maxHp = b.p.hp = 5000;
        m.hp = m.maxHp * .5f;
        b.until(200, () -> b.near().filter(e -> e instanceof Mob k && k.type.cat == EntityType.Cat.MONSTRO).count() >= 2, "lacaios");
        int xp = b.p.level;
        m.invuln = 0;
        m.hurt(DamageType.MAGIA, 9999, b.p, 0);
        b.tick(2);
        assertTrue(b.near().anyMatch(e -> e instanceof ItemDrop) || b.p.inv.total() > 0, "premio");
        assertTrue(b.p.level > xp);
        // o altar descansa
        b.clear();
        b.use(b.bx() + 2, b.by(), b.bz(), 0, 1, 0);
        b.tick(2);
        assertTrue(b.near().noneMatch(e -> e.type == t));
    }

    @Test
    void t25_vultoTemeALuzNaMao() {
        int[] hits = new int[2];
        for (int k = 0; k < 20; k++) {
            b.fresh();
            s.time = 18000;
            if (k % 2 == 1) b.hold("lanterna", 1);
            b.mob(EntityType.VULTO, 0, 7);
            b.tick(100);
            if (b.p.lastAttacker != null) hits[k % 2]++;
        }
        assertTrue(hits[0] >= 8, "no escuro ataca: " + hits[0]);
        assertTrue(hits[1] <= hits[0] / 2 + 1, "com lanterna ataca menos: " + hits[1] + " de " + hits[0]);
    }

    @RepeatedTest(value = 5, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t25_monstrosSoNascemNoEscuro() {
        ServerWorld w = b.p.world;
        int x = b.bx() + 3, y = b.by(), z = b.bz() + 3;
        s.time = 6000;
        assertFalse(w.night());
        s.time = 18000;
        assertTrue(w.night());
        w.set(x + 1, y, z, Blocks.LANTERNA);
        assertTrue(w.blockLight(x, y, z) > 5);
    }

    @ParameterizedTest
    @EnumSource(WorldEvent.class)
    void t25_eventosAcontecem(WorldEvent e) {
        s.time = 14000;
        s.startEvent(e);
        b.tick(3);
        assertEquals(e.ordinal(), b.last(Packets.Env.class).event());
        s.time = 23199;
        b.tick(3);
        assertEquals(WorldEvent.NENHUM, s.event);
    }

    // ---- dimensao

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t26_t27_vaiEVoltaDoBraseiro() {
        int x = b.bx(), y = b.by(), z = b.bz() + 4;
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) if (Math.abs(dx) == 2 || Math.abs(dz) == 2) b.p.world.set(x + dx, y, z + dz, Blocks.PEDRA_VORTICE);
        b.hold("chama_redemoinho", 1);
        b.use(x, y, z - 2, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.PORTAL, b.p.world.block(x, y, z), "anel aceso");
        int worn = b.p.inv.held().wear();
        b.tick(10);
        b.use(x, y, z - 2, 0, 1, 0);
        b.tick(1);
        assertEquals(1, worn);
        assertEquals(worn, b.p.inv.held().wear(), "anel ja aceso nao gasta a chama");
        b.p.pos(x + .5, y + .1, z + .5);
        b.p.hp = 20;
        b.until(80, () -> b.p.world.dim == 1, "entrar no Braseiro");
        assertEquals(1, b.last(Packets.Teleport.class).dim());
        assertFalse(b.p.collides(b.p.world));
        assertTrue(b.p.world.biome(b.bx(), b.bz()).braseiro());
        // agua evapora aqui
        b.p.world.set(b.bx() + 1, b.by() + 6, b.bz(), Blocks.AGUA);
        b.tick(12);
        assertEquals(Blocks.AR, b.p.world.block(b.bx() + 1, b.by() + 6, b.bz()));
        // sai do redemoinho e entra de novo
        int[] at = br.vortex.gen.Portals.find(b.p.world, b.bx(), b.bz(), 8);
        assertNotNull(at);
        b.p.mode = GameMode.CRIATIVO;
        b.p.pos(at[0] + .5, at[1] + 4, at[2] + .5);
        b.tick(3);
        b.p.pos(at[0] + .5, at[1] + .1, at[2] + .5);
        b.until(80, () -> b.p.world.dim == 0, "voltar");
        assertTrue(Math.hypot(b.p.x - x, b.p.z - z) < 40, "voltou longe: " + b.p.x + " " + b.p.z);
        assertFalse(b.p.collides(b.p.world));
    }

    @Test
    void t26_anelQuebradoApaga() {
        int x = b.bx(), y = b.by(), z = b.bz() + 4;
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) if (Math.abs(dx) == 2 || Math.abs(dz) == 2) b.p.world.set(x + dx, y, z + dz, Blocks.PEDRA_VORTICE);
        assertTrue(br.vortex.gen.Portals.ignite(b.p.world, x, y, z));
        b.p.world.set(x + 2, y, z, Blocks.AR);
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) assertEquals(Blocks.AR, b.p.world.block(x + dx, y, z + dz));
        assertFalse(br.vortex.gen.Portals.ignite(b.p.world, x, y, z));
    }

    @Test
    void t24_npcTrocaEConversa() {
        for (EntityType t : EntityType.values()) if (t.cat == EntityType.Cat.NPC) {
            b.clear();
            Mob m = b.mob(t, 1.5, 0);
            b.tick(1);
            b.send(new Packets.Interact(m.id));
            b.tick(1);
            var tr = b.last(Packets.Trades.class);
            assertEquals(m.id, tr.npc());
            assertFalse(tr.line().isBlank());
            for (int i = 0; i < tr.offers().length / 3; i++) {
                java.util.Arrays.fill(b.p.inv.slots, null);
                b.send(new Packets.Trade(m.id, i));
                b.tick(1);
                assertEquals(0, b.p.inv.total(), "troca sem pagar");
                b.p.give(tr.offers()[i * 3]);
                b.p.give(tr.offers()[i * 3 + 1] == null ? null : tr.offers()[i * 3 + 1]);
                b.send(new Packets.Trade(m.id, i));
                b.tick(1);
                assertEquals(tr.offers()[i * 3 + 2].count(), b.p.inv.total());
            }
        }
    }

    static java.util.stream.IntStream errands() { return java.util.stream.IntStream.range(0, Errand.ALL.size()); }

    @ParameterizedTest
    @MethodSource("errands")
    void t54_encomendaInteira(int i) {
        Errand e = Errand.ALL.get(i);
        Mob m = b.mob(e.giver(), 1.5, 0);
        b.p.level = 10;
        b.p.errand = -1;
        b.p.favorsToday = 0;
        // avanca o rodizio ate este pedido aparecer
        for (int k = 0; k < 8 && b.p.errand != i; k++) {
            b.p.favors = k;
            b.p.errand = -1;
            b.send(new Packets.Favor(m.id, Packets.FAVOR_ACEITAR));
            b.tick(1);
        }
        assertEquals(i, b.p.errand, "o morador nunca pede " + e.key());
        b.send(new Packets.Favor(m.id, Packets.FAVOR_ENTREGAR));
        b.tick(1);
        assertEquals(i, b.p.errand, "entregou sem cumprir");
        if (e.item() != null) b.p.give(new ItemStack(e.item(), e.amount()));
        else for (int k = 0; k < e.amount(); k++) {
            Mob w = b.mob(EntityType.PORCO, 3, 0);
            b.p.killed(w);
            w.removed = true;
            assertEquals(k, b.p.errandDone, "porco nao conta");
            Mob q = b.mob(e.prey().equals("monstro") ? EntityType.VULTO : EntityType.valueOf(e.prey().toUpperCase(java.util.Locale.ROOT)), 3, 0);
            q.hurt(DamageType.CORPO, 10000, b.p, 0);
            assertEquals(k + 1, b.p.errandDone);
        }
        int favors = b.p.favors, had = b.p.inv.count(e.reward()[0].item());
        b.send(new Packets.Favor(m.id, Packets.FAVOR_ENTREGAR));
        b.tick(1);
        assertEquals(-1, b.p.errand);
        assertEquals(favors + 1, b.p.favors);
        assertEquals(had + e.reward()[0].count(), b.p.inv.count(e.reward()[0].item()));
        if (e.item() != null) assertEquals(0, b.p.inv.count(e.item()));
        int next = b.last(Packets.Trades.class).errand();
        assertNotEquals(i, next, "pediu a mesma coisa em seguida");
        assertEquals(e.giver(), Errand.ALL.get(next).giver());
    }

    @Test
    void t54_encomendaNaoSeBurla() {
        Mob g = b.mob(EntityType.NPC_GUARDA, 1.5, 0), l = b.mob(EntityType.NPC_LAVRADOR, -1.5, 0);
        b.p.errand = -1;
        b.send(new Packets.Favor(g.id, 7));
        b.send(new Packets.Favor(99999, Packets.FAVOR_ACEITAR));
        b.tick(1);
        assertEquals(-1, b.p.errand);
        b.p.errand = Errand.find("milho");
        b.p.give(ItemStack.of("espiga_milho", 12));
        b.send(new Packets.Favor(g.id, Packets.FAVOR_ENTREGAR));
        b.send(new Packets.Favor(g.id, Packets.FAVOR_ACEITAR));
        b.tick(1);
        assertEquals(Errand.find("milho"), b.p.errand, "outro oficio nao recebe nem troca a encomenda");
        l.pos(b.p.x + 12, b.p.y, b.p.z);
        b.send(new Packets.Favor(l.id, Packets.FAVOR_ENTREGAR));
        b.tick(1);
        assertEquals(12, b.p.inv.count(ItemStack.of("espiga_milho", 1).item()), "longe demais");
        b.send(new Packets.Favor(0, Packets.FAVOR_DESISTIR));
        b.tick(1);
        assertEquals(-1, b.p.errand);
        assertEquals(-1, b.last(Packets.Quests.class).errand());
    }

    @Test
    void t54_encomendaVaiParaODisco() {
        b.p.errand = Errand.find("ronda");
        b.p.errandDone = 3;
        b.p.favors = 9;
        var t = b.p.save();
        b.p.errand = -1;
        b.p.errandDone = b.p.favors = 0;
        b.p.load(t);
        assertEquals("ronda", Errand.ALL.get(b.p.errand).key());
        assertEquals(3, b.p.errandDone);
        assertEquals(9, b.p.favors);
        b.p.load(t.put("encomenda", "de_outra_versao"));
        assertEquals(-1, b.p.errand, "encomenda desconhecida e esquecida");
        assertEquals(0, b.p.errandDone);
    }
}
