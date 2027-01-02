package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.server.Trades;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.ToolType;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Nenhuma torneira: o que se compra, fabrica, poe e recolhe nunca rende mais do que custou. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TapTest {
    private record Swap(String how, Map<String, Double> in, Map<String, Double> out) {}

    GameServer s;
    Bot b;
    private final List<Swap> swaps = new ArrayList<>();

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
        for (Recipe r : Recipes.all()) swaps.add(new Swap("receita", bag(r.in()), bag(r.out())));
        for (EntityType t : EntityType.values()) for (Trades.Offer o : Trades.of(t)) swaps.add(new Swap(t.key, o.b() == null ? bag(o.a()) : bag(o.a(), o.b()), bag(o.out())));
        for (Block k : Blocks.all()) {
            if (Items.find(k.key) == null || k.hardness < 0) continue;
            for (ItemStack t : tools(k)) {
                Map<String, Double> sum = new HashMap<>();
                for (int i = 0; i < 2000; i++) for (ItemStack q : s.world(0).drops(k, Blocks.laid(k), t, .25)) sum.merge(q.item().key, (double) q.count(), Double::sum);
                sum.replaceAll((i, n) -> n / 2000);
                swaps.add(new Swap("quebra com " + (t == null ? "a mao" : t.item().key), Map.of(k.key, 1.0), sum));
            }
        }
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() { b.fresh(); }

    private static Map<String, Double> bag(ItemStack... l) {
        Map<String, Double> m = new HashMap<>();
        for (ItemStack i : l) m.merge(i.item().key, (double) i.count(), Double::sum);
        return m;
    }

    private static List<ItemStack> tools(Block k) {
        List<ItemStack> l = new ArrayList<>();
        l.add(null);
        for (Item i : Items.all()) if (i.tool != null && (i.tool == k.tool || i.tool == ToolType.FOICE)) l.add(new ItemStack(i, 1));
        return l;
    }

    @Test
    void t103_recolherNuncaDevolveOBlocoEMaisAlgo() {
        for (Swap w : swaps) for (String k : w.in.keySet())
            if (w.out.getOrDefault(k, 0.0) >= w.in.get(k)) assertEquals(w.in, w.out, w.how + " " + k);
    }

    /** Partindo so deste item, o menor custo de cada coisa; dar a volta nao pode baratear o proprio item. */
    @ParameterizedTest
    @ValueSource(strings = {"moeda", "fibra", "galho", "silex", "ferro_bruto", "barra_ferro", "couro", "la", "ovo", "batata", "espiga_milho", "turfa", "bola_argila", "laranja", "escama", "turmalina", "cascalho", "folha_palma"})
    void t103_darAVoltaNaoRende(String base) {
        assertNotNull(Items.find(base) == null ? null : base, base);
        Map<String, Double> cost = new HashMap<>(Map.of(base, 1.0));
        for (int i = 0; i < 60; i++) for (Swap w : swaps) {
            double c = 0;
            for (var e : w.in.entrySet()) c += cost.getOrDefault(e.getKey(), 1e9) * e.getValue();
            // o que volta do proprio bloco abate do custo
            for (var e : w.in.entrySet()) c -= cost.getOrDefault(e.getKey(), 1e9) * Math.min(e.getValue(), w.out.getOrDefault(e.getKey(), 0.0));
            if (c < 1e8 && w.in.keySet().stream().allMatch(cost::containsKey)) for (var e : w.out.entrySet()) if (!w.in.containsKey(e.getKey())) cost.merge(e.getKey(), c / e.getValue(), Math::min);
        }
        cost.forEach((k, c) -> assertTrue(c > 1e-6, k + " sai de graca"));
        assertTrue(cost.get(base) >= 1, base + " sai por " + cost.get(base));
    }

    /** Soma do que esta na mochila e no chao. */
    private Map<String, Integer> have() {
        Map<String, Integer> m = new HashMap<>();
        for (ItemStack i : b.p.inv.slots) if (i != null && i.item().tool == null) m.merge(i.item().key, i.count(), Integer::sum);
        for (var e : b.p.world.entities()) if (!e.removed && e instanceof ItemDrop d && Math.hypot(d.x - b.p.x, d.z - b.p.z) < 6 && Math.abs(d.y - b.p.y) < 3) m.merge(d.stack.item().key, d.stack.count(), Integer::sum);
        return m;
    }

    @ParameterizedTest
    @ValueSource(strings = {"cascalho", "samambaia", "capim_dourado", "folha_palma", "folha_mata", "folha_ipe_roxo", "folha_araucaria"})
    void t103_porERecolherDevolveSoOMesmo(String key) {
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz() + 2;
        w.set(x, y - 1, z, Blocks.GRAMA);
        for (int i = 0; i < 30; i++) {
            for (var e : w.entities()) if (e instanceof ItemDrop) e.removed = true;
            java.util.Arrays.fill(b.p.inv.slots, null);
            b.hold(key, 1);
            b.use(x, y - 1, z, 0, 1, 0);
            b.tick(1);
            assertEquals(Blocks.byKey(key), w.block(x, y, z), "posto");
            assertTrue(Blocks.placed(w.get(x, y, z)));
            b.hold("foice_ferro", 1);
            b.dig(x, y, z, 60);
            assertEquals(Blocks.AR, w.block(x, y, z), "recolhido");
            assertEquals(Map.of(key, 1), have());
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"cascalho", "samambaia", "capim_dourado", "folha_mata"})
    void t103_oDaNaturezaContinuaRendendo(String key) {
        ItemStack t = ItemStack.of("foice_ferro", 1);
        int self = 0, more = 0;
        for (int i = 0; i < 400; i++) for (ItemStack q : s.world(0).drops(Blocks.byKey(key), 0, t, 0)) if (q.item().key.equals(key)) self++; else more += q.count();
        assertEquals(400, self);
        assertTrue(more > 20, "extra: " + more);
    }

    @Test
    void t103_folhaPostaNaoCaiComAArvore() {
        ServerWorld w = b.p.world;
        int x = b.bx() + 2, y = b.by(), z = b.bz() + 2;
        for (int h = 0; h < 4; h++) w.set(x, y + h, z, Blocks.TRONCO_IPE);
        w.set(x + 1, y + 3, z, Blocks.FOLHA_MATA);
        w.set(x - 1, y + 3, z, Blocks.state(Blocks.FOLHA_MATA, 1));
        for (int h = 0; h < 4; h++) {
            w.set(x, y + h, z, Blocks.AR);
            w.logRemoved(x, y + h, z);
        }
        b.tick(260);
        assertEquals(Blocks.AR, w.block(x + 1, y + 3, z), "a da arvore cai");
        assertEquals(Blocks.FOLHA_MATA, w.block(x - 1, y + 3, z), "a cerca viva fica");
    }

    @Test
    void t103_cascalhoQueCaiContinuaSendoDeQuemPos() {
        ServerWorld w = b.p.world;
        int x = b.bx() + 2, y = b.by(), z = b.bz() + 2;
        w.set(x, y + 4, z, Blocks.state(Blocks.CASCALHO, 1));
        b.tick(60);
        assertEquals(Blocks.state(Blocks.CASCALHO, 1), w.get(x, y, z));
    }
}
