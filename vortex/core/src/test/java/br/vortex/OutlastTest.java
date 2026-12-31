package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Stat;
import br.vortex.server.GameServer;
import br.vortex.server.WorldEvent;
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
import org.junit.jupiter.params.provider.ValueSource;

/** Lava sobre agua, escada sem parede, noites sobrevividas e viagem sem sede. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class OutlastTest {
    GameServer s;
    Bot b;
    long day;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() {
        s.config.thirst = true;
        s.setEvent(WorldEvent.NENHUM);
        b.fresh();
        // cada caso no seu dia
        s.time = GameServer.DAY * ++day + 6000;
        b.tick(41);
        java.util.Arrays.fill(b.p.counts, 0);
    }

    private int n(Stat k) { return b.p.counts[k.ordinal()]; }
    private Block at(int x, int y, int z) { return b.p.world.block(b.bx() + x, b.by() + y, b.bz() + z); }
    private void put(int x, int y, int z, int state) { b.p.world.set(b.bx() + x, b.by() + y, b.bz() + z, state); }

    /** Poca de um bloco cercada de pedra, com a agua no nivel do chao. */
    private void pool(int x, int z, int meta) { put(x, -1, z, Blocks.state(Blocks.AGUA, meta)); }

    // ---- lava e agua

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3})
    void t93_lavaPorCimaDaAguaEndurece(int h) {
        pool(5, 5, 0);
        put(5, h, 5, Blocks.state(Blocks.LAVA, 0));
        b.until(200, () -> at(5, -1, 5) == Blocks.PEDRA_SOLTA, "agua endurecer");
        assertNotEquals(Blocks.AGUA, at(5, -1, 5));
    }

    @Test
    void t93_aguaPorCimaDaLavaSegueEndurecendo() {
        put(5, -1, 5, Blocks.state(Blocks.LAVA, 0));
        put(5, 2, 5, Blocks.state(Blocks.AGUA, 0));
        b.until(200, () -> at(5, -1, 5) == Blocks.BASALTO, "basalto");
    }

    @Test
    void t93_lavaAoLadoDaAguaSegueEndurecendo() {
        put(5, -1, 5, Blocks.state(Blocks.LAVA, 0));
        pool(6, 5, 0);
        b.until(200, () -> at(5, -1, 5) == Blocks.BASALTO, "basalto");
        assertEquals(Blocks.AGUA, at(6, -1, 5));
    }

    // ---- escada de mao

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3, 4})
    void t93_escadaCaiSemAParede(int m) {
        int wx = m == 3 ? 4 : m == 4 ? 6 : 5, wz = m == 1 ? 4 : m == 2 ? 6 : 5;
        put(wx, 0, wz, Blocks.PEDRA.id);
        put(5, 0, 5, Blocks.state(Blocks.ESCADA_MAO, m));
        b.tick(10);
        assertEquals(Blocks.ESCADA_MAO, at(5, 0, 5));
        put(5, 1, 5, Blocks.PEDRA.id);
        b.tick(10);
        assertEquals(Blocks.ESCADA_MAO, at(5, 0, 5), "vizinho qualquer nao derruba");
        put(wx, 0, wz, 0);
        b.tick(10);
        assertEquals(Blocks.AR, at(5, 0, 5));
    }

    @Test
    void t93_escadaSoltaDaPalafitaFica() {
        put(5, 0, 5, Blocks.state(Blocks.ESCADA_MAO, 2));
        put(5, 1, 5, Blocks.state(Blocks.ESCADA_MAO, 2));
        put(4, 0, 5, Blocks.PEDRA.id);
        put(4, 0, 5, 0);
        b.tick(10);
        assertEquals(Blocks.ESCADA_MAO, at(5, 0, 5));
        assertEquals(Blocks.ESCADA_MAO, at(5, 1, 5));
    }

    // ---- noites

    private void night() {
        s.time = s.time / GameServer.DAY * GameServer.DAY + 14000;
        b.tick(41);
    }

    private void dawn() {
        s.time = s.time / GameServer.DAY * GameServer.DAY + 23190;
        b.tick(60);
    }

    private void dieAndReturn() {
        b.p.invuln = 0;
        b.p.hurt(DamageType.CORPO, 1e6f, null, 0);
        b.tick(1);
        assertFalse(b.p.alive());
        b.send(new Packets.RespawnReq());
        b.tick(41);
        assertTrue(b.p.alive());
    }

    @Test
    void t93_noiteInteiraConta() {
        s.startEvent(WorldEvent.LUA_BRASA);
        night();
        dawn();
        assertEquals(1, n(Stat.NOITES));
        assertEquals(1, n(Stat.LUA_BRASA));
    }

    @Test
    void t93_quemMorreuNaNoiteNaoSobreviveu() {
        s.startEvent(WorldEvent.LUA_BRASA);
        night();
        dieAndReturn();
        dawn();
        assertEquals(0, n(Stat.NOITES));
        assertEquals(0, n(Stat.LUA_BRASA));
    }

    @Test
    void t93_morrerDeDiaNaoEstragaANoite() {
        dieAndReturn();
        night();
        dawn();
        assertEquals(1, n(Stat.NOITES));
    }

    @Test
    void t93_aNoiteSeguinteVoltaAContar() {
        night();
        dieAndReturn();
        dawn();
        s.time += GameServer.DAY;
        night();
        dawn();
        assertEquals(1, n(Stat.NOITES));
    }

    // ---- viagem

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void t93_viagemSoPedeAguaQuandoHaSede(boolean thirst) {
        put(3, 0, 0, Blocks.MARCO.id);
        put(-3, 0, 0, Blocks.MARCO.id);
        b.p.marks.clear();
        b.use(b.bx() + 3, b.by(), b.bz(), 0, 1, 0);
        b.tick(5);
        b.use(b.bx() - 3, b.by(), b.bz(), 0, 1, 0);
        b.tick(5);
        assertEquals(2, b.p.marks.size());
        s.config.thirst = thirst;
        b.p.food = 20;
        b.p.water = 1;
        b.p.sinceHurt = 1000;
        double x = b.p.x;
        b.send(new Packets.Travel(0));
        b.tick(2);
        assertEquals(!thirst, Math.abs(b.p.x - x) > 1);
    }

    @Test
    void t93_textoDaConquistaDizComoFunciona() { assertTrue(Achievement.INTOCADO.desc.contains("entre um e outro")); }
}
