package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O guarda da aldeia caia no poco da praca e ficava la para sempre. */
class WellTest {
    @ParameterizedTest
    @CsvSource({"npc_guarda,1", "npc_contador,1", "npc_mascate,1", "npc_ferreira,1", "npc_curandeira,1", "npc_lavrador,1", "capivara,2", "galinha,1", "onca,2", "casca_oca,1", "npc_guarda,3", "npc_lavrador,3"})
    void t106_bichoSaiDoPoco(String kind, int width, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x) + 4, z = (int) Math.floor(b.p.z), y = (int) b.p.y;
        for (int i = -1; i <= width; i++) for (int j = -1; j <= width; j++) {
            boolean in = i >= 0 && j >= 0 && i < width && j < width;
            for (int h = -4; h <= 0; h++) w.set(x + i, y + h, z + j, !in || h == -4 ? Blocks.PEDRA_LAVRADA : h < 0 ? Blocks.AGUA : Blocks.AR);
        }
        b.p.pos(x - 9, y, z + .5);
        Mob m = new Mob(w, EntityType.byKey(kind));
        m.pos(x + width / 2., y - 1, z + width / 2.);
        m.persistent = true;
        m.home(x - 4, y, z + .5);
        w.spawn(m);
        boolean out = false;
        for (int t = 0; t < 1200 && !out; t++) {
            b.tick(1);
            out = m.onGround && !m.inWater && m.y > y - .1 && (m.x < x - 1 || m.x > x + width + 1 || m.z < z - 1 || m.z > z + width + 1);
        }
        assertTrue(out, kind + " ficou no poco: " + (m.x - x) + "," + (m.y - y) + "," + (m.z - z));
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(longs = {2011, 2058, 2115, 2000, 2001, 2002, 2003, 2004, 2005, 2006})
    void t106_chegadaForaDaCopa(long seed, @TempDir Path d) throws Exception {
        GameServer s = new GameServer(Bot.config(seed), d);
        double[] p = s.spawnPoint();
        int x = (int) Math.floor(p[1]), y = (int) p[2], z = (int) Math.floor(p[3]);
        ServerWorld w = s.world(0);
        w.requireAround(x, z, 1);
        assertEquals(0, p[0]);
        for (int h = 0; h < 2; h++) assertFalse(w.block(x, y + h, z).solid, "chega dentro de " + w.block(x, y + h, z).key);
        assertTrue(w.block(x, y - 1, z).solid, "chega no ar");
        s.stop();
    }
}
