package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 100: ajudantes de chefe nascem livres e uma vez so; ninguem ve bicho brotar do lado. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LairTest {
    GameServer s;
    Bot b, c;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
        c = Bot.join(s, "Beto");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() {
        c.fresh();
        b.fresh();
    }

    private List<Mob> helpers(Mob boss) {
        return b.near().filter(e -> e instanceof Mob m && m != boss && m.type.monster()).map(e -> (Mob) e).toList();
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GUARDIAO_BURITI", "MAE_BREU", "SENHOR_BRASEIRO"})
    void t100_ajudanteNaoNasceNaParede(EntityType t) {
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        for (int dx = -7; dx <= 7; dx++) for (int dz = -7; dz <= 7; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) > 2) for (int dy = 0; dy < 9; dy++) w.set(x + dx, y + dy, z + dz, Blocks.PEDRA);
        for (int i = 0; i < 5; i++) {
            b.clear();
            b.p.hp = b.p.maxHp = 1000;
            Mob m = b.mob(t, 0, 0);
            m.target = b.p;
            m.hp = m.maxHp * .3f;
            b.until(40, () -> helpers(m).size() >= 4, "ajudantes");
            for (Mob h : helpers(m)) assertFalse(h.collides(w), h.type + " preso em " + (h.x - m.x) + " " + (h.z - m.z));
        }
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"GUARDIAO_BURITI", "MAE_BREU", "SENHOR_BRASEIRO"})
    void t100_reabrirNoMeioDaLutaNaoRepeteAjudantes(EntityType t) {
        b.p.hp = b.p.maxHp = 1000;
        Mob m = new Mob(b.p.world, t);
        m.pos(b.p.x + 4, b.p.y + .01, b.p.z);
        m.hp = m.maxHp * .3f;
        Mob k = new Mob(b.p.world, t);
        k.load(m.save());
        b.p.world.spawn(k);
        k.target = b.p;
        b.tick(40);
        assertEquals(List.of(), helpers(k));
    }

    @ParameterizedTest
    @ValueSource(ints = {24, 30, 36, 42, 48})
    void t100_nadaBrotaDoLadoDoCompanheiro(int far) {
        s.time = 16000;
        b.p.hp = b.p.maxHp = c.p.hp = c.p.maxHp = 1e6f;
        double x = b.p.x, z = b.p.z;
        c.tp(b.p.world, x + far, 130, z);
        c.p.mode = br.vortex.server.GameMode.CRIATIVO;
        Set<Integer> old = new HashSet<>();
        int born = 0;
        for (int i = 0; i < 1600; i++) {
            s.time = 16000;
            b.tick(1);
            c.pump();
            for (Entity e : b.p.world.entities()) {
                if (!(e instanceof Mob m) || !old.add(e.id)) continue;
                born++;
                for (Bot q : List.of(b, c)) assertTrue(Math.hypot(m.x - q.p.x, m.z - q.p.z) > 9, m.type + " brotou a " + Math.hypot(m.x - q.p.x, m.z - q.p.z));
                m.removed = true;
            }
        }
        assertTrue(born > 100, "nasceram " + born);
    }
}
