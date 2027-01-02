package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.item.Container;
import br.vortex.item.Inventory;
import br.vortex.item.ItemStack;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerPlayer;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;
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
import org.junit.jupiter.params.provider.MethodSource;

/** Item 57: grade de criacao, descobertas e sono. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class GridTest {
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
    void reset() {
        b.fresh();
        Arrays.fill(b.p.grid.slots, null);
        b.p.level = 20;
    }

    static Stream<Recipe> drawn() { return Recipes.all().stream().filter(Recipe::grid); }

    private static Container lay(Recipe r, int dx, int dy, boolean flip) {
        Container g = new Container(9);
        int[] p = r.plan(), n = r.need();
        int w = 0;
        for (int i = 0; i < 9; i++) if (p[i] >= 0) w = Math.max(w, i % 3);
        for (int i = 0; i < 9; i++)
            if (p[i] >= 0) {
                int x = (flip ? w - i % 3 : i % 3) + dx, y = i / 3 + dy;
                if (x > 2 || y > 2) return null;
                g.slots[y * 3 + x] = new ItemStack(r.in()[p[i]].item(), n[i]);
            }
        return g;
    }

    /** Cada desenho forma a sua receita e nenhuma outra, em qualquer canto e espelhado, e cobra o preco da lista. */
    @ParameterizedTest
    @MethodSource("drawn")
    void t57_desenhoFormaSoASuaReceita(Recipe r) {
        int seen = 0;
        for (int dy = 0; dy < 3; dy++)
            for (int dx = 0; dx < 3; dx++)
                for (boolean flip : new boolean[]{false, true}) {
                    Container g = lay(r, dx, dy, flip);
                    if (g == null) continue;
                    seen++;
                    Recipes.Match m = Recipes.match(g);
                    assertNotNull(m);
                    assertTrue(m.enough());
                    assertEquals(r.out(), m.recipe().out(), "conflito com a receita " + m.recipe().id());
                    Map<Object, Integer> cost = new HashMap<>();
                    for (int i = 0; i < 9; i++) if (m.cost()[i] > 0) cost.merge(g.slots[i].item(), m.cost()[i], Integer::sum);
                    for (ItemStack in : r.in()) assertEquals(in.count(), cost.get(in.item()), "preco de " + in.item().key);
                    assertEquals(r.in().length, cost.size());
                }
        assertTrue(seen >= 2);
    }

    /** Casa a mais, casa a menos ou item trocado nao forma a mesma peca. */
    @ParameterizedTest
    @MethodSource("drawn")
    void t57_desenhoErradoNaoForma(Recipe r) {
        if (r.cells() == null) return;
        for (int i = 0; i < 9; i++) {
            Container g = lay(r, 0, 0, false);
            g.slots[i] = g.slots[i] == null ? ItemStack.of("osso", 1) : null;
            Recipes.Match m = Recipes.match(g);
            assertTrue(m == null || !m.recipe().out().equals(r.out()), "casa " + i);
        }
    }

    private void bench() { b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.BANCADA); }

    private void put(int slot, String item, int n) { b.p.grid.slots[slot] = ItemStack.of(item, n); }

    private void click(int slot, boolean shift) {
        b.send(new Packets.Click(2, slot, 0, shift));
        b.tick(1);
    }

    @Test
    void t57_montaClicandoEPegaOResultado() {
        b.p.inv.slots[0] = ItemStack.of("tronco_ipe", 3);
        b.send(new Packets.Click(0, 0, 0, false));
        b.send(new Packets.Click(2, 4, 1, false));
        b.tick(1);
        assertEquals(1, b.p.grid.slots[4].count(), "botao direito larga um");
        b.send(new Packets.Click(0, 0, 0, false));
        click(9, false);
        assertEquals("tabua_ipe", b.p.cursor.item().key);
        assertEquals(4, b.p.cursor.count());
        assertNull(b.p.grid.slots[4]);
        assertEquals(2, b.has("tronco_ipe"));
    }

    @Test
    void t57_shiftFazTudoDeUmaVez() {
        put(0, "tronco_ipe", 10);
        click(9, true);
        assertEquals(40, b.has("tabua_ipe"));
        assertNull(b.p.grid.slots[0]);
    }

    @Test
    void t57_faltaOficinaNaoGasta() {
        for (int i = 0; i < 6; i++) put(i, "galho", 1);
        click(9, false);
        assertNull(b.p.cursor);
        assertNotNull(b.p.grid.slots[0]);
        bench();
        click(9, false);
        assertEquals("cerca", b.p.cursor.item().key);
    }

    @Test
    void t57_nivelBaixoNaoGasta() {
        bench();
        b.p.level = 1;
        Recipe r = Recipes.find("espada_vortexita");
        Container g = lay(r, 0, 0, false);
        System.arraycopy(g.slots, 0, b.p.grid.slots, 0, 9);
        click(9, false);
        assertNull(b.p.cursor);
        assertEquals(g.total(), b.p.grid.total());
    }

    @Test
    void t57_faltaQuantidade() {
        Recipe r = Recipes.find("marreta");
        Container g = lay(r, 0, 0, false);
        assertTrue(Recipes.match(g).enough());
        g.slots[0] = g.slots[0].withCount(1);
        assertFalse(Recipes.match(g).enough());
        bench();
        System.arraycopy(g.slots, 0, b.p.grid.slots, 0, 9);
        click(9, false);
        assertNull(b.p.cursor);
    }

    @Test
    void t57_cursorOcupadoComOutraCoisaNaoPerde() {
        put(0, "tronco_ipe", 1);
        b.p.cursor = ItemStack.of("osso", 1);
        click(9, false);
        assertEquals("osso", b.p.cursor.item().key);
        assertEquals(1, b.p.grid.slots[0].count());
    }

    @Test
    void t57_arrumaFazEDevolve() {
        bench();
        b.p.inv.slots[3] = ItemStack.of("barra_ferro", 9);
        b.p.inv.slots[4] = ItemStack.of("galho", 9);
        Recipe r = Recipes.find("picareta_ferro");
        b.send(new Packets.Arrange(r.id(), 2));
        b.tick(1);
        assertEquals(6 + 4, b.p.grid.total());
        assertEquals(3, b.has("barra_ferro"));
        b.send(new Packets.Arrange(-1, 0));
        b.tick(1);
        assertTrue(b.p.grid.isEmpty());
        assertEquals(9, b.has("barra_ferro"));
        b.send(new Packets.Arrange(r.id(), 99));
        b.tick(1);
        click(9, true);
        assertEquals(3, b.has("picareta_ferro"));
        assertEquals(3, b.has("galho"));
    }

    @Test
    void t57_fecharDevolveMesmoComMochilaCheia() {
        put(0, "osso", 5);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        assertTrue(b.p.grid.isEmpty());
        assertEquals(5, b.has("osso"));
        for (int i = 0; i < Inventory.MAIN; i++) b.p.inv.slots[i] = ItemStack.of("pedra", 64);
        put(0, "osso", 5);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        assertTrue(b.p.world.entities().stream().anyMatch(e -> e instanceof br.vortex.entity.ItemDrop d && d.stack.item().key.equals("osso") && d.stack.count() == 5), "a sobra cai no chao");
    }

    @Test
    void t57_morrerLargaAGrade() {
        put(0, "rubi_brasa", 2);
        b.p.hurt(DamageType.VAZIO, 1000, null, 0);
        b.tick(1);
        assertTrue(b.p.grid.isEmpty());
        assertTrue(b.p.world.entities().stream().anyMatch(e -> e instanceof br.vortex.entity.ItemDrop d && d.stack.item().key.equals("rubi_brasa")));
    }

    @Test
    void t57_gravaGradeEDescobertas() {
        put(4, "rubi_brasa", 2);
        b.p.inv.slots[0] = ItemStack.of("turmalina", 1);
        b.send(new Packets.Select(1));
        b.send(new Packets.Click(0, 0, 0, false));
        b.tick(2);
        ServerPlayer q = b.p;
        var t = q.save();
        q.grid.slots[4] = null;
        q.load(t);
        assertEquals(2, q.grid.slots[4].count());
        Packets.Bench k = b.last(Packets.Bench.class);
        int id = br.vortex.item.Items.get("turmalina").id;
        assertTrue((k.seen()[id >> 5] >> (id & 31) & 1) != 0);
        assertTrue(t.list("vistos").stream().anyMatch(x -> x.s("i", "").equals("turmalina")));
    }

    @Test
    void t57_melhoriaPassaParaAPecaNova() {
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.ALTAR);
        Container g = lay(Recipes.find("arco_vortice"), 0, 0, false);
        for (int i = 0; i < 9; i++) if (g.slots[i] != null && g.slots[i].item().key.equals("arco")) g.slots[i] = new ItemStack(g.slots[i].item(), 1, 30, 3);
        System.arraycopy(g.slots, 0, b.p.grid.slots, 0, 9);
        click(9, false);
        assertEquals("arco_vortice", b.p.cursor.item().key);
        assertEquals(3, b.p.cursor.plus());
    }

    /** Mexer ao acaso na grade nunca cria nem some com item, fora o que cada receita troca. */
    @RepeatedTest(12)
    void t57_cliquesAoAcasoConservamItens(RepetitionInfo n) {
        Random r = new Random(570 + n.getCurrentRepetition());
        String[] kinds = {"osso", "turmalina", "pena", "couro"};
        for (int i = 0; i < 8; i++) b.p.inv.slots[r.nextInt(36)] = ItemStack.of(kinds[r.nextInt(4)], 1 + r.nextInt(20));
        int had = b.p.inv.total();
        for (int i = 0; i < 300; i++) {
            int k = r.nextInt(10);
            if (k < 8) b.send(new Packets.Click(r.nextBoolean() ? 2 : 0, r.nextInt(12), r.nextInt(2), r.nextInt(5) == 0));
            else if (k == 8) b.send(new Packets.Arrange(r.nextInt(Recipes.all().size() + 4) - 2, r.nextInt(70) - 2));
            else b.send(new Packets.CloseScreen());
            b.tick(1);
            assertEquals(had, b.p.inv.total() + b.p.grid.total() + (b.p.cursor == null ? 0 : b.p.cursor.count()), "passo " + i);
        }
    }

    // ---- sono

    private void lie() {
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.REDE);
        b.use(b.bx() + 1, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
    }

    private int rest() { return b.last(Packets.Rest.class) == null ? -1 : b.last(Packets.Rest.class).state(); }

    @Test
    void t57_dormirDescansaEAmanhece() {
        s.time = 14000;
        b.p.hp = 6;
        b.p.stamina = 10;
        lie();
        assertEquals(1, rest());
        for (int i = 0; i < 80 && rest() == 1; i++) {
            b.clear();
            b.tick(1);
        }
        assertEquals(2, rest());
        assertTrue(Math.floorMod(s.time, 24000) < 2000);
        assertTrue(b.p.hp >= 13);
        assertTrue(b.p.stamina > 90);
        assertTrue(b.p.food < 19.5 && b.p.food >= 4);
    }

    @Test
    void t57_levantarAntesNaoPulaANoite() {
        s.time = 14000;
        lie();
        b.tick(20);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        assertEquals(0, rest());
        for (int i = 0; i < 90; i++) {
            b.clear();
            b.tick(1);
        }
        assertTrue(s.time < 15000);
    }

    @Test
    void t57_apanharAcorda() {
        s.time = 14000;
        lie();
        b.p.hurt(DamageType.CORPO, 2, null, 0);
        b.tick(2);
        assertEquals(0, rest());
    }

    @Test
    void t57_deDiaOuComMonstroPertoNaoDorme() {
        lie();
        assertEquals(-1, rest(), "de dia so marca a rede");
        assertNotNull(b.p.bed);
        s.time = 14000;
        b.mob(EntityType.TOCO_VIVO, 4, 4);
        b.tick(1);
        b.p.age += 1000;
        b.use(b.bx() + 1, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(-1, rest());
    }
}
