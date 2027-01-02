package br.vortex;

import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Peixe na tona e voador debaixo do teto nao ficam imoveis para sempre. */
class DriftTest {
    /** Uma caixa fechada de meia largura r e altura alta, cheia do bloco dado; conta os minutos em que alguem nao saiu do lugar. */
    private static int still(Path d, EntityType k, int r, int tall, Block fill) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        s.config.difficulty = 0;
        ServerWorld w = b.p.world;
        int x = MathX.floor(b.p.x), y = (int) b.p.y, z = MathX.floor(b.p.z);
        for (int a = -r - 1; a <= r + 1; a++) for (int c = -r - 1; c <= r + 1; c++) for (int e = 0; e <= tall; e++) {
            boolean in = Math.abs(a) <= r && Math.abs(c) <= r && e < tall;
            if (in || e < tall || fill == Blocks.AR) w.set(x + a, y + e, z + c, in ? fill : Blocks.PEDRA);
        }
        b.p.pos(x + 11.5, y, z + 11.5);
        List<Mob> l = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            Mob m = b.mob(k, 0, 0);
            m.pos(x + .5 + i % 3 - 1, y + tall * .5, z + .5 + i / 3);
            m.persistent = true;
            l.add(m);
        }
        b.tick(200);
        int stuck = 0;
        for (int min = 0; min < 5; min++) {
            double[][] at = new double[l.size()][];
            double[] far = new double[l.size()];
            for (int i = 0; i < at.length; i++) at[i] = new double[]{l.get(i).x, l.get(i).z};
            for (int t = 0; t < 1200; t++) {
                b.p.hp = b.p.maxHp;
                b.p.food = b.p.water = 20;
                b.tick(1);
                for (int i = 0; i < at.length; i++) far[i] = Math.max(far[i], Math.hypot(l.get(i).x - at[i][0], l.get(i).z - at[i][1]));
            }
            for (double f : far) if (f < .5) stuck++;
        }
        for (Mob m : l) assertTrue(m.alive(), k + " morreu");
        s.stop();
        return stuck;
    }

    @ParameterizedTest
    @CsvSource({"2,2", "2,3", "3,2", "3,3", "3,4", "4,2", "4,3", "4,4", "5,3", "6,4"})
    void t113_peixeNaoParaNaTona(int r, int deep, @TempDir Path d) throws Exception {
        int n = still(d, EntityType.PEIXE, r, deep, Blocks.AGUA);
        assertTrue(n <= 1, n + " de 30 minutos de peixe parado");
    }

    @ParameterizedTest
    @CsvSource({"ARARA,2,2", "ARARA,4,3", "TUCANO,2,2", "TUCANO,4,3", "TUCANO,5,4", "MARIPOSA_LUME,2,2", "MARIPOSA_LUME,3,3", "MARIPOSA_LUME,4,3", "ALMA_PENADA,3,3", "CARCARA_CINZA,4,3"})
    void t113_voadorNaoParaNoTeto(EntityType k, int r, int tall, @TempDir Path d) throws Exception {
        int n = still(d, k, r, tall, Blocks.AR);
        assertTrue(n <= 1, n + " de 30 minutos de " + k + " parado");
    }
}
