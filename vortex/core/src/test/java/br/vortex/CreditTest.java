package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.rpg.Stat;
import br.vortex.server.GameServer;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/** De quem e a vitoria. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CreditTest {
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
        java.util.Arrays.fill(b.p.counts, 0);
    }

    private int won(Stat k) { return b.p.counts[k.ordinal()]; }

    @ParameterizedTest
    @EnumSource(value = DamageType.class, names = {"QUEDA", "LAVA", "FOGO", "VENENO", "ESPINHO", "AFOGAMENTO"})
    void t92_quemBateuPorUltimoLevaOMerito(DamageType t) {
        Mob m = b.mob(EntityType.LAMACENTO, 2, 0);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        m.invuln = 0;
        m.hurt(t, 1000, null, 0);
        assertFalse(m.alive());
        assertEquals(1, won(Stat.MONSTROS));
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GUARDIAO_BURITI", "MAE_BREU"})
    void t92_chefeQueCaiuSozinhoContaUmaVez(EntityType t) {
        Mob m = b.mob(t, 3, 0);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        m.invuln = 0;
        m.hurt(DamageType.QUEDA, 5000, null, 0);
        assertEquals(1, won(t == EntityType.MAE_BREU ? Stat.MAE_BREU : Stat.GUARDIAO));
    }

    @Test
    void t92_golpeFinalDoBichoMansoContaUmaVez() {
        Mob pet = b.mob(EntityType.ONCA, -2, 0), m = b.mob(EntityType.GUARDIAO_BURITI, 3, 0);
        pet.owner = "Ana";
        m.hurt(DamageType.CORPO, 5000, pet, 0);
        assertEquals(1, won(Stat.GUARDIAO));
    }

    @Test
    void t92_golpeDiretoContaUmaVez() {
        Mob m = b.mob(EntityType.GUARDIAO_BURITI, 3, 0);
        m.hurt(DamageType.CORPO, 5000, b.p, 0);
        assertEquals(1, won(Stat.GUARDIAO));
    }

    @Test
    void t92_quemEstavaPertoTambemGanhaDoChefe() {
        Bot c = Bot.join(s, "Beto");
        c.p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
        c.tp(b.p.world, b.p.x + 1, b.p.y, b.p.z);
        java.util.Arrays.fill(c.p.counts, 0);
        Mob m = b.mob(EntityType.GUARDIAO_BURITI, 3, 0);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        m.invuln = 0;
        m.hurt(DamageType.LAVA, 5000, null, 0);
        assertEquals(1, won(Stat.GUARDIAO));
        assertEquals(1, c.p.counts[Stat.GUARDIAO.ordinal()]);
        c.p.conn.close("fim");
        b.tick(3);
    }

    @Test
    void t92_semNinguemBaterNaoConta() {
        Mob m = b.mob(EntityType.LAMACENTO, 2, 0);
        m.hurt(DamageType.LAVA, 1000, null, 0);
        assertEquals(0, won(Stat.MONSTROS));
    }

    @Test
    void t92_golpeAntigoNaoConta() {
        Mob m = b.mob(EntityType.LAMACENTO, 2, 0);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        m.age += 700;
        m.invuln = 0;
        m.hurt(DamageType.LAVA, 1000, null, 0);
        assertEquals(0, won(Stat.MONSTROS));
    }

    /** Curral com muitos bichos alimentados: o mato em volta continua tendo vida, sem passar do teto. */
    @Test
    void t92_curralCheioNaoAfastaBichoDoMato(@TempDir Path d) throws Exception {
        GameServer q = Bot.server(d);
        Bot c = Bot.join(q, "Ana").fresh();
        for (int i = 0; i < 24; i++) c.mob(EntityType.VACA, i % 6 - 3, i / 6 - 2).persistent = true;
        c.p.world.requireAround(c.bx(), c.bz(), 5);
        c.until(1200, () -> wild(c) >= 6, "bichos do mato");
        c.tick(400);
        assertTrue(wild(c) <= 20, "silvestres: " + wild(c));
        q.stop();
    }

    private static long wild(Bot c) { return c.p.world.entities().stream().filter(e -> e instanceof Mob m && m.type.cat == EntityType.Cat.ANIMAL && m.type != EntityType.PEIXE && !m.persistent && !e.removed).count(); }
}
