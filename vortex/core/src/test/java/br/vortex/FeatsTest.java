package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.Canoe;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.gen.OverworldGen;
import br.vortex.gen.Sites;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import br.vortex.rpg.Stat;
import br.vortex.save.Tag;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.server.WorldEvent;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Fruit;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Conquistas e aparencia, contadas so por acontecimentos de verdade. */
class FeatsTest {
    @TempDir
    Path dir;
    private GameServer s;
    private Bot b;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir.resolve("m"));
        b = Bot.join(s, "Dora");
        b.fresh();
    }

    @AfterEach
    void close() { s.stop(); }

    private int n(Stat k) { return b.p.counts[k.ordinal()]; }
    private boolean has(Achievement a) { return b.p.feats[a.ordinal()] != 0; }

    private void put(String item, int x, int y, int z, int nx, int ny, int nz) {
        b.hold(item, 4);
        b.use(x, y, z, nx, ny, nz);
        b.tick(1);
    }

    /** Casa de paredes 5x5 e pe-direito 2, a partir do canto; own = posta pelo jogador, bloco a bloco. */
    private void house(int x0, int z0, boolean own, boolean door, boolean roof) {
        int y = b.by();
        for (int h = 0; h < 2; h++) for (int dx = 0; dx < 5; dx++) for (int dz = 0; dz < 5; dz++) {
            if (dx % 4 != 0 && dz % 4 != 0 || dx == 2 && dz == 0) continue;
            wall(x0 + dx, y + h, z0 + dz, own);
        }
        if (roof) for (int dx = 0; dx < 5; dx++) for (int dz = 0; dz < 5; dz++) {
            if (own && dx > 0) side(x0 + dx, y + 2, z0 + dz);
            else wall(x0 + dx, y + 2, z0 + dz, own);
        }
        if (door) {
            b.p.pos(x0 + 2.5, y, z0 - 2.5);
            put("porta", x0 + 2, y - 1, z0, 0, 1, 0);
            assertEquals(Blocks.PORTA, b.p.world.block(x0 + 2, y, z0));
        } else wall(x0 + 2, y, z0, own);
        b.tick(60);
    }

    private void wall(int x, int y, int z, boolean own) {
        if (!own) {
            b.p.world.set(x, y, z, Blocks.TIJOLO);
            return;
        }
        b.p.pos(x + 3.5, b.p.y, z + 2.5);
        for (int k = 0; b.p.collides(b.p.world) && k < 9; k++) b.p.pos(b.p.x + 1, b.p.y, b.p.z);
        put("tijolo", x, y - 1, z, 0, 1, 0);
        assertEquals(Blocks.TIJOLO, b.p.world.block(x, y, z), x + " " + y + " " + z);
    }

    private void side(int x, int y, int z) {
        b.p.pos(x + .5, y + 1, z + .5 + (z % 2 == 0 ? 2 : -2));
        put("tijolo", x - 1, y, z, 1, 0, 0);
        assertEquals(Blocks.TIJOLO, b.p.world.block(x, y, z), "teto " + x + " " + z);
        b.p.pos(b.p.x, y - 2, b.p.z);
    }

    @Test
    void t58_casaPropriaContaUmaVez() {
        int x = b.bx(), z = b.bz();
        house(x - 8, z - 3, true, true, true);
        assertEquals(1, n(Stat.CASAS), "a casa nao foi reconhecida");
        assertEquals(18, n(Stat.MAIOR_CASA));
        assertTrue(has(Achievement.PRIMEIRA_CASA));
        // mexer na mesma casa nao faz outra
        b.p.world.set(x - 8, b.by() + 1, z - 1, Blocks.AR);
        wall(x - 8, b.by() + 1, z - 1, true);
        b.tick(60);
        assertEquals(1, n(Stat.CASAS));
        house(x + 3, z - 3, true, true, true);
        assertEquals(2, n(Stat.CASAS));
    }

    @Test
    void t58_casaIncompletaOuAlheiaNaoConta() {
        int x = b.bx(), z = b.bz();
        house(x - 8, z - 3, true, true, false);
        assertEquals(0, n(Stat.CASAS), "sem teto");
        house(x + 3, z - 3, true, false, true);
        assertEquals(0, n(Stat.CASAS), "sem porta");
        house(x - 8, z + 4, false, true, true);
        assertEquals(0, n(Stat.CASAS), "paredes prontas de outro");
        assertEquals(0, n(Stat.MAIOR_CASA));
    }

    @Test
    void t58_casaContinuaAMesmaDepoisDeReabrir() throws Exception {
        int x = b.bx(), z = b.bz();
        house(x - 8, z - 3, true, true, true);
        assertEquals(1, n(Stat.CASAS));
        Tag t = b.p.save();
        b.p.load(t);
        b.p.pos(x + .5, 100, z + .5);
        b.p.world.set(x - 8, 101, z - 1, Blocks.AR);
        wall(x - 8, 101, z - 1, true);
        b.tick(60);
        assertEquals(1, n(Stat.CASAS));
    }

    @Test
    void t58_quebrarEPorBlocos() {
        int x = b.bx(), y = b.by(), z = b.bz();
        b.hold("picareta_pedra", 1);
        b.p.world.set(x + 2, y, z, Blocks.TERRA);
        b.dig(x + 2, y, z, 60);
        assertEquals(1, n(Stat.BLOCOS_QUEBRADOS));
        assertTrue(has(Achievement.PRIMEIRO_BLOCO));
        put("terra", x + 2, y - 1, z, 0, 1, 0);
        put("terra", x + 3, y - 1, z, 0, 1, 0);
        put("pedra", x + 3, y, z, 0, 1, 0);
        assertEquals(3, n(Stat.BLOCOS_POSTOS));
        assertEquals(2, n(Stat.MATERIAIS_POSTOS));
    }

    @Test
    void t58_criativoEEspectadorNaoContam() {
        b.p.mode = GameMode.CRIATIVO;
        int x = b.bx(), y = b.by(), z = b.bz();
        int[] was = b.p.counts.clone();
        put("terra", x + 2, y - 1, z, 0, 1, 0);
        b.dig(x + 2, y, z, 5);
        for (int i = 0; i < 20; i++) {
            b.send(new Packets.Move(b.p.x + .2, b.p.y, b.p.z, 0, 0, 1));
            b.tick(1);
        }
        Mob m = b.mob(EntityType.VULTO, 2, 0);
        m.hurt(DamageType.CORPO, 1000, b.p, 0);
        b.p.mode = GameMode.ESPECTADOR;
        b.mob(EntityType.VACA, 2, 0);
        b.tick(60);
        assertArrayEquals(was, b.p.counts);
        assertEquals(0, Arrays.stream(b.p.feats).sum());
    }

    @Test
    void t58_noitesESono() {
        s.time = 13500;
        b.tick(40);
        assertEquals(0, n(Stat.NOITES));
        int x = b.bx() + 2, y = b.by(), z = b.bz();
        b.p.world.set(x, y, z, Blocks.REDE);
        b.p.sinceHurt = 1000;
        s.config.difficulty = 0;
        b.use(x, y, z, 0, 1, 0);
        b.until(400, () -> n(Stat.SONOS) == 1, "dormir");
        b.tick(40);
        assertEquals(1, n(Stat.NOITES));
        assertTrue(has(Achievement.PRIMEIRA_NOITE));
        // acordado ate o sol nascer tambem vale; cair no meio nao
        s.time = 48000 + 22900;
        b.tick(40);
        b.p.hurt(DamageType.CORPO, 10000, null, 0);
        b.tick(5);
        b.send(new Packets.RespawnReq());
        s.time = 72000 + 100;
        b.tick(60);
        assertEquals(1, n(Stat.NOITES));
    }

    @Test
    void t58_salvoPeloTotem() {
        b.p.inv.slots[0] = ItemStack.of("totem_batata", 1);
        b.p.hurt(DamageType.CORPO, 10000, null, 0);
        b.tick(1);
        assertTrue(b.p.alive());
        assertEquals(1, n(Stat.SALVO));
        assertEquals(1, n(Stat.SALVO_BATATA));
        assertTrue(has(Achievement.DE_VOLTA) && has(Achievement.BATATA));
    }

    @Test
    void t58_nivelEPremioUmaVezSo() {
        b.p.gainXp(1_000_000);
        assertTrue(n(Stat.NIVEL) >= 10 && has(Achievement.NIVEL_10));
        b.fresh();
        b.p.journal.count(Stat.ONCAS, 1);
        int lv = b.p.level, xp = b.p.xp;
        assertTrue(has(Achievement.CACADOR) && (lv > 1 || xp > 0), "sem premio");
        long toasts = b.count(Packets.Toast.class);
        b.p.journal.count(Stat.ONCAS, 5);
        assertEquals(xp, b.p.xp);
        assertEquals(lv, b.p.level);
        assertEquals(toasts, b.count(Packets.Toast.class));
        b.p.load(b.p.save());
        b.p.journal.count(Stat.ONCAS, 1);
        assertEquals(xp, b.p.xp, "premio repetido depois de reabrir");
    }

    @Test
    void t58_luaDeBrasa() {
        s.time = 48000 + 23100;
        s.setEvent(WorldEvent.LUA_BRASA);
        b.p.mode = GameMode.SOBREVIVENCIA;
        s.config.difficulty = 0;
        b.tick(120);
        assertEquals(1, n(Stat.LUA_BRASA));
        assertTrue(has(Achievement.LUA_BRASA));
    }

    @Test
    void t58_lugaresAldeiasEBiomas() {
        Sites sites = ((OverworldGen) s.world(0).gen).sites();
        b.p.mode = GameMode.SOBREVIVENCIA;
        Set<Biome> land = EnumSet.noneOf(Biome.class);
        for (String kind : new String[]{"aldeia", "templo", "ruina", "farol", "acampamento"}) {
            Sites.Site a = sites.nearest(kind, 0, 0, 40);
            if (a == null) continue;
            int was = n(kind.equals("aldeia") ? Stat.ALDEIAS : Stat.LUGARES);
            s.world(0).requireAround(a.x(), a.z(), 1);
            b.p.hp = b.p.maxHp = 1000;
            b.tp(s.world(0), a.x() + .5, a.y() + 14, a.z() + .5);
            land.add(b.p.world.biome(a.x(), a.z()));
            b.tick(45);
            assertEquals(was + 1, n(kind.equals("aldeia") ? Stat.ALDEIAS : Stat.LUGARES), kind);
        }
        assertTrue(has(Achievement.ALDEIA));
        assertTrue(n(Stat.BIOMAS) >= land.size());
        assertEquals(0, n(Stat.CAMINHADA), "teleporte nao e caminhada");
    }

    @Test
    void t58_fundoECume() {
        int x = b.bx(), z = b.bz();
        for (int y : new int[]{4, 152}) {
            for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) {
                b.p.world.set(x + dx, y - 1, z + dz, Blocks.PEDRA);
                for (int h = 0; h < 3; h++) b.p.world.set(x + dx, y + h, z + dz, Blocks.AR);
            }
            b.tp(b.p.world, x + .5, y, z + .5);
            for (int i = 0; i < 45; i++) {
                b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, 1));
                b.tick(1);
            }
        }
        assertEquals(1, n(Stat.FUNDO));
        assertEquals(1, n(Stat.CUME));
    }

    @Test
    void t58_braseiroIdaEVolta() throws Exception {
        var m = GameServer.class.getDeclaredMethod("travel", ServerPlayer.class);
        m.setAccessible(true);
        m.invoke(s, b.p);
        b.tick(3);
        assertEquals(1, n(Stat.BRASEIRO));
        m.invoke(s, b.p);
        b.tick(3);
        assertEquals(1, n(Stat.RETORNO));
    }

    private void craft(String key) {
        Recipe r = Recipes.all().stream().filter(q -> q.out().item().key.equals(key)).findFirst().orElseThrow();
        for (ItemStack i : r.in()) b.p.give(i);
        if (r.station() == Blocks.FORNALHA) b.p.give(ItemStack.of("turfa", 4));
        b.p.level = 50;
        if (r.station() != null) b.p.world.set(b.bx() + 2, b.by(), b.bz(), r.station());
        b.tick(1);
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        assertEquals(r.out().count(), b.has(key), key);
        Arrays.fill(b.p.inv.slots, null);
    }

    @Test
    void t58_fabricarFerramentasEquipamentosReceitas() {
        int known = n(Stat.RECEITAS);
        Set<String> tools = new java.util.LinkedHashSet<>();
        List<String> made = new ArrayList<>(), armor = new ArrayList<>();
        for (Recipe r : Recipes.all()) {
            Item i = r.out().item();
            if (i.kind == Item.Kind.FERRAMENTA && tools.add(i.key.split("_")[0])) made.add(i.key);
            if (i.kind == Item.Kind.ARMADURA && armor.size() < 4 && !armor.contains(i.key)) armor.add(i.key);
        }
        assertTrue(tools.size() >= Achievement.FERRAMENTEIRO.goal && armor.size() == 4);
        made.addAll(armor);
        made.forEach(this::craft);
        assertEquals(made.size(), n(Stat.FABRICADOS));
        assertEquals(tools.size(), n(Stat.FERRAMENTAS));
        assertEquals(4, n(Stat.EQUIPAMENTOS));
        assertTrue(n(Stat.RECEITAS) > known);
        Recipe v = Recipes.all().stream().filter(q -> q.out().item().key.contains("vortexita")).findFirst().orElseThrow();
        craft(v.out().item().key);
        assertTrue(n(Stat.VORTEXITA) >= 1);
    }

    @Test
    void t58_receitasSeguemORegistroDoLivro() {
        int was = n(Stat.RECEITAS);
        b.p.give(ItemStack.of("cana_colmo", 1));
        b.tick(5);
        int one = n(Stat.RECEITAS);
        assertTrue(one > was);
        b.p.give(ItemStack.of("cana_colmo", 1));
        b.tick(5);
        assertEquals(one, n(Stat.RECEITAS));
    }

    @Test
    void t58_aprimorarNaForja() {
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.FORJA);
        b.p.level = 50;
        b.p.inv.slots[0] = ItemStack.of("espada_ferro", 1);
        for (Item i : Items.all()) if (i.key.startsWith("barra_") || i.key.equals("turmalina") || i.key.equals("rubi_brasa")) b.p.give(new ItemStack(i, 64));
        for (int i = 0; i < 5; i++) {
            b.send(new Packets.Upgrade(0));
            b.tick(1);
        }
        assertEquals(5, n(Stat.APRIMOROS));
        assertEquals(5, n(Stat.MAIOR_APRIMORO));
        assertTrue(has(Achievement.FERREIRO) && has(Achievement.MESTRE));
    }

    @Test
    void t58_bichosVistosDePertoUmaVezCada() {
        b.mob(EntityType.VACA, 3, 0);
        b.mob(EntityType.VACA, -3, 0);
        b.mob(EntityType.OVELHA, 0, 3);
        b.mob(EntityType.PORCO, 0, 11.5);
        b.tick(25);
        assertTrue(b.p.journal.seen(Stat.ESPECIES).containsAll(Set.of("vaca", "ovelha")));
        assertFalse(b.p.journal.seen(Stat.ESPECIES).contains("porco"), "longe demais");
        assertEquals(b.p.journal.seen(Stat.ESPECIES).size(), n(Stat.ESPECIES));
    }

    @Test
    void t58_criasColheitasETrocas() {
        Mob a = b.mob(EntityType.VACA, 1.5, 0), c = b.mob(EntityType.VACA, 1.5, 1);
        b.p.inv.slots[0] = new ItemStack(Items.get(EntityType.VACA.foods[0]), 8);
        b.tick(1);
        b.send(new Packets.Interact(a.id));
        b.tick(1);
        b.send(new Packets.Interact(c.id));
        b.until(400, () -> n(Stat.CRIAS) == 1, "cria");
        b.clear();
        Block crop = Blocks.all().stream().filter(k -> k.stages > 0).findFirst().orElseThrow();
        b.p.inv.slots[0] = null;
        b.p.world.set(b.bx() + 2, b.by() - 1, b.bz(), Blocks.TERRA_ARADA);
        b.p.world.set(b.bx() + 2, b.by(), b.bz(), Blocks.state(crop, crop.stages - 1));
        b.use(b.bx() + 2, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(1, n(Stat.COLHEITAS));
        Mob m = b.mob(EntityType.NPC_CONTADOR, 1.5, 0);
        b.tick(1);
        b.p.give(ItemStack.of("ovo", 6));
        b.send(new Packets.Trade(m.id, 0));
        b.tick(1);
        assertEquals(1, n(Stat.TROCAS));
    }

    @Test
    void t58_cacadaNoiteEChefes() {
        s.time = 14000;
        for (EntityType t : List.of(EntityType.VULTO, EntityType.VULTO, EntityType.MARIPOSA_LUME)) b.mob(t, 2, 0).hurt(DamageType.CORPO, 10000, b.p, 0);
        assertEquals(3, n(Stat.MONSTROS));
        assertEquals(3, n(Stat.MONSTROS_NOITE));
        assertEquals(2, n(Stat.TIPOS_MONSTRO));
        s.time = 30000;
        b.tick(41);
        assertEquals(0, n(Stat.MONSTROS_NOITE), "a noite acabou");
        b.mob(EntityType.VULTO, 2, 0).hurt(DamageType.CORPO, 10000, b.p, 0);
        assertEquals(0, n(Stat.MONSTROS_NOITE), "de dia nao vale");
        b.mob(EntityType.ONCA, 2, 0).hurt(DamageType.CORPO, 10000, b.p, 0);
        assertEquals(1, n(Stat.ONCAS));
        b.clear();
        b.mob(EntityType.GUARDIAO_BURITI, 2, 0).hurt(DamageType.CORPO, 1e6f, b.p, 0);
        b.mob(EntityType.MAE_BREU, 2, 0).hurt(DamageType.CORPO, 1e6f, b.p, 0);
        assertEquals(2, n(Stat.CHEFES_SEM_CAIR));
        b.p.inv.slots[0] = null;
        b.p.invuln = 0;
        b.p.hurt(DamageType.CORPO, 1e6f, null, 0);
        b.tick(1);
        assertFalse(b.p.alive());
        assertEquals(0, n(Stat.CHEFES_SEM_CAIR));
        b.fresh();
        for (EntityType t : List.of(EntityType.GUARDIAO_BURITI, EntityType.GUARDIAO_BURITI, EntityType.MAE_BREU)) b.mob(t, 2, 0).hurt(DamageType.CORPO, 1e6f, b.p, 0);
        assertFalse(has(Achievement.INTOCADO), "chefe repetido nao vale");
        b.mob(EntityType.SENHOR_BRASEIRO, 2, 0).hurt(DamageType.CORPO, 1e6f, b.p, 0);
        assertTrue(has(Achievement.INTOCADO) && has(Achievement.SENHOR) && has(Achievement.BREU) && has(Achievement.GUARDIAO));
    }

    @Test
    void t58_caminhadaECanoa() {
        double x = b.p.x;
        for (int i = 0; i < 40; i++) {
            b.send(new Packets.Move(b.p.x + .2, b.p.y, b.p.z, 0, 0, 1));
            b.tick(1);
        }
        assertEquals(x + 8, b.p.x, .01);
        assertEquals(8, n(Stat.CAMINHADA), 1);
        int was = n(Stat.CAMINHADA);
        b.send(new Packets.Move(b.p.x + 60, b.p.y, b.p.z, 0, 0, 1));
        b.tick(2);
        assertEquals(was, n(Stat.CAMINHADA), "salto recusado nao conta");
        b.fresh();
        for (int dx = -5; dx <= 5; dx++) for (int dz = 1; dz <= 11; dz++) for (int dy = -3; dy <= -1; dy++) b.p.world.set(b.bx() + dx, b.by() + dy, b.bz() + dz, dy == -3 || Math.abs(dx) == 5 || dz == 11 ? Blocks.PEDRA : Blocks.AGUA);
        b.hold("canoa", 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 35, 1));
        b.send(new Packets.UseItem());
        b.tick(40);
        Entity c = b.p.world.entities().stream().filter(e -> e instanceof Canoe).findFirst().orElseThrow();
        b.send(new Packets.Interact(c.id));
        b.tick(1);
        for (int i = 0; i < 20; i++) {
            b.send(new Packets.Move(b.p.x, b.p.y, b.p.z + .16, 0, 0, 0));
            b.tick(1);
        }
        assertEquals(3, n(Stat.CANOA));
        assertEquals(was, n(Stat.CAMINHADA), 1);
    }

    @Test
    void t58_frutasMudasOvosETosquia() {
        int x = b.bx() + 2, y = b.by() + 1, z = b.bz();
        for (Block f : new Block[]{Blocks.FR_MANGA, Blocks.FR_PERA}) for (int i = 0; i < 2; i++) {
            b.p.world.set(x, y + 1, z, Blocks.FOLHA_MATA);
            b.p.world.set(x, y, z, Blocks.state(f, Fruit.MADURA));
            b.use(x, y, z, 0, -1, 0);
            b.tick(1);
        }
        assertEquals(4, n(Stat.FRUTAS));
        assertEquals(2, n(Stat.TIPOS_FRUTA));
        b.p.world.set(x, b.by() - 1, z, Blocks.TERRA);
        put("muda_macieira", x, b.by() - 1, z, 0, 1, 0);
        assertEquals(1, n(Stat.MUDAS));
        put("muda_macieira", x + 1, b.by() - 1, z, 0, 1, 0);
        assertEquals(1, n(Stat.MUDAS), "pedra nao e lugar de muda");
        b.hold("foice_pedra", 1);
        Mob o = b.mob(EntityType.OVELHA, -2, 0);
        b.tick(1);
        b.send(new Packets.Interact(o.id));
        b.tick(1);
        assertEquals(1, n(Stat.TOSQUIAS));
        Mob g = b.mob(EntityType.GALINHA, 1, 1);
        g.layIn = 1;
        b.until(200, () -> {
            for (Entity e : b.p.world.entities()) if (e instanceof br.vortex.entity.ItemDrop d && d.stack.item().key.equals("ovo")) d.pos(b.p.x, b.p.y, b.p.z);
            return n(Stat.OVOS) == 1;
        }, "ovo");
    }

    @Test
    void t58_todaConquistaEAlcancavelEPremiaUmaVez() {
        assertTrue(Biome.values().length >= Achievement.ANDARILHO.goal);
        assertTrue(Arrays.stream(EntityType.values()).filter(t -> t.cat == EntityType.Cat.ANIMAL).count() >= Achievement.TODAS_ESPECIES.goal);
        assertTrue(Arrays.stream(EntityType.values()).filter(EntityType::monster).count() >= 8);
        assertTrue(Blocks.all().stream().filter(Fruit::is).count() >= 7);
        assertTrue(Recipes.all().size() >= 50);
        for (Achievement a : Achievement.values()) {
            b.p.journal.count(a.stat, a.goal);
            assertTrue(has(a), a.name());
        }
        b.tick(2);
        assertEquals(Achievement.values().length, b.got.stream().filter(k -> k instanceof Packets.Toast t && t.kind() == 5).count());
        Packets.Feats f = b.last(Packets.Feats.class);
        for (Achievement a : Achievement.values()) assertEquals(a.goal, f.have()[a.ordinal()]);
    }

    @Test
    void t58_progressoVaiNoMaximoUmaVezPorSegundo() {
        long was = b.count(Packets.Feats.class);
        for (int i = 0; i < 60; i++) {
            b.p.journal.count(Stat.CAMINHADA, 1);
            b.tick(1);
        }
        long sent = b.count(Packets.Feats.class) - was;
        assertTrue(sent >= 2 && sent <= 5, "mandou " + sent);
        was = b.count(Packets.Feats.class);
        b.tick(100);
        assertTrue(b.count(Packets.Feats.class) - was <= 1, "nada mudou");
    }

    @Test
    void t58_mundoAntigoMigra() {
        Tag t = b.p.save();
        for (String k : new String[]{"conquistas", "contas", "conjuntos"}) t.put(k, 0);
        int bits = 1 << Achievement.PRIMEIRO_BLOCO.ordinal() | 1 << Achievement.BRASEIRO.ordinal();
        t.put("conq", bits).put("colheitas", 60).put("crias", 3).put("trocas", 4).put("favores", 2).put("biomas", 0b10111).put("nivel", 12).put("xp", 7);
        b.p.load(t);
        assertEquals(7, b.p.xp, "a migracao nao paga de novo");
        assertTrue(has(Achievement.PRIMEIRO_BLOCO) && has(Achievement.BRASEIRO));
        assertFalse(has(Achievement.PRIMEIRA_NOITE));
        assertTrue(has(Achievement.LAVRADOR) && has(Achievement.NIVEL_10), "o que ja tinha alcancado");
        assertEquals(60, n(Stat.COLHEITAS));
        assertEquals(3, n(Stat.CRIAS));
        assertEquals(4, n(Stat.TROCAS));
        assertEquals(2, n(Stat.ENCOMENDAS));
        assertEquals(4, n(Stat.BIOMAS));
        assertEquals(1, n(Stat.BRASEIRO));
        b.p.journal.mark(Stat.BIOMAS, Biome.values()[0].name());
        assertEquals(4, n(Stat.BIOMAS), "bioma ja visto");
    }

    @Test
    void t58_dadoEstragadoNaoDerrubaOJogador() {
        b.p.journal.count(Stat.TROCAS, 3);
        Tag t = b.p.save();
        t.put("contas", new Tag().put("TROCAS", "x").put("CRIAS", -9).put("NAO_EXISTE", 4)).put("conquistas", new Tag().put("MESTRE", -5).put("OUTRA", 1))
                .put("conjuntos", 7).put("obra", new int[]{1, 2, 3}).put("casas", new int[]{1, 2, 3, 4}).put("aparencia", "!!");
        b.p.load(t);
        assertEquals(0, n(Stat.TROCAS));
        assertEquals(0, n(Stat.CRIAS));
        assertFalse(has(Achievement.MESTRE));
        assertEquals(Look.of("Dora"), b.p.look);
        t.put("contas", "lixo").put("conquistas", 3).put("noite", "z").put("obra", "k").put("casas", 1);
        b.p.load(t);
        b.tick(40);
        assertTrue(b.p.alive());
    }

    @Test
    void t58_salvarEReabrir() throws Exception {
        b.p.journal.count(Stat.TROCAS, 7);
        b.p.journal.mark(Stat.TIPOS_FRUTA, "fr_manga");
        b.p.journal.count(Stat.ONCAS, 1);
        int when = b.p.feats[Achievement.CACADOR.ordinal()];
        assertTrue(when > 1_600_000_000);
        Look l = Look.parse("31021462301020000010");
        b.send(new Packets.Dress(l.code()));
        b.tick(2);
        s.stop();
        s = new GameServer(ServerConfig.load(dir.resolve("m")), dir.resolve("m"));
        b = Bot.join(s, "Dora");
        assertEquals(7, n(Stat.TROCAS));
        assertEquals(when, b.p.feats[Achievement.CACADOR.ordinal()]);
        assertEquals(l, b.p.look);
        assertFalse(b.p.journal.mark(Stat.TIPOS_FRUTA, "fr_manga"));
        assertEquals(l.code(), b.last(Packets.Looks.class).look());
        assertEquals(when, b.last(Packets.Feats.class).when()[Achievement.CACADOR.ordinal()]);
    }

    @Test
    void t58_doisSeVeemComARoupaCerta() {
        Look l = Look.parse("11002490112020202030");
        b.send(new Packets.Dress(l.code()));
        b.tick(2);
        Bot o = Bot.join(s, "Rui");
        o.tp(b.p.world, b.p.x + 2, b.p.y, b.p.z);
        for (int i = 0; i < 10; i++) {
            b.tick(1);
            o.pump();
        }
        assertEquals(l.code(), look(o, b.p.id));
        assertEquals(Look.of("Rui").code(), look(b, o.p.id));
        int spawn = -1, looks = -1;
        for (int i = 0; i < o.got.size(); i++) {
            if (o.got.get(i) instanceof Packets.Spawn k && k.id() == b.p.id) spawn = i;
            if (looks < 0 && o.got.get(i) instanceof Packets.Looks k && k.id() == b.p.id) looks = i;
        }
        assertTrue(spawn >= 0 && looks > spawn);
        Look n = l.with(Look.Slot.CHAPEU, 8);
        b.send(new Packets.Dress(n.code()));
        b.tick(20);
        o.pump();
        assertEquals(n.code(), look(o, b.p.id), "enfeite trancado e aceito");
    }

    private static String look(Bot o, int id) {
        String l = null;
        for (var k : o.got) if (k instanceof Packets.Looks v && v.id() == id) l = v.look();
        return l;
    }

    @Test
    void t58_roupaInvalidaOuEmRajada() {
        Look was = b.p.look;
        for (String c : new String[]{"", "!", "0".repeat(65), "ção"}) b.send(new Packets.Dress(c));
        b.tick(2);
        assertEquals(was, b.p.look);
        b.got.clear();
        for (int i = 0; i < 60; i++) {
            b.send(new Packets.Dress(was.with(Look.Slot.PELE, 1 + i % 5).with(Look.Slot.ROSTO, i % 4).code()));
            b.tick(1);
        }
        assertTrue(b.count(Packets.Looks.class) <= 7, "passou do limite");
        b.tick(12);
        assertEquals(was.with(Look.Slot.PELE, 5).with(Look.Slot.ROSTO, 3), b.p.look, "vale o ultimo pedido");
        // codigo curto de versao antiga ainda serve
        b.send(new Packets.Dress("2"));
        b.tick(12);
        assertEquals(2, b.p.look.get(Look.Slot.PELE));
    }
}
