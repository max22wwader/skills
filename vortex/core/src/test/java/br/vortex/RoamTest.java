package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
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
import org.junit.jupiter.params.provider.EnumSource;

/** Quem tem casa volta para ela, e bicho satisfeito nao come a toa. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class RoamTest {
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
    void fresh() { b.fresh(); }

    /** Perseguiu alguem ate o outro lado e perdeu o rastro: volta para perto de onde mora. */
    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GUARDIAO_BURITI", "SENHOR_BRASEIRO", "CASCA_OCA", "ESPINHACO", "LAMACENTO"})
    void t96_voltaParaCasa(EntityType t) {
        s.time = 15000;
        b.p.mode = GameMode.CRIATIVO;
        Mob m = b.mob(t, -11, 0);
        m.persistent = true;
        m.home(b.p.x + 60, b.p.y, b.p.z);
        b.until(1500, () -> m.x > b.p.x, "tomar o rumo de casa");
        assertTrue(m.alive());
    }

    @Test
    void t96_mansoQueMoravaLongeSegueODono() {
        Mob m = b.mob(EntityType.ONCA, 3, 0);
        m.home(b.p.x + 200, b.p.y, b.p.z);
        for (int i = 0; i < 3; i++) feed(m, "carne_boi");
        assertEquals("Ana", m.owner);
        b.tick(600);
        assertTrue(Math.hypot(m.x - b.p.x, m.z - b.p.z) < 8, "foi embora");
    }

    /** Quantos sobraram na mao de 2 oferecidos. */
    private int feed(Mob m, String k) {
        b.p.inv.slots[0] = ItemStack.of(k, 2);
        b.tick(1);
        m.pos(b.p.x + 2, b.p.y, b.p.z);
        b.send(new Packets.Interact(m.id));
        b.tick(1);
        return b.p.inv.slots[0] == null ? 0 : b.p.inv.slots[0].count();
    }

    @ParameterizedTest
    @CsvSource({"VACA,espiga_milho", "PORCO,batata", "OVELHA,espiga_milho", "GALINHA,espiga_milho"})
    void t96_satisfeitoNaoGastaComida(EntityType t, String k) {
        b.p.food = 5;
        Mob m = b.mob(t, 2, 0);
        assertEquals(1, feed(m, k), "a primeira vale");
        assertEquals(2, feed(m, k), "ja quer namorar");
        assertEquals(5, b.p.food, 1, "nem quem oferece come no lugar dele");
    }

    @Test
    void t96_machucadoComeMesmoSatisfeito() {
        Mob m = b.mob(EntityType.VACA, 2, 0);
        feed(m, "espiga_milho");
        m.hp = 2;
        assertEquals(1, feed(m, "espiga_milho"));
        assertTrue(m.hp > 2);
    }

    @Test
    void t96_filhoteSempreCome() {
        Mob m = b.mob(EntityType.VACA, 2, 0);
        m.makeBaby();
        for (int i = 0; i < 3; i++) assertEquals(1, feed(m, "espiga_milho"));
    }

    @Test
    void t96_ovelhaTosquiadaComeParaALaVoltar() {
        Mob m = b.mob(EntityType.OVELHA, 2, 0);
        assertTrue(m.shear());
        for (int i = 0; i < 4; i++) assertEquals(1, feed(m, "espiga_milho"));
        assertTrue(m.shear(), "a la voltou");
    }

    @ParameterizedTest
    @CsvSource({"foice_ferro,1", "espada_ferro,0"})
    void t96_foiceColheCapimDourado(String k, int n) {
        assertEquals(n, b.p.world.drops(Blocks.CAPIM_DOURADO, 0, ItemStack.of(k, 1), 0).stream().filter(i -> i.item().key.equals("capim_dourado")).count());
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"VACA", "OVELHA"})
    void t96_capimDouradoAlimenta(EntityType t) { assertEquals(1, feed(b.mob(t, 2, 0), "capim_dourado")); }

    /** Todo alimento de bicho sai de algum bloco, receita ou tabela. */
    @Test
    void t96_todaComidaDeBichoSePodeObter() {
        java.util.Set<String> have = new java.util.HashSet<>();
        for (EntityType t : EntityType.values()) for (var e : br.vortex.item.Loot.table(t.key)) have.add(e.item().key);
        for (var r : br.vortex.item.Recipes.all()) have.add(r.out().item().key);
        ItemStack scythe = ItemStack.of("foice_vortexita", 1);
        for (var k : Blocks.all()) if (k.hardness >= 0) for (int i = 0; i < 40; i++) for (ItemStack d : b.p.world.drops(k, br.vortex.world.Fruit.is(k) ? br.vortex.world.Fruit.MADURA : Math.max(0, k.stages - 1), scythe, 0)) have.add(d.item().key);
        for (EntityType t : EntityType.values()) for (String f : t.foods) assertTrue(have.contains(f), t + " come " + f);
    }
}
