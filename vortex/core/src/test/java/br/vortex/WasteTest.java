package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Nada se gasta a toa, e a lava queima na fornalha. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class WasteTest {
    GameServer s;
    Bot b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() {
        b.fresh();
        b.p.food = b.p.water = 20;
        b.p.hp = b.p.maxHp;
    }

    private void use(String k) {
        b.p.inv.slots[0] = ItemStack.of(k, 1);
        b.send(new Packets.UseItem());
        b.tick(1);
    }

    private boolean spent(String k) { return b.p.inv.count(Items.get(k)) == 0; }

    @ParameterizedTest
    @ValueSource(strings = {"atadura", "cabaca_agua", "coco", "manga", "batata_assada", "peixe_assado"})
    void t94_cheioESaoNaoGasta(String k) {
        use(k);
        assertFalse(spent(k));
    }

    @ParameterizedTest
    @CsvSource({"atadura,20,20,5", "cabaca_agua,20,10,20", "coco,20,10,20", "coco,10,20,20", "manga,10,20,20", "batata_assada,10,20,20"})
    void t94_quandoFazFaltaGasta(String k, float food, float water, float hp) {
        b.p.food = food;
        b.p.water = water;
        b.p.hp = hp;
        use(k);
        assertTrue(spent(k));
    }

    /** Quem da efeito vale sempre: pode ser guardado para antes da briga. */
    @ParameterizedTest
    @ValueSource(strings = {"cafe_coado", "rapadura", "garrafada", "unguento_jenipapo"})
    void t94_efeitoValeMesmoCheio(String k) {
        use(k);
        assertTrue(spent(k));
        assertFalse(b.p.effects.isEmpty());
    }

    private Recipe copper() { return Recipes.all().stream().filter(r -> r.out().item().key.equals("barra_cobre") && r.station() == Blocks.FORNALHA).findFirst().orElseThrow(); }

    private void smelt(int n) {
        b.p.world.set(b.bx() + 2, b.by(), b.bz(), Blocks.FORNALHA);
        b.send(new Packets.Craft(copper().id(), n));
        b.tick(1);
    }

    private int n(String k) { return b.p.inv.count(Items.get(k)); }

    @Test
    void t94_lavaQueimaQuarentaEDevolveACabaca() {
        b.p.give(ItemStack.of("cabaca_lava", 1));
        b.p.give(ItemStack.of("cobre_bruto", 50));
        smelt(50);
        assertEquals(40, n("barra_cobre"));
        assertEquals(1, n("cabaca"));
        assertEquals(0, n("cabaca_lava"));
        assertEquals(10, n("cobre_bruto"));
    }

    @Test
    void t94_turfaVemAntesDaLava() {
        b.p.give(ItemStack.of("cabaca_lava", 1));
        b.p.give(ItemStack.of("turfa", 1));
        b.p.give(ItemStack.of("cobre_bruto", 8));
        smelt(8);
        assertEquals(8, n("barra_cobre"));
        assertEquals(1, n("cabaca_lava"));
        assertEquals(0, n("turfa"));
    }

    @Test
    void t94_semCombustivelNaoFunde() {
        b.p.give(ItemStack.of("cobre_bruto", 3));
        smelt(3);
        assertEquals(0, n("barra_cobre"));
        assertEquals(3, n("cobre_bruto"));
    }

    @ParameterizedTest
    @CsvSource({"SOBREVIVENCIA,true", "AVENTURA,false"})
    void t94_cabacaNaoTiraAguaNaAventura(GameMode g, boolean may) {
        b.p.world.set(b.bx(), b.by() - 1, b.bz() + 1, Blocks.AGUA);
        b.p.mode = g;
        b.p.pitch = 55;
        b.p.yaw = 0;
        use("cabaca");
        assertEquals(may, n("cabaca_agua") == 1);
    }
}
