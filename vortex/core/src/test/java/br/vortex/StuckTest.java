package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Bicho nenhum fica a vida toda no mesmo lugar por causa de um destino impossivel. */
class StuckTest {
    private static Mob put(Bot b, String kind) {
        Mob m = b.mob(EntityType.byKey(kind), 0, 0);
        m.persistent = true;
        return m;
    }

    @ParameterizedTest
    @CsvSource({"ovelha,1", "ovelha,2", "vaca,1", "vaca,3", "porco,1", "capivara,2", "galinha,1", "anta,2", "tamandua,1", "macaco,2", "sapo,1", "npc_lavrador,2"})
    void t107_desisteDoDestinoDentroDaArvore(String kind, int thick, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x) + 4, y = (int) b.p.y, z = (int) Math.floor(b.p.z);
        for (int i = 0; i < thick; i++) for (int j = 0; j < thick; j++) for (int h = 0; h < 6; h++) w.set(x + i, y + h, z + j, Blocks.TRONCO_IPE);
        // copa logo acima da cabeca, como nas arvores baixas: encurta o pulo
        for (int i = -3; i < thick + 3; i++) for (int j = -3; j < thick + 3; j++) if (w.block(x + i, y + 2, z + j) == Blocks.AR) w.set(x + i, y + 2, z + j, Blocks.FOLHA_IPE_ROSA);
        double sx = b.p.x, sz = b.p.z;
        Method go = Mob.class.getDeclaredMethod("go", double.class, double.class, double.class, double.class);
        Field moving = Mob.class.getDeclaredField("moving"), gx = Mob.class.getDeclaredField("gx");
        go.setAccessible(true);
        moving.setAccessible(true);
        gx.setAccessible(true);
        double goal = x + .41;
        Mob[] all = new Mob[24];
        boolean[] gone = new boolean[all.length];
        // a insistencia dependia do compasso do pulo contra o tronco: varias partidas, uma de cada vez
        int insist = 0;
        for (int k = 0; k < all.length; k++) {
            Mob m = all[k] = put(b, kind);
            m.pos(sx + k * .11, y, z + .3 + k % 5 * .1);
            b.p.pos(sx - 11, y, sz);
            go.invoke(m, goal, (double) y, z + .5, 1.);
            for (int t = 0; t < 700 && !gone[k]; t++) {
                b.tick(1);
                gone[k] = !moving.getBoolean(m) || gx.getDouble(m) != goal;
            }
            if (!gone[k]) insist++;
            m.removed = true;
            b.tick(1);
        }
        assertEquals(0, insist, kind + " insiste no tronco");
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(strings = {"ovelha", "vaca", "porco", "galinha", "capivara", "anta", "tamandua", "macaco", "onca", "lobo_guara"})
    void t107_achaAMargemDoLago(String kind, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z);
        for (int i = -12; i <= 12; i++) for (int j = -12; j <= 12; j++) {
            w.set(x + i, y - 3, z + j, Blocks.PEDRA);
            for (int h = -2; h < 0; h++) w.set(x + i, y + h, z + j, Math.max(Math.abs(i), Math.abs(j)) < 11 ? Blocks.AGUA : Blocks.PEDRA);
        }
        Mob m = put(b, kind);
        b.p.pos(x - 11.5, y, z - 11.5);
        boolean land = false;
        for (int t = 0; t < 2400 && !land; t++) {
            b.tick(1);
            land = m.onGround && !m.inWater && Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) > 10;
        }
        assertTrue(land, kind + " ficou no lago em " + (m.x - x) + "," + (m.z - z));
        s.stop();
    }
}
