package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.Random;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Bicho do sertao sabe viver entre espinhos. */
class ThornTest {
    private static Block at(Mob m) { return m.world.block(MathX.floor(m.x), MathX.floor(m.y + .1), MathX.floor(m.z)); }

    /** Espinhos ao acaso em volta, um em cada n, com um degrau no meio do campo. */
    private static void field(ServerWorld w, int x, int y, int z, int n) {
        Random r = new Random(n);
        for (int i = -11; i <= 11; i++) for (int j = -11; j <= 11; j++) {
            int up = j > 5 ? 1 : 0;
            if (up > 0) w.set(x + i, y, z + j, Blocks.GRAMA);
            if (r.nextInt(n) == 0 && Math.abs(i) + Math.abs(j) > 2) w.set(x + i, y + up, z + j, Blocks.XIQUE);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"ovelha", "vaca", "porco", "galinha", "capivara", "anta", "tamandua", "macaco", "sapo", "lobo_guara", "npc_lavrador"})
    void t108_naoFicaParadoNoEspinho(String kind, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z), stays = 0;
        b.p.pos(x - 10.5, y, z + .5);
        for (int k = 0; k < 60; k++) {
            w.set(x, y, z, Blocks.XIQUE);
            Mob m = b.mob(EntityType.byKey(kind), 0, 0);
            m.persistent = true;
            m.pos(x + .5, y, z + .5);
            b.tick(40);
            if (at(m) == Blocks.XIQUE) stays++;
            m.removed = true;
            b.tick(1);
        }
        assertEquals(0, stays, kind + " ficou no espinho");
        s.stop();
    }

    @ParameterizedTest
    @CsvSource({"ovelha,20", "ovelha,10", "vaca,20", "vaca,10", "porco,20", "porco,10", "galinha,20", "galinha,10", "anta,20", "tamandua,20", "tamandua,10"})
    void t108_passeiaEntreEspinhos(String kind, int n, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        s.config.difficulty = 0;
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z), touches = 0;
        field(w, x, y, z, n);
        Mob[] l = new Mob[6];
        for (int i = 0; i < l.length; i++) {
            l[i] = b.mob(EntityType.byKey(kind), 0, 0);
            l[i].persistent = true;
            l[i].pos(x + .5, y, z + .5);
        }
        b.p.pos(x + .5, y + 30, z + .5);
        double far = 0;
        for (int t = 0; t < 2400; t++) {
            b.p.pos(x + .5, y + 30, z + .5);
            b.tick(1);
            for (Mob m : l) {
                if (t % 10 == 0 && at(m) == Blocks.XIQUE) touches++;
                far = Math.max(far, Math.hypot(m.x - x, m.z - z));
            }
        }
        assertTrue(touches <= 6, kind + " encostou " + touches + " vezes");
        assertTrue(far > 4, kind + " deixou de passear: " + far);
        s.stop();
    }

    @ParameterizedTest
    @CsvSource({"lobo_guara,1", "onca,1", "macaco,1", "capivara,1", "arara,1", "lobo_guara,0", "onca,0", "macaco,0", "capivara,0", "ovelha,0", "lobo_guara,2", "onca,2", "macaco,2", "ovelha,2", "lobo_guara,3", "onca,3"})
    void t108_segueODonoContornando(String kind, int wall, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z);
        // uma fileira inteira no caminho, ou espinhos espalhados
        for (int j = -11; j <= 11; j++) for (int i = 0; i < 4; i++) if (wall == 1 ? i == 0 && Math.abs(j) < 4 : wall == 0 && (i * 3 + j * 5 & 3) == 0) w.set(x + i, y, z + j, Blocks.XIQUE);
        // ou um fosso fundo, ou de lava
        if (wall > 1) for (int j = -4; j <= 4; j++) for (int i = 0; i < 3; i++) for (int h = 1; h <= 6; h++) w.set(x + i, y - h, z + j, h == 6 ? Blocks.PEDRA : wall == 3 && h > 1 ? Blocks.LAVA : Blocks.AR);
        Mob m = b.mob(EntityType.byKey(kind), 0, 0);
        m.owner = "Ana";
        m.persistent = true;
        m.pos(x - 7.5, y, z + .5);
        b.p.pos(x + 8.5, y, z + .5);
        float hp = m.hp;
        int t = 0;
        for (; t < 600 && m.dist2(b.p) > 20; t++) b.tick(1);
        assertTrue(t < 600, kind + " empacou em " + (m.x - x) + "," + (m.z - z));
        assertTrue(hp - m.hp <= 1, kind + " se feriu: " + (hp - m.hp));
        s.stop();
    }
}
