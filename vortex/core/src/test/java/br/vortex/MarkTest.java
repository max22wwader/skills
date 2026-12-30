package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Marcos de viagem. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MarkTest {
    GameServer s;
    Bot b;
    int x, y, z;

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
        b.p.marks.clear();
        b.send(new Packets.CloseScreen());
        b.tick(1);
        b.got.clear();
        x = b.bx();
        y = b.by();
        z = b.bz();
    }

    private void touch(int dx, int dz) {
        b.p.world.set(x + dx, y, z + dz, Blocks.MARCO);
        b.use(x + dx, y, z + dz, 0, 1, 0);
        b.tick(1);
    }

    /** Dois marcos, com o segundo aberto e o jogador encostado nele. */
    private void pair() {
        touch(-4, 0);
        touch(3, 0);
        assertEquals(2, b.p.marks.size());
    }

    private void go(int i) {
        b.send(new Packets.Travel(i));
        b.tick(2);
    }

    private boolean stayed() { return Math.abs(b.p.x - x - .5) < .6 && Math.abs(b.p.z - z - .5) < .6; }

    @Test
    void t71_tocarGuardaUmaVez() {
        touch(2, 0);
        assertTrue(b.last(Packets.Marks.class).fresh());
        touch(2, 0);
        assertFalse(b.last(Packets.Marks.class).fresh());
        assertEquals(1, b.p.marks.size());
        Packets.Marks m = b.last(Packets.Marks.class);
        assertEquals(0, m.here());
        assertArrayEquals(new int[]{x + 2, y, z}, m.at());
        assertEquals(b.p.world.biome(x, z).nome, m.names()[0]);
    }

    @Test
    void t71_nomesNaoSeRepetem() {
        for (int i = 0; i < 4; i++) touch(-3 + 2 * i, 2);
        assertEquals(4, b.p.marks.stream().map(m -> m.name()).distinct().count());
    }

    @Test
    void t71_viajaEPaga() {
        pair();
        go(0);
        assertEquals(x - 4 + .5, b.p.x, 1.6);
        assertEquals(y, b.p.y, .1);
        assertFalse(b.p.collides(b.p.world));
        assertEquals(18, b.p.food, .1);
        assertEquals(18, b.p.water, .1);
    }

    @Test
    void t71_longeCarregaODestino() {
        ServerWorld w = b.p.world;
        int fx = x + 900, fz = z - 700;
        w.requireAround(fx, fz, 1);
        w.set(fx, 110, fz, Blocks.MARCO);
        b.p.marks.add(new br.vortex.server.ServerPlayer.Mark(0, fx, 110, fz, "Longe"));
        touch(3, 0);
        go(0);
        assertEquals(fx + .5, b.p.x, 1.6);
        assertEquals(111, b.p.y, .1, "sem chao em volta, chega em cima do marco");
        w.set(fx, 110, fz, Blocks.AR);
    }

    @Test
    void t71_marcoQuebradoEEsquecidoSemCusto() {
        pair();
        b.p.world.set(x - 4, y, z, Blocks.AR);
        go(0);
        assertTrue(stayed());
        assertEquals(1, b.p.marks.size());
        assertEquals(20, b.p.food, .1);
    }

    @Test
    void t71_cercadoNaoViaja() {
        touch(-4, 0);
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy < 4; dy++) if (dx != 0 || dz != 0 || dy > 0) b.p.world.set(x - 4 + dx, y + dy, z + dz, Blocks.PEDRA);
        touch(3, 0);
        go(0);
        assertTrue(stayed());
        assertEquals(20, b.p.food, .1);
        assertEquals(2, b.p.marks.size());
    }

    @Test
    void t71_naoChegaNoFogoNemNaLava() {
        touch(-4, 0);
        for (int[] d : new int[][]{{0, 1}, {1, 0}, {0, -1}}) b.p.world.set(x - 4 + d[0], y, z + d[1], Blocks.FOGUEIRA);
        touch(3, 0);
        go(0);
        assertNotEquals(Blocks.FOGUEIRA, b.p.world.block(b.bx(), b.by(), b.bz()));
        assertEquals(20, b.p.hp, .1);
        assertFalse(stayed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"fome", "sede", "ferido"})
    void t71_recusa(String why) {
        pair();
        if (why.equals("fome")) b.p.food = 2;
        if (why.equals("sede")) b.p.water = 2;
        if (why.equals("ferido")) b.p.sinceHurt = 10;
        go(0);
        assertTrue(stayed());
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 1, 2, 9999, Integer.MIN_VALUE})
    void t71_escolhaInvalida(int i) {
        pair();
        go(i);
        assertTrue(stayed());
        assertEquals(20, b.p.food, .1);
    }

    @Test
    void t71_semMarcoAbertoNaoViaja() {
        pair();
        b.send(new Packets.CloseScreen());
        go(0);
        assertTrue(stayed(), "fechou a lista");
        touch(3, 0);
        b.p.world.set(x + 3, y, z, Blocks.AR);
        go(0);
        assertTrue(stayed(), "quebraram o marco com a lista aberta");
    }

    @Test
    void t71_criativoNaoPaga() {
        pair();
        b.p.mode = GameMode.CRIATIVO;
        b.p.food = 1;
        go(0);
        assertFalse(stayed(), "viaja mesmo com fome");
    }

    @Test
    void t71_outraDimensaoFicaForaDaLista() {
        b.p.marks.add(new br.vortex.server.ServerPlayer.Mark(1, 5, 40, 5, "Braseiro"));
        touch(3, 0);
        Packets.Marks m = b.last(Packets.Marks.class);
        assertEquals(1, m.names().length);
        assertEquals(0, m.here());
        assertEquals(2, b.p.marks.size());
    }

    @Test
    void t71_limite() {
        for (int i = 0; i < 64; i++) b.p.marks.add(new br.vortex.server.ServerPlayer.Mark(0, i, 5, 900000, "M" + i));
        touch(3, 0);
        assertEquals(64, b.p.marks.size());
        assertNull(b.last(Packets.Marks.class));
    }

    @Test
    void t71_salvaECarrega() {
        pair();
        var before = java.util.List.copyOf(b.p.marks);
        var t = b.p.save();
        b.p.marks.clear();
        b.p.load(t);
        assertEquals(before, b.p.marks);
        b.p.marks.clear();
        b.p.load(b.p.save());
        assertTrue(b.p.marks.isEmpty(), "mundo antigo nao tem a lista");
    }
}
