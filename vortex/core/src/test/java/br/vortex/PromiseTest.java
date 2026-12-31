package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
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
import org.junit.jupiter.params.provider.ValueSource;

/** O que as dicas e os moradores contam sobre os bichos tem de ser verdade. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PromiseTest {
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
        s.time = 6000;
    }

    /** Em quantas de 8 vezes a fera parte para cima em 10 s? */
    private int hunts(EntityType t, int away) {
        int n = 0;
        for (int k = 0; k < 8; k++) {
            b.clear();
            Mob m = b.mob(t, away, 0);
            m.satiety = 20 * 600;
            boolean on = false;
            for (int i = 0; i < 200 && !on; i++) {
                b.p.hp = b.p.maxHp;
                b.tick(1);
                on = m.target == b.p;
            }
            if (on) n++;
        }
        b.clear();
        return n;
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ONCA", "PANTERA", "LOBO_GUARA"})
    void t86_fogoNaMaoAfastaFera(EntityType t) {
        assertTrue(hunts(t, 5) >= 5, "sem fogo caca");
        b.hold("tocha", 1);
        assertEquals(0, hunts(t, 5), "com tocha nao");
        b.hold("galho", 1);
        assertTrue(hunts(t, 5) >= 5, "galho nao assusta");
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void t86_fogueiraAcesaAfastaFera(boolean lit) {
        b.p.world.set(b.bx(), b.by(), b.bz() + 3, lit ? Blocks.FOGUEIRA : Blocks.FOGUEIRA_APAGADA);
        b.tick(21);
        int n = hunts(EntityType.ONCA, 5);
        assertTrue(lit ? n == 0 : n >= 5, "investidas: " + n);
    }

    @Test
    void t86_acenderNoMeioDaCacadaEspanta() {
        Mob m = b.mob(EntityType.ONCA, 6, 0);
        m.target = b.p;
        b.hold("tocha", 1);
        b.until(20, m::fleeing, "onca recuar");
        assertNull(m.target);
    }

    @Test
    void t86_feraFeridaNaoLigaParaFogo() {
        b.hold("tocha", 1);
        Mob m = b.mob(EntityType.ONCA, 3, 0);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        b.until(40, () -> m.target == b.p, "onca revidar");
    }

    @ParameterizedTest
    @CsvSource({"6000,false", "12000,true", "18000,true"})
    void t86_aoEntardecerCacaMaisLonge(long time, boolean far) {
        s.time = time;
        int n = 0;
        for (int k = 0; k < 12; k++) {
            b.clear();
            Mob m = b.mob(EntityType.ONCA, 10, 0);
            m.satiety = 20 * 600;
            boolean on = false;
            // sai antes de ela andar para perto por acaso
            for (int i = 0; i < 40 && !on && m.dist2(b.p) > 81; i++) {
                s.time = time;
                b.tick(1);
                on = m.target == b.p;
            }
            if (on) n++;
        }
        assertTrue(far ? n >= 3 : n == 0, "investidas: " + n);
    }

    @ParameterizedTest
    @CsvSource({"lanterna,true", "tocha,true", "galho,false"})
    void t86_mariposaVemPelaLuz(String item, boolean comes) {
        s.time = 18000;
        b.hold(item, 1);
        Mob m = b.mob(EntityType.MARIPOSA_LUME, 26, 0);
        boolean on = false;
        for (int i = 0; i < 60 && !on && (comes || m.dist2(b.p) > 23 * 23); i++) {
            s.time = 18000;
            b.tick(1);
            on = m.target == b.p;
        }
        assertEquals(comes, on);
    }

    /** "Se a lua ficar vermelha, tranque a porta": casa fechada segura todo monstro da noite. */
    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"TOCO_VIVO", "VULTO", "ESPINHACO", "CASCA_OCA", "MARIPOSA_LUME", "LAMACENTO"})
    void t86_portaFechadaSeguraANoite(EntityType t) {
        house(true);
        assertEquals(0, siege(t), "porta fechada");
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"TOCO_VIVO", "VULTO", "CASCA_OCA", "MARIPOSA_LUME", "ONCA"})
    void t86_portaAbertaDeixaEntrar(EntityType t) {
        house(false);
        assertTrue(siege(t) > 0, "porta aberta");
    }

    /** Gado atras de comida passa pela porta aberta e nao pela fechada. */
    @ParameterizedTest
    @CsvSource({"VACA,false", "OVELHA,false", "CAPIVARA,false", "VACA,true"})
    void t86_gadoPassaPelaPorta(EntityType t, boolean shut) {
        house(shut);
        b.hold(t.foods[0], 1);
        Mob m = b.mob(t, 0, 6);
        // a folha fechada fica entre 1,5 e 1,66 da pessoa: passou quem pos o focinho para dentro dela
        java.util.function.DoubleSupplier nose = () -> m.z - m.w / 2 - b.p.z;
        for (int i = 0; i < 300 && nose.getAsDouble() > 1.45; i++) b.tick(1);
        assertEquals(shut, nose.getAsDouble() > 1.45, "focinho " + nose.getAsDouble());
    }

    private void house(boolean shut) {
        int x = b.bx(), y = b.by(), z = b.bz();
        for (int i = -2; i <= 2; i++) for (int j = -1; j <= 3; j++) for (int k = -2; k <= 2; k++)
            if (Math.abs(i) == 2 || Math.abs(k) == 2 || j == 3 || j == -1) b.p.world.set(x + i, y + j, z + k, Blocks.PEDRA);
        // meta 0: atravessada no vao que da para z; o bit 4 e aberta e o 8 e a metade de cima
        for (int j = 0; j < 2; j++) b.p.world.set(x, y + j, z + 2, Blocks.state(Blocks.PORTA, (shut ? 0 : 4) | j * 8));
    }

    /** Quantas vezes a pessoa foi atingida em 20 s com tres deles do lado de fora da porta? */
    private int siege(EntityType t) {
        s.time = 18000;
        for (int i = -1; i <= 1; i++) b.mob(t, i * 2, 6).target = b.p;
        int n = 0;
        for (int i = 0; i < 400; i++) {
            s.time = 18000;
            b.p.hp = b.p.maxHp;
            b.tick(1);
            if (b.p.hp < b.p.maxHp && b.p.lastAttacker != null) n++;
        }
        return n;
    }
}
