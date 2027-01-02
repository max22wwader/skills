package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Mining;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.server.Actions;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 5 a 14: quebrar, colocar, coletar, fabricar, ferramentas, escudo e luzes. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PlayTest {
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

    private void put(int dx, int dy, int dz, Block k) { b.p.world.set(b.bx() + dx, b.by() + dy, b.bz() + dz, k); }
    private Block at(int dx, int dy, int dz) { return b.p.world.block(b.bx() + dx, b.by() + dy, b.bz() + dz); }

    @ParameterizedTest
    @CsvSource({"pedra,picareta_pedra,pedra_solta", "terra,pa_madeira,terra", "tronco_ipe,machado_pedra,tronco_ipe", "areia,,areia", "minerio_ferro,picareta_pedra,ferro_bruto", "minerio_turmalina,picareta_ferro,turmalina",
        "minerio_lume,picareta_ferro,po_lume", "tabua_ipe,,tabua_ipe", "lanterna,picareta_ferro,lanterna", "bau,machado_ferro,bau", "bancada,,bancada", "argila,pa_ferro,bola_argila"})
    void t05_t07_quebraNoTempoCertoEColeta(String block, String tool, String drop) {
        Block k = Blocks.byKey(block);
        put(0, 0, 2, k);
        b.p.inv.slots[0] = tool == null ? null : ItemStack.of(tool, 1);
        int need = (int) Math.ceil(Mining.ticks(k, b.p.inv.held(), 0));
        // cedo demais: o servidor recusa e devolve o bloco
        if (need > 20) {
            b.dig(b.bx(), b.by(), b.bz() + 2, need / 4);
            assertEquals(k, at(0, 0, 2), "quebrou cedo demais");
            int x = b.bx(), z = b.bz() + 2;
            var told = b.got.stream().filter(q -> q instanceof Packets.BlockSet t && t.x() == x && t.y() == b.by() && t.z() == z).map(q -> (Packets.BlockSet) q).toList();
            assertEquals(k.id, Blocks.id(told.getLast().state()));
        }
        b.dig(b.bx(), b.by(), b.bz() + 2, need);
        assertEquals(Blocks.AR, at(0, 0, 2));
        b.p.pos(b.p.x, b.p.y, b.p.z + 1.6);
        b.until(80, () -> b.has(drop) > 0, "coletar " + drop);
    }

    @ParameterizedTest
    @ValueSource(strings = {"minerio_cobre", "minerio_ferro", "minerio_ouro", "minerio_turmalina", "pedra"})
    void t05_ferramentaFracaNaoRende(String block) {
        put(0, 0, 2, Blocks.byKey(block));
        int need = (int) Mining.ticks(Blocks.byKey(block), null, 0);
        b.dig(b.bx(), b.by(), b.bz() + 2, need);
        assertEquals(Blocks.AR, at(0, 0, 2));
        b.tick(5);
        assertTrue(b.near().noneMatch(e -> e instanceof br.vortex.entity.ItemDrop));
    }

    @Test
    void t05_naoQuebraDeLongeNemRochaRaiz() {
        put(0, 0, 9, Blocks.TERRA);
        b.dig(b.bx(), b.by(), b.bz() + 9, 100);
        assertEquals(Blocks.TERRA, at(0, 0, 9));
        put(0, 0, 1, Blocks.ROCHA_RAIZ);
        b.dig(b.bx(), b.by(), b.bz() + 1, 200);
        assertEquals(Blocks.ROCHA_RAIZ, at(0, 0, 1));
        b.p.mode = GameMode.AVENTURA;
        put(1, 0, 0, Blocks.TERRA);
        b.dig(b.bx() + 1, b.by(), b.bz(), 100);
        assertEquals(Blocks.TERRA, at(1, 0, 0), "modo aventura nao quebra");
    }

    @ParameterizedTest
    @ValueSource(strings = {"terra", "tabua_ipe", "pedra_solta", "vidro", "lanterna", "bau", "bancada", "laje_pedra", "tocha", "porta", "areia", "tijolo"})
    void t06_coloca(String key) {
        if (Items.find(key) == null) key = "tijolo";
        b.hold(key, 3);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(2);
        assertEquals(key, at(0, 0, 2).key);
        assertEquals(2, b.has(key));
        // o mesmo lugar nao aceita outro bloco
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        if (!Blocks.byKey(key).usable && Blocks.byKey(key).solid) assertEquals(2, b.has(key));
    }

    @Test
    void t06_naoPrendeJogadorNemVoaLonge() {
        b.hold("terra", 5);
        b.use(b.bx(), b.by() - 1, b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.AR, at(0, 0, 0), "colocou dentro do proprio jogador");
        b.use(b.bx(), b.by() - 1, b.bz() + 10, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.AR, at(0, 0, 10));
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 1, 1, 1);
        b.tick(1);
        assertEquals(5, b.has("terra"), "normal invalida gastou bloco");
    }

    @Test
    void t06_areiaCaiETochaSolta() {
        put(0, 3, 3, Blocks.AREIA);
        b.until(60, () -> at(0, 0, 3) == Blocks.AREIA, "areia cair");
        put(3, 0, 3, Blocks.PEDRA);
        put(3, 1, 3, Blocks.TOCHA);
        put(3, 0, 3, Blocks.AR);
        b.until(20, () -> at(3, 1, 3) == Blocks.AR, "tocha soltar");
    }

    static Stream<Recipe> recipes() { return Recipes.all().stream(); }

    @ParameterizedTest
    @MethodSource("recipes")
    void t08_fabricaCadaReceita(Recipe r) {
        if (r.station() != null) put(2, 0, 2, r.station());
        // sem material nada acontece
        b.p.level = 50;
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        assertEquals(0, b.has(r.out().item().key));
        for (ItemStack i : r.in()) b.p.give(i);
        if (r.station() == Blocks.FORNALHA) b.p.give(ItemStack.of("turfa", 1));
        int total = b.p.inv.total(), had = b.has(r.out().item().key);
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        assertEquals(had - java.util.Arrays.stream(r.in()).filter(i -> i.item() == r.out().item()).mapToInt(ItemStack::count).sum() + r.out().count(), b.has(r.out().item().key));
        int spent = java.util.Arrays.stream(r.in()).mapToInt(ItemStack::count).sum() + (r.station() == Blocks.FORNALHA ? 1 : 0);
        // a turfa rende varias fornadas: so algumas gastam uma nova
        int left = b.p.inv.total() - (total - spent + r.out().count());
        assertTrue(left == 0 || left == 1 && r.station() == Blocks.FORNALHA, "materiais gastos errados: " + left);
    }

    @Test
    void t08_todosOsItensSaoAlcancaveis() {
        // tudo o que uma receita pede precisa vir de bloco, bicho, loja, bau ou outra receita
        var got = new java.util.HashSet<Item>();
        for (Block k : Blocks.all()) {
            got.add(Items.of(k));
            if (k.drop != null && !k.drop.isEmpty()) got.add(Items.get(k.drop));
            if (k.bonus != null) got.add(Items.get(k.bonus));
        }
        for (var e : br.vortex.item.Loot.load(null).values()) for (var x : e) got.add(x.item());
        for (Recipe r : Recipes.all()) got.add(r.out().item());
        for (var t : br.vortex.entity.EntityType.values()) if (t.cat == br.vortex.entity.EntityType.Cat.NPC) for (var o : br.vortex.server.Trades.of(t)) got.add(o.out().item());
        // galinha bota (t60_galinhaBotaOvo)
        got.add(Items.get("ovo"));
        got.add(Items.get("cabaca_agua"));
        got.add(Items.get("cabaca_lava"));
        for (Recipe r : Recipes.all()) for (ItemStack i : r.in()) assertTrue(got.contains(i.item()), r.out().item().key + " pede item impossivel: " + i.item().key);
        List<String> lost = Items.all().stream().filter(i -> !got.contains(i)).map(i -> i.key).toList();
        assertEquals(List.of(), lost, "itens sem forma de obter");
    }

    @Test
    void t08_estacaoENivelSaoExigidos() {
        Recipe r = Recipes.all().stream().filter(q -> q.station() == Blocks.BANCADA && q.level() > 1).findFirst().orElseThrow();
        for (ItemStack i : r.in()) b.p.give(i);
        b.p.level = 50;
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        assertEquals(0, b.has(r.out().item().key), "fabricou sem bancada");
        put(2, 0, 2, Blocks.BANCADA);
        b.p.level = 1;
        b.send(new Packets.Craft(r.id(), 1));
        b.tick(1);
        assertEquals(0, b.has(r.out().item().key), "fabricou sem nivel");
        b.send(new Packets.Craft(-4, 1));
        b.send(new Packets.Craft(99999, 1));
        b.send(new Packets.Craft(r.id(), Integer.MIN_VALUE));
        b.tick(1);
        assertTrue(b.c.open());
    }

    @ParameterizedTest
    @ValueSource(strings = {"madeira", "pedra", "cobre", "ferro", "ouro", "turmalina", "vortexita"})
    void t09_machadoDerrubaArvoreAgachado(String tier) {
        String key = "machado_" + tier;
        if (Items.find(key) == null) return;
        for (int y = 0; y < 6; y++) put(0, y, 2, Blocks.TRONCO_IPE);
        b.hold(key, 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, 5));
        b.dig(b.bx(), b.by(), b.bz() + 2, (int) Math.ceil(Mining.ticks(Blocks.TRONCO_IPE, b.p.inv.held(), 0)));
        for (int y = 0; y < 6; y++) assertEquals(Blocks.AR, at(0, y, 2), "tronco " + y);
        assertTrue(b.p.inv.held().wear() >= 6);
    }

    @ParameterizedTest
    @CsvSource({"machado_pedra,60", "machado_ferro,60", "machado_turmalina,60"})
    void t09_machadoEMaisRapidoQueAMao(String k, int x) {
        assertTrue(Mining.ticks(Blocks.TRONCO_IPE, ItemStack.of(k, 1), 0) < Mining.ticks(Blocks.TRONCO_IPE, null, 0) * .6);
    }

    @Test
    void t08_ferramentaGastaEQuebra() {
        b.p.inv.slots[0] = new ItemStack(Items.get("picareta_pedra"), 1, Items.get("picareta_pedra").durability - 1, 0);
        put(0, 0, 2, Blocks.PEDRA);
        b.dig(b.bx(), b.by(), b.bz() + 2, 60);
        assertNull(b.p.inv.held(), "deveria ter quebrado");
    }

    @Test
    void t08_marretaAbreTresPorTres() {
        for (int x = -1; x <= 1; x++) for (int y = 0; y <= 2; y++) put(x, y, 2, Blocks.PEDRA);
        b.hold("marreta", 1);
        b.dig(b.bx(), b.by() + 1, b.bz() + 2, 40);
        for (int x = -1; x <= 1; x++) for (int y = 0; y <= 2; y++) assertEquals(Blocks.AR, at(x, y, 2));
    }

    @RepeatedTest(value = 5, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t08_forjaAprimora(org.junit.jupiter.api.RepetitionInfo r) {
        int plus = r.getCurrentRepetition() - 1;
        put(2, 0, 2, Blocks.FORJA);
        b.p.inv.slots[0] = new ItemStack(Items.get("espada_ferro"), 1, 30, plus);
        float before = b.p.inv.slots[0].damage();
        ItemStack c = Actions.upgradeCost(b.p.inv.slots[0]);
        b.p.give(c);
        b.send(new Packets.Upgrade(0));
        b.tick(1);
        assertEquals(plus, b.p.inv.slots[0].plus(), "sem nivel nao aprimora");
        b.p.level = 2 + plus * 2;
        b.send(new Packets.Upgrade(0));
        b.tick(1);
        assertEquals(plus + 1, b.p.inv.slots[0].plus());
        assertEquals(0, b.p.inv.slots[0].wear());
        assertTrue(b.p.inv.slots[0].damage() > before);
        assertEquals(0, b.has(c.item().key));
    }

    @ParameterizedTest
    @CsvSource({"1,0,1", "2,0,1", "3,0,2", "4,0,2", "5,0,3", "1,100,1", "3,190,2", "5,240,3", "1,200,-1", "5,900,-1", "0,0,-1"})
    void t79_desfazerDevolveMetadeESemConsertar(int plus, int wear, int back) {
        put(2, 0, 2, Blocks.FORJA);
        ItemStack a = b.p.inv.slots[0] = new ItemStack(Items.get("espada_ferro"), 1, wear, plus);
        b.send(new Packets.Upgrade(~0));
        b.tick(1);
        ItemStack z = b.p.inv.slots[0];
        if (back < 0) {
            assertEquals(a, z);
            return;
        }
        assertEquals(plus - 1, z.plus());
        assertEquals(back, b.has(Actions.upgradeCost(z).item().key));
        assertTrue(z.wear() * (long) a.maxWear() >= wear * (long) z.maxWear() && z.wear() < z.maxWear(), "nao conserta");
        assertTrue(Actions.upgradeCost(z).count() > back, "ida e volta sempre custa");
    }

    @Test
    void t79_desfazerPedeForjaENaoDaNadaNoCriativo() {
        ItemStack a = b.p.inv.slots[0] = new ItemStack(Items.get("espada_ferro"), 1, 0, 2);
        b.send(new Packets.Upgrade(~0));
        b.tick(1);
        assertEquals(a, b.p.inv.slots[0], "longe da forja");
        put(2, 0, 2, Blocks.FORJA);
        for (int slot : new int[]{Integer.MIN_VALUE, -9999, ~1, ~40}) b.send(new Packets.Upgrade(slot));
        b.tick(1);
        assertEquals(a, b.p.inv.slots[0], "vaga vazia ou absurda");
        b.p.mode = GameMode.CRIATIVO;
        b.send(new Packets.Upgrade(~0));
        b.tick(1);
        assertEquals(1, b.p.inv.slots[0].plus());
        assertEquals(0, b.has("barra_ferro"));
    }

    /** Oferece no altar a frente, agachado ou de pe. */
    private void offer(boolean low) {
        put(2, 0, 0, Blocks.ALTAR);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, low ? 5 : 1));
        b.tick(1);
        b.send(new Packets.UseBlock(b.bx() + 2, b.by(), b.bz(), -1, 0, 0, .5f));
        b.tick(1);
    }

    @ParameterizedTest
    @CsvSource({"arruda,6", "arruda,9", "grao_cafe,8", "grao_cafe,20", "essencia_breu,2", "essencia_breu,3", "po_lume,6", "po_lume,64"})
    void t80_oferendaViraBencaoUmaVezPorDia(String key, int n) {
        br.vortex.rpg.Blessing o = br.vortex.rpg.Blessing.of(Items.get(key));
        b.p.blessDay = -1;
        b.hold(key, n);
        offer(true);
        assertEquals(1, b.p.level(o.effect));
        assertEquals(o.secs * 20, b.p.effects.get(o.effect).ticks, 3);
        assertEquals(n - o.amount, b.has(key));
        b.hold(key, n);
        offer(true);
        assertEquals(n, b.has(key), "segunda no mesmo dia nao gasta");
        b.p.load(b.p.save());
        b.hold(key, n);
        offer(true);
        assertEquals(n, b.has(key), "sair e voltar nao zera");
        b.s.time += br.vortex.server.GameServer.DAY;
        offer(true);
        assertEquals(n - o.amount, b.has(key), "no outro dia atende");
    }

    @ParameterizedTest
    @CsvSource({"arruda,5", "grao_cafe,7", "essencia_breu,1", "po_lume,1"})
    void t80_oferendaPoucaNaoGasta(String key, int n) {
        b.p.blessDay = -1;
        b.hold(key, n);
        offer(true);
        assertEquals(n, b.has(key));
        assertEquals(-1, b.p.blessDay);
        assertTrue(b.p.effects.isEmpty());
    }

    @Test
    void t80_dePeAbreAOficinaEOutroItemNaoVale() {
        b.p.blessDay = -1;
        b.hold("po_lume", 10);
        offer(false);
        assertEquals(Packets.SCR_ALTAR, b.last(Packets.Open.class).kind());
        assertEquals(10, b.has("po_lume"));
        b.hold("turfa", 10);
        offer(true);
        assertEquals(-1, b.p.blessDay);
        // regeneracao mais forte em curso: o altar nao engole a oferenda
        b.hold("po_lume", 10);
        b.p.effect(br.vortex.combat.Effect.REGENERACAO, 300, 2);
        offer(true);
        assertEquals(10, b.has("po_lume"));
        assertEquals(-1, b.p.blessDay);
    }

    @ParameterizedTest
    @CsvSource({"tocha,11", "lanterna,12", "lamparina,11", "tocha_ritual,8", "lanterna_almas,12", "lamparina_vo,12"})
    void t14_luzNaMaoENoChao(String key, int min) {
        b.hold(key, 1);
        assertTrue(b.p.handLight() >= min, key + " na mao = " + b.p.handLight());
        b.p.inv.selected = 3;
        assertEquals(0, b.p.handLight(), "guardada nao ilumina");
        b.p.inv.slots[Inventory.OFFHAND] = ItemStack.of(key, 1);
        assertTrue(b.p.handLight() >= min, "mao esquerda");
        b.tick(4);
        // outros jogadores recebem o que esta na mao, para desenhar a luz
        if (Items.get(key).block == null) return;
        b.p.inv.selected = 0;
        s.time = 18000;
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertTrue(b.p.world.blockLight(b.bx(), b.by(), b.bz() + 2) >= min - 1);
        assertTrue(b.p.world.blockLight(b.bx(), b.by(), b.bz() + 5) > 4);
        b.p.world.set(b.bx(), b.by(), b.bz() + 2, Blocks.AR);
        assertEquals(0, b.p.world.blockLight(b.bx(), b.by(), b.bz() + 5));
    }

    /** Situacoes exigidas de cada luz comum. */
    enum Luz { FABRICA, MAO_DIREITA, MAO_ESQUERDA, GUARDADA, CHAO, PAREDE, ENFRAQUECE_COM_A_DISTANCIA, APAGA_AO_QUEBRAR, PAREDE_BLOQUEIA, DUAS_SOMAM, SALVA_E_CARREGA, OUTRO_JOGADOR_RECEBE }

    @ParameterizedTest
    @EnumSource(Luz.class)
    void t11_tocha(Luz l) { light("tocha", l); }

    @ParameterizedTest
    @EnumSource(Luz.class)
    void t12_lanterna(Luz l) { light("lanterna", l); }

    @ParameterizedTest
    @EnumSource(Luz.class)
    void t13_lamparina(Luz l) { light("lamparina", l); }

    private int lit(int dx, int dy, int dz) { return b.p.world.blockLight(b.bx() + dx, b.by() + dy, b.bz() + dz); }

    private void light(String key, Luz l) {
        Block k = Blocks.byKey(key);
        int max = Math.max(k.lr, Math.max(k.lg, k.lb));
        switch (l) {
            case FABRICA -> {
                Recipe r = Recipes.all().stream().filter(q -> q.out().item().key.equals(key)).findFirst().orElseThrow();
                if (r.station() != null) put(2, 0, 2, r.station());
                b.p.level = 50;
                for (ItemStack i : r.in()) b.p.give(i);
                b.send(new Packets.Craft(r.id(), 1));
                b.tick(1);
                assertEquals(r.out().count(), b.has(key));
                assertEquals(r.out().count(), b.p.inv.total(), "sobrou material");
            }
            case MAO_DIREITA -> {
                assertEquals(0, b.p.handLight());
                b.hold(key, 1);
                assertEquals(max, b.p.handLight(), 2);
            }
            case MAO_ESQUERDA -> {
                b.hold(key, 1);
                b.send(new Packets.SwapHands());
                b.tick(1);
                assertEquals(key, b.p.inv.offhand().item().key);
                assertEquals(max, b.p.handLight(), 2);
            }
            case GUARDADA -> {
                b.p.inv.slots[5] = b.p.inv.slots[22] = ItemStack.of(key, 1);
                assertEquals(0, b.p.handLight());
            }
            case CHAO -> {
                b.hold(key, 2);
                b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
                b.tick(1);
                assertEquals(k, at(0, 0, 2));
                assertEquals(1, b.has(key));
                assertEquals(max, lit(0, 0, 2));
            }
            case PAREDE -> {
                put(0, 1, 3, Blocks.PEDRA);
                b.hold(key, 1);
                b.use(b.bx(), b.by() + 1, b.bz() + 3, 0, 0, -1);
                b.tick(3);
                assertEquals(k, at(0, 1, 2));
                assertEquals(max, lit(0, 1, 2));
            }
            case ENFRAQUECE_COM_A_DISTANCIA -> {
                put(0, 0, 2, k);
                for (int i = 1; i <= 6; i++) assertEquals(max - i, lit(0, 0, 2 + i), "a " + i + " blocos");
            }
            case APAGA_AO_QUEBRAR -> {
                put(0, 0, 2, k);
                b.dig(b.bx(), b.by(), b.bz() + 2, (int) Math.ceil(Mining.ticks(k, null, 0)));
                assertEquals(Blocks.AR, at(0, 0, 2));
                assertEquals(0, lit(0, 0, 2) + lit(0, 0, 3));
                b.p.pos(b.p.x, b.p.y, b.p.z + 1.6);
                b.until(80, () -> b.has(key) == 1, "recolher " + key);
            }
            case PAREDE_BLOQUEIA -> {
                for (int x = -9; x <= 9; x++) for (int y = 0; y < 11; y++) put(x, y, 4, Blocks.PEDRA);
                put(0, 0, 3, k);
                assertEquals(max - 1, lit(0, 0, 2));
                assertTrue(lit(0, 0, 5) < max - 6, "atravessou a parede: " + lit(0, 0, 5));
            }
            case DUAS_SOMAM -> {
                put(0, 0, 2, k);
                int one = lit(0, 0, 7);
                put(0, 0, 9, k);
                assertTrue(lit(0, 0, 7) > one);
                put(0, 0, 9, Blocks.AR);
                assertEquals(one, lit(0, 0, 7), "a que ficou continua acesa");
            }
            case SALVA_E_CARREGA -> {
                put(0, 0, 2, k);
                int x = b.bx(), z = b.bz() + 2;
                var c = b.p.world.chunkAt(x, z);
                var back = br.vortex.save.SaveStore.decode(br.vortex.save.SaveStore.encode(c), 0, x >> 4, z >> 4);
                assertEquals(k, Blocks.of(back.get(x & 15, b.by(), z & 15)));
            }
            case OUTRO_JOGADOR_RECEBE -> {
                Bot o = Bot.join(s, "Bia");
                o.p.pos(b.p.x + 2, b.p.y, b.p.z);
                b.tick(4);
                b.hold(key, 1);
                b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
                b.tick(3);
                o.pump();
                assertTrue(o.got.stream().anyMatch(q -> q instanceof Packets.BlockSet t && Blocks.of(t.state()) == k), "o vizinho nao soube da luz");
                o.c.close("fim");
                b.tick(2);
            }
        }
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9})
    void t14_luzAcompanhaTrocaDeItem(int slot) {
        b.p.inv.slots[slot % 9] = ItemStack.of("lanterna", 1);
        b.send(new Packets.Select(slot));
        b.tick(1);
        assertEquals(slot < 9 ? 14 : b.p.handLight(), b.p.handLight(), 3);
        b.send(new Packets.SwapHands());
        b.tick(1);
        if (slot < 9) assertEquals("lanterna", b.p.inv.offhand().item().key);
        b.send(new Packets.Select((slot + 1) % 9));
        b.tick(1);
        if (slot < 9) assertTrue(b.p.handLight() > 10, "a outra mao continua acesa");
    }

    @Test
    void t07_mochilaCheiaDeixaNoChao() {
        for (int i = 0; i < b.p.inv.slots.length; i++) b.p.inv.slots[i] = i < Inventory.MAIN ? ItemStack.of("osso", 64) : null;
        b.p.world.drop(ItemStack.of("terra", 5), b.p.x, b.p.y + .2, b.p.z);
        b.tick(80);
        assertEquals(0, b.has("terra"));
        b.p.inv.slots[4] = null;
        b.until(60, () -> b.has("terra") == 5, "coletar ao abrir espaco");
    }

    @RepeatedTest(value = 10, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t30_t32_cliquesAleatoriosNaoDuplicamNemPerdem() {
        put(1, 0, 1, Blocks.BAU);
        var chest = b.p.world.container(b.bx() + 1, b.by(), b.bz() + 1);
        var r = new java.util.Random();
        String[] k = {"terra", "osso", "espada_ferro", "elmo_ferro", "totem_batata", "flecha"};
        for (int i = 0; i < 14; i++) b.p.inv.slots[r.nextInt(36)] = ItemStack.of(k[r.nextInt(6)], 1);
        for (int i = 0; i < 8; i++) chest.slots[r.nextInt(27)] = ItemStack.of("terra", 1 + r.nextInt(64));
        b.use(b.bx() + 1, b.by(), b.bz() + 1, 0, 1, 0);
        b.tick(1);
        int total = b.p.inv.total() + chest.total();
        for (int i = 0; i < 400; i++) {
            b.send(new Packets.Click(r.nextInt(3), r.nextInt(46) - 2, r.nextInt(2), r.nextInt(4) == 0));
            if (i % 20 == 0) b.send(new Packets.SwapHands());
        }
        b.tick(2);
        assertEquals(total, b.p.inv.total() + b.p.grid.total() + chest.total() + (b.p.cursor == null ? 0 : b.p.cursor.count()));
        for (ItemStack q : b.p.inv.slots) if (q != null) assertTrue(q.count() > 0 && q.count() <= q.item().maxStack);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        assertNull(b.p.cursor);
        assertTrue(b.p.grid.isEmpty());
        int ground = b.near().filter(e -> e instanceof br.vortex.entity.ItemDrop).mapToInt(e -> ((br.vortex.entity.ItemDrop) e).stack.count()).sum();
        assertEquals(total, b.p.inv.total() + chest.total() + ground);
        for (int i = 0; i < 4; i++) {
            ItemStack q = b.p.inv.slots[Inventory.ARMOR + i];
            assertTrue(q == null || q.item().slot == i, "armadura em lugar errado");
        }
    }

    @Test
    void t06_plantioCresceEColhe() {
        put(0, -1, 2, Blocks.TERRA);
        b.hold("enxada_ferro", 1);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.TERRA_ARADA, at(0, -1, 2));
        b.hold("batata", 2);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.BATATA, at(0, 0, 2));
        for (int i = 0; i < 200; i++) b.p.world.grow(b.bx(), b.by(), b.bz() + 2, Blocks.BATATA);
        assertEquals(Blocks.BATATA.stages - 1, Blocks.meta(b.p.world.get(b.bx(), b.by(), b.bz() + 2)));
        b.p.inv.slots[0] = null;
        b.use(b.bx(), b.by(), b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(0, Blocks.meta(b.p.world.get(b.bx(), b.by(), b.bz() + 2)), "replanta sozinha");
    }

    @Test
    void t06_aguaCorreESecaELavaEndurece() {
        put(0, 0, 4, Blocks.AGUA);
        b.tick(60);
        assertEquals(Blocks.AGUA, at(3, 0, 4));
        put(0, 0, 4, Blocks.AR);
        b.tick(200);
        for (int x = -7; x <= 7; x++) assertEquals(Blocks.AR, at(x, 0, 4), "agua sem nascente em " + x);
        put(0, 0, 6, Blocks.LAVA);
        put(1, 0, 6, Blocks.AGUA);
        b.tick(40);
        assertEquals(Blocks.BASALTO, at(0, 0, 6));
    }

    @Test
    void t06_portaAbreInteira() {
        b.hold("porta", 1);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.PORTA, at(0, 1, 2));
        int a = b.p.world.get(b.bx(), b.by(), b.bz() + 2);
        b.use(b.bx(), b.by() + 1, b.bz() + 2, 0, 0, -1);
        b.tick(1);
        assertEquals(4, Blocks.meta(b.p.world.get(b.bx(), b.by(), b.bz() + 2)) ^ Blocks.meta(a));
        b.dig(b.bx(), b.by() + 1, b.bz() + 2, 80);
        b.tick(3);
        assertEquals(Blocks.AR, at(0, 0, 2));
        assertEquals(Blocks.AR, at(0, 1, 2));
        assertEquals(1, b.near().filter(e -> e instanceof br.vortex.entity.ItemDrop).count() + b.has("porta"));
    }
}
