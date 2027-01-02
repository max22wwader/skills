package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.gen.Generator;
import br.vortex.gen.Saplings;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Loot;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.server.Actions;
import br.vortex.server.GameServer;
import br.vortex.server.Trades;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.BitSet;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 85: na sobrevivencia tudo pode ser obtido, e tudo o que se obtem serve para alguma coisa. */
class ReachTest {
    private static final String[] CHESTS = {"aldeia", "ruina", "templo", "breu", "engenho", "farol", "tropeiro", "palafita", "mina"};

    /** Tudo o que se alcanca partindo do que nasce no mundo, dos bichos e dos baus. */
    private static Set<Item> reach(Set<Block> world) {
        Set<Item> has = new LinkedHashSet<>();
        // ovo da galinha viva e la da tosquia
        for (String k : List.of("ovo", "la")) has.add(Items.find(k));
        for (EntityType t : EntityType.values()) for (Loot.Entry e : Loot.table(t.key)) has.add(e.item());
        for (String k : CHESTS) for (Loot.Entry e : Loot.table("bau_" + k)) has.add(e.item());
        for (int n = -1; n != has.size() + world.size(); ) {
            n = has.size() + world.size();
            for (Item i : has) if (i.block != null) world.add(i.block);
            for (Block b : world) {
                if (b.hardness < 0 || b.tier > 0 && has.stream().noneMatch(i -> i.tool == b.tool && i.tier >= b.tier)) continue;
                String k = b.drop == null ? b.key : b.drop;
                if (!k.isEmpty()) has.add(Items.find(k));
                if (b.bonus != null) has.add(Items.find(b.bonus));
                if ((b.key.startsWith("folha") || b == Blocks.SAMAMBAIA) && has.contains(Items.find("foice_madeira"))) has.add(Items.find(b.key));
                if (b.key.startsWith("folha_ipe")) has.add(Items.of(Blocks.MUDA_IPE));
                Block m = Saplings.from(b);
                if (m != null) has.add(Items.of(m));
            }
            for (Recipe r : Recipes.all()) if ((r.station() == null || world.contains(r.station())) && Arrays.stream(r.in()).allMatch(i -> has.contains(i.item()))) has.add(r.out().item());
            for (EntityType t : EntityType.values()) for (Trades.Offer o : Trades.of(t)) if (has.contains(o.a().item()) && (o.b() == null || has.contains(o.b().item()))) has.add(o.out().item());
        }
        return has;
    }

    /** Blocos do terreno que ao quebrar viram outra coisa, e as cabacas que se enchem com o uso. */
    private static boolean onlyNatural(Item i) {
        return i.key.equals("cabaca_agua") || i.key.equals("cabaca_lava") || i.block != null && (i.block.hardness < 0 || i.block.drop != null && !i.block.drop.equals(i.block.key));
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 42, 777, -5, 20260101, 987654321L, Long.MAX_VALUE, Long.MIN_VALUE})
    void t85_todoItemPodeSerObtidoEmQualquerMundo(long seed) {
        BitSet seen = new BitSet();
        for (int dim = 0; dim < 2; dim++) {
            Generator g = Generator.of(dim, seed);
            for (int i = 0; i < 700; i++) {
                Chunk c = g.generate((i * 7919 + 31) % 500 - 250, (int) (i * 104729L % 500) - 250).chunk();
                for (short s : c.blocks) seen.set(Blocks.id(s & 0xffff));
            }
        }
        Set<Block> world = new HashSet<>();
        for (int i = seen.nextSetBit(0); i >= 0; i = seen.nextSetBit(i + 1)) world.add(Blocks.of(i));
        Set<Item> has = reach(world);
        assertEquals(List.of(), Items.all().stream().filter(i -> !has.contains(i) && !onlyNatural(i)).map(i -> i.key).toList());
        assertEquals(List.of(), Recipes.all().stream().filter(r -> !world.contains(r.station()) && r.station() != null || !Arrays.stream(r.in()).allMatch(i -> has.contains(i.item()))).map(r -> r.out().item().key).toList(), "receitas impossiveis");
    }

    @Test
    void t85_foiceColheASamambaia(@TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(1), d);
        var w = s.world(0);
        for (String k : new String[]{"foice_madeira", "foice_ferro"}) assertTrue(w.drops(Blocks.SAMAMBAIA, 0, ItemStack.of(k, 1), 0).stream().anyMatch(i -> i.item().key.equals("samambaia") && i.count() == 1), k);
        for (ItemStack t : new ItemStack[]{null, ItemStack.of("machado_ferro", 1)}) for (int i = 0; i < 50; i++) assertTrue(w.drops(Blocks.SAMAMBAIA, 0, t, 0).stream().noneMatch(q -> q.item().key.equals("samambaia")));
        s.stop();
    }

    @Test
    void t85_todoMaterialServeParaAlgo() {
        Set<Item> used = new HashSet<>(List.of(Items.find("flecha")));
        for (Recipe r : Recipes.all()) for (ItemStack i : r.in()) used.add(i.item());
        for (EntityType t : EntityType.values()) for (Trades.Offer o : Trades.of(t)) used.add(o.a().item());
        for (int p = 0; p < 5; p++) used.add(Actions.upgradeCost(new ItemStack(Items.find("espada_ferro"), 1, 0, p)).item());
        assertEquals(List.of(), Items.all().stream().filter(i -> i.kind == Item.Kind.MATERIAL && i.fuel == 0 && !used.contains(i)).map(i -> i.key).toList());
    }

    @ParameterizedTest
    @ValueSource(strings = {"bancada", "bau", "porta", "canoa", "laje_madeira", "degrau_madeira", "estante", "escudo", "galho"})
    void t85_qualquerMadeiraServe(String out) {
        for (String w : new String[]{"ipe", "palma", "mangue", "araucaria", "samauma", "brasil"})
            assertTrue(Recipes.all().stream().anyMatch(r -> r.out().item().key.equals(out) && r.in()[0].item().key.endsWith("_" + w)), out + " de " + w);
    }
}
