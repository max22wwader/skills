package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.WorldEvent;
import br.vortex.world.Biome;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/** Acontecimento da noite so e anunciado quando acontece, e acaba com ela. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class EventTest {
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
        s.setEvent(WorldEvent.NENHUM);
        b.fresh();
        s.time = s.time / GameServer.DAY * GameServer.DAY + 14000;
        b.tick(2);
        b.got.clear();
    }

    private long merchants() { return b.p.world.entities().stream().filter(e -> e.type == EntityType.NPC_MASCATE && !e.removed).count(); }
    private static boolean told(Bot q, WorldEvent e) { return q.got.stream().anyMatch(m -> m instanceof Packets.Toast t && t.title().equals(e.nome)); }

    @RepeatedTest(value = 5, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t95_caravanaTrazMascatePorPerto() {
        assertTrue(s.startEvent(WorldEvent.CARAVANA));
        b.tick(2);
        assertEquals(1, merchants());
        assertTrue(told(b, WorldEvent.CARAVANA));
        Mob m = (Mob) b.p.world.entities().stream().filter(e -> e.type == EntityType.NPC_MASCATE).findFirst().orElseThrow();
        assertTrue(Math.hypot(m.x - b.p.x, m.z - b.p.z) < 40);
    }

    /** Lugar no meio do mar, longe de qualquer praia. */
    private double[] sea() {
        int seen = 0;
        for (int r = 1; r < 80; r++) for (int i = -r; i <= r; i++) for (int[] o : new int[][]{{i, -r}, {i, r}, {-r, i}, {r, i}}) {
            int x = o[0] * 64, z = o[1] * 64;
            boolean all = true;
            for (int dx = -32; dx <= 32 && all; dx += 16) for (int dz = -32; dz <= 32 && all; dz += 16) all = ((br.vortex.gen.OverworldGen) s.world(0).gen).biome(x + dx, z + dz) == Biome.MAR;
            if (!all) continue;
            seen++;
            s.world(0).requireAround(x, z, 2);
            boolean wet = true;
            for (int dx = -28; dx <= 28 && wet; dx += 2) for (int dz = -28; dz <= 28 && wet; dz += 2) wet = s.world(0).ground(x + dx, z + dz) < 0;
            if (wet) return new double[]{x + .5, 66, z + .5};
        }
        throw new AssertionError("sem mar: " + seen);
    }

    @Test
    void t95_noMeioDoMarNaoPrometeMascate() {
        double[] m = sea();
        b.tp(s.world(0), m[0], m[1], m[2]);
        b.tick(1);
        b.got.clear();
        assertFalse(s.startEvent(WorldEvent.CARAVANA));
        b.tick(2);
        assertEquals(WorldEvent.NENHUM, s.event);
        assertFalse(told(b, WorldEvent.CARAVANA));
    }

    @Test
    void t95_noMeioDoMarAsMariposasChegam() {
        double[] m = sea();
        b.tp(s.world(0), m[0], m[1], m[2]);
        b.tick(1);
        b.clear();
        assertTrue(s.startEvent(WorldEvent.ENXAME));
        b.tick(1);
        assertTrue(b.p.world.entities().stream().filter(e -> e.type == EntityType.MARIPOSA_LUME).count() >= 4);
    }

    @Test
    void t95_quemEstaJuntoDivideOMascateEQuemEstaLongeNaoEAvisado() {
        Bot c = Bot.join(s, "Beto"), d = Bot.join(s, "Caio");
        c.tp(b.p.world, b.p.x + 2, b.p.y, b.p.z);
        s.world(1).requireAround(0, 0, 1);
        d.tp(s.world(1), .5, 90, .5);
        b.tick(3);
        c.pump();
        d.pump();
        assertEquals(1, d.p.world.dim);
        c.got.clear();
        d.got.clear();
        assertTrue(s.startEvent(WorldEvent.CARAVANA));
        b.tick(1);
        c.pump();
        d.pump();
        assertEquals(1, merchants());
        assertTrue(told(b, WorldEvent.CARAVANA));
        assertTrue(told(c, WorldEvent.CARAVANA));
        assertFalse(told(d, WorldEvent.CARAVANA));
        c.p.conn.close("fim");
        d.p.conn.close("fim");
        b.tick(3);
    }

    @ParameterizedTest
    @EnumSource(value = WorldEvent.class, names = {"LUA_BRASA", "ENXAME"})
    void t95_noPacificoNaoHaBichoDoEscuro(WorldEvent e) {
        s.config.difficulty = 0;
        assertFalse(s.startEvent(e));
        assertEquals(WorldEvent.NENHUM, s.event);
        s.config.difficulty = 2;
        assertTrue(s.startEvent(e));
        assertEquals(e, s.event);
    }

    @ParameterizedTest
    @EnumSource(value = WorldEvent.class, names = {"LUA_BRASA", "VAGALUMES", "ENXAME", "CARAVANA"})
    void t95_amanhecerPorComandoEncerra(WorldEvent e) {
        b.p.op = true;
        assertTrue(s.startEvent(e));
        b.send(new Packets.Say("/hora 16000"));
        b.tick(2);
        assertEquals(e, s.event, "ainda e noite");
        b.tick(20);
        b.send(new Packets.Say("/hora dia"));
        b.tick(2);
        assertEquals(WorldEvent.NENHUM, s.event);
    }
}
