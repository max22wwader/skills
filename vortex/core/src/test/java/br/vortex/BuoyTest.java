package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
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

/** O que boia, o que afunda e o que amortece a queda. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class BuoyTest {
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

    /** Tanque de 3x3 com agua ate a altura 5; devolve o item solto na altura pedida. */
    private ItemDrop tank(String key, double at) {
        ServerWorld w = b.p.world;
        int x = b.bx() + 6, y = b.by(), z = b.bz();
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) for (int dy = 0; dy < 6; dy++)
            w.set(x + dx, y + dy, z + dz, Math.max(Math.abs(dx), Math.abs(dz)) == 2 ? Blocks.VIDRO : dy < 5 ? Blocks.AGUA : Blocks.AR);
        ItemDrop d = new ItemDrop(w, ItemStack.of(key, 1));
        d.pos(x + .5, y + at, z + .5);
        w.spawn(d);
        return d;
    }

    @ParameterizedTest
    @ValueSource(strings = {"galho", "maca", "tronco_ipe", "folha_mata", "pena", "la", "corda", "machado_madeira", "canoa"})
    void t67_leveSobeEParaNaSuperficie(String key) {
        ItemDrop d = tank(key, .5);
        b.tick(120);
        double top = b.by() + 4, y = d.y;
        assertTrue(y > top + .3 && y < top + 1, key + " em " + (y - b.by()));
        b.tick(40);
        assertEquals(y, d.y, .03, "nao fica quicando");
        assertFalse(d.removed);
    }

    @ParameterizedTest
    @ValueSource(strings = {"pedra_solta", "areia", "barra_ferro", "barra_ouro", "turmalina", "picareta_ferro", "moeda", "silex"})
    void t67_pesadoVaiAoFundo(String key) {
        ItemDrop d = tank(key, 4.5);
        b.tick(60);
        assertEquals(b.by(), d.y, .05, key);
        assertFalse(d.removed);
    }

    @Test
    void t67_boiaSobTampaNaoAtravessa() {
        ItemDrop d = tank("galho", .5);
        int x = b.bx() + 6, y = b.by(), z = b.bz();
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) b.p.world.set(x + dx, y + 3, z + dz, Blocks.VIDRO);
        b.tick(100);
        assertTrue(d.y + d.h <= y + 3 + 1e-3 && d.y > y + 1.5, "em " + (d.y - y));
    }

    @Test
    void t67_boiandoAindaSePega() {
        ItemDrop d = tank("galho", 4.6);
        b.tick(40);
        b.p.pos(d.x, d.y, d.z);
        b.tick(3);
        assertTrue(d.removed);
        assertEquals(1, b.has("galho"));
    }

    /** Vida que um porco perde ao cair 12 blocos sobre cada piso. */
    private float fall(Block floor) {
        ServerWorld w = b.p.world;
        int x = b.bx() + 5, y = b.by(), z = b.bz() + 5;
        // o bicho anda um pouco enquanto cai
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) w.set(x + dx, y - 1, z + dz, floor);
        Mob m = new Mob(w, EntityType.CAPIVARA);
        m.maxHp = m.hp = 100;
        m.pos(x + .5, y + 11, z + .5);
        w.spawn(m);
        for (int i = 0; i < 60 && m.hp == 100; i++) {
            m.vx = m.vz = 0;
            b.tick(1);
        }
        float lost = 100 - m.hp;
        m.removed = true;
        b.tick(1);
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) w.set(x + dx, y - 1, z + dz, Blocks.PEDRA);
        return lost;
    }

    /** Pousar com o centro no ar, apoiado so na beirada. */
    @ParameterizedTest
    @CsvSource({"palha,ar,true", "pedra,ar,false", "palha,pedra,false"})
    void t67_beiradaTambemConta(String left, String right, boolean soft) {
        ServerWorld w = b.p.world;
        int x = b.bx() + 5, y = b.by() + 3, z = b.bz();
        for (int dz = -1; dz <= 1; dz++) {
            w.set(x - 1, y - 1, z + dz, Blocks.byKey(left));
            w.set(x + 1, y - 1, z + dz, Blocks.byKey(right));
        }
        Mob m = new Mob(w, EntityType.CAPIVARA);
        double at = right.equals("ar") ? x + .1 : x + .5;
        // largo o bastante para tocar os dois lados
        m.w = right.equals("ar") ? .6f : 1.2f;
        m.maxHp = m.hp = 100;
        m.pos(at, y + 9, z + .5);
        w.spawn(m);
        for (int i = 0; i < 60 && m.hp == 100; i++) {
            m.pos(at, m.y, z + .5);
            m.vx = m.vz = 0;
            b.tick(1);
        }
        float lost = 100 - m.hp;
        m.removed = true;
        assertEquals(soft ? 2.4f : 6, lost, .9f);
    }

    @ParameterizedTest
    @CsvSource({"folha_mata,true", "folha_palma,true", "folha_ipe_roxo,true", "palha,true", "pedra,false", "grama,false", "vidro,false"})
    void t67_folhagemAmorteceATombo(String key, boolean soft) {
        float hard = fall(Blocks.PEDRA), got = fall(Blocks.byKey(key));
        assertTrue(hard > 6, "pedra " + hard);
        assertEquals(soft ? hard * .4f : hard, got, .8f, key);
        assertTrue(got > 0);
    }
}
