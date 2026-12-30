package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.ItemDrop;
import br.vortex.item.ItemStack;
import br.vortex.net.Fx;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Timber;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Corte de arvore inteira: o que cai, o que fica e o aviso do tombo. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TimberTest {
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

    /** Tronco de 6 com copa 5x5x2 em volta do topo. */
    private void tree(int dx, String log, String leaf) {
        ServerWorld w = b.p.world;
        int x = b.bx() + dx, y = b.by(), z = b.bz() + 2;
        for (int h = 0; h < 6; h++) w.set(x, y + h, z, Blocks.byKey(log));
        for (int h = 5; h < 8; h++) for (int i = -2; i <= 2; i++) for (int k = -2; k <= 2; k++)
            if (w.block(x + i, y + h, z + k) == Blocks.AR) w.set(x + i, y + h, z + k, Blocks.byKey(leaf));
    }

    private int count(String start) {
        int n = 0;
        for (int x = -12; x <= 12; x++) for (int y = 0; y < 12; y++) for (int z = -12; z <= 12; z++) if (b.p.world.block(b.bx() + x, b.by() + y, b.bz() + z).key.startsWith(start)) n++;
        return n;
    }

    private void cut(boolean sneak) {
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, sneak ? 5 : 1));
        b.tick(1);
        b.got.clear();
        b.dig(b.bx(), b.by(), b.bz() + 2, 60);
    }

    private long fx(int kind) { return b.got.stream().filter(p -> p instanceof Packets.Fx f && f.kind() == kind).count(); }

    @ParameterizedTest
    @CsvSource({"tronco_ipe,folha_ipe_amarelo", "tronco_ipe,folha_ipe_roxo", "tronco_palma,folha_palma", "tronco_mangue,folha_mangue", "tronco_araucaria,folha_araucaria", "tronco_samauma,folha_mata", "tronco_brasil,folha_mata"})
    void t68_arvoreInteiraTomba(String log, String leaf) {
        tree(0, log, leaf);
        b.hold("machado_ferro", 1);
        cut(true);
        assertEquals(0, count("tronco"));
        assertEquals(0, count("folha"));
        assertEquals(1, fx(Fx.TOMBA));
        assertEquals(1, fx(Fx.QUEBRA), "um estalo so, o do corte");
        Packets.Fx f = b.got.stream().filter(p -> p instanceof Packets.Fx q && q.kind() == Fx.TOMBA).map(p -> (Packets.Fx) p).findFirst().orElseThrow();
        assertEquals(Blocks.byKey(log), Timber.log(f.arg()));
        int got = b.has(log) + b.p.world.entities().stream().filter(e -> !e.removed && e instanceof ItemDrop d && d.stack.item().key.equals(log)).mapToInt(e -> ((ItemDrop) e).stack.count()).sum();
        assertEquals(6, got, "nenhum toro se perde");
        assertEquals(6, b.p.inv.held().wear());
    }

    @Test
    void t68_vizinhaFicaEmPe() {
        tree(0, "tronco_ipe", "folha_ipe_roxo");
        tree(6, "tronco_ipe", "folha_ipe_roxo");
        b.hold("machado_ferro", 1);
        cut(true);
        assertEquals(6, count("tronco"));
        int leaves = count("folha");
        assertTrue(leaves >= 70, "a copa da vizinha fica: " + leaves);
        b.tick(260);
        assertEquals(leaves, count("folha"), "nenhuma folha da vizinha seca depois");
    }

    @Test
    void t68_copasEncostadasSeSeparam() {
        tree(0, "tronco_ipe", "folha_ipe_roxo");
        tree(4, "tronco_brasil", "folha_mata");
        b.hold("machado_ferro", 1);
        cut(true);
        assertEquals(6, count("tronco"));
        for (int y = 5; y < 8; y++) for (int z = 0; z < 5; z++) for (int x = -2; x <= 1; x++) assertEquals(Blocks.AR, b.p.world.block(b.bx() + x, b.by() + y, b.bz() + z), x + " " + y + " " + z);
        for (int z = 0; z < 5; z++) assertEquals(Blocks.FOLHA_MATA, b.p.world.block(b.bx() + 5, b.by() + 6, b.bz() + z));
    }

    @Test
    void t68_semAgacharCortaUmSo() {
        tree(0, "tronco_ipe", "folha_ipe_roxo");
        b.hold("machado_ferro", 1);
        cut(false);
        assertEquals(5, count("tronco"));
        assertEquals(0, fx(Fx.TOMBA));
    }

    @Test
    void t68_machadoGastoParaNoMeio() {
        tree(0, "tronco_ipe", "folha_ipe_roxo");
        ItemStack axe = ItemStack.of("machado_ferro", 1);
        b.p.inv.slots[b.p.inv.selected] = new ItemStack(axe.item(), 1, axe.maxWear() - 3, 0);
        cut(true);
        assertEquals(0, fx(Fx.TOMBA), "sem arvore de mentira por cima da que ficou");
        assertEquals(3, count("tronco"));
        assertNull(b.p.inv.held());
    }

    @Test
    void t68_avisoGuardaDirecaoEMadeira() {
        for (Block k : new Block[]{Blocks.TRONCO_IPE, Blocks.TRONCO_CARVAO, Blocks.TRONCO_SAMAUMA}) for (float yaw : new float[]{0, 359.7f, -90, 725, 180}) {
            int a = Timber.pack(yaw, k);
            assertEquals(k, Timber.log(a));
            assertEquals(0, Math.abs(br.vortex.util.MathX.wrap(yaw - Timber.yaw(a))), .51);
        }
    }

    @Test
    void t68_florestaRespeitaOLimite() {
        ServerWorld w = b.p.world;
        for (int x = -4; x <= 4; x++) for (int z = 2; z < 10; z++) for (int h = 0; h < 4; h++) w.set(b.bx() + x, b.by() + h, b.bz() + z, Blocks.TRONCO_IPE);
        Timber t = Timber.of(w, b.bx(), b.by(), b.bz() + 2, Blocks.TRONCO_IPE);
        assertEquals(Timber.MAX, t.logs.size());
        assertEquals(Timber.MAX, t.logs.stream().map(l -> Timber.at(l[0], l[1], l[2])).distinct().count());
    }
}
