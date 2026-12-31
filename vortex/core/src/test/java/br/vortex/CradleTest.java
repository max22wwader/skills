package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
import br.vortex.rpg.Stat;
import br.vortex.server.GameServer;
import br.vortex.util.MathX;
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

/** Item 98: o merito da cria e de quem alimentou os pais, nao de quem passava por perto. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CradleTest {
    GameServer s;
    Bot a, b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        a = Bot.join(s, "Ana");
        b = Bot.join(s, "Beto");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() {
        a.fresh();
        b.fresh();
    }

    /** Alimenta o casal, afasta quem alimentou e deixa a outra pessoa ao lado. */
    private long[] born(EntityType t, Bot one, Bot two, Bot close) {
        Mob m = a.mob(t, 2, 0), f = a.mob(t, 3, 0);
        a.tick(1);
        long x = a.p.counts[Stat.CRIAS.ordinal()], y = b.p.counts[Stat.CRIAS.ordinal()];
        assertTrue(m.feed(one.p, ItemStack.of(t.foods[0], 1)) && f.feed(two.p, ItemStack.of(t.foods[0], 1)));
        close.p.pos(m.x, m.y, m.z + 1);
        a.until(500, () -> a.near().anyMatch(e -> e instanceof Mob k && k.type == t && k.baby()), "filhote");
        return new long[]{a.p.counts[Stat.CRIAS.ordinal()] - x, b.p.counts[Stat.CRIAS.ordinal()] - y};
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"VACA", "PORCO", "OVELHA", "GALINHA", "CAPIVARA"})
    void t98_quemAlimentouLevaOMerito(EntityType t) { assertArrayEquals(new long[]{1, 0}, born(t, a, a, b)); }

    @Test
    void t98_doisQueAlimentaramGanhamOsDois() { assertArrayEquals(new long[]{1, 1}, born(EntityType.VACA, a, b, b)); }

    @Test
    void t98_umaSoVezMesmoAlimentandoOsDois() { assertArrayEquals(new long[]{0, 1}, born(EntityType.PORCO, b, b, b)); }

    @ParameterizedTest
    @CsvSource({"0,0 blocos", "0.6,1 bloco", "1.4,1 bloco", "1.6,2 blocos", "250,250 blocos"})
    void t98_distanciaPorExtenso(double d, String x) { assertEquals(x, MathX.blocks(d)); }
}
