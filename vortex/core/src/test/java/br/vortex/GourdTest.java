package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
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

/** Cabaca: encher e derramar agua e lava. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class GourdTest {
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

    /** Poca de um bloco, afundada no chao, um passo adiante; o fundo fica ao alcance da mira. */
    private void pool(Block f) {
        b.p.world.set(b.bx(), 98, b.bz() + 1, Blocks.PEDRA);
        b.p.world.set(b.bx(), 99, b.bz() + 1, f);
        b.p.pitch = 58;
    }

    private Block pool() { return b.p.world.block(b.bx(), 99, b.bz() + 1); }

    @ParameterizedTest
    @CsvSource({"AGUA,cabaca_agua", "LAVA,cabaca_lava"})
    void t90_encheComAMiraNoFundo(String f, String full) {
        pool(f.equals("AGUA") ? Blocks.AGUA : Blocks.LAVA);
        b.hold("cabaca", 1);
        b.use(b.bx(), 98, b.bz() + 1, 0, 1, 0);
        b.tick(1);
        assertEquals(1, b.has(full));
        assertEquals(0, b.has("cabaca"));
        assertFalse(pool().fluid());
    }

    @Test
    void t90_encheSemBlocoNaMira() {
        pool(Blocks.AGUA);
        b.hold("cabaca", 1);
        b.send(new Packets.UseItem());
        b.tick(1);
        assertEquals(1, b.has("cabaca_agua"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"vidro", "pedra", "laje_pedra"})
    void t90_naoEncheAtravesDeBloco(String lid) {
        pool(Blocks.AGUA);
        Block k = br.vortex.item.Items.get(lid).block;
        // tampa logo acima da agua
        b.p.world.set(b.bx(), 100, b.bz() + 1, k);
        b.hold("cabaca", 1);
        b.use(b.bx(), 100, b.bz() + 1, 0, 1, 0);
        b.send(new Packets.UseItem());
        b.tick(1);
        assertEquals(1, b.has("cabaca"));
        assertEquals(Blocks.AGUA, pool());
    }

    @Test
    void t90_aguaCorrenteNaoEnche() {
        b.p.world.set(b.bx(), 98, b.bz() + 1, Blocks.PEDRA);
        b.p.world.set(b.bx(), 99, b.bz() + 1, Blocks.state(Blocks.AGUA, 3));
        b.p.pitch = 58;
        b.hold("cabaca", 1);
        b.use(b.bx(), 98, b.bz() + 1, 0, 1, 0);
        b.pump();
        assertEquals(1, b.has("cabaca"));
    }

    @Test
    void t90_semLiquidoNadaAcontece() {
        b.p.pitch = 58;
        b.hold("cabaca", 1);
        b.use(b.bx(), 99, b.bz() + 1, 0, 1, 0);
        b.tick(1);
        assertEquals(1, b.has("cabaca"));
        assertEquals(Blocks.PEDRA, pool());
    }

    @ParameterizedTest
    @CsvSource({"cabaca_agua,agua", "cabaca_lava,lava"})
    void t90_derramaEDevolveACabaca(String full, String f) {
        b.hold(full, 1);
        b.use(b.bx(), 99, b.bz() + 2, 0, 1, 0);
        b.tick(1);
        assertEquals(f, b.p.world.block(b.bx(), 100, b.bz() + 2).key);
        assertEquals(1, b.has("cabaca"));
    }

    @Test
    void t90_encheEDerramaDeVolta() {
        pool(Blocks.AGUA);
        b.hold("cabaca", 1);
        b.use(b.bx(), 98, b.bz() + 1, 0, 1, 0);
        b.tick(1);
        b.use(b.bx(), 98, b.bz() + 1, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.AGUA, pool());
        assertEquals(1, b.has("cabaca"));
    }

    @Test
    void t90_visitanteSemCorpoNaoPega() {
        pool(Blocks.AGUA);
        b.p.mode = br.vortex.server.GameMode.ESPECTADOR;
        b.hold("cabaca", 1);
        b.use(b.bx(), 98, b.bz() + 1, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.AGUA, pool());
    }
}
