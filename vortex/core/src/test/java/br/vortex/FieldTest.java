package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.server.GameServer;
import br.vortex.world.Block;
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

/** Item 99: a lavoura madura se colhe com qualquer coisa na mao, sem comer a semente. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class FieldTest {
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

    private int state() { return b.p.world.get(b.bx(), b.by(), b.bz() + 2); }

    private void crop(Block k, int stage) {
        b.p.world.set(b.bx(), b.by() - 1, b.bz() + 2, Blocks.TERRA_ARADA);
        b.p.world.set(b.bx(), b.by(), b.bz() + 2, Blocks.state(k, stage));
    }

    private void touch() {
        b.use(b.bx(), b.by(), b.bz() + 2, 0, 0, -1);
        b.tick(1);
    }

    @ParameterizedTest
    @CsvSource({"milho,espiga_milho", "mandioca,raiz_mandioca", "cafe,grao_cafe", "pe_batata,batata", "milho,batata", "pe_batata,manga", "milho,espada_ferro", "cafe,enxada_ferro"})
    void t99_colheComQualquerCoisaNaMao(String k, String hand) {
        Block c = Blocks.byKey(k);
        crop(c, c.stages - 1);
        b.p.food = 5;
        b.hold(hand, 1);
        touch();
        assertEquals(Blocks.state(c, 0), state(), "colhida e replantada");
        assertEquals(5, b.p.food, "nao comeu o que tinha na mao");
        assertTrue(b.has(hand) >= 1);
        assertEquals(0, b.p.inv.held().wear());
    }

    @ParameterizedTest
    @ValueSource(strings = {"milho", "mandioca", "cafe", "pe_batata"})
    void t99_verdeNaoSeColhe(String k) {
        Block c = Blocks.byKey(k);
        crop(c, c.stages - 2);
        b.hold("espada_ferro", 1);
        touch();
        assertEquals(Blocks.state(c, c.stages - 2), state());
    }

    @Test
    void t99_enxadaNaoSecaONascente() {
        b.p.world.set(b.bx(), b.by() - 1, b.bz() + 2, Blocks.TERRA);
        b.p.world.set(b.bx(), b.by(), b.bz() + 2, Blocks.AGUA);
        b.hold("enxada_ferro", 1);
        b.use(b.bx(), b.by() - 1, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.TERRA, b.p.world.block(b.bx(), b.by() - 1, b.bz() + 2));
        assertEquals(Blocks.state(Blocks.AGUA, 0), state());
    }
}
